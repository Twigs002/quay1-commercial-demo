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
      "#filter-bar .q1fl-count{margin-left:auto;font-size:11.5px;color:var(--text-muted);font-weight:600;white-space:nowrap;}" +
      "#filter-bar .q1fl-count b{color:var(--text);}" +
      /* status chip row (full-width, top of the bar) */
      ".q1fl-chiprow{display:flex;flex-wrap:wrap;align-items:center;gap:7px;flex-basis:100%;width:100%;}" +
      ".q1fl-chiprow .q1fl-chiplead{font-size:9.5px;text-transform:uppercase;letter-spacing:.6px;color:var(--text-muted);font-weight:700;margin-right:2px;}" +
      ".q1fl-schip{cursor:pointer;user-select:none;display:inline-flex;align-items:center;gap:7px;font-size:11.5px;font-weight:600;padding:5px 12px;border-radius:20px;border:1.5px solid var(--border);background:var(--surface);color:var(--text);transition:background .12s,color .12s,border-color .12s,box-shadow .12s;}" +
      ".q1fl-schip .ct{font-weight:700;font-variant-numeric:tabular-nums;opacity:.9;}" +
      ".q1fl-schip:hover{box-shadow:var(--shadow);}" +
      ".q1fl-schip[data-status=\"available\"]{border-color:var(--green);color:var(--green);}" +
      ".q1fl-schip[data-status=\"let\"]{border-color:var(--red);color:var(--red);}" +
      ".q1fl-schip[data-status=\"for_sale\"]{border-color:var(--yellow-deep);color:var(--yellow-deep);}" +
      ".q1fl-schip.on[data-status=\"available\"]{background:var(--green);color:#fff;border-color:var(--green);}" +
      ".q1fl-schip.on[data-status=\"let\"]{background:var(--red);color:#fff;border-color:var(--red);}" +
      ".q1fl-schip.on[data-status=\"for_sale\"]{background:var(--yellow);color:var(--navy);border-color:var(--yellow);}" +
      /* make the built-in controls theme-aware (app.css hard-codes #fff) */
      "#filter-bar .ctl select,#filter-bar .ctl input{background:var(--surface);color:var(--text);border-color:var(--border);}" +
      ".q1fl-label{font-size:9.5px;text-transform:uppercase;letter-spacing:.6px;color:var(--text-muted);font-weight:600;margin-bottom:5px;display:block;}" +
      ".q1fl-ochips{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px;}" +
      ".q1fl-ochip{cursor:pointer;display:inline-flex;align-items:center;gap:6px;max-width:100%;background:var(--surface-2);border:1px solid var(--border);color:var(--text);}" +
      ".q1fl-ochip:hover{border-color:var(--royal);color:var(--royal);}" +
      ".q1fl-ochip .n{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      ".q1fl-ochip .c{color:var(--text-muted);font-size:10px;white-space:nowrap;}" +
      ".q1fl-enq{padding:12px 14px;}" +
      ".q1fl-enq .q1fl-title{font-family:var(--serif);color:var(--text);font-size:14px;font-weight:600;margin-bottom:9px;}" +
      ".q1fl-enq .q1fl-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:9px;}" +
      ".q1fl-enq .ctl input,.q1fl-enq .ctl select{width:100%;background:var(--surface);color:var(--text);border-color:var(--border);}" +
      ".q1fl-enq .q-btn{width:100%;}" +
      ".q1fl-results{margin-top:10px;display:flex;flex-direction:column;gap:6px;max-height:230px;overflow-y:auto;}" +
      ".q1fl-row{display:flex;align-items:center;gap:10px;border:1px solid var(--border);border-radius:7px;padding:8px 10px;cursor:pointer;background:var(--surface);transition:border-color .12s,box-shadow .12s;}" +
      ".q1fl-row:hover{border-color:var(--royal);box-shadow:var(--shadow);}" +
      ".q1fl-row .main{flex:1 1 auto;min-width:0;}" +
      ".q1fl-row .top{display:flex;align-items:center;gap:8px;}" +
      ".q1fl-row .bn{font-weight:600;color:var(--text);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      ".q1fl-row .sub{color:var(--text-muted);font-size:11px;margin-top:2px;}" +
      ".q1fl-row .specs{font-size:11.5px;color:var(--text-muted);margin-top:4px;}" +
      ".q1fl-row .specs b{color:var(--text);font-weight:600;}" +
      /* fit % badge (big, right-aligned) */
      ".q1fl-fit{flex:0 0 auto;text-align:right;font-family:var(--serif);font-weight:700;font-size:21px;line-height:1;color:var(--royal);}" +
      ".q1fl-fit small{display:block;font-family:var(--font);font-size:8px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--text-muted);margin-top:3px;}" +
      ".q1fl-fit.high{color:var(--green);}" +
      ".q1fl-fit.mid{color:var(--royal);}" +
      ".q1fl-fit.low{color:var(--text-muted);}" +
      ".q1fl-empty{color:var(--text-muted);font-size:12px;text-align:center;padding:16px 8px;}" +
      /* narrow screens: let the bar wrap gracefully */
      "@media (max-width:900px){#filter-bar{gap:8px;}#filter-bar .ctl input{width:72px;}.q1fl-chiprow{gap:6px;}.q1fl-enq .q1fl-grid{grid-template-columns:1fr;}#filter-bar .q1fl-count{margin-left:0;flex-basis:100%;}}";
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

    // Status filter chips (multi-select, live counts) — full-width top row
    var chiprow = buildStatusChips();

    // Suburb
    els.suburb = document.createElement("select");
    els.suburb.appendChild(option("", "All suburbs"));
    uniqueSorted(buildings().map(function (b) { return b.suburb; }))
      .forEach(function (s) { els.suburb.appendChild(option(s, s)); });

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

    bar.appendChild(chiprow);
    bar.appendChild(ctl("Suburb", els.suburb));
    bar.appendChild(ctl("Size min m²", els.sizeMin));
    bar.appendChild(ctl("Size max m²", els.sizeMax));
    bar.appendChild(ctl("Min amps", els.amps));
    bar.appendChild(ctl("Zoning", els.zoning));
    bar.appendChild(reset);
    bar.appendChild(els.count);

    ["suburb", "sizeMin", "sizeMax", "amps", "zoning"].forEach(function (k) {
      var ev = (els[k].tagName === "SELECT") ? "change" : "input";
      els[k].addEventListener(ev, recompute);
    });
  }

  // Build the status chip row: "Available n · Let n · For sale n".
  // Multi-select toggle; active statuses live in els.activeStatus.
  function buildStatusChips() {
    if (!els.activeStatus) els.activeStatus = {};
    var row = el("div", "q1fl-chiprow");
    row.appendChild(el("span", "q1fl-chiplead", "Status"));

    // live counts over ALL buildings, by building status
    var counts = {};
    buildings().forEach(function (b) {
      var s = String(b.status || "");
      counts[s] = (counts[s] || 0) + 1;
    });

    els.statusChips = {};
    [["available", "Available"], ["let", "Let"], ["for_sale", "For sale"]]
      .forEach(function (p) {
        var key = p[0];
        var chip = el("div", "q1fl-schip");
        chip.setAttribute("data-status", key);
        if (els.activeStatus[key]) chip.className += " on";
        chip.appendChild(el("span", "lb", p[1]));
        chip.appendChild(el("span", "ct", String(counts[key] || 0)));
        chip.addEventListener("click", function () {
          if (els.activeStatus[key]) delete els.activeStatus[key];
          else els.activeStatus[key] = 1;
          chip.classList.toggle("on", !!els.activeStatus[key]);
          recompute();
        });
        els.statusChips[key] = chip;
        row.appendChild(chip);
      });
    return row;
  }

  function resetAll() {
    ["suburb", "zoning"].forEach(function (k) { if (els[k]) els[k].value = ""; });
    ["sizeMin", "sizeMax", "amps"].forEach(function (k) { if (els[k]) els[k].value = ""; });
    els.activeStatus = {};
    if (els.statusChips) {
      Object.keys(els.statusChips).forEach(function (k) { els.statusChips[k].classList.remove("on"); });
    }
    if (els.ownerSearch) els.ownerSearch.value = "";
    recompute();
  }

  // A building passes the filter bar if it matches suburb/status/zoning AND
  // (when size/amps constraints are set) at least one unit satisfies them.
  function passesFilterBar(b) {
    var suburb = els.suburb ? els.suburb.value : "";
    var zoning = els.zoning ? els.zoning.value : "";
    var sMin = numVal(els.sizeMin), sMax = numVal(els.sizeMax), aMin = numVal(els.amps);

    var active = els.activeStatus || {};
    var activeKeys = Object.keys(active);

    if (suburb && String(b.suburb) !== suburb) return false;
    if (activeKeys.length && !active[String(b.status)]) return false;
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

  // Fit % = 100 − penalty. Penalty grows with distance of unit size from the
  // requested range/midpoint and with an amps shortfall. Clamped 0–100.
  function fitScore(u, req) {
    var sz = Number(u.sizeSqm); if (isNaN(sz)) sz = 0;
    var amp = Number(u.amps); if (isNaN(amp)) amp = 0;
    var sMin = req.sMin, sMax = req.sMax, mid = req.mid;
    var penalty = 0;

    if (sMin != null && sMax != null && sMax >= sMin) {
      var half = (sMax - sMin) / 2 || 1;
      if (sz >= sMin && sz <= sMax) {
        // inside the range — small penalty for drifting off the midpoint
        penalty += Math.min(15, (Math.abs(sz - mid) / half) * 15);
      } else {
        // outside the range — larger penalty that grows with the overshoot
        var over = (sz < sMin) ? (sMin - sz) : (sz - sMax);
        penalty += 25 + Math.min(45, (over / half) * 30);
      }
    } else if (sMin != null || sMax != null) {
      var ref = mid || 1;
      penalty += Math.min(30, (Math.abs(sz - ref) / ref) * 25);
      if (sMin != null && sz < sMin) penalty += 15;
      if (sMax != null && sz > sMax) penalty += 15;
    }

    if (req.aMin != null && amp < req.aMin) {
      var short = (req.aMin - amp) / req.aMin;   // fraction short
      penalty += 10 + Math.min(25, short * 30);
    }

    var score = Math.round(100 - penalty);
    if (score < 0) score = 0;
    if (score > 100) score = 100;
    return score;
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

    var req = { sMin: sMin, sMax: sMax, aMin: aMin, mid: mid };

    // suburb + availability are hard constraints; size/amps drive the fit score
    var matches = [];
    buildings().forEach(function (b) {
      if (suburb && String(b.suburb) !== suburb) return;
      units(b).forEach(function (u) {
        if (u.status !== "available" && u.status !== "for_sale") return;
        var fit = fitScore(u, req);
        var sz = Number(u.sizeSqm);
        matches.push({ b: b, u: u, fit: fit, dist: Math.abs((isNaN(sz) ? 0 : sz) - mid) });
      });
    });

    // best fit first; tie-break on closeness to the requested midpoint
    matches.sort(function (x, y) { return (y.fit - x.fit) || (x.dist - y.dist); });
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

      var main = el("div", "main");

      var top = el("div", "top");
      top.appendChild(el("div", "bn", b.name || b.address || "Property"));
      var pill = el("span", "q-pill " + (u.status || ""));
      pill.textContent = (u.status || "").replace("_", " ");
      top.appendChild(pill);
      main.appendChild(top);

      main.appendChild(el("div", "sub", (b.suburb || "") + (u.unitNo ? " · Unit " + u.unitNo : "")));

      var price = (u.grossRentalPerSqm != null)
        ? money(u.grossRentalPerSqm) + "/m²"
        : (u.salePrice != null ? money(u.salePrice) + " sale" : "POA");
      var specs = el("div", "specs");
      specs.innerHTML = "<b>" + (u.sizeSqm != null ? Number(u.sizeSqm).toLocaleString("en-ZA") : "—") +
        " m²</b> · " + (u.amps != null ? u.amps + " amps" : "— amps") +
        " · " + price;
      main.appendChild(specs);
      row.appendChild(main);

      // big, right-aligned fit %
      var tier = (m.fit >= 85) ? "high" : (m.fit >= 60 ? "mid" : "low");
      var fit = el("div", "q1fl-fit " + tier);
      fit.appendChild(document.createTextNode(m.fit + "%"));
      fit.appendChild(el("small", null, "fit"));
      row.appendChild(fit);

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
