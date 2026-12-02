/* ============================================================
   js/filters.js — Q1.Filters
   Filter bar + owner search + tenant-requirement matcher.
   Attaches to window.Q1.Filters. Vanilla JS, no deps.
   Touches only #filter-bar, #owner-search, #enquiry-panel.
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};

  var onChange = null;      // caller's callback -> onChange(filteredBuildings)
  var els = {};             // cached control elements

  /* ---- defensive data access ------------------------------- */
  function data() { return (window.Q1 && Q1.data) || {}; }
  function buildings() { var d = data(); return Array.isArray(d.buildings) ? d.buildings : []; }
  function owners() { var d = data(); return Array.isArray(d.owners) ? d.owners : []; }
  function units(b) { return (b && Array.isArray(b.units)) ? b.units : []; }

  function uniqueSorted(values) {
    var seen = {}, out = [];
    values.forEach(function (v) {
      if (v == null || v === "") return;
      var k = String(v);
      if (!seen[k]) { seen[k] = 1; out.push(k); }
    });
    out.sort(function (a, b) { return a.localeCompare(b); });
    return out;
  }

  /* ---- small DOM helpers ----------------------------------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function option(value, label) {
    var o = document.createElement("option");
    o.value = value; o.textContent = label;
    return o;
  }
  function ctl(labelText, control) {
    var wrap = el("div", "ctl");
    wrap.appendChild(el("label", null, labelText));
    wrap.appendChild(control);
    return wrap;
  }
  function numInput(placeholder) {
    var i = document.createElement("input");
    i.type = "number"; i.min = "0"; i.step = "1";
    if (placeholder) i.placeholder = placeholder;
    return i;
  }
  function numVal(input) {
    if (!input) return null;
    var v = parseFloat(input.value);
    return (isNaN(v)) ? null : v;
  }

  function money(n) {
    if (n == null || isNaN(n)) return null;
    return "R" + Number(n).toLocaleString("en-ZA");
  }

  /* ---- styles (prefixed q1fl-) ----------------------------- */
  function injectStyles() {
    if (document.getElementById("q1fl-styles")) return;
    var css = "" +
      "#filter-bar .q1fl-count{margin-left:auto;font-size:11.5px;color:var(--muted);font-weight:600;white-space:nowrap;}" +
      "#filter-bar .q1fl-count b{color:var(--navy);}" +
      ".q1fl-label{font-size:9.5px;text-transform:uppercase;letter-spacing:.6px;color:var(--muted);font-weight:600;margin-bottom:5px;display:block;}" +
      ".q1fl-ochips{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px;}" +
      ".q1fl-ochip{cursor:pointer;display:inline-flex;align-items:center;gap:6px;max-width:100%;}" +
      ".q1fl-ochip:hover{border-color:var(--royal);color:var(--royal);}" +
      ".q1fl-ochip .n{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      ".q1fl-ochip .c{color:var(--muted);font-size:10px;white-space:nowrap;}" +
      ".q1fl-enq{padding:12px 14px;}" +
      ".q1fl-enq .q1fl-title{font-family:var(--serif);color:var(--navy);font-size:14px;font-weight:600;margin-bottom:9px;}" +
      ".q1fl-enq .q1fl-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:9px;}" +
      ".q1fl-enq .ctl input,.q1fl-enq .ctl select{width:100%;}" +
      ".q1fl-enq .q-btn{width:100%;}" +
      ".q1fl-results{margin-top:10px;display:flex;flex-direction:column;gap:6px;max-height:230px;overflow-y:auto;}" +
      ".q1fl-row{border:1px solid var(--line);border-radius:7px;padding:8px 10px;cursor:pointer;background:#fff;transition:border-color .12s,box-shadow .12s;}" +
      ".q1fl-row:hover{border-color:var(--royal);box-shadow:var(--shadow);}" +
      ".q1fl-row .top{display:flex;align-items:center;justify-content:space-between;gap:8px;}" +
      ".q1fl-row .bn{font-weight:600;color:var(--navy);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      ".q1fl-row .sub{color:var(--muted);font-size:11px;margin-top:2px;}" +
      ".q1fl-row .specs{font-size:11.5px;color:var(--ink2);margin-top:4px;}" +
      ".q1fl-row .specs b{color:var(--navy);font-weight:600;}" +
      ".q1fl-empty{color:var(--muted);font-size:12px;text-align:center;padding:16px 8px;}";
    var s = el("style");
    s.id = "q1fl-styles";
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* ========================================================= */
  /*  FILTER BAR                                               */
  /* ========================================================= */
  function buildFilterBar() {
    var bar = document.getElementById("filter-bar");
    if (!bar) return;
    bar.innerHTML = "";

    // Suburb
    els.suburb = document.createElement("select");
    els.suburb.appendChild(option("", "All suburbs"));
    uniqueSorted(buildings().map(function (b) { return b.suburb; }))
      .forEach(function (s) { els.suburb.appendChild(option(s, s)); });

    // Status
    els.status = document.createElement("select");
    [["", "All statuses"], ["available", "Available"], ["let", "Let"], ["for_sale", "For sale"]]
      .forEach(function (p) { els.status.appendChild(option(p[0], p[1])); });

    // Unit size min / max
    els.sizeMin = numInput("min");
    els.sizeMax = numInput("max");

    // Min amps
    els.amps = numInput("amps");

    // Zoning
    els.zoning = document.createElement("select");
    els.zoning.appendChild(option("", "All zoning"));
    uniqueSorted(buildings().map(function (b) { return b.zoning; }))
      .forEach(function (z) { els.zoning.appendChild(option(z, z)); });

    // Reset
    var reset = el("button", "q-btn ghost", "Reset");
    reset.type = "button";
    reset.addEventListener("click", resetAll);

    // Live count
    els.count = el("div", "q1fl-count");

    bar.appendChild(ctl("Suburb", els.suburb));
    bar.appendChild(ctl("Status", els.status));
    bar.appendChild(ctl("Size min m²", els.sizeMin));
    bar.appendChild(ctl("Size max m²", els.sizeMax));
    bar.appendChild(ctl("Min amps", els.amps));
    bar.appendChild(ctl("Zoning", els.zoning));
    bar.appendChild(reset);
    bar.appendChild(els.count);

    ["suburb", "status", "sizeMin", "sizeMax", "amps", "zoning"].forEach(function (k) {
      var ev = (els[k].tagName === "SELECT") ? "change" : "input";
      els[k].addEventListener(ev, recompute);
    });
  }

  function resetAll() {
    ["suburb", "status", "zoning"].forEach(function (k) { if (els[k]) els[k].value = ""; });
    ["sizeMin", "sizeMax", "amps"].forEach(function (k) { if (els[k]) els[k].value = ""; });
    if (els.ownerSearch) els.ownerSearch.value = "";
    recompute();
  }

  // A building passes the filter bar if it matches suburb/status/zoning AND
  // (when size/amps constraints are set) at least one unit satisfies them.
  function passesFilterBar(b) {
    var suburb = els.suburb ? els.suburb.value : "";
    var status = els.status ? els.status.value : "";
    var zoning = els.zoning ? els.zoning.value : "";
    var sMin = numVal(els.sizeMin), sMax = numVal(els.sizeMax), aMin = numVal(els.amps);

    if (suburb && String(b.suburb) !== suburb) return false;
    if (status && String(b.status) !== status) return false;
    if (zoning && String(b.zoning) !== zoning) return false;

    if (sMin == null && sMax == null && aMin == null) return true;

    return units(b).some(function (u) {
      var sz = Number(u.sizeSqm), amp = Number(u.amps);
      if (sMin != null && !(sz >= sMin)) return false;
      if (sMax != null && !(sz <= sMax)) return false;
      if (aMin != null && !(amp >= aMin)) return false;
      return true;
    });
  }

  /* ========================================================= */
  /*  OWNER SEARCH                                             */
  /* ========================================================= */
  function buildOwnerSearch() {
    var host = document.getElementById("owner-search");
    if (!host) return;
    host.innerHTML = "";

    host.appendChild(el("label", "q1fl-label", "Search owner / company"));
    els.ownerSearch = document.createElement("input");
    els.ownerSearch.type = "text";
    els.ownerSearch.className = "q-input";
    els.ownerSearch.placeholder = "e.g. Growthpoint, Leo Chetty…";
    host.appendChild(els.ownerSearch);

    els.ownerChips = el("div", "q1fl-ochips");
    host.appendChild(els.ownerChips);

    els.ownerSearch.addEventListener("input", recompute);
  }

  // Owners matching the current query (empty -> null = no constraint).
  function matchedOwners() {
    var q = (els.ownerSearch ? els.ownerSearch.value : "").trim().toLowerCase();
    if (!q) return null;
    return owners().filter(function (o) {
      return ["companyName", "entityName", "contact"].some(function (f) {
        return o[f] && String(o[f]).toLowerCase().indexOf(q) !== -1;
      });
    });
  }

  function ownerBuildings(ownerId) {
    return buildings().filter(function (b) {
      return Array.isArray(b.ownerIds) && b.ownerIds.indexOf(ownerId) !== -1;
    });
  }

  function renderOwnerChips(matched) {
    if (!els.ownerChips) return;
    els.ownerChips.innerHTML = "";
    if (!matched) return;
    if (!matched.length) {
      els.ownerChips.appendChild(el("div", "q1fl-empty", "No owners match"));
      return;
    }
    matched.forEach(function (o) {
      var owned = ownerBuildings(o.id);
      var chip = el("div", "q-chip q1fl-ochip");
      chip.title = "Focus first property";
      chip.appendChild(el("span", "n", o.companyName || o.entityName || o.contact || "Owner"));
      chip.appendChild(el("span", "c", "· " + owned.length + " building" + (owned.length === 1 ? "" : "s")));
      chip.addEventListener("click", function () {
        if (owned.length && Q1.Map && Q1.Map.focus) Q1.Map.focus(owned[0].id);
      });
      els.ownerChips.appendChild(chip);
    });
  }

  /* ========================================================= */
  /*  ENQUIRY / REQUIREMENT MATCHER                           */
  /* ========================================================= */
  function buildEnquiry() {
    var host = document.getElementById("enquiry-panel");
    if (!host) return;
    host.innerHTML = "";

    var wrap = el("div", "q1fl-enq");
    wrap.appendChild(el("div", "q1fl-title", "Tenant requirement → match"));

    var grid = el("div", "q1fl-grid");
    els.enqSizeMin = numInput("min");
    els.enqSizeMax = numInput("max");
    els.enqAmps = numInput("amps");
    els.enqSuburb = document.createElement("select");
    els.enqSuburb.appendChild(option("", "Any suburb"));
    uniqueSorted(buildings().map(function (b) { return b.suburb; }))
      .forEach(function (s) { els.enqSuburb.appendChild(option(s, s)); });

    grid.appendChild(ctl("Size min m²", els.enqSizeMin));
    grid.appendChild(ctl("Size max m²", els.enqSizeMax));
    grid.appendChild(ctl("Min amps", els.enqAmps));
    grid.appendChild(ctl("Suburb", els.enqSuburb));
    wrap.appendChild(grid);

    var find = el("button", "q-btn gold", "Find units");
    find.type = "button";
    find.addEventListener("click", runEnquiry);
    wrap.appendChild(find);

    els.enqResults = el("div", "q1fl-results");
    wrap.appendChild(els.enqResults);

    host.appendChild(wrap);
  }

  function runEnquiry() {
    if (!els.enqResults) return;
    var sMin = numVal(els.enqSizeMin), sMax = numVal(els.enqSizeMax);
    var aMin = numVal(els.enqAmps);
    var suburb = els.enqSuburb ? els.enqSuburb.value : "";

    // midpoint of the requested range for ranking
    var mid;
    if (sMin != null && sMax != null) mid = (sMin + sMax) / 2;
    else if (sMin != null) mid = sMin;
    else if (sMax != null) mid = sMax;
    else mid = 0;

    var matches = [];
    buildings().forEach(function (b) {
      if (suburb && String(b.suburb) !== suburb) return;
      units(b).forEach(function (u) {
        if (u.status !== "available" && u.status !== "for_sale") return;
        var sz = Number(u.sizeSqm), amp = Number(u.amps);
        if (sMin != null && !(sz >= sMin)) return;
        if (sMax != null && !(sz <= sMax)) return;
        if (aMin != null && !(amp >= aMin)) return;
        matches.push({ b: b, u: u, score: Math.abs((isNaN(sz) ? 0 : sz) - mid) });
      });
    });

    matches.sort(function (x, y) { return x.score - y.score; });
    renderEnquiryResults(matches);
  }

  function renderEnquiryResults(matches) {
    els.enqResults.innerHTML = "";
    if (!matches.length) {
      els.enqResults.appendChild(el("div", "q1fl-empty", "No matching units"));
      return;
    }
    matches.forEach(function (m) {
      var u = m.u, b = m.b;
      var row = el("div", "q1fl-row");

      var top = el("div", "top");
      top.appendChild(el("div", "bn", b.name || b.address || "Property"));
      var pill = el("span", "q-pill " + (u.status || ""));
      pill.textContent = (u.status || "").replace("_", " ");
      top.appendChild(pill);
      row.appendChild(top);

      row.appendChild(el("div", "sub", (b.suburb || "") + (u.unitNo ? " · Unit " + u.unitNo : "")));

      var price = (u.grossRentalPerSqm != null)
        ? money(u.grossRentalPerSqm) + "/m²"
        : (u.salePrice != null ? money(u.salePrice) + " sale" : "POA");
      var specs = el("div", "specs");
      specs.innerHTML = "<b>" + (u.sizeSqm != null ? Number(u.sizeSqm).toLocaleString("en-ZA") : "—") +
        " m²</b> · " + (u.amps != null ? u.amps + " amps" : "— amps") +
        " · " + price;
      row.appendChild(specs);

      row.addEventListener("click", function () {
        if (Q1.Map && Q1.Map.focus) Q1.Map.focus(b.id);
      });
      els.enqResults.appendChild(row);
    });
  }

  /* ========================================================= */
  /*  RECOMPUTE (filter bar  ∩  owner search)                 */
  /* ========================================================= */
  function recompute() {
    var all = buildings();
    var matched = matchedOwners();
    renderOwnerChips(matched);

    var ownerSet = null;
    if (matched) {
      ownerSet = {};
      matched.forEach(function (o) {
        ownerBuildings(o.id).forEach(function (b) { ownerSet[b.id] = 1; });
      });
    }

    var filtered = all.filter(function (b) {
      if (!passesFilterBar(b)) return false;
      if (ownerSet && !ownerSet[b.id]) return false;
      return true;
    });

    if (els.count) {
      els.count.innerHTML = "<b>" + filtered.length + "</b> of " + all.length + " properties";
    }

    if (typeof onChange === "function") onChange(filtered);
  }

  /* ========================================================= */
  Q1.Filters = {
    init: function (cb) {
      onChange = cb;
      injectStyles();
      buildFilterBar();
      buildOwnerSearch();
      buildEnquiry();
      recompute();   // shows everything on load + sets count
    }
  };
})();
