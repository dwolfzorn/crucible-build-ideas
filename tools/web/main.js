const TOOLS = window.CrucibleTools || [];
const {sharing} = window.CrucibleHeroBuild;

const nav = document.getElementById("tool-nav");
const panel = document.getElementById("tool-panel");
const containers = new Map();

/**
 * Show a tool. Each one is only loaded the first time it's opened, then hidden when it isn't in use,
 * so that switching between tools doesn't lose a build or search.
 */
function activate(tool) {
  for ( const li of nav.children ) li.classList.toggle("active", li.dataset.id === tool.id);
  for ( const [id, container] of containers ) container.hidden = id !== tool.id;
  if ( containers.has(tool.id) ) return;

  // Add the container before loading the tool, because the talent trees measure their size as they load
  const container = document.createElement("div");
  containers.set(tool.id, container);
  panel.appendChild(container);
  tool.mount(container);
}

for ( const tool of TOOLS ) {
  const li = document.createElement("li");
  li.textContent = tool.label;
  li.dataset.id = tool.id;
  li.addEventListener("click", () => activate(tool));
  nav.appendChild(li);
}

const openTool = id => activate(TOOLS.find(t => t.id === id));
window.CrucibleUtil.openTool = openTool;

/** Open a build from a link that's pasted into this tab. Links in a new tab are opened as the page loads. */
window.addEventListener("hashchange", () => {
  sharing.open();
  if ( sharing.isShared ) openTool("character-builder");
});

if ( sharing.isShared ) openTool("character-builder");
else activate(TOOLS[0]);
