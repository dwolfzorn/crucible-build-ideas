# Crucible build ideas
Navigate to https://dwolfzorn.github.io/crucible-build-ideas. The following tools are available to navigate the talent tree and create builds.

- **Talent tree search** - search talents by name/description text, tier, type, and ability, and add them to your build.
- **Iconic spell search** - search iconic spells by name/description text, rune, gesture, and inflection.
- **Talent tree explorer** - pan/zoom view of the talent tree graph, including off-tree talents.
- **Character builder** - examples of builds for individual signature talents. These characters would likely be level 3-4.
  - On the **Build your own** tab, enter a character level to see how many talent points are available, and choose a background to get its three talents for free. The tree highlights what you can take next. If a talent is locked, select its node to see why. Adding a whole signature build skips these limits, but the page warns you if you've spent too many points or need a higher level. It also lists the stats your talents need, and locks a talent if no hero could have the stats for it at that level. It can't tell whether your own hero has them.
  - Your build is saved in your browser. To share it, use **Copy link to this build**. Opening someone else's link doesn't replace your saved build unless you choose to.
  - On the **Pre-built** tab, use **Customize this build** to copy a build to Build your own and change it.
  - On either tab, open **Order by level** to see which talents to take at each level.
- **Example builds** - examples of build ideas, comprised of multiple signature talents. These characters would likely be level 7-9.

The talent data and builds are based on Crucible 0.12.0.

