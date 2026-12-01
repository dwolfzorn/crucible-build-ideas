import {Command} from "commander";
import {loadTalents} from "./lib/load-talents.mjs";

/* -------------------------------------------- */
/*  Filtering                                   */
/* -------------------------------------------- */

function matches(talent, {query, tier, type, ability, training}) {
  if ( query ) {
    const actionText = talent.actions.flatMap(a => [a.name, a.description]);
    const haystack = [talent.name, talent.description, ...actionText].join(" ").toLowerCase();
    if ( !haystack.includes(query.toLowerCase()) ) return false;
  }
  if ( tier !== undefined ) {
    if ( !talent.placements.some(p => String(p.tier) === String(tier)) ) return false;
  }
  if ( type ) {
    if ( !talent.placements.some(p => p.type === type) ) return false;
  }
  if ( ability ) {
    if ( !talent.placements.some(p => p.abilities.includes(ability)) ) return false;
  }
  if ( training ) {
    if ( talent.training !== training ) return false;
  }
  return true;
}

/* -------------------------------------------- */
/*  Output formatting                           */
/* -------------------------------------------- */

function printTalent(talent) {
  const placementSummary = talent.placements
    .map(p => `${p.id} (tier ${p.tier}, ${p.type}${p.abilities.length ? `, ${p.abilities.join("/")}` : ""})`)
    .join("; ") || "no tree placement";
  console.log(`\n${talent.name}  [${talent.id}]`);
  console.log(`  nodes: ${placementSummary}`);
  if ( talent.training ) console.log(`  training: ${talent.training}`);
  if ( talent.rune || talent.gesture || talent.inflection ) {
    console.log(`  spellcraft: rune=${talent.rune || "-"} gesture=${talent.gesture || "-"} inflection=${talent.inflection || "-"}`);
  }
  if ( talent.description ) console.log(`  ${talent.description.slice(0, 200)}${talent.description.length > 200 ? "..." : ""}`);
  for ( const action of talent.actions ) {
    console.log(`  > ${action.name}: ${action.description.slice(0, 200)}${action.description.length > 200 ? "..." : ""}`);
  }
}

/* -------------------------------------------- */
/*  CLI                                         */
/* -------------------------------------------- */

const program = new Command();
program
  .name("talent-search")
  .description("Search Crucible talent definitions in _source/talent")
  .argument("[query]", "Free-text search across talent name, description, and action names")
  .option("-t, --tier <tier>", "Filter by tree tier (e.g. 0, 1, 2)")
  .option("-y, --type <type>", "Filter by node type (e.g. melee, magic, signature)")
  .option("-a, --ability <ability>", "Filter by associated ability (e.g. strength, intellect)")
  .option("-r, --training <training>", "Filter by training type id (e.g. stealth, elemental)")
  .option("--json", "Output raw JSON instead of formatted text")
  .action((query, options) => {
    const talents = loadTalents();
    const results = talents.filter(t => matches(t, {
      query,
      tier: options.tier,
      type: options.type,
      ability: options.ability,
      training: options.training
    }));

    if ( options.json ) {
      console.log(JSON.stringify(results, null, 2));
      return;
    }

    if ( !results.length ) {
      console.log("No talents matched.");
      return;
    }
    for ( const talent of results ) printTalent(talent);
    console.log(`\n${results.length} talent(s) matched out of ${talents.length} total.`);
  });

program.parse();
