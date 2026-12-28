/**
 * Try out a build without editing builds-data.js. This shows whether the build works, the order to take its talents,
 * and which talents it could take next.
 */
import {Command} from "commander";
import {CrucibleBuildRules, CRUCIBLE_RULES, EXAMPLE_BUILDS, SIGNATURE_BUILDS, TALENTS, canAffordScores, getScores, nodeById,
  planOrder} from "./lib/build-checks.mjs";

const {isSignature, getBuildRequirements, getRequirements, getSignatureLimit, getTalentPoints} = CrucibleBuildRules;

/** Find a talent by its id or its full name. */
function findTalent(text) {
  const matches = TALENTS.filter(t => (t.id === text) || (t.name.toLowerCase() === text.toLowerCase()));
  if ( matches.length === 1 ) return matches[0];
  const problem = matches.length ? `matches ${matches.map(t => t.id).join(", ")}, so use an id` : "isn't a talent";
  program.error(`"${text}" ${problem}`);
}

const formatScores = scores => Object.entries(scores).filter(([, s]) => s > 1).map(([a, s]) => `${a} ${s}`).join(", ") || "none";
const getNodeNames = id => TALENTS.filter(t => t.nodeIds.includes(id)).map(t => t.name).join(", ");

const program = new Command();
program
  .name("plan-build")
  .description("Try out a build. Talents can be ids or full names in quotes.")
  .argument("[talents...]", "The talents in the build")
  .option("-b, --build <name>", "Start from an existing build")
  .option("-r, --remove <talent>", "Leave out one of the existing build's talents. Repeat this to leave out more.",
    (name, names) => [...names, name], [])
  .option("-l, --level <level>", "Plan for this level (default: the level the build needs)", Number)
  .option("-n, --next", "List the talents that the build could take next")
  .action((names, {build: buildName, remove, level, next}) => {
    let talents = names.map(findTalent);
    if ( buildName ) {
      const matches = [...EXAMPLE_BUILDS, ...SIGNATURE_BUILDS].filter(b => b.name.toLowerCase() === buildName.toLowerCase());
      if ( !matches.length ) program.error(`There's no build called "${buildName}"`);
      const [build] = matches;
      const known = new Set(TALENTS.map(t => t.id));
      const missing = build.talentIds.filter(id => !known.has(id));
      if ( missing.length ) console.log(`No longer in the game: ${missing.join(", ")}`);
      talents.unshift(...build.talentIds.filter(id => known.has(id)).map(findTalent));
    }
    const removed = remove.map(findTalent);
    for ( const t of removed ) if ( !talents.includes(t) ) program.error(`${t.name} isn't in the build`);
    talents = [...new Set(talents)].filter(t => !removed.includes(t));

    const needs = getBuildRequirements(talents);
    if ( !Number.isFinite(needs.level) ) program.error("This needs more talent points or signatures than a hero can have");
    if ( (level !== undefined) && !Number.isInteger(level) ) program.error("The level must be a whole number");
    const target = level ?? needs.level;
    const {order, stuck} = planOrder(talents, target);
    const points = getTalentPoints(target);

    console.log(`Level ${target}: ${talents.length} of ${points} talent points used${needs.level > target ? ` (this needs level ${needs.level})` : ""}`);
    console.log(`Signatures: ${needs.signatures.map(t => t.name).join(", ") || "none"} (limit ${getSignatureLimit(target)})`);
    console.log(`Required stats: ${formatScores(needs.scores)}`);
    const stats = new Set(needs.signatures.flatMap(t => Object.keys(getRequirements(t).scores)));
    if ( stats.size > 3 ) console.log(`The signatures need ${stats.size} stats, but example builds can only use 3`);
    console.log(`Order: ${order.map(t => t.name).join(" > ")}`);
    if ( stuck.length ) {
      console.log(`Can't be reached (${stuck.length}):`);
      for ( const talent of stuck ) {
        console.log(`  ${talent.name} (level ${getRequirements(talent).level}, ${formatScores(getRequirements(talent).scores)})`);
        for ( const id of talent.nodeIds ) {
          for ( const parent of nodeById.get(id).connected ) console.log(`    ${id} connects to ${parent}: ${getNodeNames(parent) || "no talents"}`);
        }
      }
    }
    else console.log("Every talent can be reached.");
    console.log(`Ids: ${JSON.stringify(talents.map(t => t.id))}`);

    if ( next ) {
      const nodes = new Set(["origin", ...order.flatMap(t => t.nodeIds)]);
      const options = TALENTS.filter(t => !talents.includes(t) && t.nodeIds.some(id => nodeById.get(id).connected.some(c => nodes.has(c)))
        && (getRequirements(t).level <= target)
        && (!isSignature(t) || (needs.signatures.length < getSignatureLimit(target)))
        && canAffordScores([{level: target, scores: getScores([...talents, t])}]));
      console.log(`\nCould take next (${options.length}):`);
      for ( const ability of [...CRUCIBLE_RULES.abilities] ) {
        for ( const t of options.filter(t => t.placements[0].abilities[0] === ability) ) {
          const text = [t.description, ...t.actions.map(a => `${a.name}: ${a.description}`)].join(" | ");
          console.log(`  ${isSignature(t) ? "SIGNATURE " : ""}${t.name} [${t.id}] ${t.placements.map(p => `${p.id} ${p.type}`).join(", ")}: ${text}`);
        }
      }
    }
    process.exitCode = (stuck.length || (talents.length > points)) ? 1 : 0;
  });
program.parse();
