(function() {
  const {escapeHtml, uniqueSorted} = window.CrucibleUtil;
  const {
    POPOUT_TRUNCATE_LENGTH, ABILITY_COLORS,
    createSvgEl, buildGraph, fitToView, activatePanZoom, renderPopouts, renderActions
  } = window.CrucibleTreeView;

  function matches(talent, {query, tier, type, ability, training, talentIds}) {
    if ( talentIds ) {
      return talentIds.has(talent.id);
    }
    if ( query ) {
      const actionText = talent.actions.flatMap(a => [a.name, a.description]);
      const haystack = [talent.name, talent.description, ...actionText].join(" ").toLowerCase();
      if ( !haystack.includes(query) ) return false;
    }
    if ( tier ) {
      if ( !talent.placements.some(p => String(p.tier) === tier) ) return false;
    }
    if ( type ) {
      if ( !talent.placements.some(p => p.type === type) ) return false;
    }
    if ( ability ) {
      if ( !talent.placements.some(p => p.abilities.includes(ability)) ) return false;
    }
    if ( training ) {
      if ( talent.training !== training ) return false;
    }
    return true;
  }

  function abilityPill(ability) {
    const color = ABILITY_COLORS[ability] || "#a59f8e";
    return `<span class="pill pill--ability" style="border-color:${color};color:${color}">${escapeHtml(ability)}</span>`;
  }

  function renderTalentCard(talent) {
    const pills = [];
    for ( const p of talent.placements ) {
      pills.push(`<span class="pill pill--tier">tier ${escapeHtml(String(p.tier))}</span>`);
      pills.push(`<span class="pill pill--type">${escapeHtml(p.type)}</span>`);
      for ( const a of p.abilities ) pills.push(abilityPill(a));
    }
    if ( talent.training ) pills.push(`<span class="pill pill--training">${escapeHtml(talent.training)}</span>`);

    const lines = [];
    const placementSummary = talent.placements.map(p => p.id).join(", ") || "no tree placement";
    lines.push(`<span>nodes: ${escapeHtml(placementSummary)}</span>`);
    if ( talent.rune || talent.gesture || talent.inflection ) {
      lines.push(`<span>spellcraft: ${escapeHtml(talent.rune || "-")}/${escapeHtml(talent.gesture || "-")}/${escapeHtml(talent.inflection || "-")}</span>`);
    }
    if ( talent.actions.length ) lines.push(`<span>actions: ${escapeHtml(talent.actions.map(a => a.name).join(", "))}</span>`);

    return `
      <div class="talent-card" data-talent-id="${escapeHtml(talent.id)}">
        <h3>${escapeHtml(talent.name)} <small>[${escapeHtml(talent.id)}]</small></h3>
        ${pills.length ? `<div class="pills">${pills.join("")}</div>` : ""}
        <div class="meta">${lines.join("")}</div>
        <p>${escapeHtml(talent.description)}</p>
      </div>
    `;
  }

  (window.CrucibleTools = window.CrucibleTools || []).push({
    id: "talent-search",
    label: "Talent search",

    async mount(container) {
      const talents = window.TALENTS;
      const nodes = window.TREE_NODES;
      if ( !talents || !nodes ) {
        container.innerHTML = `<p>Could not load talent data. Run <code>npm run data</code>, then <code>npm run build</code>.</p>`;
        return;
      }

      const nodeById = new Map(nodes.map(n => [n.id, n]));
      const talentById = new Map(talents.map(t => [t.id, t]));
      const onTreeNodes = nodes.filter(n => n.onTree);

      const tiers = uniqueSorted(talents.flatMap(t => t.placements.map(p => p.tier)));
      const types = uniqueSorted(talents.flatMap(t => t.placements.map(p => p.type)));
      const abilities = uniqueSorted(talents.flatMap(t => t.placements.flatMap(p => p.abilities)));
      const trainings = uniqueSorted(talents.map(t => t.training).filter(Boolean));

      const optionList = values => values.map(v => `<option value="${escapeHtml(String(v))}">${escapeHtml(String(v))}</option>`).join("");

      container.innerHTML = `
        <div class="tree-explorer">
          <aside class="tree-sidebar tree-sidebar--right">
            <h3>Talent Search</h3>
            <div class="filters">
              <input type="text" id="ts-query" placeholder="Search name, description, actions...">
              <label class="filter-field"><span>Tier</span><select id="ts-tier"><option value="">Any</option>${optionList(tiers)}</select></label>
              <label class="filter-field"><span>Type</span><select id="ts-type"><option value="">Any</option>${optionList(types)}</select></label>
              <label class="filter-field"><span>Ability</span><select id="ts-ability"><option value="">Any</option>${optionList(abilities)}</select></label>
              <label class="filter-field"><span>Training</span><select id="ts-training"><option value="">Any</option>${optionList(trainings)}</select></label>
            </div>
            <div class="result-count" id="ts-count"></div>
            <div id="ts-results"></div>
          </aside>
          <div class="tree-viewport" id="tte-viewport">
            <svg id="tte-svg"></svg>
            <div class="tree-popouts" id="tte-popouts"></div>
            <div class="tree-controls"><button id="tte-reset">Reset view</button></div>
            <div class="tree-legend" id="tte-legend"></div>
          </div>
        </div>
      `;

      const svg = container.querySelector("#tte-svg");
      const popoutLayer = container.querySelector("#tte-popouts");
      const legend = container.querySelector("#tte-legend");

      legend.innerHTML = Object.entries(ABILITY_COLORS)
        .map(([ability, color]) => `<span class="legend-item"><i style="background:${color}"></i>${escapeHtml(ability)}</span>`)
        .join("");

      const {g, nodeG} = buildGraph(svg, nodes, nodeById);
      const popoutLineG = createSvgEl("g", {class: "tte-popout-lines"});
      svg.appendChild(popoutLineG);

      let selectedNode = null;
      let state = fitToView(svg, g, onTreeNodes.map(n => n.point));
      const expandedIds = new Set();

      const projectPoint = point => ({x: state.tx + (point.x * state.scale), y: state.ty + (point.y * state.scale)});

      const renderCard = talent => {
        if ( !talent ) return {html: `<p class="tte-popout-empty">No talent assigned</p>`, className: ""};
        const isLong = talent.description.length > POPOUT_TRUNCATE_LENGTH;
        const expanded = expandedIds.has(talent.id);
        const text = (isLong && !expanded) ? `${talent.description.slice(0, POPOUT_TRUNCATE_LENGTH)}...` : talent.description;
        const toggle = isLong
          ? `<button type="button" class="tte-popout-toggle" data-talent-id="${escapeHtml(talent.id)}">${expanded ? "Show less" : "Read more"}</button>`
          : "";
        return {
          html: `<h4>${escapeHtml(talent.name)}</h4><p>${escapeHtml(text)}</p>${renderActions(talent.actions)}${toggle}`,
          className: expanded ? "tte-popout--expanded" : ""
        };
      };

      const refreshPopouts = () => renderPopouts(popoutLayer, popoutLineG, selectedNode, talentById, projectPoint, renderCard);

      popoutLayer.addEventListener("click", e => {
        const id = e.target?.dataset?.talentId;
        if ( !id ) return;
        if ( expandedIds.has(id) ) expandedIds.delete(id);
        else expandedIds.add(id);
        refreshPopouts();
      });

      const getState = () => state;
      const setState = next => {
        state = next;
        g.setAttribute("transform", `translate(${state.tx},${state.ty}) scale(${state.scale})`);
        refreshPopouts();
      };
      const {wasDragged} = activatePanZoom(svg, g, getState, setState);

      // --- Search panel, wired to the tree ---

      const query = container.querySelector("#ts-query");
      const tier = container.querySelector("#ts-tier");
      const type = container.querySelector("#ts-type");
      const ability = container.querySelector("#ts-ability");
      const training = container.querySelector("#ts-training");
      const results = container.querySelector("#ts-results");
      const count = container.querySelector("#ts-count");

      let nodeTalentIds = null;

      const hasActiveFilters = () => Boolean(nodeTalentIds || query.value.trim() || tier.value || type.value || ability.value || training.value);

      function highlightFilteredNodes(filteredTalents) {
        const active = hasActiveFilters();
        const filteredNodeIds = new Set(filteredTalents.flatMap(t => t.nodeIds));
        for ( const shape of nodeG.querySelectorAll(".tte-node") ) {
          const isMatch = active && filteredNodeIds.has(shape.dataset.nodeId);
          shape.classList.toggle("tte-node--filtered", isMatch);
        }
      }

      function renderSearch() {
        const filters = {
          query: query.value.trim().toLowerCase(),
          tier: tier.value,
          type: type.value,
          ability: ability.value,
          training: training.value,
          talentIds: nodeTalentIds
        };
        const filtered = talents.filter(t => matches(t, filters));
        count.textContent = `${filtered.length} of ${talents.length} talents`;
        results.innerHTML = filtered.map(renderTalentCard).join("") || "<p>No talents matched.</p>";
        highlightFilteredNodes(filtered);
      }

      for ( const el of [query, tier, type, ability, training] ) {
        el.addEventListener("input", () => {
          nodeTalentIds = null;
          renderSearch();
        });
      }

      results.addEventListener("click", e => {
        const card = e.target.closest(".talent-card");
        if ( !card ) return;
        const talent = talentById.get(card.dataset.talentId);
        const node = talent?.nodeIds.map(id => nodeById.get(id)).find(Boolean);
        if ( !node ) return;
        selectNode(node.id);
      });

      function selectNode(id) {
        for ( const el of nodeG.querySelectorAll(".tte-node--selected") ) el.classList.remove("tte-node--selected");
        if ( selectedNode?.id !== id ) expandedIds.clear();
        const shape = nodeG.querySelector(`[data-node-id="${CSS.escape(id)}"]`);
        shape?.classList.add("tte-node--selected");
        selectedNode = nodeById.get(id);
        refreshPopouts();

        // Filter search results down to this node's talent(s).
        query.value = "";
        tier.value = "";
        type.value = "";
        ability.value = "";
        training.value = "";
        nodeTalentIds = new Set(selectedNode.talentIds);
        renderSearch();
      }

      container.querySelector("#tte-reset").addEventListener("click", () => {
        selectedNode = null;
        expandedIds.clear();
        nodeTalentIds = null;
        for ( const el of nodeG.querySelectorAll(".tte-node--selected") ) el.classList.remove("tte-node--selected");
        setState(fitToView(svg, g, onTreeNodes.map(n => n.point)));
        renderSearch();
      });

      svg.addEventListener("click", e => {
        if ( wasDragged() ) return;
        const id = e.target?.dataset?.nodeId;
        if ( !id ) {
          for ( const el of nodeG.querySelectorAll(".tte-node--selected") ) el.classList.remove("tte-node--selected");
          selectedNode = null;
          expandedIds.clear();
          nodeTalentIds = null;
          refreshPopouts();
          renderSearch();
          return;
        }
        selectNode(id);
      });

      renderSearch();
    }
  });
})();
