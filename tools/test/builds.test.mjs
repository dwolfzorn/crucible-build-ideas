/**
 * Test the build review and planner on a temporary copy of both repos. The copy of crucible has its own Git history,
 * so that the tests can simulate game updates.
 */
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {after, before, test} from "node:test";
import {fileURLToPath} from "node:url";
import {CRUCIBLE_DIR} from "../lib/game.mjs";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const {CRUCIBLE_DIR: ignored, ...env} = process.env;

let tempDir;
let commit;
const game = (...parts) => path.join(tempDir, "crucible", ...parts);
const site = (...parts) => path.join(tempDir, "site", ...parts);

function run(command, args, cwd) {
  const result = spawnSync(command, args, {cwd, encoding: "utf8", env});
  return {status: result.status, output: `${result.stdout}${result.stderr}`};
}
const tool = (name, ...args) => run(process.execPath, [site("tools", `${name}.mjs`), ...args], site());

function git(...args) {
  const result = run("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false",
    "-c", "core.autocrlf=false", "-c", "core.safecrlf=false", ...args], game());
  assert.equal(result.status, 0, result.output);
  return result.output.trim();
}

function edit(file, from, to) {
  const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  assert.ok(text.includes(from), `${path.basename(file)} doesn't contain: ${from}`);
  fs.writeFileSync(file, text.replace(from, () => to));
}

const talentFile = id => game("_source", "talent", fs.readdirSync(game("_source", "talent")).find(f => f.endsWith(`_${id}.yml`)));
const readReviewed = () => JSON.parse(fs.readFileSync(site("tools", "builds-reviewed.json"), "utf8"));

/** Get one section of the review. */
function getSection(output, title) {
  const section = output.split("\n## ").find(s => s.startsWith(`${title}\n`));
  assert.ok(section, `There's no "${title}" section in:\n${output}`);
  return section;
}

function refreshData() {
  for ( const args of [["build-talent-data"], ["build-page", "--force"]] ) {
    const result = tool(...args);
    assert.equal(result.status, 0, result.output);
  }
}

// The tests run in order, and each continues from the one before
before(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "crucible-builds-test-"));
  for ( const item of ["_source/talent", "_source/spell", "_source/summons", "_source/background", "module", "lang", "system.json", "package.json"] ) {
    fs.cpSync(path.join(CRUCIBLE_DIR, item), game(item), {recursive: true});
  }
  for ( const item of ["tools", "index.html", "package.json", "node_modules/js-yaml", "node_modules/argparse", "node_modules/commander"] ) {
    fs.cpSync(path.join(SITE_DIR, item), site(item), {recursive: true});
  }
  // Use one legal build of each kind, so that these tests don't depend on the real builds
  fs.writeFileSync(site("tools", "web", "builds-data.js"), `
    window.SIGNATURE_BUILDS = [{name: "Test Dervish", summary: "", talentIds:
      ["dualWield0000000", "flurry0000000000", "counterevade0000", "artfulparry00000", "dervish000000000"]}];
    window.EXAMPLE_BUILDS = [];`);
  git("init", "-q");
  git("add", "-A");
  git("commit", "-q", "-m", "Before");
  commit = git("rev-parse", "HEAD");
  fs.writeFileSync(site("tools", "builds-reviewed.json"), JSON.stringify({version: "0.0.1", commit, date: "2026-01-01"}));
  refreshData();
});

after(() => fs.rmSync(tempDir, {recursive: true, force: true, maxRetries: 10, retryDelay: 200}));

test("nothing is listed if the game hasn't changed", () => {
  const {status, output} = tool("review-builds");
  assert.equal(status, 0, output);
  for ( const title of ["New talents", "Removed talents", "Changed talents", "Changed tree nodes", "Builds that are no longer legal"] ) {
    assert.match(getSection(output, title), /\nNone\n/);
  }
});

