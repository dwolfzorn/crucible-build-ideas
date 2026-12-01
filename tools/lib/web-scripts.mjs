/**
 * Run some of the page's scripts in Node, so that the tools can use the same data and rules.
 */
import fs from "node:fs";
import path from "node:path";
import {WEB_DIR} from "./page.mjs";

/**
 * @param {...string} names   Files in tools/web, in the order to run them. They can't use the DOM.
 * @returns {object}          Everything the scripts added to window
 */
export function loadWebScripts(...names) {
  const window = {};
  for ( const name of names ) new Function("window", fs.readFileSync(path.join(WEB_DIR, name), "utf8"))(window);
  return window;
}
