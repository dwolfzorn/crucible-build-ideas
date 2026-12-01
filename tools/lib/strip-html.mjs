import {loadSourceDocuments} from "./game.mjs";

/** Names of summoned creatures by id, used to resolve links which have no label of their own. */
const summonNames = new Map(loadSourceDocuments("summons").map(({doc}) => [doc._id, doc.name]));

/**
 * Convert an identifier like "reactiveStrike" to a display label like "Reactive Strike".
 */
function humanize(id) {
  const words = id.replace(/([a-z])([A-Z])/g, "$1 $2");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Resolve a Foundry text enricher such as @Rule[ability.strength] to plain text.
 */
function resolveEnricher(match, type, target, label) {
  if ( label ) return label;
  switch ( type ) {
    case "Spell": return target.split(".").map(humanize).join(" ");
    case "UUID": return summonNames.get(target.split(".").pop()) ?? "(see linked entry)";
    default: return humanize(target.split(/[ .]/).pop());
  }
}

/**
 * Reduce an enriched HTML description to a single line of plain text.
 */
export function stripHtml(html="") {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/([a-z])(?=@[A-Z][a-zA-Z]+[[])/g, "$1 ") // Some source text has no space before a link
    .replace(/@(\w+)\[([^\]]*)\](?:\{([^}]*)\})?/g, resolveEnricher)
    .replace(/\[\[\/skillCheck (\w+) (\d+)\]\]/g, (match, skill, dc) => `${humanize(skill)} check (DC ${dc})`)
    .replace(/ +([.,;:!?)])/g, "$1")
    .trim();
}
