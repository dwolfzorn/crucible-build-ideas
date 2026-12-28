import {loadSourceDocuments} from "./game.mjs";

/**
 * Load each background, with the talents it gives a hero for free.
 * @returns {{id: string, name: string, talentIds: string[]}[]}
 */
export function loadBackgrounds() {
  return loadSourceDocuments("background")
    .filter(({doc}) => doc.type === "background")
    .map(({doc}) => ({
      id: doc._id,
      name: doc.name,
      talentIds: (doc.system?.talents ?? []).map(({item}) => item.split(".").pop())
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
