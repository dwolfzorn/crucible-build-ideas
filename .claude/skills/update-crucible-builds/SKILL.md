---
name: update-crucible-builds
description: >
  Review what changed in Crucible's talent tree since the builds were last reviewed, then repair,
  improve, or add classes and builds on the crucible-build-ideas site. Use this skill after a
  Crucible update or for the monthly update, and whenever the user wants to fix, update, rebalance,
  rework, or check builds or classes against the current game, find out which builds an update broke
  or affected, or design a new signature build, example build, or class (e.g. "Crucible updated,
  redo the builds", "are any builds broken?", "make a class for the new signature"). It also
  refreshes the site's data. If the user only wants the talents, spells, or tree refreshed, and no
  build changes, use refresh-crucible-data instead.
---

# Update Crucible builds

Bring the builds in `crucible-build-ideas` up to date with the game. Users may call example builds
"classes". There are two kinds, both in `tools/web/builds-data.js`:

- **Signature builds:** a short path to one signature talent. There should be one for every signature.
- **Example builds:** complete characters with two or three signatures and one theme.

The site's `README.md` explains how builds are classified, the rules they must follow, and how to
theme them. Read its "Build types" and "Theming example builds" sections before changing a build.
They are the standard for this work, so they aren't repeated here.

Run every command below from the `crucible-build-ideas` repo. Only read from the `crucible` repo,
apart from the pull that the refresh skill covers.

## 1. Refresh the data

Follow the `refresh-crucible-data` skill in `../refresh-crucible-data/SKILL.md`, up to and including
its page check. Keep its results for the final report. Builds that are no longer legal are expected
at this point. Fix any other problem it finds before continuing. In particular, build checks can't be
trusted while there's a warning about the code for talent requirements.

If the user only wants to know what an update would affect, make a temporary copy of the site
without `.git`, and set `CRUCIBLE_DIR` to the `crucible` repo. Do steps 1 and 2 in the copy, then
report and stop.

## 2. Review the changes

```
npm run review
```

This compares the current game with the commit in `tools/builds-reviewed.json`, which is the last one
the builds were reviewed for. It works even if the data has been refreshed several times since. It
lists new, removed, and changed talents, tree changes, and the builds each one affects.

It reads the game's own files, so it finds changes that the site's data leaves out, such as costs,
ranges, tags, and code. The output can be long, so read all of it, including any part saved to a file.

Then look closer where it matters:
- **Code changes:** Compare the code in `crucible` with
  `git diff <last reviewed commit> -- module/hooks/<file>`. Some are only cleanup. If the code and
  description disagree, trust the code for how the talent works now, and mention it in the report.
- **Commits that may have changed the rules:** Most won't matter to builds. Read the ones that could
  change combat, spells, equipment, conditions, or resources, because they can weaken a build without
  changing any of its talents.
- **Playtest notes:** These say which parts of a talent aren't automated yet.

## 3. Decide what to do

Decide for each affected build, and for each new or reworked talent:

| Situation | Action |
| --- | --- |
| A build is no longer legal | Repair it with as few swaps as possible, keeping its theme |
| A build is legal, but a talent it relies on changed | Reread its summary and check that its main turn still works. Change it only if it's now wrong or clearly weaker. |
| A signature was removed or no longer fits | Rebuild around the same theme with another signature. If that isn't possible, see below. |
| There's a new signature | Add a signature build, then find it a place in an example build |
| A new or changed talent suits an existing theme better than one the build has | Swap it in |
| New talents make a theme possible that no example build covers | Add an example build |
| Nothing above applies | Leave it alone |

- Don't change builds just to show that something was done. "No new builds this month" is a good
  result if the update doesn't support one. Talents that only help outside combat rarely justify a
  swap.
- Don't add a build because a main stat has fewer than the others. Balance is a reason to choose
  between good ideas, not a reason to add a weak one.
- Make these decisions yourself and explain them in the report. Ask first only before removing or
  renaming an example build, or replacing its theme.

## 4. Design and test the builds

For an example build, follow "How to design a build" in the README. Start with the one-sentence
character, not a list of talents. Then use the planner, which doesn't change any files:

```
npm run plan -- --build "Razor Cyclone"
npm run plan -- --build "Razor Cyclone" --remove "Adrenaline" --next
npm run plan -- --build "Razor Cyclone" --remove "Adrenaline" "True Grit"
npm run plan -- "Dual Wield" "Flurry" "Dervish" --level 7 --next
```

It accepts full names or ids. Repeat `--remove` for each talent to leave out. The third example swaps
one talent for another. The planner shows the points used, required stats, a legal order, and what any
unreachable talent connects to. `--next` lists every talent the build could take next. The list
checks connections and stats, but the finished build still has to pass the full check. The `Ids` line
can be copied into `builds-data.js`. To search all talents, use `npm run search -- <text>`.

Read the full source of every talent you add, in `crucible/_source/talent`. Check its tags, cost, and
weapon or hand requirements against the rest of the build. The planner can't tell whether talents
work together.

Then edit `tools/web/builds-data.js`, matching the entries around it:
- **Signature builds** are in alphabetical order, use 5-6 talents, and are legal at level 3 or as
  soon as the signature allows.
- **Example builds** are grouped by main stat. List the anchor first, then the other signatures. Use
  every talent point, with no more than three stats across the signatures.
- **Summaries** describe what the character does. Update one whenever a swap or game change makes any
  part of it untrue.

## 5. Check the builds and page

```
npm run check
npm run build
npm run check-page
```

Fix any failures, then go through the README's checklist for each example build you added or changed.
The checker only proves that a build is legal. For each one, make sure you can describe a typical turn
using the talents' actual costs and requirements.

Run `npm test` if you changed code in `tools/` or a skill, or added or removed a build. Some tests use
build names and totals of builds or talents, so update those if the numbers really changed.

## 6. Update the README

Update whatever changed:
- The "Example builds" table
- The counts in the "Build types" table, and in "Keep the main stats balanced"
- "Examples to learn from", if the talents or numbers it describes changed
- The list of talents that aren't fully automated
- The Crucible version for the data and builds, now that the builds pass
- "Rules a build must follow", if the game's rules changed

## 7. Record the review

Once every affected build has been handled, including those you chose to leave alone:

```
npm run review -- --done
```

This saves the current game commit as the starting point for next time. It stops if any build isn't
legal or the page is out of date. Don't run it if you skipped part of the review or are waiting for
the user to decide something, because those changes won't be listed again. Never edit
`tools/builds-reviewed.json` to get past an error.

## 8. Report the results

Keep it short:
- The Crucible versions and commits compared, and the changes that matter to builds
- **Repaired or updated builds:** each swap and why
- **New builds:** the one-sentence character, its signatures, and a typical turn
- **Left alone:** anything affected that you chose not to change, and why
- Any decisions for the user, such as removing a build
- The results of the build and page checks, and whether the review was recorded
- That the live site won't update until the changes are committed and pushed

Don't commit or push unless the user asks.

## If the review fails

- **The site's data doesn't match the game files:** Go back to step 1.
- **The last reviewed commit isn't in the repo:** Run `git fetch` in `crucible`. For a shallow clone,
  use `git fetch --unshallow`. If the game's history was rewritten, find the commit for the
  version and date in `tools/builds-reviewed.json`, and tell the user which one you used.
- **Hooks couldn't be read, or many unrelated talents are listed as changed:** The game's format has
  probably changed. Update `tools/review-builds.mjs`, add a test, and run `npm test`.
