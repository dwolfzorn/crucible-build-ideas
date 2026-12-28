/**
 * Check every build in tools/web/builds-data.js against the current talent data.
 * Run npm run data first, so that the data matches the game.
 *
 * A build is legal if a hero can actually reach it: talents are taken in a connected order, within
 * the talent points, signature limit, node level, and ability scores available at each level.
 */
import {TALENTS, CRUCIBLE_RULES, SIGNATURE_BUILDS, EXAMPLE_BUILDS, CrucibleBuildRules, SIGNATURE_RULES, EXAMPLE_RULES,
  validate} from "./lib/build-checks.mjs";

const {isSignature} = CrucibleBuildRules;
const {abilities: ABILITIES} = CRUCIBLE_RULES;

let failures = 0;
function report(label, builds, options) {
  const results = builds.map(b => ({build: b, ...validate(b, options)}));
  const bad = results.filter(r => r.errors.length);
  failures += bad.length;
  console.log(`${label}: ${builds.length - bad.length} of ${builds.length} builds are legal`);
  for ( const {build, errors} of bad ) console.log(`  ${build.name}: ${errors.join("; ")}`);
  return results;
}

report("Signature builds", SIGNATURE_BUILDS, SIGNATURE_RULES);
const results = report("Example builds", EXAMPLE_BUILDS, EXAMPLE_RULES);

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
