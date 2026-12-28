/**
 * Test the refresh and page check scripts by simulating game updates, mistakes, and failures.
 * Run these with npm test. They need a local crucible repo, and Chrome or Edge for the page checks.
 *
 * Each test uses its own temporary copy of the files it needs, so the real repos are never changed.
 */
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {after, before, test} from "node:test";
import {fileURLToPath} from "node:url";
import {CRUCIBLE_DIR} from "../lib/game.mjs";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPTS = path.join(".claude", "skills", "refresh-crucible-data", "scripts");

/* -------------------------------------------- */
/*  Helpers                                     */
/* -------------------------------------------- */

// The scripts should use the copy of crucible next to the copy of the site, even if CRUCIBLE_DIR is set
const {CRUCIBLE_DIR: ignored, ...env} = process.env;

let tempDir;
let baseDir;

before(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "crucible-refresh-test-"));
  baseDir = path.join(tempDir, "base");
  const copy = (from, to) => fs.cpSync(from, path.join(baseDir, to), {recursive: true});
  for ( const item of ["_source/talent", "_source/spell", "_source/summons", "_source/background", "module", "lang", "system.json", "package.json"] ) {
    copy(path.join(CRUCIBLE_DIR, item), path.join("crucible", item));
  }
  for ( const item of ["tools", SCRIPTS, "index.html", "package.json", "node_modules/js-yaml", "node_modules/argparse"] ) {
    copy(path.join(SITE_DIR, item), path.join("site", item));
  }

  // Start from a page that matches tools/, even if the real page hasn't been rebuilt yet
  const built = spawnSync(process.execPath, [path.join(baseDir, "site", "tools", "build-page.mjs"), "--force"],
    {encoding: "utf8", env});
  assert.equal(built.status, 0, built.stderr);
});

after(() => fs.rmSync(tempDir, {recursive: true, force: true, maxRetries: 10, retryDelay: 200}));

/** Replace text in a file. This fails if the text isn't there, so a test can't pass by changing nothing. */
function edit(file, from, to) {
  const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  assert.ok(text.includes(from), `${path.basename(file)} doesn't contain: ${from}`);
  fs.writeFileSync(file, text.replace(from, () => to));
}

/** Get helpers for the files in one test's copy of the repos. */
function getFiles(dir) {
  const findSource = folder => prefix => {
    const source = path.join(dir, "crucible", "_source", folder);
    const name = fs.readdirSync(source).find(file => file.startsWith(`${prefix}_`));
    assert.ok(name, `There's no source file for ${prefix}`);
    return path.join(source, name);
  };
  return {
    game: (...parts) => path.join(dir, "crucible", ...parts),
    site: (...parts) => path.join(dir, "site", ...parts),
    talent: findSource("talent"),
    spell: findSource("spell"),
    background: findSource("background")
  };
}

/** Fingerprint every file that a refresh can change. */
function getFingerprint(dir) {
  const hash = createHash("sha256");
  const web = path.join(dir, "site", "tools", "web");
  const files = fs.readdirSync(web).sort().map(name => path.join(web, name));
  for ( const file of [...files, path.join(dir, "site", "index.html")] ) {
    hash.update(`${path.basename(file)}\n`).update(fs.readFileSync(file));
  }
  return hash.digest("hex");
}

/**
 * Change a copy of the repos, refresh it, and check the results.
 * @param {string} name
 * @param {object} scenario
 * @param {(files: object) => void} [scenario.change]   The changes to make first
 * @param {string[]} [scenario.args]                    Options for refresh.mjs
 * @param {number} scenario.exit                        The expected exit code
 * @param {boolean} scenario.updates                    Should the site's files change?
 * @param {string[]} [scenario.output]                  Text that the output must include
 * @param {{exit: number, output: string[]}} [scenario.page]  What check-page.mjs should find afterward
 */
function scenario(name, {change, args = [], exit, updates, output = [], page}) {
  test(name, () => {
    const dir = fs.mkdtempSync(path.join(tempDir, "run-"));
    fs.cpSync(baseDir, dir, {recursive: true});
    change?.(getFiles(dir));

    const run = (script, ...scriptArgs) => {
      const result = spawnSync(process.execPath, [path.join(dir, "site", SCRIPTS, script), ...scriptArgs],
        {encoding: "utf8", env});
      return {status: result.status, output: result.stdout + result.stderr};
    };
    const check = (result, expected) => {
      assert.equal(result.status, expected.exit, result.output);
      for ( const text of expected.output ) assert.ok(result.output.includes(text), `Expected "${text}" in:\n${result.output}`);
    };

    // The scripts find this copy of crucible by themselves, because it's next to the copy of the site
    const before = getFingerprint(dir);
    check(run("refresh.mjs", ...args), {exit, output});
    assert.equal(getFingerprint(dir) !== before, updates, updates ? "No files changed" : "Files changed");
    if ( page ) check(run("check-page.mjs", "--screenshot", path.join(dir, "tree.png")), page);
    fs.rmSync(dir, {recursive: true, force: true, maxRetries: 10, retryDelay: 200});
  });
}

