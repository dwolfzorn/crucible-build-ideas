#!/usr/bin/env node
/**
 * Open the built page in headless Chrome or Edge. Check that each talent tree is drawn from the page's
 * data, that both searches show every entry, and that switching tools doesn't lose a build or search.
 * Then save a screenshot of the talent tree.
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

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "crucible-page-check-"));
try {
  const html = fs.readFileSync(options.page, "utf8");
  const end = html.lastIndexOf("</body>");
  if ( end < 0 ) throw new Error("The page has no closing body tag");
  const testPage = path.join(tempDir, "page.html");
  fs.writeFileSync(testPage, `${html.slice(0, end)}<script>window.addEventListener("load", ${checkPage});</script>${html.slice(end)}`);

  const openPage = (...extra) => spawnSync(browser, ["--headless=new", "--disable-gpu", "--no-first-run",
    `--user-data-dir=${path.join(tempDir, "profile")}`, "--window-size=1500,1000", "--virtual-time-budget=8000",
    ...extra, pathToFileURL(testPage).href], {encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 60000});

  const dom = openPage("--dump-dom").stdout ?? "";
  const encoded = dom.match(/id="page-check"[^>]*data-result="([^"]*)"/)?.[1];
  if ( !encoded ) throw new Error("The page didn't finish loading, or its scripts have an error");
  const {failures, results} = JSON.parse(decodeURIComponent(encoded));
  for ( const result of results ) console.log(result);

  fs.rmSync(options.screenshot, {force: true});
  openPage(`--screenshot=${options.screenshot}`);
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
