(function() {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const STYLE_SIZE = {rect: 22, hex: 26, largeHex: 46, originHex: 70};
  const TAP_RADIUS = 20; // In pixels
  const ABILITY_COLORS = window.CRUCIBLE_RULES.abilityColors;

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
   * Wire up drag-to-pan, wheel-to-zoom, and pinch-to-zoom on an <svg>, driving state through getState/setState.
   * Returns wasDragged(), which callers should check in their click handler to distinguish a
   * drag-end from an intentional click (so panning never accidentally toggles a node).
   */
  function activatePanZoom(svg, g, getState, setState) {
    const pointers = new Map(); // The mouse button or fingers that are down
    let start = null; // Where they were, and the view, when one was last added or removed
    let moved = false;

    /** Get the middle of the pointers, and the distance between the first two. */
    function getGesture() {
      const [a, b = a] = [...pointers.values()];
      return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y)};
    }

    function restart() {
      start = pointers.size ? {...getGesture(), view: getState()} : null;
    }

    /** Zoom while keeping the same part of the tree under a point on the screen. */
    function zoomTo(scale, x, y, view, toX = x, toY = y) {
      const rect = svg.getBoundingClientRect();
      const newScale = Math.min(Math.max(scale, 0.05), 4);
      setState({
        scale: newScale,
        tx: (toX - rect.left) - (((x - rect.left - view.tx) / view.scale) * newScale),
        ty: (toY - rect.top) - (((y - rect.top - view.ty) / view.scale) * newScale)
      });
    }

    svg.addEventListener("pointerdown", e => {
      if ( !pointers.size ) moved = false;
      pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
      if ( pointers.size > 1 ) moved = true;
      restart();
      svg.classList.add("panning");
    });
    window.addEventListener("pointermove", e => {
      if ( !pointers.has(e.pointerId) ) return;
      pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
      const now = getGesture();
      if ( (Math.abs(now.x - start.x) > 3) || (Math.abs(now.y - start.y) > 3) ) moved = true;
      if ( !moved ) return;
      const zoom = (start.distance && now.distance) ? now.distance / start.distance : 1;
      zoomTo(start.view.scale * zoom, start.x, start.y, start.view, now.x, now.y);
    });
    for ( const type of ["pointerup", "pointercancel"] ) {
      window.addEventListener(type, e => {
        if ( !pointers.delete(e.pointerId) ) return;
        restart();
        if ( !pointers.size ) svg.classList.remove("panning");
      });
    }

    svg.addEventListener("wheel", e => {
      e.preventDefault();
      const view = getState();
      zoomTo(view.scale * (e.deltaY < 0 ? 1.1 : 0.9), e.clientX, e.clientY, view);
    }, {passive: false});

    return {wasDragged: () => moved};
  }

  /**
   * Get the node that was clicked. Nodes are small on a phone, so a tap also counts if it's close to one.
   * @param {MouseEvent} event
   * @param {object[]} nodes      The nodes that are drawn
   * @param {{scale: number, tx: number, ty: number}} view
   * @returns {object|null}
   */
  function findNode(event, nodes, view) {
    const {nodeId} = event.target.dataset;
    if ( nodeId ) return nodes.find(n => n.id === nodeId) ?? null;
    if ( event.pointerType !== "touch" ) return null;
    const rect = event.currentTarget.getBoundingClientRect();
    const getDistance = ({point}) => Math.hypot(
      rect.left + view.tx + (point.x * view.scale) - event.clientX,
      rect.top + view.ty + (point.y * view.scale) - event.clientY
    );
    const nearest = nodes.reduce((a, b) => getDistance(b) < getDistance(a) ? b : a);
    return getDistance(nearest) <= TAP_RADIUS ? nearest : null;
  }

  window.CrucibleTreeView = {
    ABILITY_COLORS, buildGraph, fitToView, activatePanZoom, findNode
  };
})();
