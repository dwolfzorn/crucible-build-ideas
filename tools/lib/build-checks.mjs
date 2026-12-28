/**
 * The rules for whether a hero can actually reach a build. validate-builds.mjs, plan-build.mjs, and review-builds.mjs
 * all use this. It uses the site's current data, so run npm run data or a refresh first.
 */
import {importGameModule} from "./game.mjs";
import {loadWebScripts} from "./web-scripts.mjs";

export const {TALENTS, TREE_NODES, CRUCIBLE_RULES, SIGNATURE_BUILDS, EXAMPLE_BUILDS, CrucibleBuildRules} = loadWebScripts(
  "rules-data.js", "talents-data.js", "tree-data.js", "builds-data.js", "build-rules.js");
const {getTalentPoints, getRequirements, getBuildRequirements} = CrucibleBuildRules;
const {abilities: ABILITIES} = CRUCIBLE_RULES;

export const {canAffordScores} = CrucibleBuildRules;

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

/* -------------------------------------------- */
/*  Validation                                  */
/* -------------------------------------------- */

/** Take a build's talents as early as possible. See build-rules.js. */
export const planOrder = (talents, maxLevel) => CrucibleBuildRules.planOrder(talents, maxLevel, nodeById);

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
