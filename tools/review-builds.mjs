/**
 * List what has changed in Crucible since the builds were last reviewed, and which builds it affects.
 *
 *   node tools/review-builds.mjs          Show the changes. This doesn't change any files.
 *   node tools/review-builds.mjs --done   Record that the builds have been reviewed for the current game files.
 *
 * tools/builds-reviewed.json records the Crucible commit used for the last review. The game files from that commit are
 * compared with the current ones, so this still works after the site's data has been refreshed. It compares the game's
 * own files because the site's data leaves out details that matter to builds, such as costs, ranges, tags, and code.
 */
import {spawnSync} from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {load as loadYaml} from "js-yaml";
import {CRUCIBLE_DIR, importGameModule, loadSourceDocuments, readGameFile} from "./lib/game.mjs";
import {getGameRules} from "./lib/game-rules.mjs";
import {loadTalents} from "./lib/load-talents.mjs";
import {buildPage, PAGE_FILE, WEB_DIR} from "./lib/page.mjs";
import {stripHtml} from "./lib/strip-html.mjs";
import {CrucibleBuildRules, CRUCIBLE_RULES, EXAMPLE_BUILDS, EXAMPLE_RULES, SIGNATURE_BUILDS, SIGNATURE_RULES, TALENTS,
  canAffordScores, getScores, nodeById, talentById, validate} from "./lib/build-checks.mjs";

const {isSignature, getRequirements} = CrucibleBuildRules;
const REVIEW_FILE = path.join(WEB_DIR, "..", "builds-reviewed.json");

// Changes to these files can change how a build works, even if no talent changes
const RULE_PATHS = ["module/const", "module/hooks", "module/models", "module/dice", "module/documents", "_source/rules",
  "_source/spell", "_source/equipment"];
const HOOK_FILES = ["talent", "action", "spellcraft"];

class ReviewError extends Error {}

/* -------------------------------------------- */
/*  Game files                                  */
/* -------------------------------------------- */

function git(...args) {
  const result = spawnSync("git", ["-C", CRUCIBLE_DIR, "-c", "core.quotePath=false", ...args],
    {encoding: "utf8", maxBuffer: 1 << 28});
  if ( result.status !== 0 ) throw new ReviewError(`git ${args[0]} failed in ${CRUCIBLE_DIR}:\n${result.stderr}`);
  return result.stdout.replace(/\r\n/g, "\n");
}

const getLines = text => text.split("\n").filter(Boolean);

/** Load every talent from an earlier commit. */
function loadOldTalents(commit) {
  const files = getLines(git("ls-tree", "-r", "--name-only", commit, "--", "_source/talent")).filter(f => f.endsWith(".yml"));
  const changed = new Set(getLines(git("diff", "--name-only", "--no-renames", commit, "--", "_source/talent")));
  const old = new Map();
  for ( const file of files ) {
    // Most files haven't changed, so only ask Git for the ones that have
    const text = changed.has(file) ? git("show", `${commit}:${file}`) : readGameFile(...file.split("/"));
    const doc = loadYaml(text);
    if ( doc?.type === "talent" ) old.set(doc._id, doc);
  }
  return old;
}

