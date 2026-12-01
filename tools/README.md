# Tools

These tools create the site's data from the Crucible game files, check the builds, and build the
page.

## Setup

1. Put a copy of the official `crucible` repo in the same parent folder as this one. If it's
   somewhere else, set the `CRUCIBLE_DIR` environment variable to its location.
2. Run `npm install` in this repo.

The page check and some of the tests also need Chrome or Edge.

## Commands

Run these from the main folder of this repo:

| Command | What it does |
| --- | --- |
| `npm run data` | Creates the data files from the game files |
| `npm run check` | Checks that every build follows the game's rules, and shows how builds are spread across the stats |
| `npm run build` | Builds `index.html` from `tools/web` |
| `npm run check-page` | Checks the built page in a browser |
| `npm run refresh` | Does all of the above except the page check, with extra checks. If it fails, it restores the original files. To preview the changes first, use `npm run refresh -- --check`. |
| `npm run search -- <text>` | Searches talents from the command line. To see the filters, use `npm run search -- --help`. |
| `npm test` | Tests the refresh and page check on temporary copies of both repos |

After a Crucible update, use the `/refresh-crucible-data` skill in Claude Code. It runs the
refresh and page check, then helps with any problems.

## Files

| Location | Purpose |
| --- | --- |
| `lib/game.mjs` | Finds and reads the `crucible` repo. Other tools use this to get the game files. |
| `lib/game-rules.mjs` | Reads the rules, stat colors, and node shapes from the game's code |
| `lib/load-*.mjs` | Create the talent, tree, and spell data |
| `lib/page.mjs` | Combines the files in `web` into one page, and checks whether the page has been edited by hand |
| `web/builds-data.js` | **The builds. Edit this file by hand.** |
| `web/rules-data.js`, `web/spells-data.js`, `web/talents-data.js`, `web/tree-data.js` | Generated data. Don't edit these files. |
| `web/build-rules.js` | Works out each build's level and required stats, for both the page and the build checker |
| `web/index.html` | Lists the page's styles and scripts. Add new scripts here. |
| `test/` | Tests for the refresh and page check |

The main `index.html` is generated, so make changes in `web` instead. The page includes a
checksum, and the build stops if the page has been edited since it was built.

Commit changes to the generated data and `index.html` along with the changes that caused them.
