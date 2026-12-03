/* ============================================================
   js/today.js — Q1.Today
   The "Today" home dashboard: a daily briefing surface that
   greets the broker, shows the month's momentum against target,
   and surfaces the three things worth acting on first —
   lease expiries, live tenant briefs and owner call-backs.
   Everything is computed live from window.Q1.data.
   Pure vanilla JS. Reads Q1.data defensively. Extra styles
   injected once below, all classes prefixed q1td- to stay out
   of the shared namespace. Guards every Q1.Map call.
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};

  /* ---------- tiny defensive helpers ---------- */
  function data() { return (window.Q1 && window.Q1.data) || {}; }
  function meta() { var d = data(); return (d && d.meta) || {}; }
  function buildings() { var d = data(); return Array.isArray(d.buildings) ? d.buildings : []; }
  function deals() { var d = data(); return Array.isArray(d.deals) ? d.deals : []; }
  function owners() { var d = data(); return Array.isArray(d.owners) ? d.owners : []; }
  function tenants() { var d = data(); return Array.isArray(d.tenants) ? d.tenants : []; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }

  // the demo's "now" — anchored to the data, not the wall clock
  function today() {
    var t = meta().today;
    var d = t ? new Date(t) : new Date();
    return isNaN(d.getTime()) ? new Date() : d;
  }

  // "R 6.7m" style — millions, one decimal
  function money(v) {
    var n = num(v);
    if (n >= 1e6) return 'R ' + (n / 1e6).toFixed(1) + 'm';
    if (n >= 1e3) return 'R ' + Math.round(n / 1e3) + 'k';
    return 'R ' + n.toLocaleString('en-ZA');
  }

  function parseDate(s) {
    if (!s) return null;
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  // whole months from TODAY to the given date (can be negative if past)
  function monthsUntil(d, from) {
    if (!d) return null;
    var T = from || today();
    var m = (d.getFullYear() - T.getFullYear()) * 12 + (d.getMonth() - T.getMonth());
    if (d.getDate() < T.getDate()) m -= 1; // not yet reached day-of-month
    return m;
  }

  // index helpers
  function byId(list) {
    var map = {};
    (list || []).forEach(function (x) { if (x && x.id != null) map[x.id] = x; });
    return map;
  }
  function buildingName(b) { return (b && (b.name || b.address)) || 'Untitled building'; }
  function ownerCompanyFor(b, ownerById) {
    var ids = (b && Array.isArray(b.ownerIds)) ? b.ownerIds : [];
    for (var i = 0; i < ids.length; i++) {
      var o = ownerById[ids[i]];
      if (o && (o.companyName || o.entityName)) return o.companyName || o.entityName;
    }
    return null;
  }

  // first name of the current user, else "there"
  function firstName() {
    var u = (window.Q1 && window.Q1.currentUser) || null;
    var n = u && u.name;
    if (!n) return 'there';
    var first = String(n).trim().split(/\s+/)[0];
    return first || 'there';
  }

  // "TUESDAY, 2 DECEMBER 2026"
  function longDate(d) {
    var days = ['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
    var mons = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY',
      'AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
    return days[d.getDay()] + ', ' + d.getDate() + ' ' + mons[d.getMonth()] + ' ' + d.getFullYear();
  }

  function greetingWord(d) {
    var h = d.getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  // days in a month (0-indexed month)
  function daysInMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }

  // regex for owner notes that imply a call-back / follow-up
  var CALLBACK_RE = /revisit|follow up|follow-up|call back|call-back|circle back|chase|rates|clearance|confirm|viewing|mandate|downsize|relocate|testing the market/i;

  // the three live tenant briefs (held in-module — these drive column B)
  var BRIEFS = [
    { tenant: 'Metro Logistics', sizeMin: 1000, sizeMax: 4000, amps: 100, broker: 'Gavin' },
    { tenant: 'Kemtek', sizeMin: 200, sizeMax: 900, amps: 60, broker: 'Matt' },
    { tenant: 'Truffle Asset Mng', sizeMin: 150, sizeMax: 800, unitType: 'Office', broker: 'Dino' }
  ];

  // count units (across all buildings) available/for_sale that fit a brief
  function unitsFit(brief) {
    var n = 0;
    buildings().forEach(function (b) {
      var units = (b && Array.isArray(b.units)) ? b.units : [];
      units.forEach(function (u) {
        if (!u) return;
        if (u.status !== 'available' && u.status !== 'for_sale') return;
        var size = num(u.sizeSqm);
        if (brief.sizeMin != null && size < brief.sizeMin) return;
        if (brief.sizeMax != null && size > brief.sizeMax) return;
        if (brief.amps != null && num(u.amps) < brief.amps) return;
        if (brief.unitType && u.unitType !== brief.unitType) return;
        n++;
      });
    });
    return n;
  }

  // switch to a named tab (guarded) and optionally focus a building on the map
  function switchTab(view) {
    var btn = document.querySelector('.nav button[data-view="' + view + '"]');
    if (btn) btn.click();
  }
  function focusOnMap(buildingId) {
    switchTab('map');
    if (!buildingId) return;
    if (window.Q1 && Q1.Map && typeof Q1.Map.focus === 'function') {
      setTimeout(function () { try { Q1.Map.focus(buildingId); } catch (e) {} }, 60);
    }
  }

  /* ---------- inject module styles once ---------- */
  function injectStyles() {
    if (document.getElementById('q1td-styles')) return;
    var css = '' +
      '.q1td{max-width:1500px;margin:0 auto;}' +
      // header
      '.q1td-head{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;flex-wrap:wrap;margin-bottom:24px;}' +
      '.q1td-head .lead{min-width:0;}' +
      '.q1td-kick{font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:var(--text-muted);font-weight:700;}' +
      '.q1td-greet{font-family:var(--serif);font-size:44px;line-height:1.08;color:var(--text);margin:8px 0 10px;font-weight:600;letter-spacing:-.01em;}' +
      '.q1td-sub{font-size:14.5px;color:var(--text-muted);max-width:min(640px,100%);}' +
      '.q1td-sub b{color:var(--text);font-weight:600;}' +
      '.q1td-actions{display:flex;gap:10px;flex-wrap:wrap;flex:none;}' +
      // kpi tiles
      '.q1td-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:22px;}' +
      '.q1td-kpi{padding:16px 18px;min-width:0;}' +
      '.q1td-kpi .lbl{font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--text-muted);font-weight:700;}' +
      '.q1td-kpi .val{font-family:var(--serif);font-size:30px;font-weight:700;color:var(--text);margin-top:7px;line-height:1.02;}' +
      '.q1td-kpi .cap{font-size:11.5px;color:var(--text-muted);margin-top:6px;}' +
      '.q1td-track{height:6px;background:var(--surface-3);border-radius:6px;overflow:hidden;margin-top:11px;}' +
      '.q1td-fill{height:100%;background:var(--royal);border-radius:6px;min-width:3px;}' +
      // columns
      '.q1td-cols{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;}' +
      '.q1td-col{padding:16px 18px;display:flex;flex-direction:column;min-width:0;}' +
      '.q1td-colhd{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:12px;}' +
      '.q1td-colhd h3{font-size:15px;color:var(--text);}' +
      '.q1td-link{font-size:12px;font-weight:600;color:var(--royal);background:none;border:0;padding:0;cursor:pointer;white-space:nowrap;}' +
      '.q1td-link:hover{text-decoration:underline;}' +
      '.q1td-count{font-size:11.5px;color:var(--text-muted);font-weight:600;white-space:nowrap;}' +
      // generic row
      '.q1td-row{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--border);cursor:pointer;}' +
      '.q1td-row:last-child{border-bottom:0;}' +
      '.q1td-row:hover .q1td-rt{color:var(--royal);}' +
      '.q1td-rl{flex:1;min-width:0;}' +
      '.q1td-rt{flex:none;text-align:right;}' +
      '.q1td-nm{font-weight:600;font-size:13.5px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '.q1td-meta{font-size:12px;color:var(--text-muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      // expiry badge
      '.q1td-mo{display:inline-block;font-size:10.5px;font-weight:700;padding:3px 9px;border-radius:20px;white-space:nowrap;background:var(--surface-3);color:var(--text-muted);}' +
      '.q1td-mo.hot{background:var(--red);color:#fff;}' +
      '.q1td-rent{font-size:12px;color:var(--text-muted);margin-top:4px;font-variant-numeric:tabular-nums;}' +
      // brief fit count
      '.q1td-fit{text-align:right;flex:none;}' +
      '.q1td-fit .n{font-family:var(--serif);font-size:26px;font-weight:700;color:var(--text);line-height:1;}' +
      '.q1td-fit .u{font-size:10.5px;color:var(--text-muted);text-transform:uppercase;letter-spacing:.5px;font-weight:700;margin-top:3px;}' +
      '.q1td-fit.zero .n{color:var(--text-muted);}' +
      // call-back row has a done button
      '.q1td-cb{align-items:flex-start;}' +
      '.q1td-cb .q1td-note{font-size:12.5px;color:var(--text-muted);margin-top:3px;white-space:normal;}' +
      '.q1td-done{flex:none;align-self:center;font-size:11px;padding:5px 11px;}' +
      '.q1td-empty{color:var(--text-muted);font-size:12.5px;padding:14px 0;}' +
      // responsive stacking
      '@media(max-width:900px){' +
        '.q1td-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}' +
        '.q1td-cols{grid-template-columns:1fr;}' +
        '.q1td-greet{font-size:34px;}' +
        '.q1td-head{flex-direction:column;align-items:flex-start;gap:12px;}' +
      '}' +
      '@media(max-width:560px){' +
        '.q1td-kpis{grid-template-columns:1fr;}' +
        '.q1td-greet{font-size:30px;}' +
      '}';
    var tag = document.createElement('style');
    tag.id = 'q1td-styles';
    tag.textContent = css;
    document.head.appendChild(tag);
  }

  /* =========================================================
     Q1.Today
     ========================================================= */
  var Today = {};

  Today.render = function (el) {
    if (!el) return;
    injectStyles();

    var T = today();
    var m = meta();
    var ds = deals();
    var bs = buildings();
    var ownerById = byId(owners());
    var tenantById = byId(tenants());
    var buildingById = byId(bs);

    var monthlyTarget = num(m.monthlyTarget) || 30000000;
    var weights = (m.stageWeights && typeof m.stageWeights === 'object')
      ? m.stageWeights
      : { lead: 0.1, viewing: 0.3, offer: 0.6, signed: 1 };

    /* ---- deal aggregates ---- */
    var signedTotal = 0, offerTotal = 0, offerCount = 0, weightedTotal = 0, openCount = 0;
    ds.forEach(function (d) {
      if (!d) return;
      var stage = d.stage || 'lead';
      var val = num(d.value);
      if (stage === 'signed') {
        signedTotal += val;
      } else {
        openCount++;
        weightedTotal += val * (num(weights[stage]));
        if (stage === 'offer') { offerTotal += val; offerCount++; }
      }
    });

    /* ---- let units with a lease expiry (for KPI 4 + column A) ---- */
    var expiries = [];
    var rentExpiring12 = 0, tenants12 = 0;
    bs.forEach(function (b) {
      var units = (b && Array.isArray(b.units)) ? b.units : [];
      units.forEach(function (u) {
        if (!u || u.status !== 'let') return;
        var lease = u.lease;
        if (!lease || !lease.expiry) return;
        var exp = parseDate(lease.expiry);
        if (!exp) return;
        var months = monthsUntil(exp, T);
        var annualRent = num(u.grossRentalPerSqm) * num(u.sizeSqm) * 12;
        if (months != null && months >= 0 && months <= 12) {
          rentExpiring12 += annualRent;
          tenants12++;
        }
        expiries.push({
          buildingId: b.id,
          buildingName: buildingName(b),
          unitNo: u.unitNo,
          tenant: (u.tenantId != null && tenantById[u.tenantId]) ? tenantById[u.tenantId].name : null,
          ownerCompany: ownerCompanyFor(b, ownerById),
          expiry: exp,
          months: months,
          annualRent: annualRent
        });
      });
    });
    expiries.sort(function (a, b) {
      var am = a.months == null ? 99999 : a.months;
      var bm = b.months == null ? 99999 : b.months;
      return am - bm;
    });

    /* ---- owner call-backs from building notes ---- */
    var callbacks = [];
    bs.forEach(function (b) {
      var notes = (b && Array.isArray(b.notes)) ? b.notes : [];
      notes.forEach(function (n) {
        if (n && n.text && CALLBACK_RE.test(n.text)) {
          callbacks.push({
            buildingId: b.id,
            buildingName: buildingName(b),
            broker: n.broker,
            date: n.date,
            text: n.text
          });
        }
      });
    });

    /* ---- live-brief "fits" (for subline K count) ---- */
    var briefs = BRIEFS.map(function (br) {
      var fits = unitsFit(br);
      return { brief: br, fits: fits };
    });
    var briefsWithStock = briefs.filter(function (x) { return x.fits > 0; }).length;

    /* ---- subline counts ---- */
    var leasesWithin6 = expiries.filter(function (e) {
      return e.months != null && e.months >= 0 && e.months <= 6;
    }).length;
    var callbacksDue = callbacks.length;

    /* ========== header ========== */
    var headHtml = '<div class="q1td-head">' +
      '<div class="lead">' +
        '<div class="q1td-kick">' + esc(longDate(T)) + '</div>' +
        '<div class="q1td-greet">' + esc(greetingWord(T)) + ', ' + esc(firstName()) + '.</div>' +
        '<div class="q1td-sub"><b>' + leasesWithin6 + '</b> lease' + (leasesWithin6 === 1 ? '' : 's') +
          ' end within six months, <b>' + callbacksDue + '</b> owner call-back' + (callbacksDue === 1 ? '' : 's') +
          ' ' + (callbacksDue === 1 ? 'is' : 'are') + ' due, and <b>' + briefsWithStock + '</b> live brief' +
          (briefsWithStock === 1 ? '' : 's') + ' ' + (briefsWithStock === 1 ? 'has' : 'have') + ' stock that fits.</div>' +
      '</div>' +
      '<div class="q1td-actions">' +
        '<button class="q-btn ghost" data-act="open-tasks">Open tasks</button>' +
        '<button class="q-btn gold" data-act="new-brief">New tenant brief</button>' +
      '</div>' +
    '</div>';

    /* ========== KPI tiles ========== */
    var pct = Math.round((signedTotal / monthlyTarget) * 100);
    var barW = Math.max(0, Math.min(100, (signedTotal / monthlyTarget) * 100));
    var dayNo = T.getDate();
    var dim = daysInMonth(T);

    var kpis = [
      '<div class="q-card q1td-kpi"><div class="lbl">December signed</div>' +
        '<div class="val">' + esc(money(signedTotal)) + '</div>' +
        '<div class="q1td-track"><div class="q1td-fill" style="width:' + barW.toFixed(1) + '%"></div></div>' +
        '<div class="cap">' + pct + '% of ' + esc(money(monthlyTarget)) + ' target · day ' + dayNo + ' of ' + dim + '</div></div>',

      '<div class="q-card q1td-kpi"><div class="lbl">In offer</div>' +
        '<div class="val">' + esc(money(offerTotal)) + '</div>' +
        '<div class="cap">' + offerCount + ' deal' + (offerCount === 1 ? '' : 's') + ' awaiting signature</div></div>',

      '<div class="q-card q1td-kpi"><div class="lbl">Weighted pipeline</div>' +
        '<div class="val">' + esc(money(weightedTotal)) + '</div>' +
        '<div class="cap">' + openCount + ' open deal' + (openCount === 1 ? '' : 's') + ', stage-weighted</div></div>',

      '<div class="q-card q1td-kpi"><div class="lbl">Rent expiring ≤ 12 mo</div>' +
        '<div class="val">' + esc(money(rentExpiring12)) + '</div>' +
        '<div class="cap">' + tenants12 + ' tenant' + (tenants12 === 1 ? '' : 's') + ' to approach first</div></div>'
    ];
    var kpisHtml = '<div class="q1td-kpis">' + kpis.join('') + '</div>';

    /* ========== column A — lease-expiry opportunities ========== */
    var expRows = expiries.slice(0, 5);
    var colAbody = expRows.length ? expRows.map(function (e) {
      var hot = e.months != null && e.months <= 3;
      var moLabel = (e.months == null) ? 'no date' :
        (e.months < 0 ? 'expired' : e.months + ' mo');
      var sub = esc(e.buildingName) +
        (e.unitNo ? ' · Unit ' + esc(e.unitNo) : '') +
        (e.ownerCompany ? ' · ' + esc(e.ownerCompany) : '');
      return '<div class="q1td-row" data-bid="' + esc(e.buildingId) + '">' +
        '<div class="q1td-rl">' +
          '<div class="q1td-nm">' + esc(e.tenant || 'Vacant / unnamed tenant') + '</div>' +
          '<div class="q1td-meta">' + sub + '</div>' +
        '</div>' +
        '<div class="q1td-rt">' +
          '<span class="q1td-mo' + (hot ? ' hot' : '') + '">' + esc(moLabel) + '</span>' +
          '<div class="q1td-rent">' + esc(money(e.annualRent)) + ' p.a.</div>' +
        '</div>' +
      '</div>';
    }).join('') : '<div class="q1td-empty">No let units have a recorded lease expiry.</div>';

    var colA = '<div class="q-card q1td-col">' +
      '<div class="q1td-colhd"><h3>Lease-expiry opportunities</h3>' +
        '<button class="q1td-link" data-act="all-expires">All expires</button></div>' +
      colAbody + '</div>';

    /* ========== column B — live tenant briefs ========== */
    var colBbody = briefs.map(function (x) {
      var br = x.brief;
      var sizeLabel = br.sizeMin + '–' + br.sizeMax + ' m²' +
        (br.amps != null ? ' · ' + br.amps + 'A+' : '') +
        (br.unitType ? ' · ' + br.unitType : '');
      return '<div class="q1td-row" style="cursor:default">' +
        '<div class="q1td-rl">' +
          '<div class="q1td-nm">' + esc(br.tenant) + '</div>' +
          '<div class="q1td-meta">' + esc(sizeLabel) + '</div>' +
          '<div class="q1td-meta">Brief held by ' + esc(br.broker) + '</div>' +
        '</div>' +
        '<div class="q1td-fit' + (x.fits === 0 ? ' zero' : '') + '">' +
          '<div class="n">' + x.fits + '</div>' +
          '<div class="u">' + (x.fits === 1 ? 'unit fits' : 'units fit') + '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    var colB = '<div class="q-card q1td-col">' +
      '<div class="q1td-colhd"><h3>Live tenant briefs</h3>' +
        '<button class="q1td-link" data-act="new-brief">New brief</button></div>' +
      colBbody + '</div>';

    /* ========== column C — owner call-backs ========== */
    var colCbody = callbacks.length ? callbacks.map(function (c) {
      var metaLine = (c.broker ? esc(c.broker) : 'Note') + (c.date ? ' · ' + esc(c.date) : '');
      return '<div class="q1td-row q1td-cb" data-bid="' + esc(c.buildingId) + '">' +
        '<div class="q1td-rl q1td-cbbody">' +
          '<div class="q1td-nm">' + esc(c.buildingName) + '</div>' +
          '<div class="q1td-note">' + esc(c.text) + '</div>' +
          '<div class="q1td-meta">' + metaLine + '</div>' +
        '</div>' +
        '<button class="q-btn ghost q1td-done" data-act="done">Mark done</button>' +
      '</div>';
    }).join('') : '<div class="q1td-empty">No owner call-backs flagged.</div>';

    var colC = '<div class="q-card q1td-col">' +
      '<div class="q1td-colhd"><h3>Owner call-backs</h3>' +
        '<span class="q1td-count" data-role="cb-count">' + callbacks.length + ' open</span></div>' +
      '<div data-role="cb-list">' + colCbody + '</div></div>';

    var colsHtml = '<div class="q1td-cols">' + colA + colB + colC + '</div>';

    el.innerHTML = '<div class="q1td">' + headHtml + kpisHtml + colsHtml + '</div>';

    /* ========== wiring ========== */
    // header buttons
    var openTasks = el.querySelector('[data-act="open-tasks"]');
    if (openTasks) openTasks.addEventListener('click', function () { switchTab('tasks'); });

    Array.prototype.forEach.call(el.querySelectorAll('[data-act="new-brief"]'), function (btn) {
      btn.addEventListener('click', function () { switchTab('map'); });
    });

    var allExpires = el.querySelector('[data-act="all-expires"]');
    if (allExpires) allExpires.addEventListener('click', function () { switchTab('tasks'); });

    // lease-expiry rows → focus on map
    Array.prototype.forEach.call(el.querySelectorAll('.q1td-col .q1td-row[data-bid]'), function (row) {
      // call-back rows handled separately below; skip them here
      if (row.classList.contains('q1td-cb')) return;
      row.addEventListener('click', function () { focusOnMap(row.getAttribute('data-bid')); });
    });

    // owner call-back rows: body click → map; "Mark done" → remove + decrement
    var cbCount = el.querySelector('[data-role="cb-count"]');
    Array.prototype.forEach.call(el.querySelectorAll('.q1td-cb'), function (row) {
      var doneBtn = row.querySelector('[data-act="done"]');
      if (doneBtn) {
        doneBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var parent = row.parentNode;
          if (parent) parent.removeChild(row);
          var n = callbacks.length;
          // recompute remaining from DOM to stay honest
          var list = el.querySelector('[data-role="cb-list"]');
          var remaining = list ? list.querySelectorAll('.q1td-cb').length : (n - 1);
          if (cbCount) cbCount.textContent = remaining + ' open';
          if (list && remaining === 0 && !list.querySelector('.q1td-empty')) {
            list.innerHTML = '<div class="q1td-empty">No owner call-backs flagged.</div>';
          }
        });
      }
      row.addEventListener('click', function () { focusOnMap(row.getAttribute('data-bid')); });
    });
  };

  window.Q1.Today = Today;
})();
