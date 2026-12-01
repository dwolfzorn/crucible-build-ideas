/** Helpers shared by every tool on the page. */
(function() {
  function escapeHtml(str = "") {
    return String(str).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c]));
  }

  function uniqueSorted(values) {
    return [...new Set(values)].sort();
  }

  window.CrucibleUtil = {escapeHtml, uniqueSorted};
})();