/** Split a hooks file into one block of code per id. */
function getHooks(text) {
  const hooks = new Map();
  for ( const block of text.split(/^(?=HOOKS[.[])/m).slice(1) ) {
    const id = block.match(/^HOOKS(?:\.(\w+)|\["(\w+)"\])/);
    if ( !id ) continue;
    const code = block.split(/^\/\*/m)[0];
    hooks.set(id[1] ?? id[2], code.replace(/\s+/g, " ").trim());
  }
  return hooks;
}

/* -------------------------------------------- */
/*  Comparison                                  */
/* -------------------------------------------- */

/** List every value in some data by its path. Actions are listed by id, so that reordering them doesn't matter. */
function flatten(value, prefix = "", out = new Map()) {
  if ( Array.isArray(value) && value.some(v => (v !== null) && (typeof v === "object")) ) {
    value.forEach((v, i) => flatten(v, `${prefix}[${v?.id ?? v?._id ?? i}]`, out));
  }
  else if ( Array.isArray(value) ) out.set(prefix, [...value].sort().join(", "));
  else if ( (value !== null) && (typeof value === "object") ) {
    for ( const [key, v] of Object.entries(value) ) {
      if ( key !== "img" ) flatten(v, prefix ? `${prefix}.${key}` : key, out);
    }
  }
  else out.set(prefix, prefix.endsWith("description") ? stripHtml(value ?? "") : String(value ?? ""));
  return out;
}

function getDifferences(oldDoc, newDoc) {
  const pick = doc => flatten({name: doc.name, ...doc.system, effects: doc.effects});
  const before = pick(oldDoc);
  const after = pick(newDoc);
  return [...new Set([...before.keys(), ...after.keys()])]
    .filter(key => (before.get(key) ?? "") !== (after.get(key) ?? ""))
    .map(key => `${key}: ${before.get(key) || "(none)"}  ->  ${after.get(key) || "(none)"}`);
}

/** Find talents whose own code changed, or the code for one of their actions or spell components. */
function getCodeChanges(commit, docs) {
  const changes = new Map();
  for ( const name of HOOK_FILES ) {
    const file = `module/hooks/${name}.mjs`;
    const before = getHooks(git("show", `${commit}:${file}`));
    const after = getHooks(readGameFile(...file.split("/")));
    if ( !after.size ) throw new ReviewError(`Couldn't read any hooks from ${file}. Update getHooks in tools/review-builds.mjs.`);
    for ( const [id, doc] of docs ) {
      const keys = {
        talent: [id],
        action: (doc.system.actions ?? []).map(a => a.id),
        spellcraft: [doc.system.spellcraft].filter(Boolean)
      }[name];
      for ( const key of keys ) {
        if ( before.get(key) === after.get(key) ) continue;
        if ( !changes.has(id) ) changes.set(id, []);
        changes.get(id).push(`code: HOOKS.${key} in ${file}`);
      }
    }
  }
  return changes;
}

async function getTreeChanges(commit) {
  const getNodes = rings => new Map(rings.flatMap(r => r.nodes.map(n => [n.id, {...n, tier: r.tier}])));
  const before = getNodes((await import(`data:text/javascript,${encodeURIComponent(git("show", `${commit}:module/const/tree.mjs`))}`)).default);
  const after = getNodes((await importGameModule("module", "const", "tree.mjs")).default);
  const describe = n => `tier ${n.tier} ${n.type}, ${(n.abilities ?? []).join("/")}, connected to ${[...(n.connected ?? [])].sort().join(", ")}`;
  const changes = [];
  for ( const [id, node] of after ) {
    if ( !before.has(id) ) changes.push(`New node ${id}: ${describe(node)}`);
    else if ( describe(before.get(id)) !== describe(node) ) changes.push(`${id}: ${describe(before.get(id))}  ->  ${describe(node)}`);
  }
  for ( const id of before.keys() ) if ( !after.has(id) ) changes.push(`Removed node ${id}`);
  return changes;
}

/* -------------------------------------------- */
/*  Report                                      */
/* -------------------------------------------- */

function printSection(title, lines, none = "None") {
  console.log(`\n## ${title}`);
  for ( const line of lines.length ? lines : [none] ) console.log(line);
}

/** The example builds that could take a talent in place of another, without raising their level. */
function getOpenings(talent) {
  return EXAMPLE_BUILDS.filter(build => {
    if ( build.talentIds.includes(talent.id) ) return false;
    const {talents, level} = validate(build, EXAMPLE_RULES);
    if ( !talents || (getRequirements(talent).level > level) ) return false;
    const nodes = new Set(talents.flatMap(t => t.nodeIds));
    if ( !talent.nodeIds.some(id => (nodeById.get(id)?.tier === 0) || nodeById.get(id)?.connected.some(c => nodes.has(c))) ) return false;
    return canAffordScores([{level, scores: getScores([...talents, talent])}]);
  }).map(b => b.name);
}

function describeTalent(talent) {
  const {level, scores} = getRequirements(talent);
  const nodes = talent.placements.map(p => `${p.id} ${p.type}`).join(", ") || "no node";
  const needs = [`level ${Math.max(level, 1)}`, ...Object.entries(scores).map(([a, s]) => `${a} ${s}`)].join(", ");
  return `${talent.name} [${talent.id}] (${nodes}; ${needs})${isSignature(talent) ? " SIGNATURE" : ""}`;
}

/** Make sure that the site's data matches the game before relying on it. */
async function checkData() {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if ( !same(loadTalents(), TALENTS) || !same(await getGameRules(), CRUCIBLE_RULES) ) {
    throw new ReviewError("The site's data doesn't match the game files. Run the refresh first.");
  }
}

async function review({version, commit, date}) {
  if ( spawnSync("git", ["-C", CRUCIBLE_DIR, "cat-file", "-e", `${commit}^{commit}`]).status !== 0 ) {
    throw new ReviewError(`The last reviewed commit, ${commit}, isn't in ${CRUCIBLE_DIR}. Run git fetch there. If it's a shallow `
      + "clone, use git fetch --unshallow.");
  }
  const now = JSON.parse(readGameFile("system.json")).version;
  console.log(`Last reviewed: Crucible ${version}, commit ${commit.slice(0, 8)}, on ${date}`);
  console.log(`Now:           Crucible ${now}, commit ${git("log", "-1", "--format=%h (%cs)").trim()}`);

  const oldTalents = loadOldTalents(commit);
  const docs = new Map(loadSourceDocuments("talent").filter(({doc}) => doc.type === "talent").map(({doc}) => [doc._id, doc]));
  const added = TALENTS.filter(t => !oldTalents.has(t.id));
  const removed = [...oldTalents.values()].filter(doc => !docs.has(doc._id));
  const code = getCodeChanges(commit, docs);
  const changed = new Map();
  for ( const [id, doc] of docs ) {
    if ( !oldTalents.has(id) ) continue;
    const differences = [...getDifferences(oldTalents.get(id), doc), ...(code.get(id) ?? [])];
    if ( differences.length ) changed.set(id, differences);
  }

  printSection("New talents", added.flatMap(t => [
    `- ${describeTalent(t)}`,
    `    ${[t.description, ...t.actions.map(a => `${a.name}: ${a.description}`)].join(" | ")}`,
    ...(isSignature(t) ? [] : [`    Builds with access to it: ${getOpenings(t).join(", ") || "none"}`])
  ]));
  printSection("Removed talents", removed.map(doc => `- ${doc.name} [${doc._id}]`));
  printSection("Changed talents", [...changed].flatMap(([id, differences]) =>
    [`- ${describeTalent(talentById.get(id))}`, ...differences.map(d => `    ${d}`)]));
  printSection("Changed tree nodes", (await getTreeChanges(commit)).map(c => `- ${c}`));

  // Builds
  const all = [...SIGNATURE_BUILDS.map(b => ["Signature", b, SIGNATURE_RULES]), ...EXAMPLE_BUILDS.map(b => ["Example", b, EXAMPLE_RULES])];
  const results = all.map(([kind, build, rules]) => ({label: `${kind} build: ${build.name}`, build, errors: validate(build, rules).errors}));
  printSection("Builds that are no longer legal", results.filter(r => r.errors.length).map(r => `- ${r.label}: ${r.errors.join("; ")}`));
  printSection("Builds that use changed talents", results.map(r => [r.label, r.build.talentIds.filter(id => changed.has(id))])
    .filter(([, ids]) => ids.length).map(([label, ids]) => `- ${label}: ${ids.map(id => talentById.get(id).name).join(", ")}`));

  const signatures = TALENTS.filter(isSignature);
  const without = builds => signatures.filter(s => !builds.some(b => b.talentIds.includes(s.id))).map(s => `- ${describeTalent(s)}`);
  printSection("Signatures without a signature build", without(SIGNATURE_BUILDS));
  printSection("Signatures not used in any example build", without(EXAMPLE_BUILDS));

  printSection("Commits that may have changed the rules", getLines(git("log", "--format=- %h %s", `${commit}..HEAD`, "--", ...RULE_PATHS)));
  const uncommitted = git("status", "--porcelain", "--", "_source", "module").trimEnd();
  if ( uncommitted ) printSection("Uncommitted game changes", [uncommitted]);
}

function finish() {
  const results = [...SIGNATURE_BUILDS.map(b => [b, SIGNATURE_RULES]), ...EXAMPLE_BUILDS.map(b => [b, EXAMPLE_RULES])];
  const bad = results.filter(([build, rules]) => validate(build, rules).errors.length).map(([b]) => b.name);
  if ( bad.length ) throw new ReviewError(`These builds aren't legal, so the review isn't finished: ${bad.join(", ")}`);
  if ( fs.readFileSync(PAGE_FILE, "utf8").replace(/\r\n/g, "\n") !== buildPage() ) {
    throw new ReviewError("index.html is out of date. Run npm run build first.");
  }
  if ( git("status", "--porcelain", "--", "_source", "module").trim() ) {
    throw new ReviewError("The crucible repo has uncommitted game changes, so there's no commit to record.");
  }
  const reviewed = {
    version: JSON.parse(readGameFile("system.json")).version,
    commit: git("rev-parse", "HEAD").trim(),
    date: new Date().toLocaleDateString("en-CA") // YYYY-MM-DD
  };
  fs.writeFileSync(REVIEW_FILE, `${JSON.stringify(reviewed, null, 2)}\n`);
  console.log(`Recorded that the builds were reviewed for Crucible ${reviewed.version}, commit ${reviewed.commit.slice(0, 8)}`);
}

try {
  const args = process.argv.slice(2);
  const unknown = args.filter(a => a !== "--done");
  if ( unknown.length ) throw new ReviewError(`Unknown option: ${unknown.join(", ")}`);
  await checkData();
  if ( args.includes("--done") ) finish();
  else await review(JSON.parse(fs.readFileSync(REVIEW_FILE, "utf8")));
} catch ( error ) {
  if ( !(error instanceof ReviewError) ) throw error;
  console.error(`ERROR: ${error.message}`);
  process.exitCode = 1;
}
