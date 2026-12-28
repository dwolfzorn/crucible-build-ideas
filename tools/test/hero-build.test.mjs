/**
 * Test the rules, saving, and sharing for a person's own build, without a browser. These use the site's current data.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {test} from "node:test";
import {WEB_DIR} from "../lib/page.mjs";

const SCRIPTS = ["rules-data.js", "talents-data.js", "tree-data.js", "backgrounds-data.js", "builds-data.js", "build-rules.js", "hero-build.js"];
const KEY = "crucible-build";

/** Load the page's scripts as if the page had just been opened. */
function openPage({hash = "", storage = {}, blockStorage = false} = {}) {
  const location = {hash, pathname: "/index.html", search: "", get href() { return `https://example.com/index.html${this.hash}`; }};
  const window = {
    location,
    history: {replaceState: (state, title, url) => { location.hash = url.includes("#") ? url.slice(url.indexOf("#")) : ""; }},
    localStorage: {
      getItem(key) { if ( blockStorage ) throw new Error("Blocked"); return storage[key] ?? null; },
      setItem(key, value) { if ( blockStorage ) throw new Error("Blocked"); storage[key] = value; }
    }
  };
  for ( const name of SCRIPTS ) new Function("window", fs.readFileSync(path.join(WEB_DIR, name), "utf8"))(window);
  return {window, storage, ...window.CrucibleHeroBuild};
}

const {window: {TALENTS, BACKGROUNDS, EXAMPLE_BUILDS, CRUCIBLE_RULES, CrucibleBuildRules}, talentById, nodeById} = openPage();
const {canAffordScores, planOrder, getTalentPoints} = CrucibleBuildRules;
const firstRing = TALENTS.filter(t => t.placements.some(p => p.tier === 0)).map(t => t.id);
const [background] = BACKGROUNDS;

test("a build is saved, and opened again with the page", () => {
  const {ownBuild, storage} = openPage();
  ownBuild.update({level: 4, background: background.id});
  ownBuild.add(firstRing.slice(0, 2));
  const again = openPage({storage});
  assert.deepEqual(again.ownBuild.state, {level: 4, background: background.id, talentIds: firstRing.slice(0, 2)});
  assert.equal(again.sharing.isShared, false);
});

test("opening a link doesn't change the saved build, even after editing", () => {
  const mine = openPage();
  mine.ownBuild.add([firstRing[0]]);
  const saved = mine.storage[KEY];
  const link = openPage();
  link.ownBuild.update({level: 2, talentIds: [firstRing[1]]});
  const hash = new URL(link.sharing.getLink()).hash;

  const page = openPage({hash, storage: mine.storage});
  assert.equal(page.sharing.isShared, true);
  assert.deepEqual(page.ownBuild.state.talentIds, [firstRing[1]]);
  page.ownBuild.toggle(firstRing[2]);
  assert.equal(page.storage[KEY], saved);
  // The edits are in the address, so they're still there after a refresh
  assert.deepEqual(openPage({hash: page.window.location.hash}).ownBuild.state, page.ownBuild.state);

  page.sharing.closeShared();
  assert.equal(page.window.location.hash, "");
  assert.deepEqual(page.ownBuild.state.talentIds, [firstRing[0]]);
});

test("a shared build can replace the saved one", () => {
  const storage = {[KEY]: `talents=${firstRing[0]}`};
  const page = openPage({hash: `#talents=${firstRing[1]}`, storage});
  assert.equal(page.sharing.hasSavedBuild(), true);
  page.sharing.keepShared();
  assert.equal(page.sharing.isShared, false);
  assert.equal(page.window.location.hash, "");
  assert.deepEqual(openPage({storage}).ownBuild.state.talentIds, [firstRing[1]]);
});

test("a link can't add anything that isn't in the game", () => {
  const {ownBuild, sharing} = openPage({hash: `#level=999&background=nope&talents=${firstRing[0]}.<img>.${firstRing[0]}.gone`});
  assert.deepEqual(ownBuild.state, {level: 18, background: null, talentIds: [firstRing[0]]});
  assert.equal(sharing.missing, 3);
  assert.equal(openPage({hash: "#something-else"}).sharing.isShared, false);
});