test("the review stops if the data hasn't been refreshed", () => {
  const added = game("_source", "talent", "Brand_New_newTalent0000000.yml");
  fs.copyFileSync(talentFile("snakeblood000000"), added);
  edit(added, "name: Snakeblood", "name: Brand New");
  edit(added, "_id: snakeblood000000", "_id: newTalent0000000");
  edit(talentFile("flurry0000000000"), "action: ", "action: 1"); // Not in the site's data
  edit(game("module", "hooks", "action.mjs"), "HOOKS.counterEvade = {", "HOOKS.counterEvade = {\n  extra: 1,");
  edit(game("module", "const", "tree.mjs"), 'connected: ["dex0b", "dex1a"]', 'connected: ["dex0b"]');
  fs.rmSync(talentFile("chokehold0000000"));
  const {status, output} = tool("review-builds");
  assert.equal(status, 1, output);
  assert.match(output, /doesn't match the game files/);
});

test("the review lists game changes and the builds they affect", () => {
  refreshData();
  const {status, output} = tool("review-builds");
  assert.equal(status, 0, output);
  assert.match(getSection(output, "New talents"), /Brand New \[newTalent0000000\]/);
  assert.match(getSection(output, "Removed talents"), /Chokehold/);
  const changed = getSection(output, "Changed talents");
  assert.match(changed, /Flurry[^\n]*\n +actions\[flurry\]\.cost\.action: /);
  assert.match(changed, /code: HOOKS\.counterEvade in module\/hooks\/action\.mjs/);
  assert.match(getSection(output, "Changed tree nodes"), /dex1b: /);
  assert.match(getSection(output, "Builds that use changed talents"), /Test Dervish: Flurry, Counter Evade/);
  assert.match(getSection(output, "Signatures without a signature build"), /Acrobat/);
});

test("a review can't be recorded with uncommitted game changes", () => {
  const {status, output} = tool("review-builds", "--done");
  assert.equal(status, 1, output);
  assert.match(output, /uncommitted game changes/);
  assert.equal(readReviewed().commit, commit);
});

test("a review can't be recorded if a build isn't legal or the page is out of date", () => {
  git("add", "-A");
  git("commit", "-q", "-m", "After");
  const builds = site("tools", "web", "builds-data.js");
  edit(builds, '"flurry0000000000", ', "");
  edit(builds, '"counterevade0000", ', "");
  edit(builds, '"dualWield0000000", ', "");
  assert.match(tool("review-builds", "--done").output, /aren't legal.*Test Dervish/);
  edit(builds, '["artfulparry00000"', '["dualWield0000000", "flurry0000000000", "counterevade0000", "artfulparry00000"');
  edit(builds, 'summary: ""', 'summary: "Changed"');
  assert.match(tool("review-builds", "--done").output, /index\.html is out of date/);
  assert.equal(readReviewed().commit, commit);
});

test("recording a review starts the next one from the current commit", () => {
  refreshData();
  const {status, output} = tool("review-builds", "--done");
  assert.equal(status, 0, output);
  assert.equal(readReviewed().commit, git("rev-parse", "HEAD"));
  assert.match(getSection(tool("review-builds").output, "Changed talents"), /\nNone\n/);
});

test("the review explains a commit that isn't in the crucible repo", () => {
  const file = site("tools", "builds-reviewed.json");
  const saved = fs.readFileSync(file);
  fs.writeFileSync(file, JSON.stringify({version: "0.0.1", commit: "0".repeat(40), date: "2026-01-01"}));
  const {status, output} = tool("review-builds");
  fs.writeFileSync(file, saved);
  assert.equal(status, 1, output);
  assert.match(output, /isn't in .*git fetch/);
});

test("the planner accepts names and ids, and lists what to take next", () => {
  const {status, output} = tool("plan-build", "Dual Wield", "flurry0000000000", "--level", "2", "--next");
  assert.equal(status, 0, output);
  assert.match(output, /Level 2: 2 of 6 talent points used/);
  assert.match(output, /Every talent can be reached/);
  assert.match(output, /Could take next \(\d+\)/);
});

test("the planner explains a talent that can't be reached", () => {
  const {status, output} = tool("plan-build", "--build", "Test Dervish", "--remove", "Artful Parry", "--remove", "Counter Evade");
  assert.match(output, /: 3 of /);
  assert.equal(status, 1, output);
  assert.match(output, /Can't be reached \(1\):\n +Dervish/);
  assert.match(output, /connects to /);
});

test("the planner can swap one talent for another", () => {
  const {output} = tool("plan-build", "--build", "Test Dervish", "--remove", "Artful Parry", "Weak Points");
  assert.match(output, /: 5 of /);
  assert.match(output, /Ids: .*"weakpoints000000"/);
  assert.doesNotMatch(output, /Ids: .*"artfulparry00000"/);
});

test("the planner rejects unknown talents", () => {
  const {status, output} = tool("plan-build", "Not a Talent");
  assert.equal(status, 1, output);
  assert.match(output, /"Not a Talent" isn't a talent/);
});