## Build types
A build's type depends on how many signature talents it has. Example builds are grouped by main stat. A build's theme is a design choice, covered in [Theming example builds](#theming-example-builds).

| Type | Signatures | Talents | Level | Tab in the Character builder | Current builds |
| --- | --- | --- | --- | --- | --- |
| **Signature build** | 1 | 5-6 | 3 | Build your own | 42, one per signature |
| **Dual-signature build** | 2 | 21 | 7 | Pre-built | 21 |
| **Triple-signature build** | 3 | 27 | 9 | Pre-built | 3 |

- **Signature builds** are a short path to one signature, sometimes with one extra talent it needs to work well. They leave talent points to spend. Use one as a starting point, or combine several to try out ideas. Selecting one adds its talents to your current selection.
- **Example builds** are the complete dual-signature and triple-signature characters on the Pre-built tab. They use every talent point available at their level. Selecting one replaces your current selection.

### How a build is classified
1. **Find the type.** Count each signature talent once, even if it appears on two nodes.
2. **Find the anchor.** For an example build, this is the signature that defines the main thing the character does.
3. **Choose the main stat.** Choose one of the anchor's two stats, based on which best fits the character's role and main abilities. This is a design choice. For example, Bloodfang Reaver's anchor is Juggernaut (Toughness and Strength). Its main stat is Toughness, because the character survives up close by feeding and using captives as shields.
4. **List the required stats.** Find the highest score needed in each stat across all the build's talents. The main stat doesn't have to be the only high score, and several required stats may be tied.

On the Pre-built tab, each build is listed once, under its main stat. If you check more than one stat in the filter, it shows builds with **any** of those main stats. When you select a build, the page shows its level, signatures, and required stats.

Signature builds are grouped by the stats on the signature node their path reaches.

**Keep the main stats balanced.** There are currently four example builds for each main stat. If you add or remove builds, keep the numbers close. Together, the current builds use all 42 signatures. Before using one again, check whether another signature fits the theme just as well.

### Rules a build must follow
These rules come from Crucible 0.12.0:

- **Talent points:** A hero has 3 talent points per level, and each talent normally costs 1. Permanent talents, such as those granted by a background, don't cost points. To find the level needed for a build's size, divide the number of talents it pays for by 3 and round up.
- **Signature limit:** A hero can have one signature at level 3, two at level 6, and three at level 9.
- **Minimum level:** Use the highest level required by the build's talent points, number of signatures, or any individual talent.
- **Stat requirements:** Every signature needs a score of 5 in two stats. Some are on one node shared by both stats. Others are on two single-stat nodes and need a 5 in **both** stats, whichever node the path reaches. For example, Warchanter always needs 5 Strength and 5 Presence. Make sure the hero can afford the scores for the whole build.
- **Connected path:** Except for talents on the first ring, each talent on the tree must connect to a node the hero already has. A signature on two nodes unlocks **both**, so it can connect distant parts of the tree. For example, reaching Warchanter through Strength also opens the talents next to its Presence node. Make sure there is a legal order for taking every talent.
- **Training:** Training comes from backgrounds, some talents, and proficiency points, which are separate from talent points. No talents currently require training. The old Training, Proficiency, Novice, Journeyman, Adept, and Master talents have been removed, so don't include them.

## Example builds
| Main stat | Build | Signatures (anchor first) | Theme |
| --- | --- | --- | --- |
| **Dexterity** | Nightshade | Assassin + Poisoner | Strikes from hiding with poisoned blades |
| | Razor Cyclone | Dervish + Gladiator | Welcomes being surrounded, then cuts down the crowd and counterattacks |
| | Stormstring Sentinel | Arcane Archer + Overwatch | Pairs bow Strikes with storm magic and covers allies between turns |
| | Velvet Scimitar | Duelist + Swashbuckler + Champion | Wears down one rival in a theatrical duel |
| **Toughness** | Bloodfang Reaver | Juggernaut + Nosferatu | Grabs prey, feeds on it, and uses it as a shield |
| | Powderkeg Grenadier | Demolitionist + Pistoleer | Pins targets with a pistol, then bombs them |
| | Redline Berserker | Berserker + Operator | Becomes deadlier as their Health drops |
| | Runestone Rampart | Bastion + Runewarden + Warden | Uses a shield, Wards, and a guardian spirit to hold one place |
| **Strength** | Hammer of Verdicts | Justiciar + Peltast | Throws a returning hammer that can damage Health and Morale |
| | Magebane Oathsworn | Inquisitor + Champion | Challenges a spellcaster and disrupts their magic |
| | Stormvault Dancer | Acrobat + Primalist | Uses elemental stances while vaulting into groups with a polearm |
| | Wardrum Reveler | Warchanter + Dervish + Swashbuckler | Uses two weapons to keep battle chants going |
| **Wisdom** | Grove Hearthkeeper | Warden + Healer | Creates a safe place to fight and heal |
| | Menagerie Caller | Conjurer + Beastmaster | Surrounds enemies with conjured creatures and a bonded beast |
| | Packbound Shifter | Shapeshifter + Beastmaster | Takes beast form and hunts alongside a companion |
| | Stillwater Breaker | Monk + Spiritbreaker | Uses martial arts to break an enemy's will |
| **Presence** | Dirge Tyrant | Dread Lord + Warchanter | Weakens nearby enemies, then spreads panic |
| | Gallows Surgeon | Bard + Chirurgeon | Treats wounds and fear with medicine and dark humor |
| | Gravity Heretic | Sorcerer + Telekinetic | Uses Inflections to power gravity magic |
| | Vanguard Marshal | Tactician + Overwatch | Gives allies a plan, then covers them |
| **Intellect** | Crooked Odds | Gambit + Fulcrum | Turns enemies' misses and risky attacks into opportunities |
| | Emberchain Adept | Spellblade + Wizard | Links a melee Strike to a chain of fire spells |
| | Living Archive | Wizard + Sage | Studies an enemy, then chooses the right spell |
| | Runelock Gunsmith | Artificer + Pistoleer | Improves a gun between fights, then uses it in combat |

Some talents aren't fully automated in Foundry yet, including parts of Shapeshifter, Fulcrum, Warden, Assassin, and Berserker. Check their playtest notes before using a build.

## Theming example builds
An example build should feel like one class, not several signatures combined. Choose the theme first, then choose a few signatures that define it.

### How to design a build
1. **Describe the character in one sentence.** Include who they are and what they do on a typical turn. If the sentence needs "and also" or "then switches to," narrow the idea.
2. **Choose two or three signatures.** Pick one as the **anchor**. Each of the others should make the anchor better, help the character use it more often, or strengthen the same strategy. Add a third only if it makes the theme stronger.
3. **Look for a shared mechanic.** This could be a weapon, stat, resource, condition, or action. A similar mood isn't enough. Check that the signatures work with the same equipment and can be used together in play.
4. **Limit the stats.** The signatures should need no more than three stats between them. The easiest way to do this is to choose signatures that share a stat. Supporting talents can need small scores in other stats.
5. **Choose supporting talents.** Pick talents that strengthen the theme, cover an important weakness, or are needed for the path. Include some of the newest talents when they fit. Check weapon, hand, damage type, and rune requirements. Keep path-only talents to a minimum.
6. **Write the name and summary last.** The name should suggest the theme. The summary should explain how the signatures work together, not just list them. Only mention abilities the build has.

### Examples to learn from
| Signatures | Fit | Why |
| --- | --- | --- |
| **Sorcerer + Telekinetic** (Gravity Heretic) | Strong | Sorcerer adds 1 damage to inflected spells for each Iconic Spell slot. Telekinetic gives two slots, each Inflection talent gives one, and Sorcerer gives one. With nine Inflections, this build adds 12 damage. |
| **Warden + Healer** (Grove Hearthkeeper) | Strong | Both reward keeping allies close together. Weapon hits inside the grove heal the Warden or an ally there, and Healer adds a healing aura. |
| **Duelist + Swashbuckler + Champion** (Velvet Scimitar) | Strong | All three reward dueling. Duelist improves Parry, Swashbuckler makes each Parry drain Morale, and Champion rewards fighting one rival. A scimitar works with the build's Strength, Dexterity, and slashing attacks, but a rapier doesn't. |
| **Wizard + Pistoleer** | Weak | Wizard rewards casting one spell after another, while Pistoleer rewards firing and reloading. Neither supports the other, so the character switches between two styles. |
| **Demolitionist + Poisoner** | Weak | The alchemy theme fits, but the mechanics don't. Poisoner's damage bonus applies to poison attack rolls, not the lasting poison from a Choking Ampoule. |

### Checklist for new example builds
- [ ] The concept fits in one sentence and describes a typical turn.
- [ ] The build has two or three signatures, including one clear anchor.
- [ ] Every other signature supports the anchor or the same strategy.
- [ ] Removing any signature would weaken the theme.
- [ ] The main stat is one of the anchor's stats, and the main stats are still balanced across all builds.
- [ ] The signatures need no more than three stats between them.
- [ ] The build uses every talent point available at its level.
- [ ] The weapons, hands, damage types, and runes work together.
- [ ] Supporting talents fit the theme, cover a weakness, or complete the path.
- [ ] No other example has the same signatures and play style.
- [ ] The name and summary match what the build actually does.
- [ ] The build passes the build checker.

### After a Crucible update
Open this repo in Claude Code and run `/update-crucible-builds`. It refreshes the game data, reviews what changed since the builds were last reviewed, repairs affected builds, and adds new ones if the update supports them. It then checks the page and explains each change. Nothing is published until you commit and push.

To update only the game data, run `/refresh-crucible-data`. It updates the talent list, iconic spell list, talent tree visual, and game rules, then checks the page. It also lists any builds that no longer follow the rules, but doesn't change them.

Before using it for the first time:
1. Put a copy of the official `crucible` repo in the same parent folder as this one.
2. Install Node.js, plus Chrome or Edge for the page check.
3. Run `npm install` in this repo.

### Updating builds by hand
Builds are in `tools/web/builds-data.js`. Don't edit `index.html` directly, because it's generated from the files in `tools/web`.

After changing a build, run these commands from this repo:

```
npm run check
npm run build
npm run check-page
```

1. **Check the builds:** This makes sure that every build can be reached by its level, including its talent points, signature limit, connected path, and stats at each level. For example builds, it also checks the anchor, main stat, number of signatures, and three-stat limit, and that no talent points are left over. It shows how the builds are split across the stats and lists any unused signatures, but it can't tell whether a theme or its equipment makes sense. Fix any problems before building the page.
2. **Build the page:** This updates `index.html`.
3. **Check the page:** This opens the page in Chrome or Edge, checks it, and saves a screenshot of the talent tree.

See the [tools README](tools/README.md) for the other commands and what each file does.