test("the page works if the browser blocks storage", () => {
  const {ownBuild, sharing} = openPage({blockStorage: true});
  ownBuild.add([firstRing[0]]);
  assert.equal(ownBuild.plan.bought.length, 1);
  assert.equal(sharing.hasSavedBuild(), false);
});

test("the level for a set of scores matches the build checker", () => {
  const {abilities} = CRUCIBLE_RULES;
  // Fixed pseudorandom scores, so that a failure can be repeated
  let seed = 7;
  const random = n => (seed = ((seed * 1103515245) + 12345) % 2147483648) % n;
  for ( let i = 0; i < 40; i++ ) {
    const scores = Object.fromEntries(abilities.map(a => [a, 1 + random(7)]));
    const level = CrucibleBuildRules.getScoreLevel(scores);
    assert.ok(canAffordScores([{level, scores}]), `Not affordable at ${level}: ${JSON.stringify(scores)}`);
    if ( level > 1 ) assert.ok(!canAffordScores([{level: level - 1, scores}]), `Affordable before ${level}: ${JSON.stringify(scores)}`);
  }
});

test("a talent is locked if no hero could have the stats for it", () => {
  const {ownBuild} = openPage();
  // One talent from the highest tier in every stat needs far more than a level 1 hero can have
  const highest = CRUCIBLE_RULES.abilities.map(a => TALENTS.filter(t => t.placements.some(p => p.abilities.includes(a)))
    .sort((x, y) => y.placements[0].tier - x.placements[0].tier)[0].id);
  ownBuild.update({level: 1, talentIds: highest.slice(1)});
  assert.ok(ownBuild.plan.scoreLevel > 1);
  assert.match(ownBuild.getLockReasons(talentById.get(highest[0])).join(" "), /stats for this and your other talents/);
});

test("undoing puts back the open build, the saved build, and the address", () => {
  const storage = {[KEY]: `talents=${firstRing[0]}`};
  const page = openPage({hash: `#talents=${firstRing[1]}`, storage});
  for ( const change of [() => page.sharing.keepShared(), () => page.sharing.replace({level: 3, background: null, talentIds: [firstRing[2]]})] ) {
    const undo = page.sharing.snapshot();
    change();
    assert.equal(page.sharing.isShared, false);
    assert.doesNotMatch(storage[KEY], new RegExp(firstRing[0]));
    undo();
    assert.equal(page.sharing.isShared, true);
    assert.deepEqual(page.ownBuild.state.talentIds, [firstRing[1]]);
    assert.equal(page.window.location.hash, `#talents=${firstRing[1]}`);
    assert.match(storage[KEY], new RegExp(firstRing[0]));
  }
});

test("the order by level never spends more points than a hero has", () => {
  for ( const build of EXAMPLE_BUILDS ) {
    const talents = build.talentIds.map(id => talentById.get(id));
    const {levels, stuck} = planOrder(talents, 9, nodeById);
    assert.deepEqual(stuck, [], build.name);
    let count = 0;
    for ( const {level, talents: taken} of levels ) {
      count += taken.length;
      assert.ok(count <= getTalentPoints(level), `${build.name} at level ${level}`);
    }
    assert.equal(count, talents.length);
  }
});

test("a background can connect talents that nothing else does", () => {
  const granted = background.talentIds.map(id => talentById.get(id));
  const nodes = new Set(granted.flatMap(t => t.nodeIds));
  const next = TALENTS.find(t => t.nodeIds.every(id => (nodeById.get(id).tier === 1) && nodeById.get(id).connected.some(c => nodes.has(c))));
  assert.deepEqual(planOrder([next], 3, nodeById).stuck, [next]);
  assert.deepEqual(planOrder([next], 3, nodeById, granted).stuck, []);
});
