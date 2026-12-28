(function() {
  const {escapeHtml, talentMatches, showUndo, hideUndo} = window.CrucibleUtil;
  const {MAX_LEVEL, getTalentPoints, getBuildRequirements, planOrder} = window.CrucibleBuildRules;
  const {ABILITY_COLORS, buildGraph, fitToView, activatePanZoom, findNode} = window.CrucibleTreeView;
  const {
    ABILITY_RING, getAbbreviation, formatScores, renderActions, renderAddControls, activateAddButtons
  } = window.CrucibleTalentCard;
  const {talentById, nodeById, createBuild, ownBuild, sharing} = window.CrucibleHeroBuild;

  const BACKGROUNDS = window.BACKGROUNDS;
  const BACKGROUND_TALENTS = window.CRUCIBLE_RULES.backgroundTalents;
  const PANEL_GAP = 40;

  const getLabel = ability => ability[0].toUpperCase() + ability.slice(1);
  const sortByName = items => [...items].sort((a, b) => a.name.localeCompare(b.name));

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
    const details = `Level ${level} | ${signatures.map(t => t.name).join(" + ")} | Needs ${formatScores(scores)}`;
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
   * @property {boolean} [canCustomize]         Show a button that copies the talents to Build your own
   */

  /**
   * Add the menu for choosing a build.
   * @param {HTMLElement} container
   * @param {BuildPickerConfig & object} options
   * @param {Function} options.id                              Gets the full id for an element in this panel
   * @param {(talentIds: string[], replace: boolean) => void} options.onChoose
   * @param {() => void} options.onClear
   * @returns {{clearSummary: () => void}}
   */
  function mountBuildPicker(container, {
    id, onChoose, onClear,
    builds, title, hint, placeholder, groupBuilds, filterByMainStat = false, replaceSelection = false, canCustomize = false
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
      ${canCustomize ? `<button type="button" id="${id("customize")}" disabled>Customize this build</button>` : ""}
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
      clearSummary();
      onClear();
    });

    function clearSummary() {
      chosenBuilds = [];
      renderSummary();
    }

    statFilter?.addEventListener("change", renderOptions);
    renderOptions();
    return {clearSummary};
  }

  /* -------------------------------------------- */
  /*  Level, background, and sharing              */
  /* -------------------------------------------- */

  function renderPoints({level, bought, available, neededLevel, scores, scoreLevel}) {
    const needs = formatScores(scores);
    const stats = needs ? `<p class="meta cb-stats">Stats needed: ${needs}</p>` : "";
    if ( level === null ) return stats;
    const warnings = [];
    if ( neededLevel === Infinity ) warnings.push("These talents need more points or signatures than a hero can have.");
    else if ( neededLevel > level ) warnings.push(`These talents need at least level ${neededLevel}.`);
    if ( scoreLevel > MAX_LEVEL ) warnings.push("No hero could have all of these stats.");
    else if ( scoreLevel > level ) warnings.push(`No hero could have these stats before level ${scoreLevel}.`);
    return `
      <p class="cb-points-available${available < 0 ? " cb-points-available--over" : ""}">
        <strong>${Math.abs(available)}</strong> talent point${Math.abs(available) === 1 ? "" : "s"} ${available < 0 ? "over" : "available"}
      </p>
      <p class="meta">${bought.length} of ${getTalentPoints(level)} spent</p>
      ${stats}
      ${warnings.map(text => `<p class="cb-points-warning">${text}</p>`).join("")}
    `;
  }

  /** Explain that this is someone else's build, or that part of it is gone from the game. */
  function renderNotice() {
    const missing = sharing.missing
      ? `<p>${sharing.missing} ${sharing.missing === 1 ? "choice in this build isn't" : "choices in this build aren't"} in the game anymore, so ${sharing.missing === 1 ? "it was" : "they were"} left out.</p>`
      : "";
    if ( !sharing.isShared ) return missing;
    const hasSaved = sharing.hasSavedBuild();
    return `
      <p>You opened a shared build.${hasSaved ? " Your own build is still saved." : ""}</p>
      ${missing}
      <button type="button" data-action="keep">${hasSaved ? "Replace my build with this" : "Save as my build"}</button>
      <button type="button" data-action="close">${hasSaved ? "Back to my build" : "Close"}</button>
    `;
  }

  /**
   * Add the fields for choosing a level and background, which show the talent points left, and the button for sharing.
   * @param {HTMLElement} container
   * @param {object} options
   * @param {Function} options.id       Gets the full id for an element in this panel
   * @param {object} options.build
   * @returns {{refresh: () => void}}
   */
  function mountHeroPicker(container, {id, build}) {
    container.innerHTML = `
      <div class="cb-notice" id="${id("notice")}" role="status"></div>
      <h3><label for="${id("level")}">Character level</label></h3>
      <p class="meta" id="${id("level-hint")}">Enter a level from 1 to ${MAX_LEVEL} to track talent points. Leave it blank for no limit.</p>
      <input type="number" class="cb-level-input" id="${id("level")}" min="1" max="${MAX_LEVEL}" step="1" placeholder="Any" aria-describedby="${id("level-hint")}">
      <h3 class="cb-background-title"><label for="${id("background")}">Background</label></h3>
      <select class="cb-example-select" id="${id("background")}">
        <option value="">None</option>
        ${BACKGROUNDS.map(b => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`).join("")}
      </select>
      <p class="meta" id="${id("background-talents")}"></p>
      <div class="cb-points" id="${id("points")}" aria-live="polite"></div>
      <div class="cb-share">
        <button type="button" id="${id("copy-link")}">Copy link to this build</button>
        <p class="meta" id="${id("copy-status")}" role="status"></p>
        <input type="text" class="cb-level-input" id="${id("link")}" aria-label="Link to this build" readonly hidden>
      </div>
    `;
    const find = suffix => container.querySelector(`#${id(suffix)}`);
    const [notice, input, select, backgroundTalents, points, copyStatus, link] =
      ["notice", "level", "background", "background-talents", "points", "copy-status", "link"].map(find);

    function getLevel() {
      const value = input.valueAsNumber;
      return Number.isNaN(value) ? null : Math.min(Math.max(Math.trunc(value), 1), MAX_LEVEL);
    }

    function refresh() {
      const {level, granted} = build.plan;
      // Don't change the number while someone is still typing it
      if ( getLevel() !== level ) input.value = level ?? "";
      select.value = build.state.background ?? "";
      const count = `${granted.length} of ${BACKGROUND_TALENTS} free talents`;
      backgroundTalents.textContent = granted.length
        ? `${count}: ${granted.map(t => t.name).join(", ")}`
        : `${count}. Choose a background to get them.`;
      points.innerHTML = renderPoints(build.plan);
      notice.innerHTML = renderNotice();
      // Any link that was copied is for the build as it was
      copyStatus.textContent = "";
      link.hidden = true;
    }

    input.addEventListener("input", () => build.update({level: getLevel()}));
    // Show the level that's actually being used, such as the maximum after entering a higher number
    input.addEventListener("change", () => { input.value = getLevel() ?? ""; });
    select.addEventListener("change", () => build.update({background: select.value || null}));

    notice.addEventListener("click", e => {
      if ( e.target.dataset.action === "keep" ) {
        const undo = sharing.hasSavedBuild() ? sharing.snapshot() : null;
        sharing.keepShared();
        if ( undo ) showUndo("Replaced your build.", undo);
      }
      else if ( e.target.dataset.action === "close" ) sharing.closeShared();
    });

    find("copy-link").addEventListener("click", async () => {
      const url = sharing.getLink();
      try {
        await navigator.clipboard.writeText(url);
        copyStatus.textContent = "Link copied.";
      } catch {
        copyStatus.textContent = "Couldn't copy the link. You can copy it from here:";
        link.value = url;
        link.hidden = false;
        link.select();
      }
    });
    return {refresh};
  }

  /* -------------------------------------------- */
  /*  Tree panel                                  */
  /* -------------------------------------------- */

  function renderPanel(id, {followsRules}) {
    const legend = Object.entries(ABILITY_COLORS)
      .map(([ability, color]) => `<span class="legend-item"><i style="background:${color}"></i>${escapeHtml(ability)}</span>`)
      .join("");
    const availableLegend = followsRules
      ? `<span class="legend-item"><i class="legend-available"></i>can take next</span>`
      : "";
    return `
      <div class="tree-explorer cb-explorer">
        <aside class="tree-sidebar tree-sidebar--left">
          ${followsRules ? `<div class="cb-hero-card"></div>` : ""}
          <div class="example-card"></div>
          <details class="selected-talents-card" open>
            <summary><h3>Selected Talents</h3></summary>
            <p class="meta" id="${id("count")}">0 talents selected</p>
            <ul class="selected-talent-list" id="${id("selected")}"></ul>
          </details>
          <details class="selected-talents-card" id="${id("order-card")}">
            <summary><h3>Order by level</h3></summary>
            <div id="${id("order")}"></div>
          </details>
        </aside>
        <div class="tree-viewport" id="${id("viewport")}">
          <svg id="${id("svg")}"></svg>
          <div class="tree-controls">
            <button type="button" id="${id("reset")}">Reset view</button>
            <input type="search" id="${id("find")}" placeholder="Find talents on the tree..." aria-label="Find talents on the tree">
            <span class="tree-find-count" id="${id("find-count")}" role="status"></span>
          </div>
          <div class="tree-legend" id="${id("legend")}">${legend}${availableLegend}</div>
          <section class="node-panel" id="${id("node-panel")}" aria-label="Talents on this node" hidden></section>
        </div>
      </div>
    `;
  }

  /**
   * @param {object} talent
   * @param {object} build
   * @param {boolean} isMatch     Does the talent match the tree's search?
   */
  function renderTalentCard(talent, build, isMatch) {
    const {button, reasons, needs, owned} = renderAddControls(talent, build);
    return `
      <article class="node-talent${owned ? " node-talent--added" : ""}${isMatch ? " node-talent--match" : ""}">
        <div class="talent-card-header"><h4>${escapeHtml(talent.name)}</h4>${button}</div>
        ${reasons}
        <p class="meta">${needs}</p>
        <p>${escapeHtml(talent.description)}</p>
        ${renderActions(talent.actions)}
      </article>
    `;
  }

  /**
   * @param {object[]} talents
   * @param {object} plan
   * @param {Set<string>} plan.grantedIds        Talents from the hero's background, which can't be removed
   * @param {Set<string>} plan.disconnectedIds   Talents that nothing connects to
   * @param {boolean} followsRules
   */
  function renderSelectedTalents(talents, {grantedIds, disconnectedIds}, followsRules) {
    return talents.map(t => `
      <li>
        <span>
          ${escapeHtml(t.name)}
          ${followsRules && disconnectedIds.has(t.id) ? `<small class="cb-points-warning">Not connected</small>` : ""}
        </span>
        ${grantedIds.has(t.id)
          ? `<small class="selected-talent-source">Background</small>`
          : `<button type="button" class="remove-talent" data-talent-id="${escapeHtml(t.id)}" title="Remove" aria-label="Remove ${escapeHtml(t.name)}">&times;</button>`}
      </li>
    `).join("") || `<li class="selected-talent-empty">Click a node to add talents.</li>`;
  }

  /** Show which talents to take at each level. */
  function renderOrder({level, bought, granted}) {
    if ( !bought.length ) return `<p class="meta">Add some talents to see when to take them.</p>`;
    const {levels, stuck} = planOrder(bought, level ?? MAX_LEVEL, nodeById, granted);
    const getNames = talents => escapeHtml(talents.map(t => t.name).join(", "));
    return `
      <p class="meta">One order that works, if the hero's stats are chosen to suit it.</p>
      <ol class="level-order">
        ${levels.map(l => `<li><strong>Level ${l.level}</strong> ${getNames(l.talents)}</li>`).join("")}
      </ol>
      ${stuck.length ? `<p class="cb-points-warning">Couldn't fit by level ${level ?? MAX_LEVEL}: ${getNames(stuck)}</p>` : ""}
    `;
  }

  /**
   * Add a panel with a build picker, a list of selected talents, and its own talent tree.
   * @param {HTMLElement} container
   * @param {object} options
   * @param {string} options.idPrefix               Keeps element ids unique when there's more than one panel
   * @param {object[]} options.nodes
   * @param {object} options.build                  From createBuild. If it follows the rules, people can choose a
   *                                                level and background, and only add talents the hero could take.
   * @param {BuildPickerConfig} options.picker
   */
  function mountTreePanel(container, {idPrefix, nodes, build, picker}) {
    const {followsRules} = build;
    const id = suffix => `${idPrefix}-${suffix}`;
    const onTreeNodes = nodes.filter(n => n.onTree);
    const onTreePoints = onTreeNodes.map(n => n.point);

    container.innerHTML = renderPanel(id, {followsRules});
    const find = suffix => container.querySelector(`#${id(suffix)}`);
    const [svg, nodePanel, selectedList, selectedCount, search, searchCount, orderCard, order] =
      ["svg", "node-panel", "selected", "count", "find", "find-count", "order-card", "order"].map(find);

    const {g, nodeG} = buildGraph(svg, nodes, nodeById);
    const shapes = [...nodeG.querySelectorAll(".tte-node")].map(shape => {
      const node = nodeById.get(shape.dataset.nodeId);
      return {shape, node, talents: node.talentIds.map(tid => talentById.get(tid))};
    });

    let selectedNode = null;
    let view = fitToView(svg, g, onTreePoints);

    const heroPicker = followsRules ? mountHeroPicker(container.querySelector(".cb-hero-card"), {id, build}) : null;

    function setView(next) {
      view = next;
      g.setAttribute("transform", `translate(${view.tx},${view.ty}) scale(${view.scale})`);
    }

    /* The talents on the selected node */

    function refreshNodePanel() {
      nodePanel.hidden = !selectedNode;
      if ( !selectedNode ) {
        nodePanel.innerHTML = "";
        return;
      }
      const query = getQuery();
      const talents = selectedNode.talentIds.map(tid => talentById.get(tid)).filter(Boolean);
      nodePanel.innerHTML = `
        <header class="node-panel-header">
          <h3>${talents.length} talent${talents.length === 1 ? "" : "s"}</h3>
          <button type="button" class="node-panel-close" aria-label="Close">&times;</button>
        </header>
        ${talents.map(t => renderTalentCard(t, build, Boolean(query) && talentMatches(t, query))).join("")
          || `<p class="node-panel-empty">No talents here.</p>`}
      `;
    }

    function selectNode(node) {
      selectedNode = node;
      for ( const {shape, node: other} of shapes ) shape.classList.toggle("tte-node--selected", other === node);
      refreshNodePanel();
      if ( !node ) return;
      nodePanel.scrollTop = 0;
      // Move the tree if the panel would cover the node. On a phone the panel is across the bottom instead of on the right.
      const isAcross = nodePanel.offsetWidth > svg.clientWidth * 0.8;
      const overlapX = isAcross ? 0 : view.tx + (node.point.x * view.scale) - (nodePanel.offsetLeft - PANEL_GAP);
      const overlapY = isAcross ? view.ty + (node.point.y * view.scale) - (nodePanel.offsetTop - PANEL_GAP) : 0;
      if ( (overlapX > 0) || (overlapY > 0) ) {
        setView({...view, tx: view.tx - Math.max(overlapX, 0), ty: view.ty - Math.max(overlapY, 0)});
      }
    }

    activateAddButtons(nodePanel, build);
    nodePanel.addEventListener("click", e => {
      if ( e.target.closest(".node-panel-close") ) selectNode(null);
    });

    /* Finding talents on the tree */

    const getQuery = () => search.value.trim().toLowerCase();

    function refreshSearch() {
      const query = getQuery();
      const matches = new Set();
      for ( const {shape, talents} of shapes ) {
        const found = query ? talents.filter(t => talentMatches(t, query)) : [];
        for ( const talent of found ) matches.add(talent);
        shape.classList.toggle("tte-node--match", found.length > 0);
      }
      svg.classList.toggle("searching", Boolean(query));
      searchCount.textContent = query ? `${matches.size || "No"} match${matches.size === 1 ? "" : "es"}` : "";
      refreshNodePanel();
    }

    search.addEventListener("input", refreshSearch);

    /* The build */

    function refreshBuild() {
      const {plan} = build;
      const {talents: owned, ownedIds, grantedIds} = plan;
      for ( const {shape, talents} of shapes ) {
        shape.classList.toggle("tte-node--owned", talents.some(t => ownedIds.has(t.id)));
        shape.classList.toggle("tte-node--available",
          followsRules && talents.some(t => !ownedIds.has(t.id) && !build.getLockReasons(t).length));
      }
      selectedCount.textContent = `${owned.length} talent${owned.length === 1 ? "" : "s"} selected${grantedIds.size ? `, including ${grantedIds.size} from your background` : ""}`;
      selectedList.innerHTML = renderSelectedTalents(sortByName(owned), plan, followsRules);
      heroPicker?.refresh();
      if ( customize ) customize.disabled = !owned.length;
      refreshNodePanel();
      refreshOrder();
    }

    function refreshOrder() {
      if ( orderCard.open ) order.innerHTML = renderOrder(build.plan);
    }

    orderCard.addEventListener("toggle", refreshOrder);

    selectedList.addEventListener("click", e => {
      const {talentId} = e.target.dataset;
      if ( talentId ) build.toggle(talentId);
    });

    const {wasDragged} = activatePanZoom(svg, g, () => view, setView);

    find("reset").addEventListener("click", () => {
      selectNode(null);
      setView(fitToView(svg, g, onTreePoints));
    });

    svg.addEventListener("click", e => {
      if ( wasDragged() ) return;
      const node = findNode(e, onTreeNodes, view);
      if ( node !== selectedNode ) selectNode(node);
    });

    const buildPicker = mountBuildPicker(container.querySelector(".example-card"), {
      ...picker, id,
      onChoose: (talentIds, replace) => {
        selectNode(null);
        if ( replace ) build.update({talentIds});
        else build.add(talentIds);
      },
      onClear: () => {
        const undo = build.state.talentIds.length ? build.snapshot() : null;
        selectNode(null);
        build.update({talentIds: []});
        if ( undo ) showUndo("Cleared all talents.", undo);
      }
    });

    const customize = find("customize");
    customize?.addEventListener("click", () => {
      const {neededLevel, scoreLevel} = build.plan;
      const level = Math.max(neededLevel, scoreLevel);
      const undo = sharing.hasSavedBuild() || sharing.isShared ? sharing.snapshot() : null;
      sharing.replace({level: level > MAX_LEVEL ? null : level, background: null, talentIds: build.state.talentIds});
      if ( undo ) showUndo("Replaced your build with a copy of this one.", undo);
    });

    build.subscribe(({loaded}) => {
      hideUndo(); // Undoing would also lose this change
      if ( loaded ) buildPicker.clearSummary();
      refreshBuild();
    });
    refreshBuild();
  }

  /* -------------------------------------------- */
  /*  Tool                                        */
  /* -------------------------------------------- */

  const PICKERS = {
    own: {
      builds: window.SIGNATURE_BUILDS,
      title: "Signature builds",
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
      replaceSelection: true,
      canCustomize: true
    }
  };

  (window.CrucibleTools = window.CrucibleTools || []).push({
    id: "character-builder",
    label: "Character builder",

    async mount(container) {
      const nodes = window.TREE_NODES;
      if ( !nodes ) {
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
            {idPrefix: `cb-${tabName}`, nodes, picker: PICKERS[tabName], build: tabName === "own" ? ownBuild : createBuild()});
        }
      }

      for ( const item of tabNavItems ) item.addEventListener("click", () => activateTab(item.dataset.tab));

      activateTab("own");
      ownBuild.subscribe(({loaded}) => {
        if ( loaded ) activateTab("own");
      });
    }
  });
})();
