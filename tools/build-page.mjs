/**
 * Build the site's index.html from the files in tools/web.
 * Use --force to replace the page even if it has been edited by hand.
 */
import fs from "node:fs";
import {buildPage, isUneditedPage, PAGE_FILE} from "./lib/page.mjs";

const edited = fs.existsSync(PAGE_FILE) && !isUneditedPage(fs.readFileSync(PAGE_FILE, "utf8"));
if ( edited && !process.argv.includes("--force") ) {
  console.error("index.html has changes that didn't come from tools/web, so it wasn't replaced. "
    + "Copy any changes you want to keep into tools/web, then run this again with --force.");
  process.exit(1);
}
fs.writeFileSync(PAGE_FILE, buildPage());
console.log("Wrote index.html");
