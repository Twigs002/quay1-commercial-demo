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

    var detailPanel = document.getElementById("detail-panel");

    // 1. Map
    if (Q1.Map && Q1.Map.init) {
      Q1.Map.init("map");
      if (Q1.Map.onSelect) {
        Q1.Map.onSelect(function (building) {
          if (Q1.Detail && Q1.Detail.render) Q1.Detail.render(building, detailPanel);
        });
      }
    }

    // 2. Filters drive what the map shows
    if (Q1.Filters && Q1.Filters.init) {
      Q1.Filters.init(function (filtered) {
        if (Q1.Map && Q1.Map.render) Q1.Map.render(filtered);
      });
    } else if (Q1.Map && Q1.Map.render) {
      Q1.Map.render((Q1.data && Q1.data.buildings) || []);
    }

    // 3. Empty detail state
    if (Q1.Detail && Q1.Detail.render) Q1.Detail.render(null, detailPanel);

    // 4. Nav tabs
    var navButtons = document.querySelectorAll(".nav button[data-view]");
    var views = {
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

  // called by auth.js on successful sign-in
  Q1.onAuthed = function (user) { boot(user); };
})();
