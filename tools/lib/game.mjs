/**
 * Access to the local crucible repo. This is the only file that knows where it is.
 *
 * By default, crucible is expected to be in the same parent folder as this repo. To use another
 * location, set the CRUCIBLE_DIR environment variable.
 */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {load as loadYaml} from "js-yaml";
import "./foundry-shim.mjs";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export const CRUCIBLE_DIR = path.resolve(process.env.CRUCIBLE_DIR || path.join(SITE_DIR, "..", "crucible"));

if ( !fs.existsSync(path.join(CRUCIBLE_DIR, "system.json")) ) {
  throw new Error(`Couldn't find the crucible repo at ${CRUCIBLE_DIR}. Set CRUCIBLE_DIR to its location.`);
}

/** Read a text file from the crucible repo. */
export function readGameFile(...parts) {
  return fs.readFileSync(path.join(CRUCIBLE_DIR, ...parts), "utf8").replace(/\r\n/g, "\n");
}

/** Import a module from the crucible repo. This only works for modules that can run outside of Foundry. */
export function importGameModule(...parts) {
  return import(pathToFileURL(path.join(CRUCIBLE_DIR, ...parts)).href);
}

/**
 * Load every document in one of the folders in crucible's _source folder.
 * @param {string} folder
 * @returns {{file: string, doc: object}[]}
 */
export function loadSourceDocuments(folder) {
  return fs.readdirSync(path.join(CRUCIBLE_DIR, "_source", folder))
    .filter(file => file.endsWith(".yml"))
    .map(file => ({file, doc: loadYaml(readGameFile("_source", folder, file))}));
}
