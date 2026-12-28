---
name: refresh-crucible-data
description: >
  Refresh the talent list, iconic spell list, and talent tree graph/visual on the
  crucible-build-ideas site from the local crucible repo. Use this skill whenever the user wants
  to refresh, update, rebuild, redraw, regenerate, repopulate, or sync Crucible talents, the
  talent tree or its graph, layout, nodes, or connections, talent search, iconic spells, or spell
  search. Also use it when a new Crucible version comes out, after pulling the crucible repo,
  when the site's talents, spells, or tree look out of date or wrong, or when the user asks what
  changed in Crucible's talents, spells, or tree compared with the site (e.g. "update the build
  site for 0.13", "is the spell list current?"). To fix, update, or design
  classes or builds, use update-crucible-builds, which also runs this refresh. Not for editing
  talents or spells in the game itself.
---

# Refresh Crucible data

Update the talent list, iconic spell list, talent tree visual, backgrounds, and game rules in
`crucible-build-ideas` to match the local `crucible` repo. Always update them together, because
they depend on each other.

## How it fits together

This skill is in the site repo, `crucible-build-ideas`. By default, the scripts use that repo and
expect `crucible` to be in the same parent folder. They work from any current folder.

| Location | Purpose |
| --- | --- |
| `crucible` | Game files: `_source/talent`, `_source/spell`, `_source/summons`, `_source/background`, `module`, and `lang/en.json` |
| `crucible-build-ideas/tools` | The generator, build checker, page source, and tests. See `tools/README.md`. |
| `crucible-build-ideas/tools/web/builds-data.js` | The builds, which are edited by hand |
| `crucible-build-ideas/index.html` | The published page, which is generated from `tools/web` |

The `crucible` remote is the official Foundry repo. Only read from that repo, apart from the
update in step 1. Don't make or commit changes there.

The tree visual isn't an image. `tools/lib/load-tree.mjs` works out each node's position, shape,
color, and connections from the game's `module/const/tree.mjs`. `tools/web/tree-view.js` then
draws the tree from that data for Talent search and both Character builder tabs.

`tools/lib/game-rules.mjs` reads the level, stat, and point rules from the game's code, along
with the stat colors and node shapes. It saves them in `rules-data.js` for the page and build
checker, so changes to these values are picked up automatically. Two pieces of game code are
still copied: the tree layout (in `load-tree.mjs`) and the talent requirements (in
`tools/web/build-rules.js`). `refresh.mjs` has a fingerprint of each one, so it can tell when the
game's version changes.

## Steps

### 1. Check that the game files are current

From the `crucible` repo, run:

```
git fetch
git status -sb
```

Fetching doesn't change any working files. If the repo is behind, tell the user and ask whether
to pull first, unless they already asked you to update it or to use it as it is. To pull, use
`git pull --ff-only`. If that fails, stop and ask the user. If fetching fails, continue with the
local files and say that you couldn't check whether they're current.

### 2. Preview the changes

Run the script in this skill's `scripts` folder:

```
node "<skill folder>/scripts/refresh.mjs" --check
```

This creates the new data and compares it with the game files. For the tree, it checks every
node, connection, shape, and single-stat color. It also checks whether the copied game code has
changed, then rechecks the builds and lists what's different from the current site. Finally, it
puts every file back. If a repo is somewhere else, add `--crucible <path>` or `--site <path>`.

If the user only wants to know what changed, or whether the site is current, report the results
and stop here.

