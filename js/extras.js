/* ============================================================
   js/extras.js — Q1.Reports, Q1.Pipeline, Q1.Tasks
   Reports & insights · Deal pipeline · Follow-ups.
   These three modules replace HubSpot for the brokerage, so
   everything is computed live from window.Q1.data.
   Pure vanilla JS. Reads Q1.data defensively. No chart libs —
   bars/charts are plain CSS/HTML. Extra styles injected once
   below, all classes prefixed q1x- and built on themeable CSS
   vars so dark mode works.
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};

  /* ---------- tiny defensive helpers ---------- */
  function data() { return (window.Q1 && window.Q1.data) || {}; }
  function meta() { var m = data().meta; return (m && typeof m === 'object') ? m : {}; }
  function buildings() { var d = data(); return Array.isArray(d.buildings) ? d.buildings : []; }
  function deals() { var d = data(); return Array.isArray(d.deals) ? d.deals : []; }
  function tenants() { var d = data(); return Array.isArray(d.tenants) ? d.tenants : []; }
  function owners() { var d = data(); return Array.isArray(d.owners) ? d.owners : []; }

  function TODAY() { return new Date(meta().today || '2026-12-02'); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function initial(s) { s = String(s || '?').trim(); return (s.charAt(0) || '?').toUpperCase(); }

  // "R 113.4m" style — millions w/ one decimal, else thousands
  function money(v) {
    var n = num(v);
    if (Math.abs(n) >= 1e6) return 'R ' + (n / 1e6).toFixed(1) + 'm';
    if (Math.abs(n) >= 1e3) return 'R ' + Math.round(n / 1e3) + 'k';
    return 'R ' + Math.round(n).toLocaleString('en-ZA');
  }
  function rands(v) {
    var n = num(v);
    if (!n) return '—';
    return 'R ' + Math.round(n).toLocaleString('en-ZA');
  }
  // "33 824 m²" — space thousands separator
  function glaFmt(v) {
    var n = Math.round(num(v));
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' m²';
  }

  function parseDate(s) {
    if (!s) return null;
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  function fmtDate(s) {
    var d = parseDate(s);
    if (!d) return '—';
    var mon = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return d.getDate() + ' ' + mon[d.getMonth()] + ' ' + d.getFullYear();
  }
  // whole months from TODAY to the given date (negative if past)
  function monthsUntil(d) {
    if (!d) return null;
    var t = TODAY();
    var m = (d.getFullYear() - t.getFullYear()) * 12 + (d.getMonth() - t.getMonth());
    if (d.getDate() < t.getDate()) m -= 1;
    return m;
  }

  /* ---------- index helpers ---------- */
  function buildingById() {
    var map = {}; buildings().forEach(function (b) { if (b && b.id != null) map[b.id] = b; }); return map;
  }
  function tenantById() {
    var map = {}; tenants().forEach(function (t) { if (t && t.id != null) map[t.id] = t; }); return map;
  }
  function ownerById() {
    var map = {}; owners().forEach(function (o) { if (o && o.id != null) map[o.id] = o; }); return map;
  }
  function buildingName(b) { return (b && (b.name || b.address)) || 'Untitled building'; }
  function ownerCompanyFor(b, oById) {
    var ids = (b && Array.isArray(b.ownerIds)) ? b.ownerIds : [];
    for (var i = 0; i < ids.length; i++) {
      var o = oById[ids[i]];
      if (o && (o.companyName || o.entityName)) return o.companyName || o.entityName;
    }
    return null;
  }
  // rent p.a. of a unit = grossRentalPerSqm × sizeSqm × 12
  function rentPa(u) {
    if (!u) return 0;
    return num(u.grossRentalPerSqm) * num(u.sizeSqm) * 12;
  }

  // switch to the map tab and focus a building
  function focusOnMap(buildingId) {
    if (!buildingId) return;
    var navBtn = document.querySelector('.nav button[data-view="map"]');
    if (navBtn) navBtn.click();
    if (window.Q1 && Q1.Map && typeof Q1.Map.focus === 'function') {
      setTimeout(function () { try { Q1.Map.focus(buildingId); } catch (e) {} }, 60);
    }
  }

  function avatar(name) {
    return '<span class="q1x-av">' + esc(initial(name)) + '</span>';
  }
  function statBlock(lbl, val) {
    return '<div class="q1x-stat"><div class="sl">' + esc(lbl) + '</div>' +
      '<div class="sv">' + esc(val) + '</div></div>';
  }
  function viewHead(kick, title, statsHtml) {
    return '<div class="q1x-head"><div class="q1x-head-l">' +
      '<div class="kick">' + esc(kick) + '</div><h2>' + esc(title) + '</h2></div>' +
      '<div class="q1x-stats">' + (statsHtml || '') + '</div></div>';
  }

  var STAGES = [
    { key: 'lead', label: 'Lead' },
    { key: 'viewing', label: 'Viewing' },
    { key: 'offer', label: 'Offer' },
    { key: 'signed', label: 'Signed' }
  ];
  function stageWeight(key) {
    var w = meta().stageWeights;
    var v = w && w[key];
    return isFinite(Number(v)) ? Number(v) : ({ lead: .1, viewing: .3, offer: .6, signed: 1 })[key] || 0;
  }

  /* ---------- inject module styles once ---------- */
  function injectStyles() {
    if (document.getElementById('q1x-styles')) return;
    var css = [
      // shared header + stat blocks
      '.q1x-head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;flex-wrap:wrap;margin-bottom:20px;}',
      '.q1x-head .kick{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--yellow);font-weight:700;}',
      '.q1x-head h2{font-family:var(--serif);font-size:26px;color:var(--text);margin-top:2px;}',
      '.q1x-stats{display:flex;gap:10px;flex-wrap:wrap;}',
      '.q1x-stat{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:9px 15px;min-width:120px;box-shadow:var(--shadow);}',
      '.q1x-stat .sl{font-size:9px;letter-spacing:.8px;text-transform:uppercase;color:var(--text-muted);font-weight:700;}',
      '.q1x-stat .sv{font-family:var(--serif);font-size:19px;font-weight:700;color:var(--royal);margin-top:3px;font-variant-numeric:tabular-nums;white-space:nowrap;}',
      // avatars
      '.q1x-av{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--royal);color:#fff;font-size:11px;font-weight:700;flex:none;}',
      // KPI tiles (reports)
      '.q1x-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin-bottom:20px;}',
      '.q1x-kpi{padding:16px 17px;min-width:0;}',
      '.q1x-kpi .lbl{font-size:10px;letter-spacing:.8px;text-transform:uppercase;color:var(--text-muted);font-weight:700;}',
      '.q1x-kpi .val{font-family:var(--serif);font-size:30px;font-weight:700;color:var(--text);margin-top:6px;line-height:1.05;}',
      '.q1x-kpi .cap{font-size:11.5px;color:var(--text-muted);margin-top:5px;}',
      '.q1x-kpi .cap b{color:var(--green);font-weight:700;}',
      // two-panel grid
      '.q1x-cols{display:grid;grid-template-columns:1.3fr 1fr;gap:16px;margin-bottom:16px;}',
      '.q1x-cols.even{grid-template-columns:1fr 1fr;}',
      '@media(max-width:900px){.q1x-cols,.q1x-cols.even{grid-template-columns:1fr;}}',
      '.q1x-panel{padding:16px 18px;min-width:0;}',
      '.q1x-panel h3{font-family:var(--serif);font-size:15px;color:var(--text);margin:0 0 14px;display:flex;justify-content:space-between;align-items:baseline;}',
      '.q1x-panel h3 .cnt{font-family:var(--font);font-size:11px;color:var(--text-muted);font-weight:600;}',
      // bar chart (closed value by month)
      '.q1x-chart{position:relative;height:200px;display:flex;align-items:flex-end;gap:14px;padding:26px 4px 0;}',
      '.q1x-cbar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;position:relative;}',
      '.q1x-cbar .cv{font-size:11px;font-weight:700;color:var(--text);font-variant-numeric:tabular-nums;margin-bottom:5px;white-space:nowrap;}',
      '.q1x-cbar .cr{width:100%;max-width:46px;border-radius:5px 5px 0 0;background:var(--royal);transition:height .4s;}',
      '.q1x-cbar .cr.hit{background:var(--yellow);}',
      '.q1x-cbar .cm{font-size:11px;color:var(--text-muted);margin-top:7px;font-weight:600;}',
      '.q1x-target{position:absolute;left:0;right:0;border-top:1px dashed var(--text-muted);opacity:.75;}',
      '.q1x-target .tl{position:absolute;right:0;top:-16px;font-size:9.5px;letter-spacing:.4px;text-transform:uppercase;color:var(--text-muted);font-weight:700;background:var(--surface);padding:0 4px;}',
      // leaderboard rows
      '.q1x-lead{display:flex;align-items:center;gap:11px;padding:11px 2px;border-bottom:1px solid var(--border);}',
      '.q1x-lead:last-child{border-bottom:0;}',
      '.q1x-lead .rk{font-family:var(--serif);font-size:15px;font-weight:700;color:var(--text-muted);width:18px;text-align:center;flex:none;}',
      '.q1x-lead .who{flex:1;min-width:0;}',
      '.q1x-lead .who .nm{font-weight:600;font-size:13px;color:var(--text);}',
      '.q1x-lead .who .pc{font-size:11px;color:var(--text-muted);margin-top:1px;}',
      '.q1x-lead .dl{font-size:11px;color:var(--text-muted);flex:none;white-space:nowrap;}',
      '.q1x-lead .shr{flex:none;width:90px;}',
      '.q1x-lead .shr .trk{height:7px;background:var(--surface-3);border-radius:5px;overflow:hidden;}',
      '.q1x-lead .shr .fil{height:100%;background:var(--royal);border-radius:5px;}',
      '.q1x-lead .vv{font-weight:700;font-size:13px;color:var(--royal);font-variant-numeric:tabular-nums;width:78px;text-align:right;flex:none;}',
      // generic mini bar list
      '.q1x-bar{margin-bottom:11px;}',
      '.q1x-bar:last-child{margin-bottom:0;}',
      '.q1x-bar .top{display:flex;justify-content:space-between;align-items:baseline;font-size:12.5px;margin-bottom:4px;}',
      '.q1x-bar .top b{font-weight:600;color:var(--text);}',
      '.q1x-bar .top span{color:var(--text-muted);font-size:11.5px;font-variant-numeric:tabular-nums;}',
      '.q1x-track{height:9px;background:var(--surface-3);border-radius:6px;overflow:hidden;}',
      '.q1x-fill{height:100%;background:var(--royal);border-radius:6px;min-width:3px;}',
      '.q1x-fill.gold{background:var(--yellow);}',
      // broker filter chips (pipeline)
      '.q1x-chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;}',
      '.q1x-chip{font-size:12px;padding:6px 14px;border-radius:20px;background:var(--surface);border:1px solid var(--border);color:var(--text);font-weight:600;cursor:pointer;transition:background .12s,color .12s;}',
      '.q1x-chip:hover{border-color:var(--royal);}',
      '.q1x-chip.on{background:var(--navy);color:#fff;border-color:var(--navy);}',
      // kanban board
      '.q1x-board{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;align-items:start;}',
      '@media(max-width:900px){.q1x-board{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax(230px,80%);overflow-x:auto;padding-bottom:8px;scroll-snap-type:x proximity;}.q1x-col{scroll-snap-align:start;}}',
      '.q1x-col{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow);display:flex;flex-direction:column;min-height:120px;overflow:hidden;}',
      '.q1x-col .acc{height:3px;}',
      '.q1x-col .acc.lead{background:var(--text-muted);}',
      '.q1x-col .acc.viewing{background:var(--royal);}',
      '.q1x-col .acc.offer{background:var(--yellow-deep,#b98a02);}',
      '.q1x-col .acc.signed{background:var(--green);}',
      '.q1x-colhd{padding:12px 14px 13px;border-bottom:1px solid var(--border);}',
      '.q1x-colhd .r1{display:flex;justify-content:space-between;align-items:baseline;}',
      '.q1x-colhd .st{font-size:12.5px;font-weight:700;color:var(--text);letter-spacing:.2px;}',
      '.q1x-colhd .wt{font-size:10.5px;color:var(--text-muted);font-weight:600;}',
      '.q1x-colhd .tot{font-family:var(--serif);font-size:21px;font-weight:700;color:var(--text);margin-top:6px;font-variant-numeric:tabular-nums;}',
      '.q1x-colhd .cnt{font-size:11.5px;color:var(--text-muted);margin-top:1px;}',
      '.q1x-colbody{padding:11px;display:flex;flex-direction:column;gap:9px;}',
      '.q1x-colbody .none{color:var(--text-muted);font-size:12px;text-align:center;padding:16px 0;}',
      // deal card
      '.q1x-deal{border:1px solid var(--border);border-radius:var(--radius-sm);padding:11px 12px;background:var(--surface);cursor:pointer;transition:box-shadow .15s,transform .15s,border-color .15s;}',
      '.q1x-deal:hover{box-shadow:var(--shadow);transform:translateY(-1px);border-color:var(--royal);}',
      '.q1x-deal .dh{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;}',
      '.q1x-deal .bn{font-weight:700;font-size:13px;color:var(--text);}',
      '.q1x-deal .sb{font-size:11.5px;color:var(--text-muted);margin-top:1px;}',
      '.q1x-deal .val{font-family:var(--serif);font-size:18px;font-weight:700;color:var(--royal);font-variant-numeric:tabular-nums;margin:8px 0;}',
      '.q1x-deal .ft{display:flex;justify-content:space-between;align-items:center;gap:8px;}',
      '.q1x-deal .ft .bk{display:flex;align-items:center;gap:7px;min-width:0;}',
      '.q1x-deal .ft .bk .bt{font-size:11px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.q1x-adv{flex:none;font-size:11px;font-weight:600;padding:5px 10px;border-radius:16px;border:1px solid var(--royal);background:transparent;color:var(--royal);cursor:pointer;white-space:nowrap;}',
      '.q1x-adv:hover{background:var(--royal);color:#fff;}',
      // type pill
      '.q1x-type{display:inline-block;font-size:9px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;padding:2px 8px;border-radius:12px;flex:none;}',
      '.q1x-type.lease{background:var(--royal-soft);color:var(--royal);}',
      '.q1x-type.sale{background:var(--yellow-soft);color:var(--yellow-deep,#b98a02);}',
      // tasks two-column
      '.q1x-two{display:grid;grid-template-columns:1.25fr 1fr;gap:16px;align-items:start;}',
      '@media(max-width:900px){.q1x-two{grid-template-columns:1fr;}}',
      '.q1x-tier{padding:14px 16px;margin-bottom:14px;}',
      '.q1x-tier:last-child{margin-bottom:0;}',
      '.q1x-tier .th{display:flex;align-items:center;gap:9px;margin-bottom:10px;}',
      '.q1x-tier .th .dot{width:11px;height:11px;border-radius:50%;flex:none;}',
      '.q1x-tier .th .dot.red{background:var(--red);}',
      '.q1x-tier .th .dot.yellow{background:var(--yellow);}',
      '.q1x-tier .th .dot.muted{background:var(--text-muted);}',
      '.q1x-tier .th .tt{font-family:var(--serif);font-size:14.5px;font-weight:700;color:var(--text);}',
      '.q1x-tier .th .ss{font-size:11px;color:var(--text-muted);margin-left:auto;}',
      '.q1x-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--border);}',
      '.q1x-row:first-of-type{border-top:0;}',
      '.q1x-row .main{flex:1;min-width:0;cursor:pointer;}',
      '.q1x-row .main .tn{font-weight:700;font-size:13px;color:var(--text);}',
      '.q1x-row .main .mt{font-size:11.5px;color:var(--text-muted);margin-top:2px;}',
      '.q1x-row .rt{text-align:right;flex:none;}',
      '.q1x-row .rt .ex{font-size:12px;font-weight:600;color:var(--text);white-space:nowrap;}',
      '.q1x-row .rt .rp{font-size:11px;color:var(--text-muted);margin-top:2px;font-variant-numeric:tabular-nums;white-space:nowrap;}',
      '.q1x-sm{flex:none;font-size:11px;font-weight:600;padding:5px 11px;line-height:1;}',
      '.q1x-cbtext{font-size:12px;color:var(--text);margin-top:2px;line-height:1.4;}',
      '.q1x-empty{color:var(--text-muted);font-size:12.5px;padding:14px 0;text-align:center;}'
    ].join('');
    var tag = document.createElement('style');
    tag.id = 'q1x-styles';
    tag.textContent = css;
    document.head.appendChild(tag);
  }

  /* =========================================================
     Q1.Reports
     ========================================================= */
  var Reports = {};
  Reports.render = function (el) {
    if (!el) return;
    injectStyles();
    var bs = buildings(), ds = deals(), m = meta();
    var closed = Array.isArray(m.monthlyClosed) ? m.monthlyClosed : [];
    var target = num(m.monthlyTarget) || 30000000;

    // --- KPI tiles ---
    var last = closed.length ? num(closed[closed.length - 1].v) : 0;
    var lastName = closed.length ? (closed[closed.length - 1].m || 'This month') : 'This month';
    var prev = closed.length > 1 ? num(closed[closed.length - 2].v) : 0;
    var prevName = closed.length > 1 ? (closed[closed.length - 2].m || 'last month') : 'last month';
    var pct = prev ? Math.round(((last - prev) / prev) * 100) : 0;
    var signedCount = ds.filter(function (d) { return d && d.stage === 'signed'; }).length;

    var avg = closed.length ? closed.reduce(function (s, c) { return s + num(c.v); }, 0) / closed.length : 0;
    var totalGla = bs.reduce(function (s, b) { return s + num(b && b.gla); }, 0);
    var nAvail = bs.filter(function (b) { return b && b.status === 'available'; }).length;
    var availPct = bs.length ? Math.round((nAvail / bs.length) * 100) : 0;

    var kpis = [
      { lbl: lastName + ' closed', val: money(last),
        cap: '<b>' + (pct >= 0 ? '+' : '') + pct + '%</b> on ' + esc(prevName) + ' · ' + signedCount + ' deals' },
      { lbl: '6-month average', val: money(avg), cap: 'Against ' + money(target) + ' monthly target' },
      { lbl: 'GLA on the book', val: glaFmt(totalGla), cap: bs.length + ' buildings tracked' },
      { lbl: 'Availability', val: availPct + '%', cap: nAvail + ' building' + (nAvail === 1 ? '' : 's') + ' with space' }
    ];
    var kpiHtml = '<div class="q1x-kpis">' + kpis.map(function (k) {
      return '<div class="q-card q1x-kpi"><div class="lbl">' + esc(k.lbl) + '</div>' +
        '<div class="val">' + esc(k.val) + '</div><div class="cap">' + k.cap + '</div></div>';
    }).join('') + '</div>';

    // --- bar chart: closed value by month ---
    var maxV = closed.reduce(function (mx, c) { return Math.max(mx, num(c.v)); }, target) || 1;
    var targetTop = (1 - target / maxV) * 100;
    var bars = closed.map(function (c) {
      var v = num(c.v);
      var h = Math.max(2, Math.round((v / maxV) * 100));
      var hit = v >= target;
      return '<div class="q1x-cbar"><div class="cv">' + esc(money(v)) + '</div>' +
        '<div class="cr' + (hit ? ' hit' : '') + '" style="height:' + h + '%"></div>' +
        '<div class="cm">' + esc(c.m || '') + '</div></div>';
    }).join('') || '<div class="q1x-empty">No monthly data.</div>';
    var chartHtml = '<div class="q-card q1x-panel"><h3>Closed value by month' +
      '<span class="cnt">last ' + closed.length + ' months</span></h3>' +
      '<div class="q1x-chart"><div class="q1x-target" style="top:' + (26 + targetTop * 1.74 / 100 * 100).toFixed(1) + 'px">' +
      '<span class="tl">' + money(target) + ' target</span></div>' + bars + '</div></div>';

    // --- broker leaderboard (signed + pipeline value per broker) ---
    var bt = m.brokerTargets || {};
    var byBroker = {};
    ds.forEach(function (d) {
      var b = (d && d.broker) || 'Unassigned';
      if (!byBroker[b]) byBroker[b] = { value: 0, count: 0 };
      byBroker[b].value += num(d && d.value);
      byBroker[b].count++;
    });
    var lbRows = Object.keys(byBroker).map(function (k) {
      return { name: k, value: byBroker[k].value, count: byBroker[k].count };
    }).sort(function (a, b) { return b.value - a.value; });
    var totalVal = lbRows.reduce(function (s, r) { return s + r.value; }, 0) || 1;
    var lbHtml = lbRows.length ? lbRows.map(function (r, i) {
      var tgt = num(bt[r.name]);
      var tpc = tgt ? Math.round((r.value / tgt) * 100) : null;
      var shr = Math.round((r.value / totalVal) * 100);
      return '<div class="q1x-lead"><div class="rk">' + (i + 1) + '</div>' + avatar(r.name) +
        '<div class="who"><div class="nm">' + esc(r.name) + '</div>' +
        '<div class="pc">' + (tpc == null ? '—' : tpc + '% of target') + '</div></div>' +
        '<div class="dl">' + r.count + ' deal' + (r.count === 1 ? '' : 's') + '</div>' +
        '<div class="shr"><div class="trk"><div class="fil" style="width:' + shr + '%"></div></div></div>' +
        '<div class="vv">' + esc(money(r.value)) + '</div></div>';
    }).join('') : '<div class="q1x-empty">No deals recorded yet.</div>';
    var lbPanel = '<div class="q-card q1x-panel"><h3>Broker leaderboard · ' + esc(lastName) +
      '<span class="cnt">by total deal value</span></h3>' + lbHtml + '</div>';

    // --- extra small panels: book status + GLA by suburb ---
    var byStatus = { available: 0, let: 0, for_sale: 0 };
    bs.forEach(function (b) { var s = b && b.status; if (byStatus[s] != null) byStatus[s]++; });
    var statusMax = Math.max(byStatus.available, byStatus.let, byStatus.for_sale, 1);
    var statusDefs = [
      { k: 'available', lbl: 'Available', cls: 'gold' },
      { k: 'let', lbl: 'Let', cls: '' },
      { k: 'for_sale', lbl: 'For sale', cls: 'gold' }
    ];
    var statusHtml = statusDefs.map(function (s) {
      var w = Math.round((byStatus[s.k] / statusMax) * 100);
      return '<div class="q1x-bar"><div class="top"><b>' + esc(s.lbl) + '</b><span>' + byStatus[s.k] +
        ' building' + (byStatus[s.k] === 1 ? '' : 's') + '</span></div>' +
        '<div class="q1x-track"><div class="q1x-fill ' + s.cls + '" style="width:' + w + '%"></div></div></div>';
    }).join('');
    var statusPanel = '<div class="q-card q1x-panel"><h3>Book status<span class="cnt">' + bs.length + ' total</span></h3>' + statusHtml + '</div>';

    var glaBySub = {};
    bs.forEach(function (b) { var s = (b && b.suburb) || 'Unknown'; glaBySub[s] = (glaBySub[s] || 0) + num(b && b.gla); });
    var subRows = Object.keys(glaBySub).map(function (k) { return { name: k, gla: glaBySub[k] }; })
      .sort(function (a, b) { return b.gla - a.gla; }).slice(0, 7);
    var subMax = subRows.reduce(function (mx, r) { return Math.max(mx, r.gla); }, 0) || 1;
    var subHtml = subRows.length ? subRows.map(function (r) {
      var w = Math.round((r.gla / subMax) * 100);
      return '<div class="q1x-bar"><div class="top"><b>' + esc(r.name) + '</b><span>' + esc(glaFmt(r.gla)) + '</span></div>' +
        '<div class="q1x-track"><div class="q1x-fill" style="width:' + w + '%"></div></div></div>';
    }).join('') : '<div class="q1x-empty">No buildings yet.</div>';
    var subPanel = '<div class="q-card q1x-panel"><h3>GLA by suburb<span class="cnt">top ' + subRows.length + '</span></h3>' + subHtml + '</div>';

    el.innerHTML = viewHead('PERFORMANCE', 'Reports') + kpiHtml +
      '<div class="q1x-cols">' + chartHtml + lbPanel + '</div>' +
      '<div class="q1x-cols even">' + statusPanel + subPanel + '</div>';
  };

  /* =========================================================
     Q1.Pipeline
     ========================================================= */
  var Pipeline = {};
  var pipeEl = null;
  var pipeFilter = null; // null = all brokers

  Pipeline.render = function (el) {
    if (el) pipeEl = el;
    el = pipeEl;
    if (!el) return;
    injectStyles();
    var ds = deals();
    var bById = buildingById();

    // header stats (portfolio-wide, unaffected by filter)
    var openVal = 0, weighted = 0, signedVal = 0;
    ds.forEach(function (d) {
      var v = num(d && d.value);
      var st = (d && d.stage) || 'lead';
      weighted += v * stageWeight(st);
      if (st === 'signed') signedVal += v; else openVal += v;
    });
    var stats = statBlock('Open value', money(openVal)) +
      statBlock('Weighted', money(weighted)) +
      statBlock('Signed', money(signedVal));

    // broker filter chips
    var brokerSet = [];
    ds.forEach(function (d) {
      var b = (d && d.broker) || 'Unassigned';
      if (brokerSet.indexOf(b) === -1) brokerSet.push(b);
    });
    brokerSet.sort();
    var chips = '<button class="q1x-chip' + (pipeFilter == null ? ' on' : '') + '" data-broker="">All brokers</button>' +
      brokerSet.map(function (b) {
        return '<button class="q1x-chip' + (pipeFilter === b ? ' on' : '') + '" data-broker="' + esc(b) + '">' + esc(b) + '</button>';
      }).join('');

    // board — filtered
    var shown = pipeFilter == null ? ds : ds.filter(function (d) { return ((d && d.broker) || 'Unassigned') === pipeFilter; });
    var grouped = { lead: [], viewing: [], offer: [], signed: [] };
    shown.forEach(function (d) { var st = (d && d.stage) || 'lead'; (grouped[st] || grouped.lead).push(d); });

    var nextStage = { lead: 'viewing', viewing: 'offer', offer: 'signed' };
    var cols = STAGES.map(function (s) {
      var list = grouped[s.key] || [];
      var total = list.reduce(function (sum, d) { return sum + num(d.value); }, 0);
      var cards = list.length ? list.map(function (d) {
        var b = bById[d.buildingId];
        var type = (d.type === 'sale') ? 'sale' : 'lease';
        var nxt = nextStage[s.key];
        var advBtn = nxt ? '<button class="q1x-adv" data-adv="' + esc(d.id) + '">To ' + nxt + '</button>' : '';
        var btLabel = esc((d.broker || 'Unassigned') + (d.date ? ' · ' + fmtDate(d.date) : ''));
        return '<div class="q1x-deal" data-bid="' + esc(d.buildingId) + '">' +
          '<div class="dh"><div><div class="bn">' + esc(buildingName(b)) + '</div>' +
          '<div class="sb">' + esc((b && b.suburb) || '') + '</div></div>' +
          '<span class="q1x-type ' + type + '">' + type + '</span></div>' +
          '<div class="val">' + esc(money(d.value)) + '</div>' +
          '<div class="ft"><span class="bk">' + avatar(d.broker) + '<span class="bt">' + btLabel + '</span></span>' +
          advBtn + '</div></div>';
      }).join('') : '<div class="none">No deals</div>';

      return '<div class="q1x-col"><div class="acc ' + s.key + '"></div>' +
        '<div class="q1x-colhd"><div class="r1"><span class="st">' + esc(s.label) + '</span>' +
        '<span class="wt">' + Math.round(stageWeight(s.key) * 100) + '% weighted</span></div>' +
        '<div class="tot">' + esc(money(total)) + '</div>' +
        '<div class="cnt">' + list.length + ' deal' + (list.length === 1 ? '' : 's') + '</div></div>' +
        '<div class="q1x-colbody">' + cards + '</div></div>';
    }).join('');

    el.innerHTML = viewHead('DEALS', 'Pipeline', stats) +
      '<div class="q1x-chips">' + chips + '</div>' +
      '<div class="q1x-board">' + cols + '</div>';

    // chip filtering
    Array.prototype.forEach.call(el.querySelectorAll('.q1x-chip'), function (chip) {
      chip.addEventListener('click', function () {
        var b = chip.getAttribute('data-broker');
        pipeFilter = b ? b : null;
        Pipeline.render();
      });
    });
    // advance buttons (mutate deal.stage, re-render)
    Array.prototype.forEach.call(el.querySelectorAll('.q1x-adv'), function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var id = btn.getAttribute('data-adv');
        var d = deals().filter(function (x) { return x && x.id === id; })[0];
        if (d && nextStage[d.stage]) { d.stage = nextStage[d.stage]; Pipeline.render(); }
      });
    });
    // card body click → focus on map
    Array.prototype.forEach.call(el.querySelectorAll('.q1x-deal[data-bid]'), function (card) {
      card.addEventListener('click', function () { focusOnMap(card.getAttribute('data-bid')); });
    });
  };

  /* =========================================================
     Q1.Tasks
     ========================================================= */
  var Tasks = {};
  var tasksEl = null;
  var doneContacts = {};  // key -> true (units marked contacted)
  var doneCallbacks = {}; // key -> true (notes marked done)
  var CALLBACK_RE = /revisit|follow up|follow-up|call back|chase|rates|clearance|confirm|viewing|mandate|downsize|relocate|testing the market|circle back/i;

  Tasks.render = function (el) {
    if (el) tasksEl = el;
    el = tasksEl;
    if (!el) return;
    injectStyles();
    var bs = buildings();
    var tById = tenantById();
    var oById = ownerById();

    // collect let units with a lease expiry
    var units = [];
    bs.forEach(function (b) {
      var us = (b && Array.isArray(b.units)) ? b.units : [];
      us.forEach(function (u, i) {
        if (!u || u.status !== 'let' || !u.lease || !u.lease.expiry) return;
        var exp = parseDate(u.lease.expiry);
        if (!exp) return;
        var key = String(b.id) + '::' + (u.unitNo != null ? u.unitNo : i);
        if (doneContacts[key]) return;
        units.push({
          key: key, buildingId: b.id, buildingName: buildingName(b),
          unitNo: u.unitNo || '—', tenant: (u.tenantId != null && tById[u.tenantId]) ? tById[u.tenantId].name : null,
          owner: ownerCompanyFor(b, oById), expiry: u.lease.expiry,
          months: monthsUntil(exp), rent: rentPa(u)
        });
      });
    });
    units.sort(function (a, b) { return (a.months == null ? 9999 : a.months) - (b.months == null ? 9999 : b.months); });

    // header stats
    var leases6 = units.filter(function (u) { return u.months != null && u.months <= 6; }).length;
    var rentStake = units.filter(function (u) { return u.months != null && u.months <= 12; })
      .reduce(function (s, u) { return s + u.rent; }, 0);

    // collect call-backs
    var callbacks = [];
    bs.forEach(function (b) {
      var ns = (b && Array.isArray(b.notes)) ? b.notes : [];
      ns.forEach(function (n, i) {
        if (!n || !n.text || !CALLBACK_RE.test(n.text)) return;
        var key = String(b.id) + '::note::' + i;
        if (doneCallbacks[key]) return;
        callbacks.push({ key: key, buildingId: b.id, buildingName: buildingName(b), broker: n.broker, date: n.date, text: n.text });
      });
    });
    callbacks.sort(function (a, b) {
      var da = parseDate(a.date), db = parseDate(b.date);
      return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
    });

    var stats = statBlock('Leases ≤ 6 mo', String(leases6)) +
      statBlock('Rent at stake ≤ 12 mo', money(rentStake)) +
      statBlock('Call-backs open', String(callbacks.length));

    // tiered groups
    var tiers = [
      { id: 'now', dot: 'red', title: 'Act now', sub: 'Expired or within 3 months', test: function (m) { return m != null && m <= 3; } },
      { id: 'plan', dot: 'yellow', title: 'Plan the renewal', sub: '4–6 months', test: function (m) { return m != null && m >= 4 && m <= 6; } },
      { id: 'horizon', dot: 'muted', title: 'On the horizon', sub: '7–12 months', test: function (m) { return m != null && m >= 7 && m <= 12; } }
    ];
    function unitRow(u) {
      var mt = esc(u.buildingName) + ' · Unit ' + esc(u.unitNo) + (u.owner ? ' · ' + esc(u.owner) : '');
      return '<div class="q1x-row" data-row>' +
        '<div class="main" data-bid="' + esc(u.buildingId) + '">' +
        '<div class="tn">' + esc(u.tenant || 'Vacant lease') + '</div>' +
        '<div class="mt">' + mt + '</div></div>' +
        '<div class="rt"><div class="ex">' + esc(fmtDate(u.expiry)) + '</div>' +
        '<div class="rp">' + esc(rands(u.rent)) + ' p.a.</div></div>' +
        '<button class="q-btn ghost q1x-sm" data-contact="' + esc(u.key) + '">Mark contacted</button></div>';
    }
    var leftHtml = tiers.map(function (t) {
      var rows = units.filter(function (u) { return t.test(u.months); });
      var body = rows.length ? rows.map(unitRow).join('') : '<div class="q1x-empty">Nothing here.</div>';
      return '<div class="q-card q1x-tier"><div class="th"><span class="dot ' + t.dot + '"></span>' +
        '<span class="tt">' + esc(t.title) + '</span><span class="ss">' + esc(t.sub) + '</span></div>' + body + '</div>';
    }).join('');

    // right column: owner call-backs
    var cbRows = callbacks.length ? callbacks.map(function (c) {
      var meta = esc((c.broker || 'Note') + (c.date ? ' · ' + fmtDate(c.date) : ''));
      return '<div class="q1x-row" data-row>' +
        '<div class="main" data-bid="' + esc(c.buildingId) + '">' +
        '<div class="tn">' + esc(c.buildingName) + '</div>' +
        '<div class="q1x-cbtext">' + esc(c.text) + '</div>' +
        '<div class="mt">' + meta + '</div></div>' +
        '<button class="q-btn ghost q1x-sm" data-cb="' + esc(c.key) + '">Mark done</button></div>';
    }).join('') : '<div class="q1x-empty">No open call-backs.</div>';
    var rightHtml = '<div class="q-card q1x-panel"><h3>Owner call-backs<span class="cnt">' +
      callbacks.length + ' open</span></h3>' + cbRows + '</div>';

    el.innerHTML = viewHead('FOLLOW-UPS', 'Lease expiries & call-backs', stats) +
      '<div class="q1x-two"><div>' + leftHtml + '</div><div>' + rightHtml + '</div></div>';

    // mark contacted / done → record + re-render so stats stay accurate
    Array.prototype.forEach.call(el.querySelectorAll('[data-contact]'), function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        doneContacts[btn.getAttribute('data-contact')] = true;
        Tasks.render();
      });
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-cb]'), function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        doneCallbacks[btn.getAttribute('data-cb')] = true;
        Tasks.render();
      });
    });
    // row body click → focus on map
    Array.prototype.forEach.call(el.querySelectorAll('.q1x-row .main[data-bid]'), function (m) {
      m.addEventListener('click', function () { focusOnMap(m.getAttribute('data-bid')); });
    });
  };

  window.Q1.Reports = Reports;
  window.Q1.Pipeline = Pipeline;
  window.Q1.Tasks = Tasks;
})();