/* -------------------------------------------- */
/*  Game updates                                */
/* -------------------------------------------- */

const addTreeNode = ({game}) => edit(game("module", "const", "tree.mjs"), '  {id: "tou4a", abilities',
  '  {id: "dex4e", abilities: ["dexterity"], type: "melee", connected: ["dex3b", "dex4d"]},\n  {id: "tou4a", abilities');

scenario("nothing changes when the site is current", {
  exit: 0, updates: false, output: ["Refreshed"]
});

scenario("--check reports changes without saving them", {
  args: ["--check"],
  change: ({game, talent}) => {
    const copy = game("_source", "talent", "Brand_New_Talent_newTalent0000000.yml");
    fs.copyFileSync(talent("Snakeblood"), copy);
    edit(copy, "name: Snakeblood", "name: Brand New Talent");
    edit(copy, "_id: snakeblood000000", "_id: newTalent0000000");
    edit(talent("Snakeblood"), "- tou3b", "- tou3a");
    fs.rmSync(talent("Chokehold"));
  },
  exit: 2, updates: false,
  output: ["Added (1)", "Brand New Talent", "Removed (1)", "Snakeblood: moved from tou3b to tou3a", "No files were changed"]
});

scenario("removing a talent updates the site and lists the builds that used it", {
  change: ({talent}) => fs.rmSync(talent("Chokehold")),
  exit: 2, updates: true,
  output: ["Talents: 319 -> 318", "Some builds are no longer legal", "Bloodfang Reaver", "Refreshed"]
});

scenario("removing an iconic spell updates the spell list", {
  change: ({spell}) => fs.rmSync(spell("Invisibility")),
  exit: 0, updates: true,
  output: ["Iconic spells: 14 -> 13", "Invisibility"]
});

scenario("changing a background's talents updates the site", {
  change: ({background}) => edit(background("Acolyte"), "Item.refocus000000000", "Item.grapple000000000"),
  exit: 0, updates: true,
  output: ["Acolyte: talents from Refocus, ", " to Grapple, "],
  page: {exit: 0, output: ["The page passed every check."]}
});

scenario("rearranging the tree redraws it", {
  change: files => {
    addTreeNode(files);
    edit(files.game("module", "const", "tree.mjs"), "angleOffset: 12, angleDelta: 12,", "angleOffset: 10, angleDelta: 10,");
  },
  exit: 2, updates: true,
  output: ["Tree nodes: 127 -> 128", "dex4e", "position or appearance"],
  page: {exit: 0, output: ["Talent search tree: 110 nodes and 242 connections", "The page passed every check."]}
});

scenario("removing a connection redraws the tree", {
  change: ({game}) => edit(game("module", "const", "tree.mjs"), 'connected: ["dex0b", "dex1a"]', 'connected: ["dex0b"]'),
  exit: 2, updates: true,
  output: ["dex1b: connections"],
  page: {exit: 0, output: ["109 nodes and 239 connections"]}
});

scenario("overlapping nodes cause a warning if the game has them too", {
  change: addTreeNode,
  exit: 2, updates: true,
  output: ["dextou4 and dex4e are in the same place", "Refreshed"]
});

scenario("changing a tier's requirements updates the rules and rechecks the builds", {
  change: ({game}) => edit(game("module", "const", "talents.mjs"), "3: {level: 3, ability: 5}", "3: {level: 4, ability: 6}"),
  exit: 2, updates: true,
  output: ["nodeTiers changed", "Some builds are no longer legal"]
});

scenario("changing the signature limit updates the rules and rechecks the builds", {
  change: ({game}) => edit(game("module", "const", "talents.mjs"), "SIGNATURE_LEVEL_INTERVAL = 3;", "SIGNATURE_LEVEL_INTERVAL = 5;"),
  exit: 2, updates: true,
  output: ["signatures changed", '"levelInterval":5', "Some builds are no longer legal"]
});

scenario("changing a stat's color updates the tree and legend", {
  change: ({game}) => edit(game("module", "const", "attributes.mjs"), "#56eb09", "#00ff00"),
  exit: 0, updates: true,
  output: ["abilityColors changed"],
  page: {exit: 0, output: ["The page passed every check."]}
});

scenario("changing the game's code for talent requirements causes a warning", {
  change: ({game}) => edit(game("module", "const", "talent-node.mjs"),
    'const discount = (this.abilities.size > 1) && (this.type !== "signature") ? 1 : 0;', "const discount = 0;"),
  exit: 2, updates: false,
  output: ["code for talent requirements has changed"]
});

/* -------------------------------------------- */
/*  Changes that tools/ can't handle            */
/* -------------------------------------------- */

