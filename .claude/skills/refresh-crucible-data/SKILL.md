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
  site for 0.13", "is the spell list current?"). Not for designing new classes or builds, or for
  editing talents or spells in the game itself.
---

# Refresh Crucible data

Update the talent list, iconic spell list, and talent tree visual in `crucible-build-ideas` to
match the local `crucible` repo. Always rebuild all three together, because they depend on each
other.

## How it fits together

This skill is in the site repo, `crucible-build-ideas`. By default, the scripts use that repo and
expect `crucible` to be in the same parent folder. They work from any current folder.

| Location | Purpose |
| --- | --- |
| `crucible` | Game files: `_source/talent`, `_source/spell`, `_source/summons`, `module/const`, and `lang/en.json` |
| `crucible/tools` | The user's own generator, build checker, and page source |
| `crucible-build-ideas` | The published site: `index.html` and `README.md` |

The tree visual isn't an image. `tools/lib/load-tree.mjs` works out each node's position, shape,
color, and connections from the game's `module/const/tree.mjs`. `tools/web/tree-view.js` then
draws the tree from that data for Talent search and both Character builder tabs. Both files copy
some of the game's layout, shape, and color settings, so the refresh compares the copies with the
game.

`index.html` is generated, so make changes in `crucible/tools` instead. The `crucible` remote is
the official Foundry repo, and `tools/` is personal and may be untracked. Git may not be able to
restore it, so don't clean, stash, or reset that repo, and don't commit `tools/` there.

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

This creates the new lists and tree data and compares them with the game files. For the tree, it
checks every node, connection, shape, and single-stat color, and whether the game's layout code
has changed. It also lists what's different from the current site, then puts every file back. If a repo is somewhere else, add `--crucible <path>` or `--site <path>`. If the user
only wants to know what changed, or whether the site is current, report the results and stop here.

Exit codes:
- **0:** Everything passed.
- **1:** There was an error, and no files were changed. See [Fixing problems](#fixing-problems).
- **2:** The check finished, but there are warnings to review.

Go through any warnings before continuing:
- **`index.html` doesn't match:** Resolve this first. See [Fixing problems](#fixing-problems).
- **New fields, leftover formatting, or unresolved links:** Look at the affected game files. If
  data that the page should show is missing or wrong, fix the loader first.
- **No talent grants a component, or a node has no talents:** Check the game files. If they say
  the same thing, continue and mention it in the report.
- **Nodes in the same place:** Check the ring spacing in `tree.mjs`. If the game places them there
  too, continue and mention it in the report.
- **Game rules:** The build checker and page may be using old rules, so their results can't be
  trusted until the rules are fixed.
- **Builds are no longer legal:** Continue. The lists should match the game even if some builds
  need work.

### 3. Refresh the site

Run the same command without `--check`. It creates and checks the data again, checks the builds,
builds the page, and copies it to `index.html`. If anything fails, it restores the original files.
An exit code of 2 means the refresh worked, but there are warnings to report.

### 4. Check the talent tree and page

Run this after every refresh, even if only the data changed. The data can be right even when the
tree is drawn incorrectly.

```
node "<skill folder>/scripts/check-page.mjs"
```

This opens the page in headless Chrome or Edge. In all three trees, it checks that every node and
connection is there, has the right position, shape, and color, and fits in its panel. It also
checks the totals in both searches and saves a screenshot. To choose where to save it, add
`--screenshot <path>`. If the site is somewhere else, add `--page <path to index.html>`.

Open the screenshot and look at the tree. It should be a hexagon with the origin in the center,
six colored stat sections, and large signature nodes. Look for overlaps, stray lines, or missing
sections. A new layout can be correct even if it looks different, so compare anything unexpected
with `tree.mjs` and the changes listed by the refresh.

If you changed the search code, test its filters in a browser too. If no browser is available,
tell the user that the visual hasn't been checked.

### 5. Update the README version

If the Crucible version changed, update the line in the site's README that says which version
the data and builds are based on. Only list the new version for the builds if they all pass and
there are no warnings about game rules. Otherwise, list the data and build versions separately.
Don't change the version in "Rules a build must follow" unless you've checked those rules.

### 6. Report the results

Keep the report short and include:
- The Crucible version and commit, and whether the local copy was current
- Old and new totals for talents, tree nodes, and iconic spells, with the main additions,
  removals, moves, and changes
- Whether the tree visual passed its checks, and how it looked in the screenshot
- How many signature and example builds pass, and what's wrong with any that don't
- Any other warnings, plus any fixes you made in `tools/`
- Which files changed, and that the live site won't update until they're committed and pushed

Don't commit or push unless the user asks. Don't redesign builds as part of a refresh, because
that involves creative choices. If builds no longer pass, list them and offer to fix them. The
site's README explains how builds should be designed.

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
- **Nodes, connections, or shapes:** Compare `tools/lib/load-tree.mjs` with
  `module/const/tree.mjs` and with `NODE_TYPES` in `module/const/talents.mjs`.
- **Colors:** Stat colors come from `module/const/attributes.mjs`. They're copied in both
  `load-tree.mjs` and `tree-view.js`, so update both. Colors for nodes with two stats are the
  page's own blend and don't need to match the game.
- **New shapes:** Add the new shape to `tree-view.js`, including its size in `STYLE_SIZE`.
- **Layout code:** Compare `#getPosition`, `connect`, and `defineTree` in
  `module/const/talent-node.mjs` with `load-tree.mjs`. Use git history to see what changed, then
  update `load-tree.mjs`. Once they match, replace `LAYOUT_FINGERPRINT` in `refresh.mjs` with the
  value from the error. Don't replace it first, because it's the only check that the positions
  match the game. The page check only compares the drawing with the generated data.
- **Only the page check fails:** The data is right, so look at `tree-view.js`, `style.css`, and
  the code that uses them. Rebuild with `refresh.mjs`, then run the page check again.

The page doesn't try to copy everything about how the game draws its tree. For example, it uses
squares for passive nodes, which are circles in the game. Don't change choices like this during
a refresh unless the user asks.

**`index.html` doesn't match the last page built from `tools/`.** Someone may have edited the
site directly, or changes may have been pulled from GitHub. Compare `index.html` with
`crucible/tools/standalone-index.html`, ignoring line endings. The site's git history can help
explain the differences. Copy any changes worth keeping into `tools/web`, and leave the generated
data to the script. Then use `--force`. If the differences are only older output from `tools/`,
`--force` is safe. If you can't tell, ask the user first.

**The game rules changed.** Check `module/const/talents.mjs`, `module/const/tree.mjs`, and
`module/models/actor-hero.mjs`. Update the matching rules in `tools/validate-builds.mjs` and
`tools/web/character-builder.js`, then update the rules in the site's README. For talent points,
ability points, or signature limits, also update the expected values in `checkGameRules` in
`refresh.mjs`.

**`js-yaml` is missing.** Run `npm install` in the `crucible` repo.

**`tools/` is missing.** The generator and builds can't be recreated from the game files. Ask
the user for a backup instead of rebuilding it from scratch.
