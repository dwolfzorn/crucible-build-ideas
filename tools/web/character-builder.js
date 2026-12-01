(function() {
  const {escapeHtml} = window.CrucibleUtil;
  const {getBuildRequirements} = window.CrucibleBuildRules;
  const {
    POPOUT_TRUNCATE_LENGTH, ABILITY_COLORS,
    createSvgEl, buildGraph, fitToView, activatePanZoom, renderPopouts, renderActions
  } = window.CrucibleTreeView;

  // The stats in order around the tree. Each one is next to its neighbors here, and the last is next to the first.
  const ABILITY_RING = window.CRUCIBLE_RULES.abilities;

  const getLabel = ability => ability[0].toUpperCase() + ability.slice(1);
  const getAbbreviation = ability => ability.slice(0, 3).toUpperCase();
  const sortByName = builds => [...builds].sort((a, b) => a.name.localeCompare(b.name));

  /* -------------------------------------------- */
  /*  Grouping builds                             */
  /* -------------------------------------------- */

  /**
   * Resolve which tree node each of a build's talents actually occupies. Most talents have a
   * single placement, but a few (e.g. talents named "Warchanter"/"Wizard") sit at two different
   * signature nodes in different stat wedges - the correct one is whichever is connected back to
   * origin through the build's other selected nodes. Falls back to the first placement if no
   * placement is connected (e.g. a build still being assembled).
   * @param {object} build
   * @param {Map<string, object>} talentById
   * @param {Map<string, object>} nodeById
   * @returns {Map<string, object>} talentId -> resolved node
   */
  function resolveBuildNodes(build, talentById, nodeById) {
    const talents = build.talentIds.map(tid => talentById.get(tid)).filter(Boolean);
    const candidateNodeIds = talents.map(t => t.placements.filter(p => p.onTree !== false).map(p => p.id));

    function isConnected(chosenIds) {
      const set = new Set(chosenIds);
      set.add("origin");
      const visited = new Set(["origin"]);
      const queue = ["origin"];
      while ( queue.length ) {
        const cur = queue.pop();
        for ( const adj of nodeById.get(cur)?.connected ?? [] ) {
          if ( set.has(adj) && !visited.has(adj) ) {
            visited.add(adj);
            queue.push(adj);
          }
        }
      }
      return [...set].every(nid => visited.has(nid));
    }

    // Single-placement talents are fixed; only brute-force the ambiguous multi-placement ones.
    const multiIdx = candidateNodeIds.map((c, i) => c.length > 1 ? i : -1).filter(i => i >= 0);
    let chosen = candidateNodeIds.map(c => c[0]);
    if ( !isConnected(chosen) && multiIdx.length ) {
      const combos = [];
      (function rec(pos, acc) {
        if ( pos === multiIdx.length ) { combos.push({...acc}); return; }
        for ( let v = 0; v < candidateNodeIds[multiIdx[pos]].length; v++ ) rec(pos + 1, {...acc, [multiIdx[pos]]: v});
      })(0, {});
      for ( const combo of combos ) {
        const attempt = candidateNodeIds.map((c, i) => c[combo[i] ?? 0]);
        if ( isConnected(attempt) ) { chosen = attempt; break; }
      }
    }

    const result = new Map();
    for ( let i = 0; i < talents.length; i++ ) result.set(talents[i].id, nodeById.get(chosen[i]));
    return result;
  }

  /**
   * Group builds by the stats on the signature node that each one's path reaches. Going around the
   * ring, each stat has a group, followed by one for the pair it makes with the next stat.
   * @param {object[]} builds
   * @param {Map<string, object>} talentById
   * @param {Map<string, object>} nodeById
   * @returns {{label: string, builds: object[]}[]}
   */
  function groupBySignatureNode(builds, talentById, nodeById) {
    const getKey = abilities => [...abilities].sort().join("+");
    const groups = new Map(ABILITY_RING.flatMap((ability, i) => {
      const next = ABILITY_RING[(i + 1) % ABILITY_RING.length];
      return [[ability], [ability, next]];
    }).map(abilities => [getKey(abilities), {label: abilities.map(getLabel).join(" + "), builds: []}]));

    for ( const build of builds ) {
      const nodes = [...resolveBuildNodes(build, talentById, nodeById).values()];
      const keys = new Set(nodes.filter(n => n?.type === "signature").map(n => getKey(n.abilities)));
      for ( const key of keys ) groups.get(key)?.builds.push(build);
    }
    return [...groups.values()].filter(g => g.builds.length).map(g => ({...g, builds: sortByName(g.builds)}));
  }

  /**
   * Group builds by their main stat, in order around the ring.
   * @param {object[]} builds
   * @returns {{label: string, builds: object[]}[]}
   */
  function groupByMainStat(builds) {
    return ABILITY_RING.map(ability => ({
      label: getLabel(ability),
      builds: sortByName(builds.filter(b => b.primary === ability))
    })).filter(g => g.builds.length);
  }

  /* -------------------------------------------- */
  /*  Build picker                                */
  /* -------------------------------------------- */

  function renderBuildSummary(build, talentById) {
    const talents = build.talentIds.map(id => talentById.get(id)).filter(Boolean);
    const {level, signatures, scores} = getBuildRequirements(talents);
    const needs = ABILITY_RING.filter(a => scores[a] > 1).map(a => `${getAbbreviation(a)} ${scores[a]}`);
    const details = `Level ${level} | ${signatures.map(t => t.name).join(" + ")} | Needs ${needs.join(", ")}`;
    return `<p><strong>${escapeHtml(build.name)}:</strong> ${escapeHtml(build.summary)}</p><p class="meta">${escapeHtml(details)}</p>`;
  }

  /**
   * @typedef {object} BuildPickerConfig
   * @property {object[]} builds
   * @property {string} title
   * @property {string} hint                    Explains what choosing a build does
   * @property {string} placeholder             The menu's text when no build is being chosen
   * @property {Function} groupBuilds           Sorts builds into the menu's groups
   * @property {boolean} [filterByMainStat]     Show checkboxes that filter builds by main stat
   * @property {boolean} [replaceSelection]     Replace the current talents with the build's, instead of adding to them
   */

  /**
   * Add the menu for choosing a build.
   * @param {HTMLElement} container
   * @param {BuildPickerConfig & object} options
   * @param {Function} options.id                              Gets the full id for an element in this panel
   * @param {Map<string, object>} options.talentById
   * @param {Map<string, object>} options.nodeById
   * @param {(talentIds: string[], replace: boolean) => void} options.onChoose
   * @param {() => void} options.onClear
   */
  function mountBuildPicker(container, {
    id, talentById, nodeById, onChoose, onClear,
    builds, title, hint, placeholder, groupBuilds, filterByMainStat = false, replaceSelection = false
  }) {
    const placeholderOption = `<option value="">${escapeHtml(placeholder)}</option>`;
    container.innerHTML = `
      <h3>${escapeHtml(title)}</h3>
      ${filterByMainStat ? `
        <p class="meta">Show builds for these main stats:</p>
        <div class="cb-stat-filter" id="${id("stat-filter")}">
          ${ABILITY_RING.map(ability => `
            <label class="cb-stat-filter-item">
              <input type="checkbox" value="${escapeHtml(ability)}">
              <span>${escapeHtml(getAbbreviation(ability))}</span>
            </label>
          `).join("")}
        </div>
      ` : ""}
      <p class="meta">${escapeHtml(hint)}</p>
      <select class="cb-example-select" id="${id("example-select")}">${placeholderOption}</select>
      <button type="button" id="${id("example-clear")}">Clear all talents</button>
      <div class="cb-example-summary" id="${id("example-summary")}"></div>
    `;

    const select = container.querySelector(`#${id("example-select")}`);
    const summary = container.querySelector(`#${id("example-summary")}`);
    const statFilter = container.querySelector(`#${id("stat-filter")}`);
    let chosenBuilds = [];

    function renderOptions() {
      const checked = new Set([...(statFilter?.querySelectorAll("input:checked") ?? [])].map(input => input.value));
      const visible = builds.filter(b => !checked.size || checked.has(b.primary));
      select.innerHTML = `
        ${placeholderOption}
        ${groupBuilds(visible, talentById, nodeById).map(group => `
          <optgroup label="${escapeHtml(group.label)}">
            ${group.builds.map(b => `<option value="${builds.indexOf(b)}">${escapeHtml(b.name)}</option>`).join("")}
          </optgroup>
        `).join("")}
      `;
    }

    function renderSummary() {
      summary.innerHTML = chosenBuilds.map(b => renderBuildSummary(b, talentById)).join("");
    }

    select.addEventListener("change", () => {
      const build = builds[select.value];
      select.value = "";
      if ( !build ) return;
      chosenBuilds = replaceSelection ? [build] : [...chosenBuilds, build];
      onChoose(build.talentIds, replaceSelection);
      renderSummary();
    });

    container.querySelector(`#${id("example-clear")}`).addEventListener("click", () => {
      chosenBuilds = [];
      onClear();
      renderSummary();
    });

    statFilter?.addEventListener("change", renderOptions);
    renderOptions();
  }

  /* -------------------------------------------- */
  /*  Tree panel                                  */
  /* -------------------------------------------- */

  function renderPanel(id) {
    const legend = Object.entries(ABILITY_COLORS)
      .map(([ability, color]) => `<span class="legend-item"><i style="background:${color}"></i>${escapeHtml(ability)}</span>`)
      .join("");
    return `
      <div class="tree-explorer cb-explorer">
        <aside class="tree-sidebar tree-sidebar--left">
          <div class="example-card"></div>
          <details class="selected-talents-card" open>
            <summary><h3>Selected Talents</h3></summary>
            <p class="meta" id="${id("count")}">0 talents selected</p>
            <ul class="selected-talent-list" id="${id("selected")}"></ul>
          </details>
        </aside>
        <div class="tree-viewport" id="${id("viewport")}">
          <svg id="${id("svg")}"></svg>
          <div class="tree-popouts" id="${id("popouts")}"></div>
          <div class="tree-controls"><button id="${id("reset")}">Reset view</button></div>
          <div class="tree-legend" id="${id("legend")}">${legend}</div>
        </div>
      </div>
    `;
  }

  function renderTalentCard(talent, {expanded, added}) {
    const isLong = talent.description.length > POPOUT_TRUNCATE_LENGTH;
    const text = (isLong && !expanded) ? `${talent.description.slice(0, POPOUT_TRUNCATE_LENGTH)}...` : talent.description;
    const toggle = isLong
      ? `<button type="button" class="tte-popout-toggle" data-talent-id="${escapeHtml(talent.id)}">${expanded ? "Show less" : "Read more"}</button>`
      : "";
    const addButton = `<button type="button" class="tte-popout-add${added ? " tte-popout-add--added" : ""}" data-add-talent-id="${escapeHtml(talent.id)}">${added ? "Remove" : "Add"}</button>`;
    return {
      html: `<h4>${escapeHtml(talent.name)}</h4><p>${escapeHtml(text)}</p>${renderActions(talent.actions)}<div class="tte-popout-actions">${toggle}${addButton}</div>`,
      className: `${expanded ? "tte-popout--expanded" : ""}${added ? " tte-popout--added" : ""}`.trim()
    };
  }

  function renderSelectedTalents(talents) {
    return talents.map(t => `
      <li>
        <span>${escapeHtml(t.name)}</span>
        <button type="button" class="remove-talent" data-talent-id="${escapeHtml(t.id)}" title="Remove">&times;</button>
      </li>
    `).join("") || `<li class="selected-talent-empty">Click a node to add talents.</li>`;
  }

  /**
   * Add a panel with a build picker, a list of selected talents, and its own talent tree.
   * @param {HTMLElement} container
   * @param {object} options
   * @param {string} options.idPrefix               Keeps element ids unique when there's more than one panel
   * @param {object[]} options.nodes
   * @param {object[]} options.talents
   * @param {BuildPickerConfig} options.picker
   */
  function mountTreePanel(container, {idPrefix, nodes, talents, picker}) {
    const id = suffix => `${idPrefix}-${suffix}`;
    const nodeById = new Map(nodes.map(n => [n.id, n]));
    const talentById = new Map(talents.map(t => [t.id, t]));
    const onTreePoints = nodes.filter(n => n.onTree).map(n => n.point);

    container.innerHTML = renderPanel(id);
    const svg = container.querySelector(`#${id("svg")}`);
    const popoutLayer = container.querySelector(`#${id("popouts")}`);
    const selectedList = container.querySelector(`#${id("selected")}`);
    const selectedCount = container.querySelector(`#${id("count")}`);

    const {g, nodeG} = buildGraph(svg, nodes, nodeById);
    const popoutLineG = createSvgEl("g", {class: "tte-popout-lines"});
    svg.appendChild(popoutLineG);

    let selectedNode = null;
    let view = fitToView(svg, g, onTreePoints);
    const expandedIds = new Set();
    const addedTalentIds = new Set();

    const projectPoint = point => ({x: view.tx + (point.x * view.scale), y: view.ty + (point.y * view.scale)});

    const renderCard = talent => talent
      ? renderTalentCard(talent, {expanded: expandedIds.has(talent.id), added: addedTalentIds.has(talent.id)})
      : {html: `<p class="tte-popout-empty">No talent assigned</p>`, className: ""};

    const refreshPopouts = () => renderPopouts(popoutLayer, popoutLineG, selectedNode, talentById, projectPoint, renderCard);

    /** Update everything that shows which talents are selected. */
    function refreshTalents() {
      for ( const shape of nodeG.querySelectorAll(".tte-node") ) {
        const owned = nodeById.get(shape.dataset.nodeId).talentIds.some(tid => addedTalentIds.has(tid));
        shape.classList.toggle("tte-node--owned", owned);
      }
      const added = [...addedTalentIds].map(tid => talentById.get(tid)).filter(Boolean)
        .sort((a, b) => a.name.localeCompare(b.name));
      selectedCount.textContent = `${added.length} talent${added.length === 1 ? "" : "s"} selected`;
      selectedList.innerHTML = renderSelectedTalents(added);
      refreshPopouts();
    }

    function toggle(set, value) {
      if ( !set.delete(value) ) set.add(value);
    }

    function clearSelectedNode() {
      selectedNode = null;
      expandedIds.clear();
      for ( const el of nodeG.querySelectorAll(".tte-node--selected") ) el.classList.remove("tte-node--selected");
    }

    function setView(next) {
      view = next;
      g.setAttribute("transform", `translate(${view.tx},${view.ty}) scale(${view.scale})`);
      refreshPopouts();
    }

    popoutLayer.addEventListener("click", e => {
      const {addTalentId, talentId} = e.target.dataset;
      if ( addTalentId ) {
        toggle(addedTalentIds, addTalentId);
        refreshTalents();
      }
      else if ( talentId ) {
        toggle(expandedIds, talentId);
        refreshPopouts();
      }
    });

    selectedList.addEventListener("click", e => {
      const {talentId} = e.target.dataset;
      if ( !talentId ) return;
      toggle(addedTalentIds, talentId);
      refreshTalents();
    });

    const {wasDragged} = activatePanZoom(svg, g, () => view, setView);

    container.querySelector(`#${id("reset")}`).addEventListener("click", () => {
      clearSelectedNode();
      setView(fitToView(svg, g, onTreePoints));
    });

    svg.addEventListener("click", e => {
      if ( wasDragged() ) return;
      const node = nodeById.get(e.target.dataset.nodeId);
      if ( node && (node === selectedNode) ) return;
      clearSelectedNode();
      if ( node ) {
        selectedNode = node;
        e.target.classList.add("tte-node--selected");
      }
      refreshPopouts();
    });

    mountBuildPicker(container.querySelector(".example-card"), {
      ...picker, id, talentById, nodeById,
      onChoose: (talentIds, replace) => {
        clearSelectedNode();
        if ( replace ) addedTalentIds.clear();
        for ( const talentId of talentIds ) addedTalentIds.add(talentId);
        refreshTalents();
      },
      onClear: () => {
        clearSelectedNode();
        addedTalentIds.clear();
        refreshTalents();
      }
    });

    refreshTalents();
  }

  /* -------------------------------------------- */
  /*  Tool                                        */
  /* -------------------------------------------- */

  const PICKERS = {
    own: {
      builds: window.SIGNATURE_BUILDS,
      title: "Example Characters",
      hint: "Choosing a build adds its talents to your current selection.",
      placeholder: "— Add a signature talent —",
      groupBuilds: groupBySignatureNode
    },
    // These are complete characters, so combining them wouldn't make sense
    prebuilt: {
      builds: window.EXAMPLE_BUILDS,
      title: "Pre-built Characters",
      hint: "Choosing a build replaces your current selection.",
      placeholder: "— Select an example build —",
      groupBuilds: groupByMainStat,
      filterByMainStat: true,
      replaceSelection: true
    }
  };

  (window.CrucibleTools = window.CrucibleTools || []).push({
    id: "character-builder",
    label: "Character builder",

    async mount(container) {
      const nodes = window.TREE_NODES;
      const talents = window.TALENTS;
      if ( !nodes || !talents ) {
        container.innerHTML = `<p>Could not load tree data. Run <code>npm run data</code>, then <code>npm run build</code>.</p>`;
        return;
      }

      container.innerHTML = `
        <div class="cb-tabs">
          <ul class="cb-tab-nav">
            <li class="cb-tab-nav-item active" data-tab="own">Build your own</li>
            <li class="cb-tab-nav-item" data-tab="prebuilt">Pre-built</li>
          </ul>
          <div class="cb-tab-panel active" data-tab="own"></div>
          <div class="cb-tab-panel" data-tab="prebuilt"></div>
        </div>
      `;

      const tabNavItems = container.querySelectorAll(".cb-tab-nav-item");
      const tabPanels = container.querySelectorAll(".cb-tab-panel");
      const mountedTabs = new Set();

      // Tree panels are only mounted once their tab becomes visible: fitToView() reads the
      // SVG's rendered bounding box, which is zero-sized while its tab panel is display:none.
      function activateTab(tabName) {
        for ( const el of tabNavItems ) el.classList.toggle("active", el.dataset.tab === tabName);
        for ( const el of tabPanels ) el.classList.toggle("active", el.dataset.tab === tabName);
        if ( !mountedTabs.has(tabName) ) {
          mountedTabs.add(tabName);
          mountTreePanel(container.querySelector(`.cb-tab-panel[data-tab="${tabName}"]`),
            {idPrefix: `cb-${tabName}`, nodes, talents, picker: PICKERS[tabName]});
        }
      }

      for ( const item of tabNavItems ) item.addEventListener("click", () => activateTab(item.dataset.tab));

      activateTab("own");
    }
  });
})();
