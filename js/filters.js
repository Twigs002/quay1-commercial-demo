/* ============================================================
   js/filters.js — Q1.Filters  ("Map & Stock" left sidebar)
   Builds the three-tab stock sidebar (Brief / Owners / Stock)
   and the status chips that float over the map.
   Attaches to window.Q1.Filters. Vanilla JS, no deps.
   Touches only #map-chips, .stock-tabs, #tab-brief,
   #tab-owners, #tab-stock. Reads window.Q1.data defensively.
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};

  var onChange = null;      // caller's callback -> onChange(filteredBuildings)
  var els = {};             // cached control elements / panes

  /* ---- defensive data access ------------------------------- */
  function data() { return (window.Q1 && Q1.data) || {}; }
  function buildings() { var d = data(); return Array.isArray(d.buildings) ? d.buildings : []; }
  function owners() { var d = data(); return Array.isArray(d.owners) ? d.owners : []; }
  function units(b) { return (b && Array.isArray(b.units)) ? b.units : []; }

  function focusBuilding(id) {
    if (id != null && Q1.Map && typeof Q1.Map.focus === "function") Q1.Map.focus(id);
  }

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
  function numInput(placeholder) {
    var i = document.createElement("input");
    i.type = "number"; i.min = "0"; i.step = "1";
    i.className = "q1fl-input";
    if (placeholder) i.placeholder = placeholder;
    return i;
  }
  function field(labelText, control) {
    var wrap = el("div", "q1fl-field");
    wrap.appendChild(el("span", "q1fl-lbl", labelText));
    wrap.appendChild(control);
    return wrap;
  }
  function numVal(input) {
    if (!input) return null;
    var v = parseFloat(input.value);
    return (isNaN(v)) ? null : v;
  }
  function fmt(n) {
    if (n == null || isNaN(n)) return null;
    return Number(n).toLocaleString("en-ZA");
  }
  // "R 85/m²" (rental) or "R 4,500,000" (sale) or "POA"
  function priceLine(u) {
    if (u.grossRentalPerSqm != null && !isNaN(u.grossRentalPerSqm)) {
      return "R " + fmt(u.grossRentalPerSqm) + "/m²";
    }
    if (u.salePrice != null && !isNaN(u.salePrice)) {
      return "R " + fmt(u.salePrice);
    }
    return "POA";
  }
  function statusLabel(s) { return String(s || "").replace(/_/g, " "); }

  /* ---- styles (prefixed q1fl-) ----------------------------- */
  function injectStyles() {
    if (document.getElementById("q1fl-styles")) return;
    var css = "" +
      /* ---------- status chips floating over the map ---------- */
      "#map-chips{display:flex;flex-wrap:wrap;align-items:center;gap:8px;}" +
      ".q1fl-chip{cursor:pointer;user-select:none;display:inline-flex;align-items:center;gap:7px;" +
        "font-family:var(--font);font-size:12px;font-weight:600;line-height:1;padding:7px 13px;border-radius:22px;" +
        "border:1px solid var(--border);background:var(--surface);color:var(--text);" +
        "box-shadow:var(--shadow);transition:background .12s,color .12s,border-color .12s,box-shadow .12s,transform .08s;}" +
      ".q1fl-chip:hover{transform:translateY(-1px);}" +
      ".q1fl-chip .dot{width:9px;height:9px;border-radius:50%;flex:0 0 auto;}" +
      ".q1fl-chip .ct{font-weight:800;font-variant-numeric:tabular-nums;}" +
      ".q1fl-chip[data-status=\"available\"] .dot{background:var(--green);}" +
      ".q1fl-chip[data-status=\"let\"] .dot{background:var(--red);}" +
      ".q1fl-chip[data-status=\"for_sale\"] .dot{background:var(--yellow);}" +
      ".q1fl-chip.on[data-status=\"available\"]{background:var(--green);color:#fff;border-color:var(--green);}" +
      ".q1fl-chip.on[data-status=\"let\"]{background:var(--red);color:#fff;border-color:var(--red);}" +
      ".q1fl-chip.on[data-status=\"for_sale\"]{background:var(--yellow);color:var(--navy);border-color:var(--yellow);}" +
      ".q1fl-chip.on .dot{background:currentColor;}" +
      ".q1fl-chip.q1fl-sat{gap:6px;}" +
      ".q1fl-chip.q1fl-sat .ic{font-size:13px;line-height:1;}" +
      ".q1fl-chip.q1fl-sat.on{background:var(--royal);color:#fff;border-color:var(--royal);}" +
      /* ---------- sidebar panes ---------- */
      ".stock-pane .q1fl-scroll,.q1fl-pane{display:flex;flex-direction:column;min-height:0;}" +
      ".q1fl-sec-lbl{font-family:var(--font);font-size:10px;font-weight:800;letter-spacing:.7px;text-transform:uppercase;color:var(--text-muted);}" +
      /* brief form */
      ".q1fl-form{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px;padding:14px 14px 4px;}" +
      ".q1fl-field{display:flex;flex-direction:column;gap:5px;min-width:0;}" +
      ".q1fl-field.wide{grid-column:1 / -1;}" +
      ".q1fl-lbl{font-family:var(--font);font-size:10px;font-weight:800;letter-spacing:.7px;text-transform:uppercase;color:var(--text-muted);}" +
      ".q1fl-input,.q1fl-select{width:100%;font-family:var(--font);font-size:13px;color:var(--text);" +
        "background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px 10px;outline:none;transition:border-color .12s,box-shadow .12s;}" +
      ".q1fl-input:focus,.q1fl-select:focus{border-color:var(--royal);box-shadow:0 0 0 3px var(--royal-soft);}" +
      /* ranked list */
      ".q1fl-listhead{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:14px 14px 8px;border-top:1px solid var(--border);margin-top:8px;}" +
      ".q1fl-listhead .n{font-family:var(--font);font-size:12px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--text);}" +
      ".q1fl-listhead .n b{color:var(--royal);}" +
      ".q1fl-listhead .by{font-size:11px;color:var(--text-muted);white-space:nowrap;}" +
      ".q1fl-list{display:flex;flex-direction:column;overflow-y:auto;flex:1 1 auto;min-height:0;}" +
      ".q1fl-list.cap{max-height:none;}" +
      ".q1fl-item{display:flex;align-items:center;gap:12px;padding:11px 14px;cursor:pointer;" +
        "border-bottom:1px solid var(--border);background:transparent;transition:background .12s;}" +
      ".q1fl-item:hover{background:var(--surface-2);}" +
      ".q1fl-item .main{flex:1 1 auto;min-width:0;}" +
      ".q1fl-item .bn{font-family:var(--font);font-weight:700;font-size:13px;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      ".q1fl-item .sub{font-size:11.5px;color:var(--text-muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      ".q1fl-item .specs{font-size:11.5px;color:var(--text-muted);margin-top:3px;}" +
      ".q1fl-item .right{flex:0 0 auto;text-align:right;}" +
      ".q1fl-fit{font-family:var(--serif);font-weight:800;font-size:22px;line-height:1;color:var(--royal);}" +
      ".q1fl-fit.high{color:var(--green);}.q1fl-fit.mid{color:var(--royal);}.q1fl-fit.low{color:var(--text-muted);}" +
      ".q1fl-item .right .pr{font-size:11px;color:var(--text-muted);margin-top:4px;white-space:nowrap;}" +
      ".q1fl-item .right .pill-wrap{margin-top:5px;}" +
      /* owners */
      ".q1fl-searchwrap{padding:14px 14px 6px;}" +
      ".q1fl-owner .top{display:flex;align-items:center;gap:8px;}" +
      ".q1fl-owner .cnt{font-size:11.5px;color:var(--text-muted);white-space:nowrap;}" +
      /* misc */
      ".q1fl-empty{color:var(--text-muted);font-size:12.5px;text-align:center;padding:26px 14px;}" +
      "@media (max-width:640px){.q1fl-form{grid-template-columns:1fr;}}";
    var s = el("style");
    s.id = "q1fl-styles";
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* ========================================================= */
  /*  TABS                                                     */
  /* ========================================================= */
  function wireTabs() {
    var tabs = document.querySelectorAll(".stock-tab");
    if (!tabs || !tabs.length) return;
    Array.prototype.forEach.call(tabs, function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-tab");
        Array.prototype.forEach.call(tabs, function (b) {
          b.classList.toggle("active", b === btn);
        });
        ["brief", "owners", "stock"].forEach(function (n) {
          var pane = document.getElementById("tab-" + n);
          if (pane) pane.classList.toggle("active", n === name);
        });
      });
    });
  }

  /* ========================================================= */
  /*  STATUS CHIPS  (into #map-chips)                          */
  /* ========================================================= */
  function buildStatusChips() {
    var host = document.getElementById("map-chips");
    if (!host) return;
    host.innerHTML = "";
    if (!els.activeStatus) els.activeStatus = {};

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
        var chip = el("div", "q1fl-chip");
        chip.setAttribute("data-status", key);
        if (els.activeStatus[key]) chip.className += " on";
        chip.appendChild(el("span", "dot"));
        chip.appendChild(el("span", "lb", p[1]));
        chip.appendChild(el("span", "ct", String(counts[key] || 0)));
        chip.addEventListener("click", function () {
          if (els.activeStatus[key]) delete els.activeStatus[key];
          else els.activeStatus[key] = 1;
          chip.classList.toggle("on", !!els.activeStatus[key]);
          recompute();
        });
        els.statusChips[key] = chip;
        host.appendChild(chip);
      });

    // Satellite toggle (guarded — map.js may not expose it)
    var sat = el("div", "q1fl-chip q1fl-sat");
    sat.appendChild(el("span", "ic", "🛰"));   // satellite emoji
    sat.appendChild(el("span", "lb", "Satellite"));
    sat.addEventListener("click", function () {
      if (Q1.Map && typeof Q1.Map.toggleSatellite === "function") Q1.Map.toggleSatellite();
      sat.classList.toggle("on");
    });
    host.appendChild(sat);
  }

  /* ========================================================= */
  /*  BRIEF PANE  (#tab-brief)                                 */
  /* ========================================================= */
  function buildBrief() {
    var host = document.getElementById("tab-brief");
    if (!host) return;
    host.innerHTML = "";

    var form = el("div", "q1fl-form");

    els.sizeMin = numInput("e.g. 200");
    els.sizeMax = numInput("e.g. 1500");
    els.amps = numInput("e.g. 100");

    els.type = el("select", "q1fl-select");
    [["", "Any"], ["Industrial", "Industrial"], ["Office", "Office"],
     ["Warehouse", "Warehouse"], ["Retail", "Retail"]]
      .forEach(function (p) { els.type.appendChild(option(p[0], p[1])); });

    els.suburb = el("select", "q1fl-select");
    els.suburb.appendChild(option("", "Any"));
    uniqueSorted(buildings().map(function (b) { return b.suburb; }))
      .forEach(function (s) { els.suburb.appendChild(option(s, s)); });

    form.appendChild(field("Min m²", els.sizeMin));
    form.appendChild(field("Max m²", els.sizeMax));
    form.appendChild(field("Min amps", els.amps));
    form.appendChild(field("Type", els.type));
    var sf = field("Suburb", els.suburb); sf.className = "q1fl-field wide";
    form.appendChild(sf);
    host.appendChild(form);

    // live ranked list header
    var head = el("div", "q1fl-listhead");
    els.fitCountLabel = el("div", "n");
    els.fitCountLabel.innerHTML = "<b>0</b> UNITS FIT";
    head.appendChild(els.fitCountLabel);
    head.appendChild(el("div", "by", "Ranked by fit"));
    host.appendChild(head);

    els.fitList = el("div", "q1fl-list");
    host.appendChild(els.fitList);

    ["sizeMin", "sizeMax", "amps", "type", "suburb"].forEach(function (k) {
      var ev = (els[k].tagName === "SELECT") ? "change" : "input";
      els[k].addEventListener(ev, recompute);
    });
  }

  // Current brief filter values.
  function briefReq() {
    var sMin = numVal(els.sizeMin), sMax = numVal(els.sizeMax);
    var mid;
    if (sMin != null && sMax != null) mid = (sMin + sMax) / 2;
    else if (sMin != null) mid = sMin;
    else if (sMax != null) mid = sMax;
    else mid = 0;
    return {
      sMin: sMin, sMax: sMax, mid: mid,
      hasSize: (sMin != null || sMax != null),
      aMin: numVal(els.amps),
      type: els.type ? els.type.value : "",
      suburb: els.suburb ? els.suburb.value : ""
    };
  }

  // Hard match: a unit must satisfy every set brief constraint.
  function unitMatches(b, u, req) {
    if (req.suburb && String(b.suburb) !== req.suburb) return false;
    if (req.type && String(u.unitType) !== req.type) return false;
    var sz = Number(u.sizeSqm), amp = Number(u.amps);
    if (req.sMin != null && !(sz >= req.sMin)) return false;
    if (req.sMax != null && !(sz <= req.sMax)) return false;
    if (req.aMin != null && !(amp >= req.aMin)) return false;
    return true;
  }

  // Fit % among already-matching units. 100 − penalty; clamped 0–100.
  function fitScore(u, req) {
    var sz = Number(u.sizeSqm); if (isNaN(sz)) sz = 0;
    var amp = Number(u.amps); if (isNaN(amp)) amp = 0;

    if (req.hasSize) {
      var penalty = 0;
      if (req.sMin != null && req.sMax != null && req.sMax >= req.sMin) {
        var half = (req.sMax - req.sMin) / 2 || 1;
        penalty += Math.min(25, (Math.abs(sz - req.mid) / half) * 25);
      } else {
        var ref = req.mid || 1;
        penalty += Math.min(25, (Math.abs(sz - ref) / ref) * 25);
      }
      if (req.aMin != null && req.aMin > 0) {
        var surplus = (amp - req.aMin) / req.aMin;   // >=0 (already matched)
        penalty += Math.min(10, Math.abs(surplus) * 6);
      }
      return clampScore(100 - penalty);
    }

    if (req.aMin != null && req.aMin > 0) {
      // no size brief — reward meeting amps tightly, mild penalty for big surplus
      var over = (amp - req.aMin) / req.aMin;
      return clampScore(100 - Math.min(35, Math.max(0, over) * 18));
    }

    // no numeric brief at all — rank by size relative to the biggest candidate
    if (req.maxSz) return clampScore(55 + 45 * (sz / req.maxSz));
    return 80;
  }
  function clampScore(n) {
    n = Math.round(n);
    if (n < 0) n = 0;
    if (n > 100) n = 100;
    return n;
  }

  // Build the ranked fit list from the current brief filters (all buildings).
  function renderFitList(req) {
    if (!els.fitList) return;

    var matches = [];
    var maxSz = 0;
    buildings().forEach(function (b) {
      units(b).forEach(function (u) {
        if (!unitMatches(b, u, req)) return;
        var sz = Number(u.sizeSqm); if (!isNaN(sz) && sz > maxSz) maxSz = sz;
        matches.push({ b: b, u: u });
      });
    });
    req.maxSz = maxSz;

    matches.forEach(function (m) {
      m.fit = fitScore(m.u, req);
      var sz = Number(m.u.sizeSqm);
      m.dist = Math.abs((isNaN(sz) ? 0 : sz) - req.mid);
    });
    matches.sort(function (x, y) { return (y.fit - x.fit) || (x.dist - y.dist); });

    if (els.fitCountLabel) {
      els.fitCountLabel.innerHTML = "<b>" + matches.length + "</b> UNIT" +
        (matches.length === 1 ? "" : "S") + " FIT";
    }

    els.fitList.innerHTML = "";
    if (!matches.length) {
      els.fitList.appendChild(el("div", "q1fl-empty", "No units match this brief."));
      return;
    }
    matches.forEach(function (m) {
      els.fitList.appendChild(fitRow(m));
    });
  }

  function fitRow(m) {
    var u = m.u, b = m.b;
    var row = el("div", "q1fl-item");

    var main = el("div", "main");
    main.appendChild(el("div", "bn", b.name || b.address || "Property"));
    main.appendChild(el("div", "sub",
      (b.suburb || "") + (u.unitNo != null ? " · Unit " + u.unitNo : "")));
    main.appendChild(el("div", "specs",
      (u.sizeSqm != null ? fmt(u.sizeSqm) + " m²" : "— m²") +
      " · " + (u.amps != null ? u.amps + "A" : "—A") +
      " · " + (u.unitType || "—")));
    row.appendChild(main);

    var right = el("div", "right");
    var tier = (m.fit >= 85) ? "high" : (m.fit >= 60 ? "mid" : "low");
    right.appendChild(el("div", "q1fl-fit " + tier, m.fit + "%"));
    right.appendChild(el("div", "pr", priceLine(u)));
    row.appendChild(right);

    row.addEventListener("click", function () { focusBuilding(b.id); });
    return row;
  }

  /* ========================================================= */
  /*  OWNERS PANE  (#tab-owners)                               */
  /* ========================================================= */
  function buildOwners() {
    var host = document.getElementById("tab-owners");
    if (!host) return;
    host.innerHTML = "";

    var wrap = el("div", "q1fl-searchwrap");
    wrap.appendChild(el("span", "q1fl-sec-lbl", "Find owner"));
    els.ownerSearch = el("input", "q1fl-input");
    els.ownerSearch.type = "text";
    els.ownerSearch.placeholder = "Search owner / company";
    els.ownerSearch.style.marginTop = "6px";
    wrap.appendChild(els.ownerSearch);
    host.appendChild(wrap);

    els.ownerList = el("div", "q1fl-list");
    host.appendChild(els.ownerList);

    els.ownerSearch.addEventListener("input", recompute);
  }

  function ownerBuildings(ownerId) {
    return buildings().filter(function (b) {
      return Array.isArray(b.ownerIds) && b.ownerIds.indexOf(ownerId) !== -1;
    });
  }

  // Owners matching the query (null = no query / no constraint).
  function matchedOwners() {
    var q = (els.ownerSearch ? els.ownerSearch.value : "").trim().toLowerCase();
    if (!q) return null;
    return owners().filter(function (o) {
      return ["companyName", "entityName", "contact"].some(function (f) {
        return o[f] && String(o[f]).toLowerCase().indexOf(q) !== -1;
      });
    });
  }

  function renderOwnerList() {
    if (!els.ownerList) return;
    els.ownerList.innerHTML = "";
    var matched = matchedOwners();
    var list = matched || owners();

    if (!list.length) {
      els.ownerList.appendChild(el("div", "q1fl-empty",
        matched ? "No owners match." : "No owners on the book."));
      return;
    }
    list.forEach(function (o) {
      var owned = ownerBuildings(o.id);
      var row = el("div", "q1fl-item q1fl-owner");
      var main = el("div", "main");
      var top = el("div", "top");
      top.appendChild(el("div", "bn", o.companyName || o.entityName || o.contact || "Owner"));
      main.appendChild(top);
      main.appendChild(el("div", "cnt", "· " + owned.length +
        " building" + (owned.length === 1 ? "" : "s")));
      if (o.contact && (o.companyName || o.entityName)) {
        main.appendChild(el("div", "sub", o.contact));
      }
      row.appendChild(main);
      row.addEventListener("click", function () {
        if (owned.length) focusBuilding(owned[0].id);
      });
      els.ownerList.appendChild(row);
    });
  }

  /* ========================================================= */
  /*  STOCK PANE  (#tab-stock) — flat list of every unit       */
  /* ========================================================= */
  function buildStock() {
    var host = document.getElementById("tab-stock");
    if (!host) return;
    host.innerHTML = "";

    var rows = [];
    buildings().forEach(function (b) {
      units(b).forEach(function (u) { rows.push({ b: b, u: u }); });
    });

    var head = el("div", "q1fl-listhead");
    head.style.borderTop = "none";
    head.style.marginTop = "0";
    var n = el("div", "n");
    n.innerHTML = "<b>" + rows.length + "</b> UNIT" + (rows.length === 1 ? "" : "S") + " ON THE BOOK";
    head.appendChild(n);
    host.appendChild(head);

    var list = el("div", "q1fl-list");
    if (!rows.length) {
      list.appendChild(el("div", "q1fl-empty", "No stock loaded."));
    } else {
      rows.forEach(function (r) { list.appendChild(stockRow(r)); });
    }
    host.appendChild(list);
  }

  function stockRow(r) {
    var u = r.u, b = r.b;
    var row = el("div", "q1fl-item");

    var main = el("div", "main");
    main.appendChild(el("div", "bn", b.name || b.address || "Property"));
    main.appendChild(el("div", "sub",
      (b.suburb || "") +
      (u.unitNo != null ? " · Unit " + u.unitNo : "") +
      (u.sizeSqm != null ? " · " + fmt(u.sizeSqm) + " m²" : "") +
      (u.amps != null ? " · " + u.amps + "A" : "")));
    row.appendChild(main);

    var right = el("div", "right");
    var pillWrap = el("div", "pill-wrap");
    var pill = el("span", "q-pill " + (u.status || ""));
    pill.textContent = statusLabel(u.status);
    pillWrap.appendChild(pill);
    right.appendChild(pillWrap);
    right.appendChild(el("div", "pr", priceLine(u)));
    row.appendChild(right);

    row.addEventListener("click", function () { focusBuilding(b.id); });
    return row;
  }

  /* ========================================================= */
  /*  RECOMPUTE — brief ∩ owner search ∩ status chips → pins   */
  /* ========================================================= */
  function recompute() {
    var req = briefReq();

    // refresh the Brief ranked list (brief filters only)
    renderFitList(req);

    // refresh the Owners list (reflects the current query)
    renderOwnerList();

    // owner-search constraint (null = no constraint)
    var matched = matchedOwners();
    var ownerSet = null;
    if (matched) {
      ownerSet = {};
      matched.forEach(function (o) {
        ownerBuildings(o.id).forEach(function (b) { ownerSet[b.id] = 1; });
      });
    }

    var active = els.activeStatus || {};
    var activeKeys = Object.keys(active);
    var briefActive = (req.hasSize || req.aMin != null || req.type || req.suburb);

    var filtered = buildings().filter(function (b) {
      if (activeKeys.length && !active[String(b.status)]) return false;
      if (ownerSet && !ownerSet[b.id]) return false;
      if (briefActive) {
        var hit = units(b).some(function (u) { return unitMatches(b, u, req); });
        if (!hit) return false;
      }
      return true;
    });

    if (typeof onChange === "function") onChange(filtered);
  }

  /* ========================================================= */
  Q1.Filters = {
    init: function (cb) {
      onChange = cb;
      injectStyles();
      wireTabs();
      buildStatusChips();
      buildBrief();
      buildOwners();
      buildStock();
      recompute();                       // populate Brief list + first onChange
      if (typeof onChange === "function") onChange(buildings());  // all pins on load
    }
  };
})();
