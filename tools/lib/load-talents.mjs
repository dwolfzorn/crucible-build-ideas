import {importGameModule, loadSourceDocuments} from "./game.mjs";
import {buildTreeGraph} from "./load-tree.mjs";
import {stripHtml} from "./strip-html.mjs";

const {RUNES, GESTURES, INFLECTIONS} = await importGameModule("module", "const", "spellcraft.mjs");

/* -------------------------------------------- */
/*  Build a lookup of tree node id -> placement  */
/* -------------------------------------------- */

function buildNodeIndex() {
  const index = new Map();
  for ( const node of buildTreeGraph() ) {
    index.set(node.id, {tier: node.tier, type: node.type, abilities: node.abilities, onTree: node.onTree});
  }
  return index;
}

/* -------------------------------------------- */

/**
 * Load and flatten every Talent Item defined under _source/talent, enriched with its tree placement.
 * @returns {object[]}
 */
export function loadTalents() {
  const nodeIndex = buildNodeIndex();
  const talents = [];
  for ( const {file, doc} of loadSourceDocuments("talent") ) {
    if ( doc.type !== "talent" ) continue;
    const nodeIds = doc.system?.nodes ?? [];
    const spellcraft = doc.system?.spellcraft || null;
    const placements = nodeIds.map(id => ({id, ...(nodeIndex.get(id) ?? {tier: "?", type: "?", abilities: [], onTree: false})}));
    talents.push({
      id: doc._id,
      name: doc.name,
      description: stripHtml(doc.system?.description),
      nodeIds,
      placements,
      training: doc.system?.training || null,
      rune: (spellcraft in RUNES) ? spellcraft : null,
      gesture: (spellcraft in GESTURES) ? spellcraft : null,
      inflection: (spellcraft in INFLECTIONS) ? spellcraft : null,
      actions: (doc.system?.actions ?? []).map(a => ({name: a.name, description: stripHtml(a.description)})),
      file
    });
  }
  return talents.sort((a, b) => a.name.localeCompare(b.name));
}
