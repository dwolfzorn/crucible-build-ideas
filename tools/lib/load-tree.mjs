import {importGameModule} from "./game.mjs";
import {getGameRules} from "./game-rules.mjs";

const {default: TREE_CONFIG} = await importGameModule("module", "const", "tree.mjs");

const {abilityColors, nodeStyles} = await getGameRules();

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return {r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255};
}

function rgbToHex({r, g, b}) {
  return "#" + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
}

function blendColors(hexes) {
  if ( !hexes.length ) return "#9a9488";
  const rgbs = hexes.map(hexToRgb);
  const sum = rgbs.reduce((acc, c) => ({r: acc.r + c.r, g: acc.g + c.g, b: acc.b + c.b}), {r: 0, g: 0, b: 0});
  const n = rgbs.length;
  return rgbToHex({r: sum.r / n, g: sum.g / n, b: sum.b / n});
}

/**
 * Port of CrucibleTalentNode##getPosition (module/const/talent-node.mjs), which places a node
 * along the edge segment of its hexagonal ring at a given angle and distance from the origin.
 */
function getPosition(angle, distance) {
  const w = 1;
  const h = Math.sqrt(3) / 2;
  const points = [{x: w, y: 0}, {x: w / 2, y: h}, {x: -w / 2, y: h}, {x: -w, y: 0}, {x: -w / 2, y: -h}, {x: w / 2, y: -h}];
  const a0 = Math.floor(angle / 60) * 60;
  const i = (((a0 / 60) % points.length) + points.length) % points.length;
  const p0 = points[i];
  const p1 = points[(i + 1) % points.length];
  const A = {x: p0.x * distance, y: p0.y * distance};
  const B = {x: p1.x * distance, y: p1.y * distance};
  const t = (angle - a0) / 60;
  return {x: A.x + (t * (B.x - A.x)), y: A.y + (t * (B.y - A.y))};
}

/**
 * Build the full talent tree node graph: positions, shapes, colors, and bidirectional connections.
 * Mirrors CrucibleTalentNode.defineTree() (module/const/talent-node.mjs) without any Foundry dependency.
 * @returns {object[]}
 */
export function buildTreeGraph() {
  const nodes = new Map();

  function defineNode({id, tier, type, abilities = [], connected = [], angle = 0, distance = 0, style, onTree = true}) {
    const point = getPosition(angle, distance);
    const resolvedStyle = style || nodeStyles[type];
    if ( !resolvedStyle ) throw new Error(`Talent tree node "${id}" has an unknown type: ${type}`);
    const color = blendColors(abilities.map(a => abilityColors[a]).filter(Boolean));
    const node = {id, tier, type, style: resolvedStyle, abilities, color, point, onTree, connected: new Set()};
    for ( const parentId of connected ) {
      const parent = nodes.get(parentId);
      if ( !parent ) throw new Error(`Talent tree node "${id}" references undefined parent "${parentId}"`);
      parent.connected.add(id);
      node.connected.add(parentId);
    }
    nodes.set(id, node);
  }

  for ( const {nodes: groupNodes, tier, angleOffset, angleDelta, distance} of TREE_CONFIG ) {
    let ns = -1;
    let sextant = "";
    let angle = 0;
    for ( const n of groupNodes ) {
      const a0 = n.abilities?.[0];
      if ( a0 !== sextant ) {
        sextant = a0;
        ns++;
        angle = (ns * 60) + angleOffset;
      }
      defineNode({...n, tier, angle, distance});
      angle += angleDelta;
    }
  }

  // Off-tree placeholder nodes for tiers 1-18, holding talents with no fixed position on the visual tree
  for ( let i = 1; i <= 18; i++ ) {
    defineNode({id: `none${i}`, type: "utility", tier: i, onTree: false});
  }

  return [...nodes.values()].map(n => ({...n, connected: [...n.connected]}));
}
