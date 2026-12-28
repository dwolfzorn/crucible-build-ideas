(function() {
  const {escapeHtml, uniqueSorted, talentMatches} = window.CrucibleUtil;
  const {ABILITY_COLORS, buildGraph, fitToView, activatePanZoom, findNode} = window.CrucibleTreeView;
  const {renderActions, renderAddControls, activateAddButtons} = window.CrucibleTalentCard;
  const {talentById, nodeById, ownBuild} = window.CrucibleHeroBuild;

  function matches(talent, {query, tier, type, ability, training, talentIds}) {
    if ( talentIds ) {
      return talentIds.has(talent.id);
    }
    if ( query && !talentMatches(talent, query) ) return false;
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

  function renderSpellcraft({rune, gesture, inflection}) {
    return Object.entries({rune, gesture, inflection}).filter(([, value]) => value)
      .map(([label, value]) => `<span>${label}: ${escapeHtml(value)}</span>`).join("");
  }

  function renderTalentCard(talent) {
    const {button, reasons, needs, owned} = renderAddControls(talent, ownBuild);
    // Until someone starts a build, nearly every talent is locked, so only show the ones they could start with
    const {level, talents} = ownBuild.plan;
    const showControls = !reasons || (level !== null) || (talents.length > 0);
    // A signature on two nodes would otherwise repeat its tier and type
    const pills = new Set(talent.placements.flatMap(p => [
      `<span class="pill pill--tier">tier ${escapeHtml(String(p.tier))}</span>`,
      `<span class="pill pill--type">${escapeHtml(p.type)}</span>`,
      ...p.abilities.map(abilityPill)
    ]));
    if ( talent.training ) pills.add(`<span class="pill pill--training">trains ${escapeHtml(talent.training)}</span>`);

    return `
      <div class="talent-card${owned ? " talent-card--added" : ""}" data-talent-id="${escapeHtml(talent.id)}">
        <div class="talent-card-header"><h3>${escapeHtml(talent.name)}</h3>${showControls ? button : ""}</div>
        ${showControls ? reasons : ""}
        <div class="pills">${[...pills].join("")}</div>
        <div class="meta"><span>${needs}</span>${renderSpellcraft(talent)}</div>
        <p>${escapeHtml(talent.description)}</p>
        ${renderActions(talent.actions)}
      </div>
    `;
  }

  /** Summarize the build that the Add buttons change, such as "Your build: 5 talents, 4 points left". */
  function renderBuildStatus({level, talents, available}) {
    const points = (level === null) ? "" : `, ${Math.abs(available)} point${Math.abs(available) === 1 ? "" : "s"} ${available < 0 ? "over" : "left"}`;
    return `Your build: ${talents.length} talent${talents.length === 1 ? "" : "s"}${points}`;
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
              <label class="filter-field"><span>Trains</span><select id="ts-training"><option value="">Any</option>${optionList(trainings)}</select></label>
            </div>
            <div class="ts-build-status">
              <span id="ts-build" aria-live="polite"></span>
              <button type="button" class="link-button" id="ts-open-builder">Open builder</button>
            </div>
            <div class="result-count" id="ts-count"></div>
            <div id="ts-results"></div>
          </aside>
          <div class="tree-viewport" id="tte-viewport">
            <svg id="tte-svg"></svg>
            <div class="tree-controls"><button id="tte-reset">Reset view</button></div>
            <div class="tree-legend" id="tte-legend"></div>
          </div>
        </div>
      `;

      const svg = container.querySelector("#tte-svg");
      const legend = container.querySelector("#tte-legend");

      legend.innerHTML = Object.entries(ABILITY_COLORS)
        .map(([ability, color]) => `<span class="legend-item"><i style="background:${color}"></i>${escapeHtml(ability)}</span>`)
        .join("");

      const {g, nodeG} = buildGraph(svg, nodes, nodeById);

      let selectedNode = null;
      let state = fitToView(svg, g, onTreeNodes.map(n => n.point));

      const getState = () => state;
      const setState = next => {
        state = next;
        g.setAttribute("transform", `translate(${state.tx},${state.ty}) scale(${state.scale})`);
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
      const buildStatus = container.querySelector("#ts-build");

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
        buildStatus.textContent = renderBuildStatus(ownBuild.plan);
      }

      for ( const el of [query, tier, type, ability, training] ) {
        el.addEventListener("input", () => {
          nodeTalentIds = null;
          renderSearch();
        });
      }

      activateAddButtons(results, ownBuild);

      results.addEventListener("click", e => {
        if ( e.target.closest("button") ) return;
        const card = e.target.closest(".talent-card");
        if ( !card ) return;
        const talent = talentById.get(card.dataset.talentId);
        const node = talent?.nodeIds.map(id => nodeById.get(id)).find(Boolean);
        if ( !node ) return;
        selectNode(node.id);
      });

      function selectNode(id) {
        for ( const el of nodeG.querySelectorAll(".tte-node--selected") ) el.classList.remove("tte-node--selected");
        const shape = nodeG.querySelector(`[data-node-id="${CSS.escape(id)}"]`);
        shape?.classList.add("tte-node--selected");
        selectedNode = nodeById.get(id);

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
        nodeTalentIds = null;
        for ( const el of nodeG.querySelectorAll(".tte-node--selected") ) el.classList.remove("tte-node--selected");
        setState(fitToView(svg, g, onTreeNodes.map(n => n.point)));
        renderSearch();
      });

      svg.addEventListener("click", e => {
        if ( wasDragged() ) return;
        const id = findNode(e, onTreeNodes, state)?.id;
        if ( !id ) {
          for ( const el of nodeG.querySelectorAll(".tte-node--selected") ) el.classList.remove("tte-node--selected");
          selectedNode = null;
          nodeTalentIds = null;
          renderSearch();
          return;
        }
        selectNode(id);
      });

      container.querySelector("#ts-open-builder").addEventListener("click", () => window.CrucibleUtil.openTool("character-builder"));

      ownBuild.subscribe(renderSearch);
      renderSearch();
    }
  });
})();
