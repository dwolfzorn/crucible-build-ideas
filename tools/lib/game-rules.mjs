/**
 * Read the rules and styles that the page and build checker need from the game's code.
 *
 * Most of these modules only run inside Foundry, so this reads their text instead of importing them.
 * If a value can't be found, the code has probably changed. This stops with an error instead of
 * guessing, so the pattern can be updated.
 */
import {importGameModule, readGameFile} from "./game.mjs";

function findText(file, pattern, label) {
  const match = readGameFile(...file.split("/")).match(pattern);
  if ( !match ) throw new Error(`Couldn't find the ${label} in ${file}. Update the pattern in tools/lib/game-rules.mjs.`);
  return match;
}

function findNumbers(file, pattern, label) {
  return findText(file, pattern, label).slice(1).map(Number);
}

/** Find every entry in a block of text. */
function findEntries(text, pattern, label, getEntry) {
  const entries = Object.fromEntries([...text.matchAll(pattern)].map(getEntry));
  if ( !Object.keys(entries).length ) throw new Error(`Couldn't read the ${label}. Update the pattern in tools/lib/game-rules.mjs.`);
  return entries;
}

/**
 * @typedef {object} GameRules
 * @property {string[]} abilities                         The stats, in order around the tree
 * @property {Record<string, string>} abilityColors       Each stat's color
 * @property {Record<string, string>} nodeStyles          The shape used for each type of node
 * @property {Record<string, {level: number, ability: number}>} nodeTiers  The level and stat each tier needs
 * @property {{max: number, levelInterval: number}} signatures
 * @property {{initial: number, perLevel: number}} talentPoints
 * @property {number} backgroundTalents                 The most free talents a background can give
 * @property {{initial: number, maxInitial: number, perLevel: number, primaryStart: number, secondaryStart: number}} abilityPoints
 */

/**
 * @returns {Promise<GameRules>}
 */
export async function getGameRules() {
  const talents = "module/const/talents.mjs";
  const hero = "module/models/actor-hero.mjs";
  const system = "module/const/system.mjs";

  const {default: rings} = await importGameModule("module", "const", "tree.mjs");
  const abilities = rings.flatMap(ring => ring.nodes).find(node => node.id === "origin").abilities;

  // Resources such as Focus use the same format, so only keep the stats
  const allColors = findEntries(readGameFile("module", "const", "attributes.mjs"),
    /^ {2}(\w+): \{\n(?: {4}.*\n)*? {4}color: Color\.from\("(#\w{6})"\)/gm, "stat colors", m => [m[1], m[2].toLowerCase()]);
  const abilityColors = Object.fromEntries(Object.entries(allColors).filter(([id]) => abilities.includes(id)));
  for ( const ability of abilities ) {
    if ( !(ability in abilityColors) ) throw new Error(`Couldn't find the color for ${ability} in module/const/attributes.mjs.`);
  }

  const [, typeText] = findText(talents, /NODE_TYPES = defineEnum\(\{([\s\S]*?)\n\}\);/, "node types");
  const [, tierText] = findText(talents, /NODE_TIERS = Object\.freeze\(\{([\s\S]*?)\n\}\);/, "node tiers");
  const [max] = findNumbers(talents, /SIGNATURE_MAX = (\d+);/, "signature limit");
  const [levelInterval] = findNumbers(talents, /SIGNATURE_LEVEL_INTERVAL = (\d+);/, "signature level interval");
  const [initialTalents, talentsPerLevel] = findNumbers(hero,
    /talent: \{total: (\d+) \+ \(effectiveLevel ?\* ?(\d+)\),/, "talent points");
  const [backgroundTalents] = findNumbers("module/models/item-background.mjs",
    /GRANTS = Object\.freeze\(\{[^}]*?\btalents: (\d+)/, "number of background talents");
  const [initialAbility] = findNumbers(hero, /ability: \{pool: (\d+), total: effectiveLevel,/, "ability points");
  const [maxInitial] = findNumbers("module/models/actor-base.mjs",
    /base: new fields\.NumberField\(\{\.\.\.requiredInteger, initial: 0, min: 0, max: (\d+)\}\)/, "starting ability point limit");
  const [primaryStart] = findNumbers(system, /primaryAbilityStart: (\d+),/, "primary ability score");
  const [secondaryStart] = findNumbers(system, /secondaryAbilityStart: (\d+),/, "secondary ability score");

  return {
    abilities,
    abilityColors,
    nodeStyles: findEntries(typeText, /^ {2}(\w+): \{.*?style: "(\w+)"/gm, "node shapes", m => [m[1], m[2]]),
    nodeTiers: findEntries(tierText, /^ {2}(\d+): \{level: (\d+), ability: (\d+)\}/gm, "tier requirements",
      m => [m[1], {level: Number(m[2]), ability: Number(m[3])}]),
    signatures: {max, levelInterval},
    talentPoints: {initial: initialTalents, perLevel: talentsPerLevel},
    backgroundTalents,
    // The pattern above only matches if heroes gain 1 point per level
    abilityPoints: {initial: initialAbility, maxInitial, perLevel: 1, primaryStart, secondaryStart}
  };
}
