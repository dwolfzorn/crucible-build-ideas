import {importGameModule, loadSourceDocuments, readGameFile} from "./game.mjs";
import {stripHtml} from "./strip-html.mjs";

const {RUNES, GESTURES, INFLECTIONS} = await importGameModule("module", "const", "spellcraft.mjs");

/**
 * Build an id -> display label map for a spellcraft component dictionary (RUNES, GESTURES,
 * or INFLECTIONS), resolving each entry's localization key (e.g. "SPELL.RUNES.Illumination")
 * against lang/en.json the same way Foundry's i18n would at runtime.
 */
function buildLabelMap(dict, langSection) {
  const map = {};
  for ( const [id, entry] of Object.entries(dict) ) {
    const key = entry.name.split(".").pop();
    map[id] = langSection?.[key] ?? key;
  }
  return map;
}

/**
 * Build a lookup of component id -> the Talent(s) which grant it, keyed by component category.
 * @param {object[]} talents   Talents loaded via load-talents.mjs
 */
function buildGrantMaps(talents) {
  const byRune = new Map();
  const byGesture = new Map();
  const byInflection = new Map();
  const add = (map, id, talent) => {
    if ( !map.has(id) ) map.set(id, []);
    map.get(id).push({id: talent.id, name: talent.name});
  };
  for ( const talent of talents ) {
    if ( talent.rune ) add(byRune, talent.rune, talent);
    if ( talent.gesture ) add(byGesture, talent.gesture, talent);
    if ( talent.inflection ) add(byInflection, talent.inflection, talent);
  }
  return {byRune, byGesture, byInflection};
}

/**
 * Load and flatten every Iconic Spell defined under _source/spell, resolving each of its
 * rune/gesture/inflection prerequisites to a display label and the Talent(s) that grant it.
 * @param {object[]} talents   Talents loaded via load-talents.mjs (used to resolve prerequisites)
 * @returns {object[]}
 */
export function loadSpells(talents) {
  const lang = JSON.parse(readGameFile("lang", "en.json"));
  const RUNE_LABELS = buildLabelMap(RUNES, lang.SPELL?.RUNES);
  const GESTURE_LABELS = buildLabelMap(GESTURES, lang.SPELL?.GESTURES);
  const INFLECTION_LABELS = buildLabelMap(INFLECTIONS, lang.SPELL?.INFLECTIONS);
  const {byRune, byGesture, byInflection} = buildGrantMaps(talents);

  const resolveComponents = (ids=[], labels, grantMap) => ids.map(id => ({
    id, label: labels[id] ?? id, grantedBy: grantMap.get(id) ?? []
  }));

  const spells = [];
  for ( const {file, doc} of loadSourceDocuments("spell") ) {
    if ( doc.type !== "spell" ) continue;
    const sys = doc.system ?? {};
    spells.push({
      id: doc._id,
      name: doc.name,
      description: stripHtml(sys.description),
      runes: resolveComponents(sys.runes, RUNE_LABELS, byRune),
      gestures: resolveComponents(sys.gestures, GESTURE_LABELS, byGesture),
      inflections: resolveComponents(sys.inflections, INFLECTION_LABELS, byInflection),
      actions: (sys.actions ?? []).map(a => ({name: a.name, description: stripHtml(a.description)})),
      file
    });
  }
  return spells.sort((a, b) => a.name.localeCompare(b.name));
}
