#!/usr/bin/env node
/**
 * Refresh the talent list, talent tree graph, iconic spell list, backgrounds, and game rules in crucible-build-ideas
 * from a local crucible checkout.
 *
 *   node refresh.mjs [--check] [--force] [--crucible <dir>] [--site <dir>]
 *
 * --check   Report what would change, then put every file back.
 * --force   Replace the site's index.html even if it has been edited by hand.
 *
 * Exit codes: 0 = success, 1 = error and nothing was changed, 2 = success, but some builds are no
 * longer legal or there are warnings to review.
 */
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {fileURLToPath, pathToFileURL} from "node:url";

/* -------------------------------------------- */
/*  Options and paths                           */
/* -------------------------------------------- */

// This file is in <site>/.claude/skills/refresh-crucible-data/scripts
const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");

const options = {
  check: false,
  force: false,
  crucible: path.resolve(process.env.CRUCIBLE_DIR || path.join(SITE_DIR, "..", "crucible")),
  site: SITE_DIR
};
const args = process.argv.slice(2);
while ( args.length ) {
  const arg = args.shift();
  if ( arg === "--check" ) options.check = true;
  else if ( arg === "--force" ) options.force = true;
  else if ( ["--crucible", "--site"].includes(arg) && args[0] ) options[arg.slice(2)] = path.resolve(args.shift());
  else {
    console.error(`Unknown or incomplete option: ${arg}`);
    process.exit(1);
  }
}

const inCrucible = (...parts) => path.join(options.crucible, ...parts);
const inSite = (...parts) => path.join(options.site, ...parts);
const DATA_FILES = {
  TALENTS: inSite("tools", "web", "talents-data.js"),
  TREE_NODES: inSite("tools", "web", "tree-data.js"),
  SPELLS: inSite("tools", "web", "spells-data.js"),
  BACKGROUNDS: inSite("tools", "web", "backgrounds-data.js"),
  CRUCIBLE_RULES: inSite("tools", "web", "rules-data.js")
};
const SITE_PAGE = inSite("index.html");

const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const errors = [];
const warnings = [];

/* -------------------------------------------- */
/*  Helpers                                     */
/* -------------------------------------------- */

function run(script, ...scriptArgs) {
  const result = spawnSync(process.execPath, [inSite(script), ...scriptArgs],
    {cwd: options.site, encoding: "utf8", env: {...process.env, CRUCIBLE_DIR: options.crucible}});
  return {ok: result.status === 0, status: result.status, output: `${result.stdout ?? ""}${result.stderr ?? ""}`.trim()};
}

function git(...gitArgs) {
  const result = spawnSync("git", ["-C", options.crucible, ...gitArgs], {encoding: "utf8"});
  return result.status === 0 ? result.stdout.trim() : null;
}

/** Read one of the generated data sets, such as window.TALENTS, from a data file or a built page. */
function parseData(text, name) {
  const marker = `window.${name} = `;
  const start = text.indexOf(marker);
  if ( start < 0 ) return null;
  const json = text.slice(start + marker.length);
  const end = json.search(/\n[\]}];/); // Only the outermost bracket isn't indented
  return end < 0 ? null : JSON.parse(json.slice(0, end + 2));
}

function printList(label, items, limit = 40) {
  if ( !items.length ) return;
  console.log(`  ${label} (${items.length}):`);
  for ( const item of items.slice(0, limit) ) console.log(`    - ${item}`);
  if ( items.length > limit ) console.log(`    ...and ${items.length - limit} more`);
}

/* -------------------------------------------- */
/*  Checks                                      */
/* -------------------------------------------- */

// Fields which the loaders use or deliberately ignore. Anything else means that the game's format has
// changed, and the loaders may be silently dropping data.
const KNOWN_FIELDS = {
  talent: ["actions", "description", "iconicSpells", "keywords", "nodes", "requirements", "spellcraft", "training"],
  spell: ["actions", "description", "gestures", "inflections", "runes"]
};

