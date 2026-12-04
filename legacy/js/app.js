/* ============================================================
   js/app.js — orchestrator. Wires modules together after auth.
   Load order: leaflet, data, map, filters, extras, auth, app.
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};
  var booted = false;
  var rendered = { reports: false, pipeline: false, tasks: false };

  function boot(user) {
    if (booted) return; booted = true;
    Q1.currentUser = user || Q1.currentUser || null;

    var detailPanel = document.getElementById("detail-panel");

    // Today dashboard is the landing view
    if (Q1.Today && Q1.Today.render) Q1.Today.render(document.getElementById("view-today"));
    updateTasksBadge();

    // detail panel overlays the stock sidebar when a pin is selected
    function showDetail(building) {
      if (!building || !(Q1.Detail && Q1.Detail.render) || !detailPanel) return;
      Q1.Detail.render(building, detailPanel);
      var back = document.createElement("button");
      back.className = "q-btn ghost";
      back.style.cssText = "margin:12px 16px 2px;";
      back.textContent = "← Back to list";
      back.addEventListener("click", function () { detailPanel.classList.remove("show"); });
      detailPanel.insertBefore(back, detailPanel.firstChild);
      detailPanel.classList.add("show");
    }

    // 1. Map
    if (Q1.Map && Q1.Map.init) {
      Q1.Map.init("map");
      if (Q1.Map.onSelect) Q1.Map.onSelect(showDetail);
    }

    // 2. Filters drive what the map shows
    if (Q1.Filters && Q1.Filters.init) {
      Q1.Filters.init(function (filtered) {
        if (Q1.Map && Q1.Map.render) Q1.Map.render(filtered);
      });
    } else if (Q1.Map && Q1.Map.render) {
      Q1.Map.render((Q1.data && Q1.data.buildings) || []);
    }

    // 4. Nav tabs
    var navButtons = document.querySelectorAll(".nav button[data-view]");
    var views = {
      today: document.getElementById("view-today"),
      map: document.getElementById("view-map"),
      pipeline: document.getElementById("view-pipeline"),
      tasks: document.getElementById("view-tasks"),
      reports: document.getElementById("view-reports")
    };
    Array.prototype.forEach.call(navButtons, function (btn) {
      btn.addEventListener("click", function () {
        var v = btn.getAttribute("data-view");
        Array.prototype.forEach.call(navButtons, function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        Object.keys(views).forEach(function (k) { if (views[k]) views[k].classList.toggle("active", k === v); });
        lazyRender(v, views[v]);
        if (v === "map" && Q1.Map && Q1.Map.resize) setTimeout(Q1.Map.resize, 50);
      });
    });
  }

  function lazyRender(view, container) {
    if (!container) return;
    if (view === "reports" && !rendered.reports && Q1.Reports && Q1.Reports.render) { Q1.Reports.render(container); rendered.reports = true; }
    if (view === "pipeline" && !rendered.pipeline && Q1.Pipeline && Q1.Pipeline.render) { Q1.Pipeline.render(container); rendered.pipeline = true; }
    if (view === "tasks" && !rendered.tasks && Q1.Tasks && Q1.Tasks.render) { Q1.Tasks.render(container); rendered.tasks = true; }
  }

  function updateTasksBadge() {
    var badge = document.getElementById("tasks-badge");
    if (!badge) return;
    var d = (Q1.data) || {}, bs = d.buildings || [];
    var TODAY = new Date((d.meta && d.meta.today) || "2026-12-02");
    var within = function (expiry) {
      if (!expiry) return false;
      var m = (new Date(expiry) - TODAY) / (1000 * 60 * 60 * 24 * 30.4);
      return m >= -1 && m <= 6;
    };
    var count = 0;
    bs.forEach(function (b) {
      (b.units || []).forEach(function (u) { if (u.lease && within(u.lease.expiry)) count++; });
      (b.notes || []).forEach(function (n) { if (/revisit|follow up|follow-up|call back|chase|rates|clearance|confirm|viewing|mandate|downsize|relocate|testing the market|circle back/i.test(n.text || "")) count++; });
    });
    badge.textContent = count ? String(count) : "";
    badge.style.display = count ? "" : "none";
  }

  // called by auth.js on successful sign-in
  Q1.onAuthed = function (user) { boot(user); };
})();
