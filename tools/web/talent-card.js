/** The parts of a talent's card that Talent search and the Character builder share. */
(function() {
  const {escapeHtml} = window.CrucibleUtil;
  const {getRequirements} = window.CrucibleBuildRules;

  // The stats in order around the tree. Each one is next to its neighbors here, and the last is next to the first.
  const ABILITY_RING = window.CRUCIBLE_RULES.abilities;
  const getAbbreviation = ability => ability.slice(0, 3).toUpperCase();

  /** List ability scores, such as "DEX 5, STR 5". Every hero has at least 1 in each, so those are left out. */
  function formatScores(scores) {
    return ABILITY_RING.filter(a => scores[a] > 1).map(a => `${getAbbreviation(a)} ${scores[a]}`).join(", ");
  }

  /** Describe what a talent needs, such as "Needs level 3, DEX 5, STR 5". */
  function formatNeeds({level, scores}) {
    const needs = [level > 1 ? `level ${level}` : "", formatScores(scores)].filter(Boolean).join(", ");
    return needs ? `Needs ${needs}` : "";
  }

  /**
   * Render the granted action(s) of a talent — the concrete mechanical effect, as opposed to
   * the talent's flavor description (which is often vague, e.g. "Dread Lord" vs its
   * "Formidable Presence" action text).
   */
  function renderActions(actions = []) {
    if ( !actions.length ) return "";
    return `<div class="talent-actions">${actions.map(a => `
      <div class="talent-action">
        <strong>${escapeHtml(a.name)}</strong>
        <span>${escapeHtml(a.description)}</span>
      </div>
    `).join("")}</div>`;
  }

  /**
   * Render the button that adds a talent to a build or removes it, and why the talent is locked if it is.
   * @param {object} talent
   * @param {object} build     From CrucibleHeroBuild.createBuild
   * @returns {{button: string, reasons: string, needs: string, owned: boolean}}
   */
  function renderAddControls(talent, build) {
    const owned = build.plan.ownedIds.has(talent.id);
    const granted = build.plan.grantedIds.has(talent.id);
    const lockReasons = owned ? [] : build.getLockReasons(talent);
    const locked = lockReasons.length > 0;
    const {level, scores} = getRequirements(talent);
    // If the level is why it's locked, the reasons already say so
    const isLevelLocked = locked && (build.plan.level !== null) && (level > build.plan.level);
    const label = granted ? "From background" : (owned ? "Remove" : (locked ? "Locked" : "Add"));
    return {
      owned,
      needs: escapeHtml(formatNeeds({level: isLevelLocked ? 0 : level, scores})),
      button: `<button type="button" class="talent-add${owned ? " talent-add--added" : ""}" data-add-talent-id="${escapeHtml(talent.id)}" aria-label="${escapeHtml(`${label}: ${talent.name}`)}"${locked || granted ? " disabled" : ""}>${label}</button>`,
      reasons: locked ? `<p class="talent-lock">${lockReasons.map(escapeHtml).join("<br>")}</p>` : ""
    };
  }

  /**
   * Add or remove a talent when its button is clicked. The buttons are drawn again after each change, so this keeps
   * the keyboard focus on the same one.
   * @param {HTMLElement} container
   * @param {object} build
   */
  function activateAddButtons(container, build) {
    container.addEventListener("click", e => {
      const id = e.target.dataset.addTalentId;
      if ( !id ) return;
      build.toggle(id);
      container.querySelector(`[data-add-talent-id="${CSS.escape(id)}"]`)?.focus({preventScroll: true});
    });
  }

  window.CrucibleTalentCard = {
    ABILITY_RING, getAbbreviation, formatScores, renderActions, renderAddControls, activateAddButtons
  };
})();
