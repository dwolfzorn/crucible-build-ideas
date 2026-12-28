/**
 * Work out what a build needs. The page and tools/validate-builds.mjs both use this, so it can't use the DOM.
 * The numbers come from rules-data.js, which is generated from the game.
 *
 * getRequirements, getSignatureLimit, isConnected, and getLockReasons copy code from module/const/talent-node.mjs
 * and module/models/item-talent.mjs in the crucible repo.
 */
(function() {
  const {abilities, abilityPoints, nodeTiers, signatures, talentPoints} = window.CRUCIBLE_RULES;
  const MAX_LEVEL = Math.max(...Object.values(nodeTiers).map(tier => tier.level));

  const isSignature = talent => talent.placements.some(p => p.type === "signature");
  const getTalentPoints = level => talentPoints.initial + ((Math.max(level, 1) - 1) * talentPoints.perLevel);
  const getSignatureLimit = level => Math.min(signatures.max, Math.floor(level / signatures.levelInterval));

  /** The first level that passes a test, or Infinity if none do. */
  function findLevel(test) {
    for ( let level = 1; level <= MAX_LEVEL; level++ ) if ( test(level) ) return level;
    return Infinity;
  }

  /**
   * Get the level and ability scores that a talent needs. A talent on more than one node needs the
   * scores for all of them, whichever node a build's path reaches.
   * @param {object} talent
   * @returns {{level: number, scores: Record<string, number>}}
   */
  function getRequirements(talent) {
    let level = 0;
    const scores = {};
    for ( const {tier, type, abilities, onTree} of talent.placements ) {
      if ( !onTree ) continue;
      const discount = (abilities.length > 1) && (type !== "signature") ? 1 : 0;
      level = Math.max(level, nodeTiers[tier].level);
      for ( const ability of abilities ) {
        scores[ability] = Math.max(scores[ability] ?? 1, nodeTiers[tier].ability - discount);
      }
    }
    return {level, scores};
  }

  /**
   * Get the minimum level, signatures, and ability scores for a set of talents.
   * @param {object[]} talents
   * @returns {{level: number, signatures: object[], scores: Record<string, number>}}
   */
  function getBuildRequirements(talents) {
    const buildSignatures = talents.filter(isSignature);
    const requirements = talents.map(getRequirements);
    const scores = {};
    for ( const requirement of requirements ) {
      for ( const [ability, score] of Object.entries(requirement.scores) ) {
        scores[ability] = Math.max(scores[ability] ?? 1, score);
      }
    }
    return {
      level: Math.max(
        findLevel(level => getTalentPoints(level) >= talents.length),
        findLevel(level => getSignatureLimit(level) >= buildSignatures.length),
        ...requirements.map(r => r.level)
      ),
      signatures: buildSignatures,
      scores
    };
  }

  /**
   * Get the first level at which a hero could have these ability scores, with the best ancestry and starting points.
   * This is only the scores' own level. It doesn't check that the hero could take each talent along the way.
   * @param {Record<string, number>} scores
   * @returns {number}
   */
  function getScoreLevel(scores) {
    const {initial, maxInitial, perLevel, primaryStart, secondaryStart} = abilityPoints;
    let fewest = Infinity;
    for ( const primary of abilities ) {
      for ( const secondary of abilities ) {
        if ( primary === secondary ) continue;
        const missing = abilities.map(a => {
          const start = a === primary ? primaryStart : (a === secondary ? secondaryStart : 1);
          return Math.max((scores[a] ?? 1) - start, 0);
        });
        // Each ability can only take so many of the starting points. The rest have to come from levels.
        const fromStart = Math.min(initial, missing.reduce((sum, n) => sum + Math.min(n, maxInitial), 0));
        fewest = Math.min(fewest, missing.reduce((sum, n) => sum + n, 0) - fromStart);
      }
    }
    return 1 + Math.ceil(fewest / perLevel);
  }

  /**
   * Is a talent on the first ring, or next to a node the hero already has?
   * @param {object} talent
   * @param {Set<string>} nodeIds               The nodes the hero has
   * @param {Map<string, object>} nodeById
   */
  function isConnected(talent, nodeIds, nodeById) {
    return talent.nodeIds.some(id => {
      const node = nodeById.get(id);
      return (node.tier === 0) || node.connected.some(c => nodeIds.has(c));
    });
  }

  /**
   * Get the nodes a hero has from a set of talents, leaving out any talents that nothing connects to.
   * @param {object[]} talents
   * @param {object[]} granted                  Talents from a background, which don't need a connection
   * @param {Map<string, object>} nodeById
   * @returns {Set<string>}
   */
  function getReachedNodes(talents, granted, nodeById) {
    const nodeIds = new Set(["origin", ...granted.flatMap(t => t.nodeIds)]);
    let remaining = talents;
    let connected;
    do {
      connected = remaining.filter(t => isConnected(t, nodeIds, nodeById));
      remaining = remaining.filter(t => !connected.includes(t));
      for ( const talent of connected ) for ( const id of talent.nodeIds ) nodeIds.add(id);
    } while ( connected.length );
    return nodeIds;
  }

  /**
   * Explain why a hero can't take a talent yet. The hero's actual ability scores aren't known, so this only checks
   * whether any hero could have the scores for all of their talents at this level.
   * @param {object} talent
   * @param {object} hero
   * @param {number|null} hero.level            No level or talent point limit if null
   * @param {object[]} hero.talents             Every talent the hero has
   * @param {object[]} hero.bought              The talents that cost points. The others don't need any scores.
   * @param {number} hero.available             Unspent talent points
   * @param {Set<string>} hero.nodeIds          From getReachedNodes
   * @param {Map<string, object>} nodeById
   * @returns {string[]}                        Empty if the hero can take the talent
   */
  function getLockReasons(talent, {level, talents, bought, available, nodeIds}, nodeById) {
    const reasons = [];
    if ( !isConnected(talent, nodeIds, nodeById) ) reasons.push("Take a talent connected to this one first.");

    const needed = getRequirements(talent).level;
    const signatureCount = talents.filter(isSignature).length;
    const signatureLevel = isSignature(talent) ? findLevel(l => getSignatureLimit(l) > signatureCount) : 0;
    if ( signatureLevel === Infinity ) reasons.push(`A hero can't have more than ${signatures.max} signature talents.`);
    else if ( Math.max(needed, signatureLevel) > (level ?? MAX_LEVEL) ) {
      reasons.push(signatureLevel > needed
        ? `Another signature talent needs level ${signatureLevel}.`
        : `Needs level ${needed}.`);
    }
    const scoreLevel = getScoreLevel(getBuildRequirements([...bought, talent]).scores);
    if ( scoreLevel > MAX_LEVEL ) reasons.push("No hero could have the stats for this and your other talents.");
    else if ( scoreLevel > Math.max(level ?? MAX_LEVEL, needed) ) {
      reasons.push(`The stats for this and your other talents need level ${scoreLevel}.`);
    }
    if ( (level !== null) && (available < 1) ) reasons.push("No talent points left.");
    return reasons;
  }

  /** Every set of ability scores a hero could start with, in the same order as the abilities. */
  function listStartingScores() {
    const {initial, maxInitial, primaryStart, secondaryStart} = abilityPoints;
    const spreads = [];
    (function spread(points, spent) {
      if ( spent.length === abilities.length ) {
        if ( points === 0 ) spreads.push(spent);
        return;
      }
      for ( let n = Math.min(maxInitial, points); n >= 0; n-- ) spread(points - n, [...spent, n]);
    })(initial, []);

    const starts = new Map();
    for ( const primary of abilities ) {
      for ( const secondary of abilities ) {
        if ( primary === secondary ) continue;
        for ( const spent of spreads ) {
          const scores = abilities.map((a, i) => spent[i] + (a === primary ? primaryStart : (a === secondary ? secondaryStart : 1)));
          starts.set(scores.join(), scores);
        }
      }
    }
    return [...starts.values()];
  }
  let startingScores;
  const getStartingScores = () => startingScores ??= listStartingScores();

  /** Could a hero who started with some scores have these scores by this level? */
  function canReachScores(start, level, scores) {
    const shortfall = abilities.reduce((sum, a, i) => sum + Math.max((scores[a] ?? 1) - start[i], 0), 0);
    return shortfall <= (Math.max(level, 1) - 1) * abilityPoints.perLevel;
  }

  /**
   * Can one hero have all of these scores by each of these levels? Ancestry and starting points can't change, so they
   * must suit every level at once.
   * @param {{level: number, scores: Record<string, number>}[]} milestones
   */
  function canAffordScores(milestones) {
    return getStartingScores().some(start => milestones.every(({level, scores}) => canReachScores(start, level, scores)));
  }

  /**
   * Take talents as early as possible, signatures first and then whatever is lowest on the tree, until the build is
   * complete.
   * @param {object[]} talents                  The talents that cost points
   * @param {number} maxLevel
   * @param {Map<string, object>} nodeById
   * @param {object[]} [granted]                Talents from a background
   * @returns {{levels: {level: number, talents: object[]}[], order: object[], stuck: object[]}}
   *   The talents to take at each level, all of them in order, and any that don't fit
   */
  function planOrder(talents, maxLevel, nodeById, granted = []) {
    const owned = new Set();
    const nodeIds = new Set(["origin", ...granted.flatMap(t => t.nodeIds)]);
    const levels = [];
    // The starting scores that work for every level so far
    let starts = getStartingScores();
    const getScores = list => getBuildRequirements(list).scores;
    for ( let level = 1; (level <= maxLevel) && (owned.size < talents.length); level++ ) {
      const taken = [];
      while ( owned.size < getTalentPoints(level) ) {
        const signatureCount = [...granted, ...owned].filter(isSignature).length;
        const options = talents.filter(t => {
          if ( owned.has(t) || (getRequirements(t).level > level) ) return false;
          if ( isSignature(t) && (signatureCount >= getSignatureLimit(level)) ) return false;
          if ( !isConnected(t, nodeIds, nodeById) ) return false;
          const scores = getScores([...owned, t]);
          return starts.some(start => canReachScores(start, level, scores));
        });
        if ( !options.length ) break;
        options.sort((a, b) => (isSignature(b) - isSignature(a)) || (getRequirements(a).level - getRequirements(b).level));
        const [next] = options;
        owned.add(next);
        taken.push(next);
        for ( const id of next.nodeIds ) nodeIds.add(id);
      }
      const scores = getScores([...owned]);
      starts = starts.filter(start => canReachScores(start, level, scores));
      if ( taken.length ) levels.push({level, talents: taken});
    }
    return {levels, order: [...owned], stuck: talents.filter(t => !owned.has(t))};
  }

  window.CrucibleBuildRules = {
    MAX_LEVEL, isSignature, getTalentPoints, getSignatureLimit, getRequirements, getBuildRequirements,
    getScoreLevel, isConnected, getReachedNodes, getLockReasons, canAffordScores, planOrder
  };
})();
