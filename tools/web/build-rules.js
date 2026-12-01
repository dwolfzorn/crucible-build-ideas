/**
 * Work out what a build needs. The page and tools/validate-builds.mjs both use this, so it can't use the DOM.
 * The numbers come from rules-data.js, which is generated from the game.
 *
 * getRequirements and getSignatureLimit copy code from module/const/talent-node.mjs and
 * module/models/item-talent.mjs in the crucible repo.
 */
(function() {
  const {nodeTiers, signatures, talentPoints} = window.CRUCIBLE_RULES;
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

  window.CrucibleBuildRules = {isSignature, getTalentPoints, getSignatureLimit, getRequirements, getBuildRequirements};
})();
