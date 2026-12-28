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
| `npm run review` | Lists what changed in the game since the builds were last reviewed, and which builds it affects. `npm run review -- --done` records a finished review. |
| `npm run plan -- <talents>` | Tries out a build without saving it. To see the options, use `npm run plan -- --help`. |
| `npm run search -- <text>` | Searches talents from the command line. To see the filters, use `npm run search -- --help`. |
| `npm test` | Tests the refresh, page check, and build tools on temporary copies of both repos |

After a Crucible update, use the `/update-crucible-builds` skill in Claude Code. It refreshes the
data, then reviews and updates the builds. To refresh only the data, use `/refresh-crucible-data`.

## Files

| Location | Purpose |
| --- | --- |
| `lib/game.mjs` | Finds and reads the `crucible` repo. Other tools use this to get the game files. |
| `lib/game-rules.mjs` | Reads the rules, stat colors, and node shapes from the game's code |
| `lib/load-*.mjs` | Create the talent, tree, spell, and background data |
| `lib/build-checks.mjs` | Decides whether a hero can reach a build. The build checker, review, and planner all use this. |
| `lib/page.mjs` | Combines the files in `web` into one page, and checks whether the page has been edited by hand |
| `builds-reviewed.json` | The Crucible commit that the builds were last reviewed for. `npm run review -- --done` updates it. |
| `web/builds-data.js` | **The builds. Edit this file by hand.** |
| `web/backgrounds-data.js`, `web/rules-data.js`, `web/spells-data.js`, `web/talents-data.js`, `web/tree-data.js` | Generated data. Don't edit these files. |
| `web/build-rules.js` | Works out each build's level and required stats, why a talent is locked, and the order to take talents in, for both the page and the build checker |
| `web/hero-build.js` | Keeps track of a person's own build, including saving and sharing it |
| `web/talent-card.js` | The parts of a talent's card that Talent search and the Character builder share |
| `web/index.html` | Lists the page's styles and scripts. Add new scripts here. |
| `test/` | Tests for the refresh, page check, build tools, and a person's own build |

The main `index.html` is generated, so make changes in `web` instead. The page includes a
checksum, and the build stops if the page has been edited since it was built.

Commit changes to the generated data and `index.html` along with the changes that caused them.
