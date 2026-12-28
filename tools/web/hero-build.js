/**
 * The talents, level, and background that make up a build. Talent search and the Character builder share the
 * person's own build, which is saved in the browser and can be shared as a link.
 *
 * tools/test/hero-build.test.mjs runs this in Node, so it can't use the DOM. It only uses these parts of the browser:
 * window.localStorage, window.location, and window.history.
 */
(function() {
  const {
    MAX_LEVEL, getTalentPoints, getBuildRequirements, getScoreLevel, isConnected, getReachedNodes, getLockReasons
  } = window.CrucibleBuildRules;
  const STORAGE_KEY = "crucible-build";

  const talentById = new Map(window.TALENTS.map(t => [t.id, t]));
  const nodeById = new Map(window.TREE_NODES.map(n => [n.id, n]));
  const backgroundById = new Map(window.BACKGROUNDS.map(b => [b.id, b]));

  /**
   * @typedef {object} BuildState
   * @property {number|null} level          The chosen level, or null for no limit
   * @property {string|null} background     A background's id
   * @property {string[]} talentIds         The talents that have been added, not counting the background's
   */

  /**
   * @typedef {object} HeroPlan             What a build's choices lead to
   * @property {number|null} level
   * @property {object[]} granted           The talents from the background, which are free
   * @property {object[]} bought            The talents that cost points
   * @property {object[]} talents           Every talent the hero has
   * @property {Set<string>} ownedIds
   * @property {Set<string>} grantedIds
   * @property {number} available           Unspent talent points. Negative if the hero has spent too many.
   * @property {Set<string>} nodeIds        The nodes the hero has, leaving out any that aren't connected
   * @property {Set<string>} disconnectedIds  The talents that nothing connects to
   * @property {Record<string, number>} scores  The ability scores the bought talents need
   * @property {number} neededLevel         The lowest level for the talents, signatures, and points. Infinity if there isn't one.
   * @property {number} scoreLevel          The lowest level at which a hero could have the scores
   */

  const EMPTY = {level: null, background: null, talentIds: []};

  /* -------------------------------------------- */
  /*  Saving as text                              */
  /* -------------------------------------------- */

  /**
   * Turn a build into text for a link or the browser's storage.
   * @param {BuildState} state
   * @returns {string}
   */
  function serialize({level, background, talentIds}) {
    const params = new URLSearchParams();
    if ( level !== null ) params.set("level", level);
    if ( background ) params.set("background", background);
    params.set("talents", talentIds.join("."));
    return params.toString();
  }

  /**
   * Read a build from text, leaving out anything that isn't in the game. The text could come from anyone's link.
   * @param {string} text
   * @returns {{state: BuildState, missing: number}|null}   Null if this isn't a build
   */
  function parse(text) {
    const params = new URLSearchParams(text);
    if ( !params.has("talents") ) return null;
    const level = Number.parseInt(params.get("level"), 10);
    const background = params.get("background") || null;
    const ids = [...new Set(params.get("talents").split(".").filter(Boolean))];
    const talentIds = ids.filter(id => talentById.has(id));
    const hasBackground = backgroundById.has(background);
    return {
      state: {
        level: Number.isNaN(level) ? null : Math.min(Math.max(level, 1), MAX_LEVEL),
        background: hasBackground ? background : null,
        talentIds
      },
      missing: (ids.length - talentIds.length) + (background && !hasBackground ? 1 : 0)
    };
  }

  /* -------------------------------------------- */
  /*  Builds                                      */
  /* -------------------------------------------- */

  /**
   * @param {BuildState} state
   * @returns {HeroPlan}
   */
  function getPlan({level, background, talentIds}) {
    const granted = (backgroundById.get(background)?.talentIds ?? []).map(id => talentById.get(id)).filter(Boolean);
    const grantedIds = new Set(granted.map(t => t.id));
    // A talent that's also in the background is free, but it's still added if the background changes
    const bought = talentIds.filter(id => !grantedIds.has(id)).map(id => talentById.get(id)).filter(Boolean);
    const talents = [...granted, ...bought];
    const nodeIds = getReachedNodes(talents, granted, nodeById);
    const {level: neededLevel, scores} = getBuildRequirements(bought);
    return {
      level, granted, bought, talents, grantedIds, nodeIds, neededLevel, scores,
      ownedIds: new Set(talents.map(t => t.id)),
      available: (level === null) ? Infinity : getTalentPoints(level) - bought.length,
      disconnectedIds: new Set(bought.filter(t => !isConnected(t, nodeIds, nodeById)).map(t => t.id)),
      scoreLevel: getScoreLevel(scores)
    };
  }

  /**
   * Create a build that tells its listeners when it changes.
   * @param {object} [options]
   * @param {boolean} [options.followsRules]                 Lock talents that the hero can't take
   * @param {(state: BuildState) => void} [options.onChange] Called before the listeners, but not after a load
   */
  function createBuild({followsRules = false, onChange} = {}) {
    const listeners = [];
    let state = EMPTY;
    let plan = getPlan(state);

    function set(next, loaded) {
      state = {...state, ...next};
      plan = getPlan(state);
      if ( !loaded ) onChange?.(state);
      for ( const listener of listeners ) listener({loaded});
    }

    return {
      followsRules,
      get state() { return state; },
      get plan() { return plan; },

      /** @param {Partial<BuildState>} next */
      update: next => set(next, false),
      /** Replace the whole build with one that was opened, instead of edited. */
      load: next => set({...EMPTY, ...next}, true),
      add: talentIds => set({talentIds: [...new Set([...state.talentIds, ...talentIds])]}, false),
      toggle: id => set({
        talentIds: state.talentIds.includes(id) ? state.talentIds.filter(tid => tid !== id) : [...state.talentIds, id]
      }, false),
      /** Remember the build as it is now. Call the function this returns to put it back. */
      snapshot() {
        const saved = state;
        return () => set(saved, false);
      },
      /** @param {(change: {loaded: boolean}) => void} listener */
      subscribe: listener => listeners.push(listener),
      /** Why the hero can't take a talent, or an empty list if they can. */
      getLockReasons: talent => followsRules ? getLockReasons(talent, plan, nodeById) : []
    };
  }

  /* -------------------------------------------- */
  /*  The person's own build                      */
  /* -------------------------------------------- */

  // A shared build is kept in the address instead of being saved, so that opening a link can't replace someone's own build
  let shared = false;
  let missing = 0;

  // Reading or writing can fail if the browser blocks storage
  function readSaved() {
    try {
      return parse(window.localStorage.getItem(STORAGE_KEY) ?? "");
    } catch {
      return null;
    }
  }

  function save(state) {
    missing = 0;
    if ( shared ) {
      window.history.replaceState(null, "", `#${serialize(state)}`);
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, serialize(state));
    } catch { /* The build still works, but it won't be there next time */ }
  }

  const ownBuild = createBuild({followsRules: true, onChange: save});

  /** Open the build in the page's address if there is one, or the saved build. */
  function open() {
    const linked = parse(window.location.hash.slice(1));
    const build = linked ?? readSaved();
    shared = Boolean(linked);
    missing = build?.missing ?? 0;
    ownBuild.load(build?.state ?? EMPTY);
  }

  /** Remember the open build, the saved build, and the address. Call the function this returns to put them back. */
  function snapshot() {
    const before = {shared, missing, state: ownBuild.state, saved: readSaved()?.state ?? EMPTY};
    return () => {
      shared = false;
      save(before.saved);
      shared = before.shared;
      if ( shared ) save(before.state);
      missing = before.missing;
      ownBuild.load(before.state);
    };
  }

  function leaveShared() {
    shared = false;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }

  const sharing = {
    get isShared() { return shared; },
    /** How many talents or backgrounds were left out of the opened build because the game doesn't have them */
    get missing() { return missing; },
    hasSavedBuild: () => {
      const saved = readSaved()?.state;
      return Boolean(saved && (saved.talentIds.length || saved.background));
    },
    getLink: () => `${window.location.href.split("#")[0]}#${serialize(ownBuild.state)}`,
    /** Keep the shared build as the person's own, replacing any build they had saved. */
    keepShared() {
      leaveShared();
      ownBuild.update({});
    },
    /**
     * Replace the person's own build with a copy of another one.
     * @param {BuildState} state
     */
    replace(state) {
      if ( shared ) leaveShared();
      save(state);
      ownBuild.load(state);
    },
    closeShared() {
      leaveShared();
      open();
    },
    snapshot,
    open
  };

  open();

  window.CrucibleHeroBuild = {talentById, nodeById, createBuild, ownBuild, sharing, serialize, parse};
})();
