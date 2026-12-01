(function() {
  const {escapeHtml, uniqueSorted} = window.CrucibleUtil;
  const {renderActions} = window.CrucibleTreeView;

  function matches(spell, {query, rune, gesture, inflection}) {
    if ( query ) {
      const componentText = [...spell.runes, ...spell.gestures, ...spell.inflections]
        .flatMap(c => [c.label, ...c.grantedBy.map(t => t.name)]);
      const actionText = spell.actions.flatMap(a => [a.name, a.description]);
      const haystack = [spell.name, spell.description, ...componentText, ...actionText].join(" ").toLowerCase();
      if ( !haystack.includes(query) ) return false;
    }
    if ( rune && !spell.runes.some(c => c.id === rune) ) return false;
    if ( gesture && !spell.gestures.some(c => c.id === gesture) ) return false;
    if ( inflection && !spell.inflections.some(c => c.id === inflection) ) return false;
    return true;
  }

  function renderEquationTerm(label, className, components) {
    const chips = components.length
      ? components.map(c => `<span class="spell-eq-chip ${className}">${escapeHtml(c.label)}</span>`)
        .join(`<span class="spell-eq-chip-op">and</span>`)
      : `<span class="spell-eq-term--empty">no ${escapeHtml(label.toLowerCase())}</span>`;
    return `
      <div class="spell-eq-term">
        <span class="spell-eq-term-label">${escapeHtml(label)}</span>
        <div class="spell-eq-chips">${chips}</div>
      </div>
    `;
  }

  function renderEquation(spell) {
    return `
      <div class="spell-equation">
        <div class="spell-equation-terms">
          ${renderEquationTerm("Rune", "spell-eq-chip--rune", spell.runes)}
          <span class="spell-eq-op">+</span>
          ${renderEquationTerm("Gesture", "spell-eq-chip--gesture", spell.gestures)}
          <span class="spell-eq-op">+</span>
          ${renderEquationTerm("Inflection", "spell-eq-chip--inflection", spell.inflections)}
        </div>
      </div>
    `;
  }

  function renderSpellCard(spell) {
    return `
      <div class="talent-card spell-card">
        ${renderEquation(spell)}
        <h3>${escapeHtml(spell.name)} <small>[${escapeHtml(spell.id)}]</small></h3>
        <p>${escapeHtml(spell.description)}</p>
        ${renderActions(spell.actions)}
      </div>
    `;
  }

  (window.CrucibleTools = window.CrucibleTools || []).push({
    id: "spell-search",
    label: "Iconic spell search",

    async mount(container) {
      const spells = window.SPELLS;
      if ( !spells ) {
        container.innerHTML = `<p>Could not load spell data. Run <code>npm run data</code>, then <code>npm run build</code>.</p>`;
        return;
      }

      const runes = uniqueSorted(spells.flatMap(s => s.runes.map(c => c.id)))
        .map(id => spells.flatMap(s => s.runes).find(c => c.id === id));
      const gestures = uniqueSorted(spells.flatMap(s => s.gestures.map(c => c.id)))
        .map(id => spells.flatMap(s => s.gestures).find(c => c.id === id));
      const inflections = uniqueSorted(spells.flatMap(s => s.inflections.map(c => c.id)))
        .map(id => spells.flatMap(s => s.inflections).find(c => c.id === id));

      const optionList = components => components
        .map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`).join("");

      container.innerHTML = `
        <h2 class="panel-title">Iconic Spell Search</h2>
        <p class="panel-description">Iconic Spells are fixed spell compositions learned through mastery of their components. Each requires a specific combination of Runes, Gestures, and Inflections, all of which must be known before the spell can be learned.</p>
        <div class="filters">
          <input type="text" id="ss-query" placeholder="Search name, description, components...">
          <select id="ss-rune"><option value="">Any rune</option>${optionList(runes)}</select>
          <select id="ss-gesture"><option value="">Any gesture</option>${optionList(gestures)}</select>
          <select id="ss-inflection"><option value="">Any inflection</option>${optionList(inflections)}</select>
        </div>
        <div class="result-count" id="ss-count"></div>
        <div id="ss-results"></div>
      `;

      const query = container.querySelector("#ss-query");
      const rune = container.querySelector("#ss-rune");
      const gesture = container.querySelector("#ss-gesture");
      const inflection = container.querySelector("#ss-inflection");
      const results = container.querySelector("#ss-results");
      const count = container.querySelector("#ss-count");

      function render() {
        const filters = {
          query: query.value.trim().toLowerCase(),
          rune: rune.value,
          gesture: gesture.value,
          inflection: inflection.value
        };
        const filtered = spells.filter(s => matches(s, filters));
        count.textContent = `${filtered.length} of ${spells.length} iconic spells`;
        results.innerHTML = filtered.map(renderSpellCard).join("") || "<p>No spells matched.</p>";
      }

      for ( const el of [query, rune, gesture, inflection] ) el.addEventListener("input", render);
      render();
    }
  });
})();