/** Load every source document of a type, independently of the loaders in tools/lib. */
function loadSource(type, loadYaml) {
  const dir = inCrucible("_source", type);
  const docs = new Map();
  for ( const file of fs.readdirSync(dir, {recursive: true}).filter(f => f.endsWith(".yml")) ) {
    const doc = loadYaml(read(path.join(dir, file)));
    if ( doc?.type === type ) docs.set(doc._id, doc);
  }
  return docs;
}

/** Compare one generated list with its source. */
function auditList(type, entries, source) {
  const list = `${type} list`;
  const ids = new Set(entries.map(e => e.id));
  if ( !source.size ) errors.push(`${list}: no source files found`);
  if ( ids.size !== entries.length ) errors.push(`${list}: contains duplicate ids`);
  for ( const [id, doc] of source ) if ( !ids.has(id) ) errors.push(`${list}: missing ${doc.name}`);

  const fields = new Set([...source.values()].flatMap(doc => Object.keys(doc.system ?? {})));
  const unknown = [...fields].filter(f => !KNOWN_FIELDS[type].includes(f));
  const gone = KNOWN_FIELDS[type].filter(f => !fields.has(f));
  if ( unknown.length ) warnings.push(`${list}: the game has new fields that aren't handled: ${unknown.join(", ")}`);
  if ( gone.length ) errors.push(`${list}: fields no longer used by any source file: ${gone.join(", ")}`);

  for ( const entry of entries ) {
    const doc = source.get(entry.id);
    if ( !doc ) {
      errors.push(`${list}: ${entry.name} isn't in the source`);
      continue;
    }
    if ( entry.name !== doc.name ) errors.push(`${list}: ${doc.name} is listed as ${entry.name}`);
    if ( doc.system.description && !entry.description ) errors.push(`${list}: ${entry.name} lost its description`);
    if ( entry.actions.length !== (doc.system.actions ?? []).length ) {
      errors.push(`${list}: ${entry.name} has the wrong number of actions`);
    }
    const text = [entry.description, ...entry.actions.map(a => a.description)].join(" ");
    if ( /@[A-Z]\w*\[|\[\[|<\/?[a-z]|&[a-z]+;|\bundefined\b|\[object Object\]|\(see linked entry\)/.test(text) ) {
      warnings.push(`${list}: ${entry.name} has leftover formatting or an unresolved link`);
    }
  }
}

/** Compare each background's free talents with its source. */
function auditBackgrounds(backgrounds, talents, source) {
  const talentIds = new Set(talents.map(t => t.id));
  const entries = new Map(backgrounds.map(b => [b.id, b]));
  if ( !source.size ) errors.push("backgrounds: no source files found");
  for ( const id of entries.keys() ) if ( !source.has(id) ) errors.push(`backgrounds: ${id} isn't in the source`);
  for ( const [id, doc] of source ) {
    const entry = entries.get(id);
    if ( !entry ) {
      errors.push(`backgrounds: missing ${doc.name}`);
      continue;
    }
    const grants = doc.system?.talents ?? [];
    if ( entry.name !== doc.name ) errors.push(`backgrounds: ${doc.name} is listed as ${entry.name}`);
    if ( !grants.length ) warnings.push(`backgrounds: ${doc.name} has no free talents`);
    if ( (grants.length !== entry.talentIds.length) || !grants.every((g, i) => g.item?.endsWith(`.${entry.talentIds[i]}`)) ) {
      errors.push(`backgrounds: ${doc.name} has the wrong talents`);
    }
    for ( const talentId of entry.talentIds ) {
      if ( !talentIds.has(talentId) ) warnings.push(`backgrounds: ${doc.name} gives an unknown talent, ${talentId}`);
    }
    // The page gives a hero these talents at any level
    if ( grants.some(g => g.level > 1) ) warnings.push(`backgrounds: ${doc.name} has a talent that needs a higher level, which isn't handled`);
  }
  if ( backgrounds.length && !backgrounds.some(b => b.talentIds.length) ) errors.push("backgrounds: none of them have free talents");
}

function auditData({TALENTS, TREE_NODES, SPELLS, BACKGROUNDS}, loadYaml) {
  const talentSource = loadSource("talent", loadYaml);
  const spellSource = loadSource("spell", loadYaml);
  auditList("talent", TALENTS, talentSource);
  auditList("spell", SPELLS, spellSource);
  auditBackgrounds(BACKGROUNDS, TALENTS, loadSource("background", loadYaml));

  // Details that a change of format would blank out without causing an error
  const nodeById = new Map(TREE_NODES.map(n => [n.id, n]));
  for ( const talent of TALENTS ) {
    const system = talentSource.get(talent.id)?.system;
    if ( !system ) continue;
    const components = [talent.rune, talent.gesture, talent.inflection].filter(Boolean);
    if ( (system.spellcraft || "") !== components.join() ) {
      errors.push(`talent list: ${talent.name} has the wrong rune, gesture, or inflection`);
    }
    if ( (system.training || null) !== talent.training ) errors.push(`talent list: ${talent.name} has the wrong training`);
    if ( [...(system.nodes ?? [])].sort().join() !== [...talent.nodeIds].sort().join() ) {
      errors.push(`talent list: ${talent.name} has the wrong tree nodes`);
    }
    for ( const id of talent.nodeIds ) {
      if ( !nodeById.has(id) ) errors.push(`talent tree: ${talent.name} uses unknown node ${id}`);
      else if ( !nodeById.get(id).talentIds.includes(talent.id) ) errors.push(`talent tree: ${id} doesn't list ${talent.name}`);
    }
  }
  for ( const node of TREE_NODES ) {
    for ( const id of node.connected ) {
      if ( !nodeById.get(id)?.connected.includes(node.id) ) errors.push(`talent tree: ${node.id} has a broken connection to ${id}`);
    }
    if ( node.onTree && (node.id !== "origin") && !node.talentIds.length ) warnings.push(`talent tree: ${node.id} has no talents`);
  }
  for ( const spell of SPELLS ) {
    for ( const key of ["runes", "gestures", "inflections"] ) {
      const expected = [...(spellSource.get(spell.id)?.system[key] ?? [])].sort().join();
      if ( spell[key].map(c => c.id).sort().join() !== expected ) errors.push(`spell list: ${spell.name} has the wrong ${key}`);
      for ( const component of spell[key] ) {
        if ( !component.grantedBy.length ) warnings.push(`spell list: no talent grants ${component.label}, needed for ${spell.name}`);
      }
    }
  }
}

/**
 * Fingerprints of the game code that tools/ copies. If the game's code changes, update the copy to match
 * before replacing its fingerprint.
 */
const COPIED_CODE = {
  layout: {
    fingerprint: "07158830e5e92a34",
    methods: [
      ["module/const/talent-node.mjs", "  #getPosition(angle, distance) {"],
      ["module/const/talent-node.mjs", "  connect(node) {"],
      ["module/const/talent-node.mjs", "  static defineTree() {"]
    ]
  },
  requirements: {
    fingerprint: "66b0b05fc16f2d3f",
    methods: [
      ["module/const/talent-node.mjs", "  #getRequirements() {"],
      ["module/const/talent-node.mjs", "  static getSignatureAllowance(level) {"],
      ["module/const/talent-node.mjs", "  isConnected(actor) {"],
      ["module/models/item-talent.mjs", "  assertPrerequisites(actor, strict=true) {"],
      ["module/models/item-talent.mjs", "  #preparePrerequisites() {"]
    ]
  }
};

/** Get the current fingerprint for some of the game's code, ignoring spacing, or null if it can't be found. */
function getFingerprint({methods}) {
  const text = methods.map(([file, start]) => {
    const code = read(inCrucible(...file.split("/")));
    const from = code.indexOf(start);
    const to = code.indexOf("\n  }\n", from);
    return (from < 0) || (to < 0) ? null : code.slice(from, to);
  });
  if ( text.includes(null) ) return null;
  return createHash("sha256").update(text.join("\n").replace(/\s+/g, " ")).digest("hex").slice(0, 16);
}

function checkCopiedCode() {
  const layout = getFingerprint(COPIED_CODE.layout);
  if ( layout !== COPIED_CODE.layout.fingerprint ) {
    errors.push("talent tree: the game's layout code has changed, so nodes may be in the wrong place "
      + `(fingerprint is now ${layout ?? "unreadable"})`);
  }
  const requirements = getFingerprint(COPIED_CODE.requirements);
  if ( requirements !== COPIED_CODE.requirements.fingerprint ) {
    warnings.push("rules: the game's code for talent requirements has changed, so build checks may be wrong "
      + `(fingerprint is now ${requirements ?? "unreadable"})`);
  }
}

/** Compare the tree graph with the game's nodes, connections, shapes, and colors, without using the tree loader. */
async function auditTreeGraph(treeNodes, {abilityColors, nodeStyles, nodeTiers}) {
  const config = (await import(pathToFileURL(inCrucible("module", "const", "tree.mjs")).href)).default;
  const gameNodes = new Map(config.flatMap(ring => ring.nodes.map(n => [n.id, {...n, tier: ring.tier, links: new Set()}])));
  for ( const node of gameNodes.values() ) {
    for ( const id of node.connected ?? [] ) {
      node.links.add(id);
      gameNodes.get(id)?.links.add(node.id);
    }
  }

  const drawn = new Map(treeNodes.filter(n => n.onTree).map(n => [n.id, n]));
  const drawCode = read(inSite("tools", "web", "tree-view.js"));
  const sizes = drawCode.match(/STYLE_SIZE = \{(.*?)\}/)?.[1] ?? "";
  const positions = new Map();
  for ( const id of drawn.keys() ) if ( !gameNodes.has(id) ) errors.push(`talent tree: ${id} isn't in the game's tree`);
  for ( const [id, game] of gameNodes ) {
    const node = drawn.get(id);
    if ( !node ) {
      errors.push(`talent tree: missing node ${id}`);
      continue;
    }
    const wrong = [];
    if ( node.tier !== game.tier ) wrong.push("tier");
    if ( node.type !== game.type ) wrong.push("type");
    if ( node.abilities.join() !== (game.abilities ?? []).join() ) wrong.push("stats");
    if ( [...node.connected].sort().join() !== [...game.links].sort().join() ) wrong.push("connections");
    if ( node.style !== (game.style || nodeStyles[game.type]) ) wrong.push("shape");
    if ( !Number.isFinite(node.point?.x) || !Number.isFinite(node.point?.y) ) wrong.push("position");
    if ( (node.abilities.length === 1) && (node.color.toLowerCase() !== abilityColors[node.abilities[0]]) ) wrong.push("color");
    if ( !(game.tier in nodeTiers) ) errors.push(`rules: there are no requirements for tier ${game.tier}, used by ${id}`);
    if ( wrong.length ) errors.push(`talent tree: ${id} has the wrong ${wrong.join(", ")}`);
    if ( !new RegExp(`\\b${node.style}:`).test(sizes) ) errors.push(`talent tree: tree-view.js can't draw the ${node.style} shape used by ${id}`);
    const key = `${Math.round(node.point?.x)},${Math.round(node.point?.y)}`;
    if ( positions.has(key) ) warnings.push(`talent tree: ${id} and ${positions.get(key)} are in the same place`);
    positions.set(key, id);
  }
}

/* -------------------------------------------- */
/*  Report                                      */
/* -------------------------------------------- */

function reportChanges(before, after) {
  const compare = (label, name, describe) => {
    const old = before[name];
    const now = after[name];
    if ( !old ) {
      console.log(`${label}: ${now.length} (couldn't read the site's current list to compare)`);
      return;
    }
    const oldById = new Map(old.map(e => [e.id, e]));
    const nowIds = new Set(now.map(e => e.id));
    console.log(`${label}: ${old.length} -> ${now.length}`);
    printList("Added", now.filter(e => !oldById.has(e.id)).map(e => e.name ?? e.id));
    printList("Removed", old.filter(e => !nowIds.has(e.id)).map(e => e.name ?? e.id));
    const changed = now.filter(e => oldById.has(e.id))
      .map(e => [e, describe(oldById.get(e.id), e)]).filter(([, changes]) => changes.length);
    printList("Changed", changed.map(([e, changes]) => `${e.name ?? e.id}: ${changes.join("; ")}`));
    if ( (old.length === now.length) && !changed.length && now.every(e => oldById.has(e.id)) ) console.log("  No changes");
  };
  const differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
  const oldRules = before.CRUCIBLE_RULES;
  const newRules = after.CRUCIBLE_RULES;
  const ids = components => components.map(c => c.id).join("+") || "none";

  compare("Talents", "TALENTS", (a, b) => [
    differs(a.name, b.name) && `renamed from ${a.name}`,
    differs(a.nodeIds, b.nodeIds) && `moved from ${a.nodeIds.join(", ") || "no node"} to ${b.nodeIds.join(", ") || "no node"}`,
    differs(a.training, b.training) && "training",
    differs([a.rune, a.gesture, a.inflection], [b.rune, b.gesture, b.inflection]) && "spellcraft",
    differs([a.description, a.actions], [b.description, b.actions]) && "text"
  ].filter(Boolean));
  compare("Tree nodes", "TREE_NODES", (a, b) => [
    differs([a.tier, a.type, a.abilities], [b.tier, b.type, b.abilities]) && "tier, type, or stats",
    differs([...a.connected].sort(), [...b.connected].sort()) && "connections",
    differs([...a.talentIds].sort(), [...b.talentIds].sort()) && "talents",
    differs([a.point, a.style, a.color, a.onTree], [b.point, b.style, b.color, b.onTree]) && "position or appearance"
  ].filter(Boolean));
  compare("Iconic spells", "SPELLS", (a, b) => [
    differs(a.name, b.name) && `renamed from ${a.name}`,
    ...["runes", "gestures", "inflections"].map(k => (ids(a[k]) !== ids(b[k])) && `${k} from ${ids(a[k])} to ${ids(b[k])}`),
    ["runes", "gestures", "inflections"].some(k => (ids(a[k]) === ids(b[k])) && differs(a[k], b[k])) && "labels or granting talents",
    differs([a.description, a.actions], [b.description, b.actions]) && "text"
  ].filter(Boolean));

  const talentNames = new Map([...(before.TALENTS ?? []), ...after.TALENTS].map(t => [t.id, t.name]));
  const getNames = talentIds => talentIds.map(id => talentNames.get(id) ?? id).join(", ") || "none";
  compare("Backgrounds", "BACKGROUNDS", (a, b) => [
    differs(a.name, b.name) && `renamed from ${a.name}`,
    differs(a.talentIds, b.talentIds) && `talents from ${getNames(a.talentIds)} to ${getNames(b.talentIds)}`
  ].filter(Boolean));

  console.log("Game rules");
  if ( !oldRules ) console.log("  Couldn't read the site's current rules to compare");
  else {
    const changed = Object.keys(newRules).filter(key => differs(oldRules[key], newRules[key]));
    for ( const key of changed ) {
      console.log(`  ${key} changed from ${JSON.stringify(oldRules[key])}`);
      console.log(`  ${" ".repeat(key.length)} to ${JSON.stringify(newRules[key])}`);
    }
    if ( !changed.length ) console.log("  No changes");
  }
}

/* -------------------------------------------- */
/*  Main                                        */
/* -------------------------------------------- */

async function main() {
  const required = [inCrucible("system.json"), inCrucible("_source", "talent"), inCrucible("_source", "spell"),
    inCrucible("_source", "background"),
    inCrucible("module", "const", "tree.mjs"), inSite("tools", "build-talent-data.mjs"),
    inSite("tools", "validate-builds.mjs"), inSite("tools", "build-page.mjs"), inSite("tools", "lib", "page.mjs"),
    inSite("tools", "web", "builds-data.js"), ...Object.values(DATA_FILES), SITE_PAGE];
  const missing = required.filter(file => !fs.existsSync(file));
  if ( missing.length ) throw new Error(`These files are missing:\n  ${missing.join("\n  ")}`);

  let loadYaml;
  try {
    ({load: loadYaml} = await import("js-yaml"));
  } catch {
    throw new Error("js-yaml isn't installed. Run npm install in the crucible-build-ideas folder.");
  }
  const {isUneditedPage} = await import(pathToFileURL(inSite("tools", "lib", "page.mjs")).href);

  console.log(`Crucible ${JSON.parse(read(inCrucible("system.json"))).version}, commit ${git("log", "-1", "--format=%h (%cs) %s") ?? "unknown"}`);
  const behind = git("rev-list", "--count", "HEAD..@{upstream}");
  if ( behind === null ) console.log("Couldn't compare this branch with its remote");
  else if ( Number(behind) ) console.log(`This copy is ${behind} commit(s) behind its remote, as of the last fetch`);
  const edited = git("status", "--porcelain", "--", "_source", "module", "lang");
  if ( edited ) console.log(`Includes uncommitted game changes:\n${edited}`);
  console.log("");

  // The page is built from tools/, so anything in index.html which didn't come from there would be lost
  const pageText = read(SITE_PAGE);
  if ( !isUneditedPage(pageText) && !options.force ) {
    const message = "The site's index.html has been edited since it was built. A refresh would overwrite those changes.";
    if ( !options.check ) throw new Error(`${message} Check them before using --force.`);
    warnings.push(`${message} A refresh will stop here until this is resolved.`);
  }
  const before = {};
  for ( const name of Object.keys(DATA_FILES) ) before[name] = parseData(pageText, name);

  const backups = new Map([...Object.values(DATA_FILES), SITE_PAGE].map(f => [f, fs.readFileSync(f)]));
  let keep = false;
  try {
    const generated = run("tools/build-talent-data.mjs");
    if ( !generated.ok ) throw new Error(`Couldn't generate the data:\n${generated.output}`);
    const after = {};
    for ( const [name, file] of Object.entries(DATA_FILES) ) {
      after[name] = parseData(read(file), name);
      if ( !after[name] ) throw new Error(`Couldn't read ${name} from ${file}`);
    }

    auditData(after, loadYaml);
    await auditTreeGraph(after.TREE_NODES, after.CRUCIBLE_RULES);
    checkCopiedCode();
    if ( errors.length ) {
      printList("Data errors", errors);
      printList("Warnings", warnings);
      throw new Error("The new data or talent tree doesn't match the game. The code in tools/ probably needs updating.");
    }

    reportChanges(before, after);
    const builds = run("tools/validate-builds.mjs");
    console.log(`\n${builds.output}`);
    if ( !builds.ok ) {
      // A failure without a results summary means that the checker itself broke
      const finished = /Example builds: \d+ of \d+/.test(builds.output);
      warnings.push(finished ? "Some builds are no longer legal" : "The build checker couldn't finish, so builds weren't checked");
    }

    if ( !options.check ) {
      const built = run("tools/build-page.mjs", "--force");
      if ( !built.ok ) throw new Error(`Couldn't build the page:\n${built.output}`);
      const newPage = read(SITE_PAGE);
      for ( const name of Object.keys(DATA_FILES) ) {
        if ( JSON.stringify(parseData(newPage, name)) !== JSON.stringify(after[name]) ) {
          throw new Error(`The built page doesn't contain the new ${name} data`);
        }
      }
      keep = true;
    }
  } finally {
    if ( !keep ) for ( const [file, contents] of backups ) fs.writeFileSync(file, contents);
  }

  console.log("");
  printList("Warnings", warnings);
  console.log(options.check ? "Check complete. No files were changed." : `Refreshed ${SITE_PAGE}`);
  process.exitCode = warnings.length ? 2 : 0;
}

try {
  await main();
} catch ( error ) {
  console.error(`\nERROR: ${error.message}\nNo files were changed.`);
  process.exitCode = 1;
}
