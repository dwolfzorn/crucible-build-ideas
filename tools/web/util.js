/** Helpers shared by every tool on the page. */
(function() {
  function escapeHtml(str = "") {
    return String(str).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c]));
  }

  function uniqueSorted(values) {
    return [...new Set(values)].sort();
  }

  /** Does a talent's name, description, or actions include this text? The text must be lowercase. */
  function talentMatches(talent, text) {
    const actionText = talent.actions.flatMap(a => [a.name, a.description]);
    return [talent.name, talent.description, ...actionText].join(" ").toLowerCase().includes(text);
  }

  const UNDO_SECONDS = 10;
  let undoMessage;
  let undoTimer;

  function hideUndo() {
    clearTimeout(undoTimer);
    undoMessage?.remove();
    undoMessage = null;
  }

  /**
   * Show a message with an Undo button for a short time.
   * @param {string} text
   * @param {() => void} onUndo
   */
  function showUndo(text, onUndo) {
    hideUndo();
    undoMessage = document.createElement("div");
    undoMessage.className = "undo-message";
    undoMessage.setAttribute("role", "status");
    undoMessage.innerHTML = `<span>${escapeHtml(text)}</span> <button type="button" class="link-button">Undo</button>`;
    undoMessage.querySelector("button").addEventListener("click", () => {
      hideUndo();
      onUndo();
    });
    document.body.appendChild(undoMessage);
    undoTimer = setTimeout(hideUndo, UNDO_SECONDS * 1000);
  }

  window.CrucibleUtil = {escapeHtml, uniqueSorted, talentMatches, showUndo, hideUndo};
})();
