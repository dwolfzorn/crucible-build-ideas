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

  window.CrucibleUtil = {escapeHtml, uniqueSorted, talentMatches};
})();
