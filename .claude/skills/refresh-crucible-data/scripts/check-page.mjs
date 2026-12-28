#!/usr/bin/env node
/**
 * Open the built page in headless Chrome or Edge. Check that each talent tree is drawn from the page's
 * data, that both searches show every entry, that a hero's level, background, and connections limit which
 * talents can be added, that builds can be shared and changed from either tool, and that switching tools doesn't lose
 * a build or search.
 * Check that the page also fits and works on a phone, then save a screenshot of the talent tree.
 *
 *   node check-page.mjs [--page <index.html>] [--screenshot <file.png>]
 *
 * The page itself isn't changed. Exit codes: 0 = passed, 1 = failed or couldn't run.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath, pathToFileURL} from "node:url";

// This file is in <site>/.claude/skills/refresh-crucible-data/scripts
const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");

const options = {
  page: path.join(SITE_DIR, "index.html"),
  screenshot: path.join(os.tmpdir(), "crucible-talent-tree.png")
};
const args = process.argv.slice(2);
while ( args.length ) {
  const arg = args.shift();
  if ( ["--page", "--screenshot"].includes(arg) && args[0] ) options[arg.slice(2)] = path.resolve(args.shift());
  else {
    console.error(`Unknown or incomplete option: ${arg}`);
    process.exit(1);
  }
}

const browser = [
  ...[process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean).flatMap(dir => [
    path.join(dir, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(dir, "Microsoft", "Edge", "Application", "msedge.exe")
  ]),
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"
].find(file => fs.existsSync(file));
if ( !browser ) {
  console.error("Couldn't find Chrome or Edge, so the page wasn't checked.");
  process.exit(1);
}
if ( !fs.existsSync(options.page) ) {
  console.error(`Couldn't find ${options.page}`);
  process.exit(1);
}

/** Runs inside the page, so it can't use anything defined outside this function. */
function checkPage() {
  const failures = [];
  const results = [];
  const openTool = label => {
    const item = [...document.querySelectorAll("#tool-nav li")].find(li => li.textContent === label);
    if ( !item ) throw new Error(`There's no ${label} tab`);
    item.click();
  };

  /** Find a build that a hero can still reach, because a game update can break some of them before they're repaired. */
  function findLegalBuild(builds) {
    const {talentById, nodeById} = window.CrucibleHeroBuild;
    const {MAX_LEVEL, planOrder} = window.CrucibleBuildRules;
    const index = builds.findIndex(b => b.talentIds.every(id => talentById.has(id))
      && !planOrder(b.talentIds.map(id => talentById.get(id)), MAX_LEVEL, nodeById).stuck.length);
    if ( index < 0 ) throw new Error("None of the builds can be reached");
    return {index, build: builds[index]};
  }

  function checkTree(label, svg) {
    const nodes = window.TREE_NODES.filter(n => n.onTree);
    const byId = new Map(nodes.map(n => [n.id, n]));
    const near = (a, b) => Math.abs(a - b) < 0.01;
    const shapes = new Map([...svg.querySelectorAll(".tte-node")].map(el => [el.dataset.nodeId, el]));
    if ( shapes.size !== nodes.length ) failures.push(`${label}: ${shapes.size} of ${nodes.length} nodes are drawn`);
    for ( const node of nodes ) {
      const el = shapes.get(node.id);
      if ( !el ) {
        failures.push(`${label}: ${node.id} isn't drawn`);
        continue;
      }
      const box = el.getBBox();
      const centered = near(box.x + (box.width / 2), node.point.x) && near(box.y + (box.height / 2), node.point.y);
      if ( !centered ) failures.push(`${label}: ${node.id} is in the wrong place`);
      if ( el.getAttribute("fill") !== node.color ) failures.push(`${label}: ${node.id} is the wrong color`);
      if ( !el.classList.contains(`tte-node--${node.style}`) ) failures.push(`${label}: ${node.id} is the wrong shape`);
    }

    const round = n => Math.round(n * 100) / 100;
    const getKey = (x1, y1, x2, y2) => [[x1, y1], [x2, y2]].map(p => p.map(n => round(Number(n))).join(",")).sort().join(" ");
    const expected = new Set(nodes.flatMap(n => n.connected.filter(id => byId.has(id)).map(id => {
      const other = byId.get(id);
      return getKey(n.point.x, n.point.y, other.point.x, other.point.y);
    })));
    const lines = new Set([...svg.querySelectorAll(".tte-edge")]
      .map(el => getKey(...["x1", "y1", "x2", "y2"].map(name => el.getAttribute(name)))));
    const missing = [...expected].filter(key => !lines.has(key)).length;
    const extra = [...lines].filter(key => !expected.has(key)).length;
    if ( missing || extra ) failures.push(`${label}: ${missing} connections are missing and ${extra} shouldn't be there`);

    // The whole tree should fit inside its panel
    const panel = svg.getBoundingClientRect();
    const outside = [...shapes.values()].filter(el => {
      const r = el.getBoundingClientRect();
      return (r.left < panel.left - 1) || (r.right > panel.right + 1) || (r.top < panel.top - 1) || (r.bottom > panel.bottom + 1);
    }).length;
    if ( !panel.width || !panel.height || outside ) failures.push(`${label}: ${outside} nodes are outside the panel`);
    results.push(`${label}: ${shapes.size} nodes and ${lines.size} connections`);
  }

  function checkCount(label, id, total) {
    const text = document.getElementById(id).textContent;
    if ( !text.startsWith(`${total} of ${total} `) ) failures.push(`${label}: shows "${text}" instead of ${total}`);
    results.push(`${label}: ${text}`);
  }

  /** Talents should use up the points for the chosen level, and none can be added once they're gone. */
  function checkTalentPoints() {
    const {MAX_LEVEL, getTalentPoints} = window.CrucibleBuildRules;
    const input = document.getElementById("cb-own-level");
    const select = document.getElementById("cb-own-example-select");
    const before = failures.length;
    const expect = (label, actual, expected) => {
      if ( actual !== expected ) failures.push(`Talent points: ${label} is "${actual}" instead of "${expected}"`);
    };
    const setLevel = value => {
      input.value = value;
      for ( const type of ["input", "change"] ) input.dispatchEvent(new Event(type));
    };
    const getPoints = () => document.querySelector("#cb-own-points .cb-points-available")?.textContent.trim().replace(/\s+/g, " ") ?? "";
    const describe = n => `${Math.abs(n)} talent point${Math.abs(n) === 1 ? "" : "s"} ${n < 0 ? "over" : "available"}`;
    const getButton = talent => {
      document.querySelector(`#cb-own-svg [data-node-id="${talent.nodeIds[0]}"]`)
        .dispatchEvent(new MouseEvent("click", {bubbles: true}));
      return document.querySelector(`#cb-own-node-panel [data-add-talent-id="${talent.id}"]`);
    };

    const total = getTalentPoints(1);
    const talents = window.TALENTS.filter(t => t.placements[0]?.onTree && (t.placements[0].tier === 0)).slice(0, total + 1);
    expect("the text with no level", getPoints(), "");
    setLevel(1);
    talents.slice(0, total).forEach((talent, i) => {
      expect(`the text after ${i} talents`, getPoints(), describe(total - i));
      getButton(talent).click();
    });
    expect("the text with every point spent", getPoints(), describe(0));
    expect("blocking another talent", getButton(talents[total]).disabled, true);
    getButton(talents[0]).click();
    expect("the text after removing a talent", getPoints(), describe(1));
    expect("blocking a talent with a point left", getButton(talents[total]).disabled, false);

    // A signature build adds several talents at once, so it can go over
    document.getElementById("cb-own-example-clear").click();
    const option = select.querySelector("optgroup option");
    const build = window.SIGNATURE_BUILDS[option.value];
    select.value = option.value;
    select.dispatchEvent(new Event("change"));
    expect("the text with a signature build", getPoints(), describe(total - build.talentIds.length));
    expect("the level warning", Boolean(document.querySelector("#cb-own-points .cb-points-warning")), true);

    setLevel(MAX_LEVEL + 1);
    expect("the highest level", input.value, String(MAX_LEVEL));
    document.getElementById("cb-own-example-clear").click();

    // Background talents are free, can't be removed, and open the nodes next to them
    const background = document.getElementById("cb-own-background");
    const setBackground = id => {
      background.value = id;
      background.dispatchEvent(new Event("change"));
    };
    const talentById = new Map(window.TALENTS.map(t => [t.id, t]));
    const nodeById = new Map(window.TREE_NODES.map(n => [n.id, n]));
    const getNodes = ids => [...ids].sort().join(" ");
    const getAvailable = () => getNodes([...document.querySelectorAll("#cb-own-svg .tte-node--available")].map(el => el.dataset.nodeId));
    const getExpected = ownedIds => {
      const owned = new Set(["origin", ...ownedIds.flatMap(id => talentById.get(id).nodeIds)]);
      return getNodes(window.TREE_NODES.filter(n => n.onTree && n.talentIds.some(id => !ownedIds.includes(id) && talentById.get(id)
        .nodeIds.some(nid => (nodeById.get(nid).tier === 0) || nodeById.get(nid).connected.some(c => owned.has(c))))).map(n => n.id));
    };
    const [first] = window.BACKGROUNDS;
    setLevel(1);
    getButton(talentById.get(first.talentIds[0])).click();
    expect("the text before choosing a background", getPoints(), describe(total - 1));
    const getFree = () => document.getElementById("cb-own-background-talents").textContent.match(/^\d+ of \d+ free talents/)?.[0];
    const describeFree = n => `${n} of ${window.CRUCIBLE_RULES.backgroundTalents} free talents`;
    expect("the free talents with no background", getFree(), describeFree(0));
    setBackground(first.id);
    expect("the text with a background", getPoints(), describe(total));
    expect("the free talents with a background", getFree(), describeFree(first.talentIds.length));
    expect("removing a background talent", getButton(talentById.get(first.talentIds[0])).disabled, true);
    expect("the background talents in the list", document.querySelectorAll("#cb-own-selected .selected-talent-source").length, first.talentIds.length);
    setBackground("");
    expect("the text after removing the background", getPoints(), describe(total - 1));
    document.getElementById("cb-own-example-clear").click();

    // With no level, only connections matter
    setLevel("");
    expect("the text after clearing the level", getPoints(), "");
    expect("the available nodes with no talents", getAvailable(), getExpected([]));
    setBackground(first.id);
    expect("the available nodes with a background", getAvailable(), getExpected(first.talentIds));
    setBackground("");
    const distant = window.TALENTS.find(t => t.placements.length && t.placements.every(p => p.onTree && (p.tier > 3)));
    expect("blocking a talent that isn't connected", getButton(distant).disabled, true);
    expect("explaining the block", document.querySelector("#cb-own-node-panel .talent-lock")?.textContent.includes("connected"), true);

    // Removing the talents that a signature depends on leaves it disconnected
    const legal = findLegalBuild(window.SIGNATURE_BUILDS);
    const signature = legal.build.talentIds.map(id => talentById.get(id));
    select.value = legal.index;
    select.dispatchEvent(new Event("change"));
    expect("disconnected talents in a signature build", document.querySelectorAll("#cb-own-selected .cb-points-warning").length, 0);
    for ( const talent of signature.filter(t => t.placements.every(p => p.type !== "signature")) ) {
      document.querySelector(`#cb-own-selected [data-talent-id="${talent.id}"]`).click();
    }
    expect("disconnected talents after removing the path", document.querySelectorAll("#cb-own-selected .cb-points-warning").length, 1);
    document.getElementById("cb-own-example-clear").click();
    document.getElementById("cb-own-reset").click();
    if ( failures.length === before ) results.push("Talent points: the level, background, and connections limit which talents can be added");
  }

  /** The builder and Talent search should share one build, and a link should open a build without replacing it. */
  function checkSharedBuild() {
    const before = failures.length;
    const expect = (label, actual, expected) => {
      if ( actual !== expected ) failures.push(`Shared build: ${label} is "${actual}" instead of "${expected}"`);
    };
    const {ownBuild} = window.CrucibleHeroBuild;
    const getSelected = () => document.querySelectorAll("#cb-own-selected .remove-talent").length;
    const [first, second] = window.TALENTS.filter(t => t.placements.every(p => p.tier === 0));

    openTool("Talent search");
    const getAdd = () => document.querySelector(`#ts-results [data-add-talent-id="${first.id}"]`);
    getAdd().click();
    expect("the button in Talent search", getAdd().textContent, "Remove");
    expect("the summary in Talent search", document.getElementById("ts-build").textContent, "Your build: 1 talent");
    document.getElementById("ts-open-builder").click();
    expect("the number of talents in the builder", getSelected(), 1);

    const openLink = hash => {
      window.history.replaceState(null, "", hash);
      window.dispatchEvent(new Event("hashchange"));
    };
    const notice = document.getElementById("cb-own-notice");
    openLink(`#level=2&talents=${first.id}.${second.id}.notATalent000000`);
    expect("the number of talents in a link", getSelected(), 2);
    expect("the level in a link", document.getElementById("cb-own-level").value, "2");
    expect("the notice about missing talents", notice.textContent.includes("1 choice in this build isn't in the game anymore"), true);
    notice.querySelector('[data-action="close"]').click();
    expect("the number of talents after closing a link", getSelected(), 1);
    expect("the notice after closing a link", notice.textContent.trim(), "");
    expect("the address after closing a link", window.location.hash, "");
    ownBuild.update({level: null, background: null, talentIds: []});

    // Clearing, customizing, and replacing a build can all be undone
    const undo = () => document.querySelector(".undo-message button").click();
    ownBuild.update({level: 3, talentIds: [first.id]});
    document.getElementById("cb-own-example-clear").click();
    expect("the number of talents after clearing", getSelected(), 0);
    undo();
    expect("the number of talents after undoing", getSelected(), 1);

    document.querySelector('.cb-tab-nav-item[data-tab="prebuilt"]').click();
    const select = document.getElementById("cb-prebuilt-example-select");
    const {index, build} = findLegalBuild(window.EXAMPLE_BUILDS);
    select.value = index;
    select.dispatchEvent(new Event("change"));
    document.getElementById("cb-prebuilt-customize").click();
    expect("showing the customized build", document.getElementById("cb-own-svg").getClientRects().length, 1);
    expect("the number of talents in a customized build", getSelected(), build.talentIds.length);
    expect("warnings about a customized build", document.querySelectorAll("#cb-own-points .cb-points-warning").length, 0);

    // Open the order by level. It redraws itself when the build changes.
    document.getElementById("cb-own-order-card").open = true;
    ownBuild.update({});
    const levels = [...document.querySelectorAll("#cb-own-order li")];
    expect("the number of talents in the order", levels.reduce((sum, li) => sum + li.lastChild.textContent.split(", ").length, 0), build.talentIds.length);
    expect("talents that don't fit in the order", document.querySelectorAll("#cb-own-order .cb-points-warning").length, 0);
    document.getElementById("cb-own-order-card").open = false;

    ownBuild.update({level: null, background: null, talentIds: [first.id]});
    openLink(`#talents=${second.id}`);
    notice.querySelector('[data-action="keep"]').click();
    expect("the address after keeping a link", window.location.hash, "");
    undo();
    expect("the address after undoing", window.location.hash, `#talents=${second.id}`);
    notice.querySelector('[data-action="close"]').click();
    expect("the saved build after undoing", ownBuild.state.talentIds.join(), first.id);
    ownBuild.update({talentIds: []});

    // Every node that isn't a match is faded
    const find = document.getElementById("cb-own-find");
    const setFind = value => {
      find.value = value;
      find.dispatchEvent(new Event("input"));
    };
    setFind(first.name);
    const matches = [...document.querySelectorAll("#cb-own-svg .tte-node--match")].map(el => el.dataset.nodeId);
    expect("finding a talent on the tree", matches.includes(first.nodeIds[0]) && (matches.length < window.TREE_NODES.length / 2), true);
    setFind("");
    expect("the matches after clearing the search", document.querySelectorAll("#cb-own-svg .tte-node--match").length, 0);

    // The panel shouldn't cover the node that was selected
    const right = window.TREE_NODES.filter(n => n.onTree).sort((a, b) => b.point.x - a.point.x)[0];
    const shape = document.querySelector(`#cb-own-svg [data-node-id="${right.id}"]`);
    shape.dispatchEvent(new MouseEvent("click", {bubbles: true}));
    const panel = document.getElementById("cb-own-node-panel").getBoundingClientRect();
    expect("the panel covering its node", shape.getBoundingClientRect().right > panel.left, false);
    document.getElementById("cb-own-reset").click();
    expect("the panel after resetting the view", document.getElementById("cb-own-node-panel").hidden, true);
    if ( failures.length === before ) results.push("Shared build: search, links, and the builder all work on the same build");
  }

  /** A build and a search should both still be there after opening another tool. */
  function checkSwitchingTools() {
    const getState = () => [
      document.getElementById("cb-prebuilt-count").textContent,
      document.getElementById("cb-prebuilt-example-summary").textContent,
      document.querySelectorAll("#cb-prebuilt-svg .tte-node--owned").length
    ].join("|");
    const select = document.getElementById("cb-prebuilt-example-select");
    select.value = select.querySelector("optgroup option").value;
    select.dispatchEvent(new Event("change"));
    const build = getState();

    openTool("Talent search");
    if ( document.getElementById("cb-prebuilt-svg")?.getClientRects().length ) {
      failures.push("Switching tools: the Character builder is still showing in Talent search");
    }
    const query = document.getElementById("ts-query");
    query.value = "strike";
    query.dispatchEvent(new Event("input"));
    const count = document.getElementById("ts-count").textContent;

    openTool("Character builder");
    if ( !document.getElementById("cb-prebuilt-count") || (getState() !== build) ) {
      failures.push("Switching tools: the selected build was lost");
    }
    openTool("Talent search");
    if ( document.getElementById("ts-count").textContent !== count ) failures.push("Switching tools: the search was lost");
    const search = document.getElementById("ts-query");
    search.value = "";
    search.dispatchEvent(new Event("input"));
    if ( !failures.some(f => f.startsWith("Switching tools")) ) results.push("Switching tools: the build and search were kept");
  }

  try {
    openTool("Character builder");
    for ( const tab of ["own", "prebuilt"] ) {
      document.querySelector(`.cb-tab-nav-item[data-tab="${tab}"]`).click();
      checkTree(`Character builder tree (${tab})`, document.getElementById(`cb-${tab}-svg`));
      if ( tab === "own" ) {
        checkTalentPoints();
        checkSharedBuild();
      }
    }
    checkSwitchingTools();
    openTool("Iconic spell search");
    checkCount("Iconic spell search", "ss-count", window.SPELLS.length);

    // Leave this tool open for the screenshot
    openTool("Talent search");
    checkCount("Talent search", "ts-count", window.TALENTS.length);
    checkTree("Talent search tree", document.getElementById("tte-svg"));
  } catch ( error ) {
    failures.push(`The check stopped early: ${error.message}`);
  }
  const output = document.createElement("div");
  output.id = "page-check";
  output.hidden = true;
  output.dataset.result = encodeURIComponent(JSON.stringify({failures, results}));
  document.body.appendChild(output);
}

