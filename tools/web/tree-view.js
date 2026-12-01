(function() {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const STYLE_SIZE = {rect: 22, hex: 26, largeHex: 46, originHex: 70};
  const POPOUT_RADIUS = 170;
  const POPOUT_TRUNCATE_LENGTH = 160;
  const ABILITY_COLORS = window.CRUCIBLE_RULES.abilityColors;
  const {escapeHtml} = window.CrucibleUtil;

  /**
   * Render the granted action(s) of a talent — the concrete mechanical effect, as opposed to
   * the talent's flavor description (which is often vague, e.g. "Dread Lord" vs its
   * "Formidable Presence" action text).
   */
  function renderActions(actions = []) {
    if ( !actions.length ) return "";
    return `<div class="tte-popout-abilities">${actions.map(a => `
      <div class="tte-popout-ability">
        <strong>${escapeHtml(a.name)}</strong>
        <span>${escapeHtml(a.description)}</span>
      </div>
    `).join("")}</div>`;
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for ( const [k, v] of Object.entries(attrs) ) el.setAttribute(k, v);
    return el;
  }

  function hexPoints(cx, cy, r) {
    const pts = [];
    for ( let i = 0; i < 6; i++ ) {
      const angle = (Math.PI / 180) * ((60 * i) - 30);
      pts.push(`${cx + (r * Math.cos(angle))},${cy + (r * Math.sin(angle))}`);
    }
    return pts.join(" ");
  }

  /**
   * Draw the full node/edge graph into an <svg>. Returns the transformable group and the node group
   * (the latter exposed separately so callers can attach click handlers or toggle highlight classes).
   */
  function buildGraph(svg, nodes, nodeById) {
    const g = createSvgEl("g", {id: "tte-graph"});
    svg.appendChild(g);

    const edgeG = createSvgEl("g", {class: "tte-edges"});
    g.appendChild(edgeG);
    const drawnEdges = new Set();
    for ( const n of nodes ) {
      if ( !n.onTree ) continue;
      for ( const cid of n.connected ) {
        const key = [n.id, cid].sort().join("|");
        if ( drawnEdges.has(key) ) continue;
        drawnEdges.add(key);
        const c = nodeById.get(cid);
        if ( !c?.onTree ) continue;
        edgeG.appendChild(createSvgEl("line", {
          class: "tte-edge", x1: n.point.x, y1: n.point.y, x2: c.point.x, y2: c.point.y
        }));
      }
    }

    const nodeG = createSvgEl("g", {class: "tte-nodes"});
    g.appendChild(nodeG);
    for ( const n of nodes ) {
      if ( !n.onTree ) continue;
      const size = STYLE_SIZE[n.style] ?? STYLE_SIZE.rect;
      const shape = (n.style === "rect")
        ? createSvgEl("rect", {x: n.point.x - size, y: n.point.y - size, width: size * 2, height: size * 2, rx: 4})
        : createSvgEl("polygon", {points: hexPoints(n.point.x, n.point.y, size)});
      shape.setAttribute("fill", n.color);
      shape.setAttribute("class", `tte-node tte-node--${n.style}${n.talentIds.length ? "" : " tte-node--empty"}`);
      shape.dataset.nodeId = n.id;
      nodeG.appendChild(shape);
    }
    return {g, nodeG};
  }

  function fitToView(svg, g, points) {
    const pad = 100;
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    const minX = Math.min(...xs) - pad;
    const maxX = Math.max(...xs) + pad;
    const minY = Math.min(...ys) - pad;
    const maxY = Math.max(...ys) + pad;
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / (maxX - minX), rect.height / (maxY - minY), 1.5);
    const tx = (rect.width / 2) - (((minX + maxX) / 2) * scale);
    const ty = (rect.height / 2) - (((minY + maxY) / 2) * scale);
    g.setAttribute("transform", `translate(${tx},${ty}) scale(${scale})`);
    return {scale, tx, ty};
  }

  /**
   * Wire up drag-to-pan and wheel-to-zoom on an <svg>, driving state through getState/setState.
   * Returns wasDragged(), which callers should check in their click handler to distinguish a
   * drag-end from an intentional click (so panning never accidentally toggles a node).
   */
  function activatePanZoom(svg, g, getState, setState) {
    let panning = false, moved = false, startX = 0, startY = 0, startTx = 0, startTy = 0;

    svg.addEventListener("mousedown", e => {
      panning = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      ({tx: startTx, ty: startTy} = getState());
      svg.classList.add("panning");
    });
    window.addEventListener("mousemove", e => {
      if ( !panning ) return;
      if ( (Math.abs(e.clientX - startX) > 3) || (Math.abs(e.clientY - startY) > 3) ) moved = true;
      const {scale} = getState();
      setState({tx: startTx + (e.clientX - startX), ty: startTy + (e.clientY - startY), scale});
    });
    window.addEventListener("mouseup", () => {
      panning = false;
      svg.classList.remove("panning");
    });

    svg.addEventListener("wheel", e => {
      e.preventDefault();
      const {scale, tx, ty} = getState();
      const rect = svg.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const newScale = Math.min(Math.max(scale * factor, 0.05), 4);
      setState({
        scale: newScale,
        tx: mx - (((mx - tx) / scale) * newScale),
        ty: my - (((my - ty) / scale) * newScale)
      });
    }, {passive: false});

    return {wasDragged: () => moved};
  }

  /**
   * Render the radial popout cards for a selected node's talents. Geometry (placement, leader lines)
   * is handled here; callers supply `renderCard(talent|null)` to build each card's HTML/class.
   */
  function renderPopouts(popoutLayer, lineG, node, talentById, projectPoint, renderCard) {
    popoutLayer.innerHTML = "";
    lineG.innerHTML = "";
    if ( !node ) return;

    const assigned = node.talentIds.map(id => talentById.get(id)).filter(Boolean);
    const items = assigned.length ? assigned : [null];
    const count = items.length;
    const {x: cx, y: cy} = projectPoint(node.point);

    items.forEach((talent, i) => {
      const angle = ((-90 + (i * (360 / count))) * Math.PI) / 180;
      const px = cx + (POPOUT_RADIUS * Math.cos(angle));
      const py = cy + (POPOUT_RADIUS * Math.sin(angle));

      lineG.appendChild(createSvgEl("line", {class: "tte-popout-line", x1: cx, y1: cy, x2: px, y2: py}));

      const {html, className} = renderCard(talent);
      const card = document.createElement("div");
      card.className = `tte-popout${className ? ` ${className}` : ""}`;
      card.style.left = `${px}px`;
      card.style.top = `${py}px`;
      card.innerHTML = html;
      card.addEventListener("mousedown", () => {
        for ( const el of popoutLayer.children ) el.style.zIndex = "";
        card.style.zIndex = "10";
      });
      popoutLayer.appendChild(card);
    });
  }

  window.CrucibleTreeView = {
    STYLE_SIZE, POPOUT_RADIUS, POPOUT_TRUNCATE_LENGTH, ABILITY_COLORS,
    createSvgEl, hexPoints, buildGraph, fitToView, activatePanZoom, renderPopouts, renderActions
  };
})();