scenario("changing the game's layout code stops the refresh", {
  change: ({game}) => edit(game("module", "const", "talent-node.mjs"), "const w = 1;", "const w = 1.2;"),
  exit: 1, updates: false,
  output: ["layout code has changed", "No files were changed"]
});

scenario("reformatting the game's layout code doesn't stop the refresh", {
  change: ({game}) => edit(game("module", "const", "talent-node.mjs"), "const w = 1;", "const   w =   1;"),
  exit: 0, updates: false
});

scenario("a rule that can't be read stops the refresh", {
  change: ({game}) => edit(game("module", "models", "actor-hero.mjs"), "talent: {total: 3 +", "talent: {total: BASE_POINTS +"),
  exit: 1, updates: false,
  output: ["Couldn't find the talent points in module/models/actor-hero.mjs", "No files were changed"]
});

scenario("a node shape that the page can't draw stops the refresh", {
  change: ({game}) => edit(game("module", "const", "talents.mjs"),
    'signature: {label: "TALENT.NODES.Signature", style: "largeHex"', 'signature: {label: "TALENT.NODES.Signature", style: "star"'),
  exit: 1, updates: false,
  output: ["tree-view.js can't draw the star shape used by sig3.dexterity", "No files were changed"]
});

scenario("renaming a field in the game stops the refresh", {
  change: ({game}) => {
    const folder = game("_source", "talent");
    for ( const name of fs.readdirSync(folder).filter(n => n.endsWith(".yml")) ) {
      const file = path.join(folder, name);
      fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/^ {2}training: /m, "  proficiency: "));
    }
  },
  exit: 1, updates: false,
  output: ["no longer used by any source file: training"]
});

scenario("a loader that drops background talents stops the refresh", {
  change: ({site}) => edit(site("tools", "lib", "load-backgrounds.mjs"), "doc.system?.talents", "doc.system?.grants"),
  exit: 1, updates: false,
  output: ["Acolyte has the wrong talents", "No files were changed"]
});

scenario("a loader that drops data stops the refresh", {
  change: ({site}) => edit(site("tools", "lib", "load-talents.mjs"), "doc.system?.spellcraft", "doc.system?.magic"),
  exit: 1, updates: false,
  output: ["wrong rune, gesture, or inflection"]
});

/* -------------------------------------------- */
/*  Failures and edited pages                   */
/* -------------------------------------------- */

scenario("a source file that can't be read stops the refresh", {
  change: ({talent}) => fs.appendFileSync(talent("Snakeblood"), "\n: : [bad"),
  exit: 1, updates: false,
  output: ["Couldn't generate the data", "No files were changed"]
});

scenario("files are restored if the page can't be built", {
  change: ({site, talent}) => {
    fs.rmSync(talent("Chokehold"));
    fs.writeFileSync(site("tools", "build-page.mjs"), 'throw new Error("This build fails");');
  },
  exit: 1, updates: false,
  output: ["Couldn't build the page", "No files were changed"]
});

const editPage = ({site}) => edit(site("index.html"), "<title>", "<title>Edited ");

scenario("a page that was edited by hand isn't overwritten", {
  change: editPage,
  exit: 1, updates: false,
  output: ["has been edited since it was built"]
});

scenario("--check still works if the page was edited by hand", {
  args: ["--check"],
  change: editPage,
  exit: 2, updates: false,
  output: ["A refresh will stop here", "Iconic spells: 14 -> 14"]
});

scenario("--force overwrites a page that was edited by hand", {
  args: ["--force"],
  change: editPage,
  exit: 0, updates: true,
  output: ["Refreshed"]
});

scenario("different line endings don't count as an edit", {
  args: ["--check"],
  change: ({site}) => fs.writeFileSync(site("index.html"),
    fs.readFileSync(site("index.html"), "utf8").replace(/\r?\n/g, "\r\n")),
  exit: 0, updates: false
});

scenario("the page check finds nodes drawn in the wrong place", {
  change: ({site}) => edit(site("tools", "web", "tree-view.js"), "x: n.point.x - size,", "x: n.point.x - size + 40,"),
  exit: 0, updates: true,
  page: {exit: 1, output: ["is in the wrong place"]}
});

scenario("the page check finds tools that lose their place", {
  change: ({site}) => edit(site("tools", "web", "main.js"), "if ( containers.has(tool.id) ) return;",
    'panel.innerHTML = "";'),
  exit: 0, updates: true,
  page: {exit: 1, output: ["Switching tools: the selected build was lost"]}
});

/* -------------------------------------------- */
/*  Build checker                               */
/* -------------------------------------------- */

scenario("a build with a talent it can't reach is reported", {
  args: ["--check"],
  change: ({site}) => edit(site("tools", "web", "builds-data.js"), '"hide000000000000"', '"chokehold0000000"'),
  exit: 2, updates: false,
  output: ["Example builds: 23 of 24 builds are legal", "Nightshade: not reachable by level 7", "Chokehold"]
});
