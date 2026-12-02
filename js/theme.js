/* js/theme.js — light/dark theme toggle, persisted in localStorage */
(function () {
  window.Q1 = window.Q1 || {};
  var KEY = "q1_theme";
  var btn = document.getElementById("btn-theme");

  function apply(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    if (btn) btn.textContent = theme === "dark" ? "Light mode" : "Dark mode";
  }
  function current() {
    try { return localStorage.getItem(KEY) || "light"; } catch (e) { return "light"; }
  }
  function toggle() {
    var next = current() === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch (e) {}
    apply(next);
    // let the map re-fit tiles if visible
    if (window.Q1.Map && Q1.Map.resize) setTimeout(Q1.Map.resize, 60);
  }

  apply(current());
  if (btn) btn.addEventListener("click", toggle);
  Q1.Theme = { toggle: toggle, apply: apply, current: current };
})();