Exit codes:
- **0:** Everything passed.
- **1:** There was an error, and no files were changed. See [Fixing problems](#fixing-problems).
- **2:** The check finished, but there are warnings to review.

Go through any warnings before continuing:
- **`index.html` has been edited:** Resolve this first. See [Fixing problems](#fixing-problems).
- **New fields, leftover formatting, or unresolved links:** Look at the affected game files. If
  data that the page should show is missing or wrong, fix the loader first.
- **No talent grants a component, or a node has no talents:** Check the game files. If they say
  the same thing, continue and mention it in the report.
- **Nodes in the same place:** Check the ring spacing in `tree.mjs`. If the game places them there
  too, continue and mention it in the report.
- **The code for talent requirements has changed:** The levels, required stats, and build checks
  can't be trusted until this is fixed. See [Fixing problems](#fixing-problems).
- **Builds are no longer legal:** Continue. The site should match the game even if some builds
  need work.
- **The build checker couldn't finish:** Read its error and fix the cause first. Until then, you
  can't tell whether the builds are legal.

Changes listed under "Game rules" aren't warnings, because they've already been applied. They can
still affect builds and the rules in the README, so include them in the report.

### 3. Refresh the site

Run the same command without `--check`. It creates and checks the data again, checks the builds,
and builds `index.html`. If anything fails, it restores the original files.
An exit code of 2 means the refresh worked, but there are warnings to report.

### 4. Check the talent tree and page

Run this after every refresh, even if only the data changed. The data can be right even when the
tree is drawn incorrectly.

```
node "<skill folder>/scripts/check-page.mjs"
```

This opens the page in headless Chrome or Edge. In all three trees, it checks that every node and
connection is there, has the right position, shape, and color, and fits in its panel. It also
checks the totals in both searches and makes sure that switching tools doesn't lose a build or
search. Then it saves a screenshot. To choose where to save it, add
`--screenshot <path>`. If the site is somewhere else, add `--page <path to index.html>`.

Open the screenshot and look at the tree. It should be a hexagon with the origin in the center,
six colored stat sections, and large signature nodes. Look for overlaps, stray lines, or missing
sections. A new layout can be correct even if it looks different, so compare anything unexpected
with `tree.mjs` and the changes listed by the refresh.

If you changed any code in `tools/` or this skill, run `npm test` from the site repo too. The
tests use temporary copies, so they don't change either repo. Some of them look for specific
totals or text from the game, so a game update can make them fail even if nothing is broken. Work
out which it is before updating a test. If you changed the search code, also test its filters in
a browser. If no browser is available, tell the user that the visual hasn't been checked.

### 5. Update the README version

If the Crucible version changed, update the line in the site's README that says which version
the data and builds are based on. Only list the new version for the builds if they all pass and
there's no warning about talent requirements. Otherwise, list the data and build versions
separately. If any game rules changed, update "Rules a build must follow" and the levels in the
build types table. Don't change the version listed with the rules unless you've checked them all.

### 6. Report the results

Keep the report short and include:
- The Crucible version and commit, and whether the local copy was current
- Old and new totals for talents, tree nodes, and iconic spells, with the main additions,
  removals, moves, and changes
- Any changes to the game rules
- Whether the tree visual passed its checks, and how it looked in the screenshot
- How many signature and example builds pass, and what's wrong with any that don't
- Any other warnings, plus any fixes you made in `tools/`
- Which files changed, and that the live site won't update until they're committed and pushed

Don't commit or push unless the user asks. Don't redesign builds as part of a refresh, because
that involves creative choices. If builds no longer pass, list them and offer to run the
`update-crucible-builds` skill, which repairs them and looks for new ones. If you're already
following that skill, go back to it now.

## Fixing problems

**The data couldn't be generated, or doesn't match the game files.** The game's format has
probably changed. Compare a few current files in `_source` with the loaders in `tools/lib`, and
check `module/models/item-talent.mjs` or `module/models/item-spell.mjs` for the current format.
Fix the loader instead of editing the generated files or removing the check. If a check is out of
date because the game's format really did change, update both the loader and `KNOWN_FIELDS` in
`refresh.mjs`. If the loaders now use a different field, also update any page or command-line
search code that uses it. Then run `--check` again. Past examples:
- **Training and spellcraft:** In 0.12.0, `training` changed from an object to a string, and
  `spellcraft` replaced `rune`, `gesture`, and `inflection`. The page also used the old training
  rank.
- **Foundry functions:** Files in `module/const` may use functions that only exist in Foundry,
  such as `String.prototype.capitalize`. Add simple versions to `tools/lib/foundry-shim.mjs`.
- **Text codes:** Codes such as `@Rule[...]` are turned into readable text by
  `tools/lib/strip-html.mjs`. Add new ones there.

**The tree doesn't match the game, or is drawn incorrectly.** The cause depends on the error:
- **Nodes or connections:** Compare `tools/lib/load-tree.mjs` with `module/const/tree.mjs`.
- **Shapes or colors:** These come from the game through `game-rules.mjs`, so check that it's
  reading them correctly. Colors for nodes with two stats are the page's own blend and don't need
  to match the game.
- **New shapes:** Add the new shape to `tree-view.js`, including its size in `STYLE_SIZE`.
- **Layout code:** Compare `#getPosition`, `connect`, and `defineTree` in
  `module/const/talent-node.mjs` with `load-tree.mjs`. Use git history to see what changed, then
  update `load-tree.mjs`. Once they match, replace the `layout` fingerprint in `COPIED_CODE` in
  `refresh.mjs` with the value from the error. Don't replace it first, because it's the only check that the positions
  match the game. The page check only compares the drawing with the generated data.
- **Only the page check fails:** The data is right, so look at `tree-view.js`, `style.css`, and
  the code that uses them. Rebuild with `refresh.mjs`, then run the page check again.

The page doesn't try to copy everything about how the game draws its tree. For example, it uses
squares for passive nodes, which are circles in the game. Don't change choices like this during
a refresh unless the user asks.

**`index.html` has been edited since it was built.** The page includes a checksum, which no
longer matches. Someone may have edited the page directly, or edits may have been pulled from
GitHub. Use the site's git history to find what changed. Copy any changes worth keeping into
`tools/web`, and leave the generated data to the script. Then use `--force`. If you can't tell
whether a change matters, ask the user first. Changing only the line endings doesn't cause this
error.

**A rule couldn't be read.** The error names the rule and the game file. Find the rule's new
location or format, then update its pattern in `game-rules.mjs`. Don't type in the value instead,
because it won't update when the game does. If the rule works differently now, also update the
code that uses it, including `build-rules.js` and `validate-builds.mjs`.

**The code for talent requirements has changed.** Compare `#getRequirements`,
`isConnected`, and `getSignatureAllowance` in `module/const/talent-node.mjs`, and
`#preparePrerequisites` and `assertPrerequisites` in `module/models/item-talent.mjs`, with `tools/web/build-rules.js`. Use git history to see what
changed, then update `build-rules.js` and the rules in the site's README. Once they match, replace
the `requirements` fingerprint in `COPIED_CODE` in `refresh.mjs` with the value from the warning.

**`js-yaml` is missing.** Run `npm install` in the `crucible-build-ideas` repo.

**The `crucible` repo can't be found.** Ask the user where it is, then add `--crucible <path>`.
For the `npm run` commands, set the `CRUCIBLE_DIR` environment variable instead.