/** Runs inside the page in a narrow window, so it can't use anything defined outside this function. */
function checkPhone() {
  const failures = [];
  const results = [];
  const expect = (label, actual, expected) => {
    if ( actual !== expected ) failures.push(`Phone: ${label} is "${actual}" instead of "${expected}"`);
  };
  try {
    for ( const item of document.querySelectorAll("#tool-nav li") ) {
      item.click();
      const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      if ( extra > 0 ) failures.push(`Phone: ${item.textContent} is ${extra}px too wide`);
    }
    const svg = document.getElementById("cb-own-svg");
    const graph = svg.querySelector("#tte-graph");
    const getView = () => graph.getAttribute("transform").match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
    const rect = svg.getBoundingClientRect();
    const touch = (type, pointerId, x, y) => svg.dispatchEvent(new PointerEvent(type,
      {pointerId, pointerType: "touch", clientX: rect.left + x, clientY: rect.top + y, bubbles: true}));

    // Drag with one finger, then move two fingers twice as far apart
    const [x, y, scale] = getView();
    touch("pointerdown", 1, 100, 100);
    touch("pointermove", 1, 130, 110);
    expect("dragging the tree", getView().map(Math.round).join(), [x + 30, y + 10, scale].map(Math.round).join());
    touch("pointerdown", 2, 180, 110);
    touch("pointermove", 2, 230, 110);
    touch("pointerup", 1, 130, 110);
    touch("pointerup", 2, 230, 110);
    expect("pinching the tree", (getView()[2] / scale).toFixed(2), "2.00");
    document.getElementById("cb-own-reset").click();

    // Tap just beside the lowest node. The panel opens across the bottom, so the tree has to move.
    const node = window.TREE_NODES.filter(n => n.onTree).sort((a, b) => b.point.y - a.point.y)[0];
    const shape = svg.querySelector(`[data-node-id="${node.id}"]`);
    const box = shape.getBoundingClientRect();
    const tap = {pointerId: 3, pointerType: "touch", clientX: box.left + (box.width / 2), clientY: box.bottom + 4, bubbles: true};
    for ( const type of ["pointerdown", "pointerup", "click"] ) svg.dispatchEvent(new PointerEvent(type, tap));
    expect("tapping beside a node", shape.classList.contains("tte-node--selected"), true);
    const panel = document.getElementById("cb-own-node-panel").getBoundingClientRect();
    expect("the panel covering its node", shape.getBoundingClientRect().bottom > panel.top, false);
  } catch ( error ) {
    failures.push(`The phone check stopped early: ${error.message}`);
  }
  if ( !failures.length ) results.push("Phone: every tool fits, and the tree can be dragged, pinched, and tapped");
  const output = document.createElement("div");
  output.id = "page-check";
  output.hidden = true;
  output.dataset.result = encodeURIComponent(JSON.stringify({failures, results}));
  document.body.appendChild(output);
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "crucible-page-check-"));
try {
  const html = fs.readFileSync(options.page, "utf8");
  const end = html.lastIndexOf("</body>");
  if ( end < 0 ) throw new Error("The page has no closing body tag");
  /** Add a check to a copy of the page. */
  function writePage(name, check) {
    const file = path.join(tempDir, name);
    fs.writeFileSync(file, `${html.slice(0, end)}<script>window.addEventListener("load", ${check});</script>${html.slice(end)}`);
    return file;
  }

  /** @param {string} size     The window's size. Chrome doesn't allow less than about 500 pixels across. */
  const openPage = (file, size, ...extra) => spawnSync(browser, ["--headless=new", "--disable-gpu", "--no-first-run",
    `--user-data-dir=${path.join(tempDir, "profile")}`, `--window-size=${size}`, "--virtual-time-budget=8000",
    ...extra, pathToFileURL(file).href], {encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 60000});

  function runCheck(file, size) {
    const dom = openPage(file, size, "--dump-dom").stdout ?? "";
    const encoded = dom.match(/id="page-check"[^>]*data-result="([^"]*)"/)?.[1];
    if ( !encoded ) throw new Error("The page didn't finish loading, or its scripts have an error");
    return JSON.parse(decodeURIComponent(encoded));
  }

  const testPage = writePage("page.html", checkPage);
  const checks = [runCheck(testPage, "1500,1000"), runCheck(writePage("phone.html", checkPhone), "500,900")];
  const failures = checks.flatMap(c => c.failures);
  const results = checks.flatMap(c => c.results);
  for ( const result of results ) console.log(result);

  fs.rmSync(options.screenshot, {force: true});
  openPage(testPage, "1500,1000", `--screenshot=${options.screenshot}`);
  if ( fs.existsSync(options.screenshot) ) console.log(`Screenshot: ${options.screenshot}`);
  else failures.push("Couldn't save the screenshot");

  if ( failures.length ) {
    console.error(`\nFAILED (${failures.length}):\n${failures.slice(0, 30).map(f => `  - ${f}`).join("\n")}`);
    process.exitCode = 1;
  }
  else console.log("The page passed every check.");
} catch ( error ) {
  console.error(`ERROR: ${error.message}`);
  process.exitCode = 1;
} finally {
  // The browser can hold on to its profile for a moment after it closes
  try {
    fs.rmSync(tempDir, {recursive: true, force: true, maxRetries: 10, retryDelay: 200});
  } catch {
    console.error(`Couldn't delete the temporary folder ${tempDir}`);
  }
}
