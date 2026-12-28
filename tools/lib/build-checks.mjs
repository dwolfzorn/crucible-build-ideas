/**
 * The rules for whether a hero can actually reach a build. validate-builds.mjs, plan-build.mjs, and review-builds.mjs
 * all use this. It uses the site's current data, so run npm run data or a refresh first.
 */
import {importGameModule} from "./game.mjs";
import {loadWebScripts} from "./web-scripts.mjs";

export const {TALENTS, TREE_NODES, CRUCIBLE_RULES, SIGNATURE_BUILDS, EXAMPLE_BUILDS, CrucibleBuildRules} = loadWebScripts(
  "rules-data.js", "talents-data.js", "tree-data.js", "builds-data.js", "build-rules.js");
const {isSignature, getTalentPoints, getSignatureLimit, getRequirements, getBuildRequirements} = CrucibleBuildRules;
const {abilities: ABILITIES, abilityPoints} = CRUCIBLE_RULES;

export const talentById = new Map(TALENTS.map(t => [t.id, t]));
export const nodeById = new Map(TREE_NODES.map(n => [n.id, n]));
const {default: rings} = await importGameModule("module", "const", "tree.mjs");
for ( const {id} of rings.flatMap(ring => ring.nodes) ) {
  if ( !nodeById.has(id) ) throw new Error(`The tree data is out of date, because it's missing ${id}. Run npm run data.`);
}

/** The highest score needed in each ability across a set of talents, including abilities that don't need more than 1. */
export function getScores(talents) {
  return {...Object.fromEntries(ABILITIES.map(a => [a, 1])), ...getBuildRequirements(talents).scores};
}

/**
 * Can one hero have all of these scores by each of these levels? A hero's ancestry raises two starting
 * scores, then they spend their starting points, then they gain more points after the first level.
 * Ancestry and starting points can't change, so they must suit every level at once.
 * @param {{level: number, scores: object}[]} milestones   In ascending order of level
 */
export function canAffordScores(milestones) {
  for ( const primary of ABILITIES ) {
    for ( const secondary of ABILITIES ) {
      if ( primary === secondary ) continue;
      const initial = ABILITIES.map(a => (a === primary ? abilityPoints.primaryStart : (a === secondary ? abilityPoints.secondaryStart : 1)));
      const tryBase = (i, pool, base) => {
        if ( i === ABILITIES.length ) {
          if ( pool !== 0 ) return false;
          return milestones.every(({level, scores}) => {
            const shortfall = ABILITIES.reduce((sum, a, j) => sum + Math.max(scores[a] - initial[j] - base[j], 0), 0);
            return shortfall <= (Math.max(level, 1) - 1) * abilityPoints.perLevel;
          });
        }
        for ( let b = Math.min(abilityPoints.maxInitial, pool); b >= 0; b-- ) if ( tryBase(i + 1, pool - b, [...base, b]) ) return true;
        return false;
      };
      if ( tryBase(0, abilityPoints.initial, []) ) return true;
    }
  }
  return false;
}

/* -------------------------------------------- */
/*  Validation                                  */
/* -------------------------------------------- */

/**
 * Take talents as early as possible, cheapest and most foundational first, until the build is complete.
 * @param {object[]} talents
 * @param {number} maxLevel
 * @returns {{order: object[], stuck: object[]}}   The talents in the order taken, and any that can't be taken
 */
export function planOrder(talents, maxLevel) {
  const owned = new Set();
  const nodes = new Set(["origin"]);
  const milestones = [];
  for ( let level = 1; level <= maxLevel; level++ ) {
    let progress = true;
    while ( progress && (owned.size < getTalentPoints(level)) ) {
      progress = false;
      const signatures = [...owned].filter(isSignature).length;
      const options = talents.filter(t => {
        if ( owned.has(t) || (getRequirements(t).level > level) ) return false;
        if ( isSignature(t) && (signatures >= getSignatureLimit(level)) ) return false;
        if ( !t.nodeIds.some(id => (nodeById.get(id).tier === 0) || nodeById.get(id).connected.some(c => nodes.has(c))) ) return false;
        return canAffordScores([...milestones, {level, scores: getScores([...owned, t])}]);
      });
      // Signatures first, then whatever sits lowest on the tree
      options.sort((a, b) => (isSignature(b) - isSignature(a)) || (getRequirements(a).level - getRequirements(b).level));
      if ( options.length ) {
        owned.add(options[0]);
        for ( const id of options[0].nodeIds ) nodes.add(id);
        progress = true;
      }
    }
    milestones.push({level, scores: getScores([...owned])});
  }
  return {order: [...owned], stuck: talents.filter(t => !owned.has(t))};
}

/** The rules for each kind of build. */
export const SIGNATURE_RULES = {minSignatures: 1, maxSignatures: 1};
export const EXAMPLE_RULES = {minSignatures: 2, maxSignatures: 3, requirePrimary: true};

/**
 * @param {object} build     An entry from builds-data.js
 * @param {object} options   SIGNATURE_RULES or EXAMPLE_RULES
 * @returns {{errors: string[], talents?: object[], signatures?: object[], signatureStats?: Set<string>, level?: number, scores?: object}}
 */
export function validate(build, {minSignatures, maxSignatures, requirePrimary}) {
  const errors = [];
  const missing = build.talentIds.filter(id => !talentById.has(id));
  if ( missing.length ) return {errors: [`missing talents: ${missing.join(", ")}`]};
  if ( new Set(build.talentIds).size !== build.talentIds.length ) errors.push("duplicate talents");
  const talents = build.talentIds.map(id => talentById.get(id));
  const {level, signatures} = getBuildRequirements(talents);
  if ( (signatures.length < minSignatures) || (signatures.length > maxSignatures) ) {
    errors.push(`${signatures.length} signatures`);
  }

  if ( !Number.isFinite(level) ) return {errors: [...errors, "needs more talent points or signatures than a hero can have"]};
  const {stuck} = planOrder(talents, level);
  if ( stuck.length ) errors.push(`not reachable by level ${level}: ${stuck.map(t => `${t.name} [${t.nodeIds}]`).join(", ")}`);

  const signatureStats = new Set(signatures.flatMap(t => Object.keys(getRequirements(t).scores)));
  if ( requirePrimary ) {
    const anchor = talentById.get(build.anchor);
    if ( !signatures.includes(anchor) ) errors.push("anchor is not one of the build's signatures");
    else if ( !(build.primary in getRequirements(anchor).scores) ) errors.push("anchor does not use the main stat");
    if ( signatureStats.size > 3 ) errors.push(`signatures need ${signatureStats.size} stats`);
    if ( talents.length !== getTalentPoints(level) ) errors.push(`uses ${talents.length} of ${getTalentPoints(level)} talent points`);
  }
  return {errors, talents, signatures, signatureStats, level, scores: getScores(talents)};
}
