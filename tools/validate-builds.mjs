/**
 * Check every build in tools/web/builds-data.js against the current talent data.
 * Run npm run data first, so that the data matches the game.
 *
 * A build is legal if a hero can actually reach it: talents are taken in a connected order, within
 * the talent points, signature limit, node level, and ability scores available at each level.
 */
import {importGameModule} from "./lib/game.mjs";
import {loadWebScripts} from "./lib/web-scripts.mjs";

const {TALENTS, TREE_NODES, CRUCIBLE_RULES, SIGNATURE_BUILDS, EXAMPLE_BUILDS, CrucibleBuildRules} = loadWebScripts(
  "rules-data.js", "talents-data.js", "tree-data.js", "builds-data.js", "build-rules.js");
const {isSignature, getTalentPoints, getSignatureLimit, getRequirements, getBuildRequirements} = CrucibleBuildRules;
const {abilities: ABILITIES, abilityPoints} = CRUCIBLE_RULES;

const talentById = new Map(TALENTS.map(t => [t.id, t]));
const nodeById = new Map(TREE_NODES.map(n => [n.id, n]));
const {default: rings} = await importGameModule("module", "const", "tree.mjs");
for ( const {id} of rings.flatMap(ring => ring.nodes) ) {
  if ( !nodeById.has(id) ) throw new Error(`The tree data is out of date, because it's missing ${id}. Run npm run data.`);
}

/** The highest score needed in each ability across a set of talents, including abilities that don't need more than 1. */
function getScores(talents) {
  return {...Object.fromEntries(ABILITIES.map(a => [a, 1])), ...getBuildRequirements(talents).scores};
}

/**
 * Can one hero have all of these scores by each of these levels? A hero's ancestry raises two starting
 * scores, then they spend their starting points, then they gain more points after the first level.
 * Ancestry and starting points can't change, so they must suit every level at once.
 * @param {{level: number, scores: object}[]} milestones   In ascending order of level
 */
function canAffordScores(milestones) {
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

/** Take talents as early as possible, cheapest and most foundational first, until the build is complete. */
function planOrder(talents, maxLevel) {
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
  return talents.filter(t => !owned.has(t));
}

function validate(build, {minSignatures, maxSignatures, requirePrimary}) {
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
  const stuck = planOrder(talents, level);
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

let failures = 0;
function report(label, builds, options) {
  const results = builds.map(b => ({build: b, ...validate(b, options)}));
  const bad = results.filter(r => r.errors.length);
  failures += bad.length;
  console.log(`${label}: ${builds.length - bad.length} of ${builds.length} builds are legal`);
  for ( const {build, errors} of bad ) console.log(`  ${build.name}: ${errors.join("; ")}`);
  return results;
}

report("Signature builds", SIGNATURE_BUILDS, {minSignatures: 1, maxSignatures: 1});
const results = report("Example builds", EXAMPLE_BUILDS,
  {minSignatures: 2, maxSignatures: 3, requirePrimary: true});

if ( process.argv.includes("--verbose") ) {
  for ( const r of results.filter(r => r.talents) ) {
    const scores = ABILITIES.filter(a => r.scores[a] > 1).map(a => `${a.slice(0, 3).toUpperCase()} ${r.scores[a]}`);
    console.log(`  ${r.build.primary} | ${r.build.name} | level ${r.level} | ${r.signatures.map(s => s.name).join(" + ")} | ${scores.join(", ")}`);
  }
  const used = new Set(results.flatMap(r => (r.signatures ?? []).map(s => s.name)));
  const unused = TALENTS.filter(t => isSignature(t) && !used.has(t.name)).map(t => t.name);
  const tally = key => ABILITIES.map(a => `${a} ${results.filter(r => key(r, a)).length}`).join(", ");
  console.log(`Main stat: ${tally((r, a) => r.build.primary === a)}`);
  console.log(`Signature stat: ${tally((r, a) => r.signatureStats?.has(a))}`);
  console.log(`Signatures not used in any example build: ${unused.join(", ") || "none"}`);
}
process.exitCode = failures ? 1 : 0;
