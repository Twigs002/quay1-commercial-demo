/* ============================================================
   js/extras.js — Q1.Reports, Q1.Pipeline, Q1.Tasks
   Reports & insights · Deal pipeline · Tasks & lease expiries.
   These three modules replace HubSpot for the brokerage, so
   everything is computed live from window.Q1.data.
   Pure vanilla JS. Reads Q1.data defensively. No chart libs —
   bars are plain CSS/HTML. Extra styles injected once below,
   all classes prefixed q1x- to stay out of the shared namespace.
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};

  var TODAY = new Date('2026-12-02');

  /* ---------- tiny defensive helpers ---------- */
  function data() { return (window.Q1 && window.Q1.data) || {}; }
  function buildings() { var d = data(); return Array.isArray(d.buildings) ? d.buildings : []; }
  function deals() { var d = data(); return Array.isArray(d.deals) ? d.deals : []; }
  function tenants() { var d = data(); return Array.isArray(d.tenants) ? d.tenants : []; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // index helpers
  function tenantById() {
    var map = {};
    tenants().forEach(function (t) { if (t && t.id != null) map[t.id] = t; });
    return map;
  }
  function buildingName(b) { return (b && (b.name || b.address)) || 'Untitled building'; }

  // numeric money formatters
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }

  // "R 12.4m" style — millions, one decimal
  function money(v) {
    var n = num(v);
    if (n >= 1e6) return 'R ' + (n / 1e6).toFixed(1) + 'm';
    if (n >= 1e3) return 'R ' + Math.round(n / 1e3) + 'k';
    return 'R ' + n.toLocaleString('en-ZA');
  }
  // full rands with thousands separators — for table cells
  function rands(v) {
    var n = num(v);
    if (!n) return '—';
    return 'R ' + Math.round(n).toLocaleString('en-ZA');
  }
  function sqm(v) {
    var n = num(v);
    return n ? n.toLocaleString('en-ZA') + ' m²' : '—';
  }

  // parse a yyyy-mm-dd (or any Date-parseable) string safely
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
  // whole months from TODAY to the given date (can be negative if past)
  function monthsUntil(d) {
    if (!d) return null;
    var m = (d.getFullYear() - TODAY.getFullYear()) * 12 + (d.getMonth() - TODAY.getMonth());
    if (d.getDate() < TODAY.getDate()) m -= 1; // not yet reached day-of-month
    return m;
  }

  // switch to map tab, then focus the building (both guarded)
  function focusOnMap(buildingId) {
    if (!buildingId) return;
    var navBtn = document.querySelector('.nav button[data-view="map"]');
    if (navBtn) navBtn.click();
    if (window.Q1 && Q1.Map && typeof Q1.Map.focus === 'function') {
      // allow the tab switch / map resize to settle first
      setTimeout(function () { try { Q1.Map.focus(buildingId); } catch (e) {} }, 60);
    }
  }

  function viewHead(kick, title) {
    return '<div class="view-head">' +
      '<div class="kick">' + esc(kick) + '</div>' +
      '<h2>' + esc(title) + '</h2></div>';
  }

  /* ---------- inject module styles once ---------- */
  function injectStyles() {
    if (document.getElementById('q1x-styles')) return;
    var css = '' +
      '.q1x-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:22px;}' +
      '.q1x-kpi{background:var(--royal);color:#fff;border-radius:var(--radius);padding:15px 16px;box-shadow:var(--shadow);position:relative;overflow:hidden;}' +
      '.q1x-kpi::after{content:"";position:absolute;right:-18px;top:-18px;width:60px;height:60px;border-radius:50%;background:rgba(253,197,3,.14);}' +
      '.q1x-kpi .lbl{font-size:9.5px;letter-spacing:1px;text-transform:uppercase;color:#c5d1ea;font-weight:700;}' +
      '.q1x-kpi .val{font-family:var(--serif);font-size:26px;font-weight:700;color:var(--yellow);margin-top:6px;line-height:1.05;}' +
      '.q1x-kpi .sub{font-size:11px;color:#b9c6d6;margin-top:3px;}' +
      '.q1x-cols{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:22px;}' +
      '@media(max-width:820px){.q1x-cols{grid-template-columns:1fr;}}' +
      '.q1x-panel{padding:16px 18px;}' +
      '.q1x-panel h3{font-size:15px;margin-bottom:14px;}' +
      '.q1x-panel h3 .cnt{font-family:var(--font);font-size:11px;color:var(--muted);font-weight:600;margin-left:6px;}' +
      '.q1x-bar{margin-bottom:11px;}' +
      '.q1x-bar .top{display:flex;justify-content:space-between;align-items:baseline;font-size:12.5px;margin-bottom:4px;}' +
      '.q1x-bar .top b{font-weight:600;color:var(--ink);}' +
      '.q1x-bar .top span{color:var(--muted);font-size:11.5px;font-variant-numeric:tabular-nums;}' +
      '.q1x-track{height:9px;background:var(--royal-soft);border-radius:6px;overflow:hidden;}' +
      '.q1x-fill{height:100%;background:var(--royal);border-radius:6px;min-width:3px;transition:width .3s;}' +
      '.q1x-fill.gold{background:var(--yellow);}' +
      '.q1x-table{width:100%;border-collapse:collapse;font-size:12.5px;}' +
      '.q1x-table th{text-align:left;font-size:9.5px;letter-spacing:.6px;text-transform:uppercase;color:var(--muted);font-weight:700;padding:0 10px 8px;border-bottom:1px solid var(--line);}' +
      '.q1x-table td{padding:9px 10px;border-bottom:1px solid var(--line2);vertical-align:middle;}' +
      '.q1x-table tr:last-child td{border-bottom:0;}' +
      '.q1x-table td.r,.q1x-table th.r{text-align:right;font-variant-numeric:tabular-nums;}' +
      '.q1x-table tbody tr:hover{background:var(--royal-soft);}' +
      // kanban
      '.q1x-kanban{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;align-items:start;}' +
      '@media(max-width:980px){.q1x-kanban{grid-template-columns:repeat(2,1fr);}}' +
      '@media(max-width:560px){.q1x-kanban{grid-template-columns:1fr;}}' +
      '.q1x-col{background:#fff;border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);display:flex;flex-direction:column;min-height:120px;}' +
      '.q1x-colhd{padding:11px 13px;border-top-left-radius:var(--radius);border-top-right-radius:var(--radius);border-bottom:1px solid var(--line);color:#fff;}' +
      '.q1x-colhd.lead{background:var(--muted);}' +
      '.q1x-colhd.viewing{background:var(--royal);}' +
      '.q1x-colhd.offer{background:var(--yellow-deep);}' +
      '.q1x-colhd.signed{background:var(--green);}' +
      '.q1x-colhd .nm{font-family:var(--serif);font-size:13.5px;font-weight:700;letter-spacing:.3px;text-transform:uppercase;display:flex;justify-content:space-between;align-items:center;}' +
      '.q1x-colhd .nm .n{background:rgba(255,255,255,.22);border-radius:12px;padding:1px 9px;font-family:var(--font);font-size:11px;}' +
      '.q1x-colhd .tot{font-size:11.5px;color:rgba(255,255,255,.88);margin-top:3px;font-variant-numeric:tabular-nums;}' +
      '.q1x-colbody{padding:11px;display:flex;flex-direction:column;gap:9px;}' +
      '.q1x-colbody .none{color:var(--muted);font-size:12px;text-align:center;padding:14px 0;}' +
      '.q1x-deal{border:1px solid var(--line);border-radius:var(--radius-sm);padding:10px 11px;cursor:pointer;background:#fff;transition:box-shadow .15s,transform .15s,border-color .15s;}' +
      '.q1x-deal:hover{box-shadow:var(--shadow);transform:translateY(-1px);border-color:var(--royal);}' +
      '.q1x-deal .bn{font-weight:600;font-size:13px;color:var(--navy);margin-bottom:3px;}' +
      '.q1x-deal .meta{display:flex;justify-content:space-between;align-items:center;gap:8px;}' +
      '.q1x-deal .meta .bk{font-size:11.5px;color:var(--muted);}' +
      '.q1x-deal .val{font-weight:700;font-size:13px;color:var(--royal);font-variant-numeric:tabular-nums;margin-top:6px;}' +
      '.q1x-type{display:inline-block;font-size:9px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;padding:2px 7px;border-radius:12px;}' +
      '.q1x-type.lease{background:var(--royal-soft);color:var(--royal);}' +
      '.q1x-type.sale{background:var(--yellow-soft);color:var(--yellow-deep);}' +
      // tasks
      '.q1x-tasklist{list-style:none;margin:0;padding:0;}' +
      '.q1x-task{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--line);border-radius:var(--radius-sm);margin-bottom:9px;cursor:pointer;background:#fff;transition:box-shadow .15s,border-color .15s;}' +
      '.q1x-task:hover{box-shadow:var(--shadow);border-color:var(--royal);}' +
      '.q1x-task .main{flex:1;min-width:0;}' +
      '.q1x-task .ttl{font-weight:600;font-size:13.5px;color:var(--navy);}' +
      '.q1x-task .sub{font-size:12px;color:var(--muted);margin-top:2px;}' +
      '.q1x-badge{flex:none;font-size:11px;font-weight:700;padding:5px 11px;border-radius:20px;white-space:nowrap;}' +
      '.q1x-badge.soon{background:var(--red-soft);color:var(--red);}' +
      '.q1x-badge.ok{background:var(--bg);color:var(--muted);border:1px solid var(--line);}' +
      '.q1x-badge.past{background:var(--navy);color:#fff;}' +
      '.q1x-sec{font-family:var(--serif);font-size:16px;color:var(--navy);margin:26px 0 12px;}' +
      '.q1x-sec:first-child{margin-top:0;}' +
      '.q1x-empty{color:var(--muted);font-size:13px;padding:18px;text-align:center;border:1px dashed var(--line);border-radius:var(--radius-sm);}' +
      '.q1x-cb .src{font-size:11px;color:var(--royal);font-weight:600;}';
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
    var bs = buildings();
    var ds = deals();

    // KPI aggregates
    var totalGla = 0, nAvail = 0, nLet = 0, nSale = 0;
    bs.forEach(function (b) {
      totalGla += num(b && b.gla);
      var st = b && b.status;
      if (st === 'available') nAvail++;
      else if (st === 'let') nLet++;
      else if (st === 'for_sale') nSale++;
    });

    var dealsThisYear = ds.filter(function (d) {
      var dt = parseDate(d && d.date);
      return dt && dt.getFullYear() === 2026;
    });
    var dealValueYr = dealsThisYear.reduce(function (s, d) { return s + num(d && d.value); }, 0);

    var kpis = [
      { lbl: 'Buildings', val: String(bs.length), sub: 'in portfolio' },
      { lbl: 'Total GLA', val: sqm(totalGla), sub: 'gross lettable area' },
      { lbl: 'Available', val: String(nAvail), sub: 'to let / vacant' },
      { lbl: 'Let', val: String(nLet), sub: 'tenanted' },
      { lbl: 'For sale', val: String(nSale), sub: 'on market' },
      { lbl: 'Deal value 2026', val: money(dealValueYr), sub: dealsThisYear.length + ' deal' + (dealsThisYear.length === 1 ? '' : 's') }
    ];
    var kpiHtml = '<div class="q1x-kpis">' + kpis.map(function (k) {
      return '<div class="q1x-kpi"><div class="lbl">' + esc(k.lbl) + '</div>' +
        '<div class="val">' + esc(k.val) + '</div>' +
        '<div class="sub">' + esc(k.sub) + '</div></div>';
    }).join('') + '</div>';

    // deals by broker (all deals, count + total value)
    var byBroker = {};
    ds.forEach(function (d) {
      var b = (d && d.broker) || 'Unassigned';
      if (!byBroker[b]) byBroker[b] = { count: 0, value: 0 };
      byBroker[b].count++;
      byBroker[b].value += num(d && d.value);
    });
    var brokerRows = Object.keys(byBroker).map(function (k) {
      return { name: k, count: byBroker[k].count, value: byBroker[k].value };
    }).sort(function (a, b) { return b.value - a.value; });
    var maxBrokerVal = brokerRows.reduce(function (m, r) { return Math.max(m, r.value); }, 0) || 1;
    var brokerHtml = brokerRows.length ? brokerRows.map(function (r) {
      var w = Math.round((r.value / maxBrokerVal) * 100);
      return '<div class="q1x-bar"><div class="top"><b>' + esc(r.name) + '</b>' +
        '<span>' + r.count + ' · ' + esc(money(r.value)) + '</span></div>' +
        '<div class="q1x-track"><div class="q1x-fill" style="width:' + w + '%"></div></div></div>';
    }).join('') : '<div class="q1x-empty">No deals recorded yet.</div>';

    // buildings by suburb (count)
    var bySuburb = {};
    bs.forEach(function (b) {
      var s = (b && b.suburb) || 'Unknown';
      bySuburb[s] = (bySuburb[s] || 0) + 1;
    });
    var suburbRows = Object.keys(bySuburb).map(function (k) {
      return { name: k, count: bySuburb[k] };
    }).sort(function (a, b) { return b.count - a.count; });
    var maxSuburb = suburbRows.reduce(function (m, r) { return Math.max(m, r.count); }, 0) || 1;
    var suburbHtml = suburbRows.length ? suburbRows.map(function (r) {
      var w = Math.round((r.count / maxSuburb) * 100);
      return '<div class="q1x-bar"><div class="top"><b>' + esc(r.name) + '</b>' +
        '<span>' + r.count + ' building' + (r.count === 1 ? '' : 's') + '</span></div>' +
        '<div class="q1x-track"><div class="q1x-fill gold" style="width:' + w + '%"></div></div></div>';
    }).join('') : '<div class="q1x-empty">No buildings yet.</div>';

    var colsHtml = '<div class="q1x-cols">' +
      '<div class="q-card q1x-panel"><h3>Deals by broker<span class="cnt">' + ds.length + ' total</span></h3>' + brokerHtml + '</div>' +
      '<div class="q-card q1x-panel"><h3>Buildings by suburb<span class="cnt">' + bs.length + ' total</span></h3>' + suburbHtml + '</div>' +
      '</div>';

    // signed deals 2026 mini table
    var buildingById = {};
    bs.forEach(function (b) { if (b && b.id != null) buildingById[b.id] = b; });
    var signed = dealsThisYear.filter(function (d) { return d && d.stage === 'signed'; })
      .sort(function (a, b) {
        var da = parseDate(a.date), db = parseDate(b.date);
        return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
      });
    var signedRows = signed.length ? signed.map(function (d) {
      var b = buildingById[d.buildingId];
      var type = (d.type === 'sale') ? 'sale' : 'lease';
      return '<tr data-bid="' + esc(d.buildingId) + '">' +
        '<td>' + esc(fmtDate(d.date)) + '</td>' +
        '<td>' + esc(buildingName(b)) + '</td>' +
        '<td>' + esc(d.broker || '—') + '</td>' +
        '<td><span class="q1x-type ' + type + '">' + type + '</span></td>' +
        '<td class="r">' + esc(rands(d.value)) + '</td></tr>';
    }).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:18px;">No signed deals in 2026 yet.</td></tr>';

    var signedTotal = signed.reduce(function (s, d) { return s + num(d.value); }, 0);
    var tableHtml = '<div class="q-card q1x-panel"><h3>Signed deals (2026)<span class="cnt">' +
      signed.length + ' · ' + esc(money(signedTotal)) + '</span></h3>' +
      '<div style="overflow-x:auto;"><table class="q1x-table"><thead><tr>' +
      '<th>Date</th><th>Building</th><th>Broker</th><th>Type</th><th class="r">Value</th>' +
      '</tr></thead><tbody>' + signedRows + '</tbody></table></div></div>';

    el.innerHTML = viewHead('PORTFOLIO', 'Reports & insights') + kpiHtml + colsHtml + tableHtml;

    // click signed-deal rows through to the map
    Array.prototype.forEach.call(el.querySelectorAll('.q1x-table tr[data-bid]'), function (tr) {
      tr.style.cursor = 'pointer';
      tr.addEventListener('click', function () { focusOnMap(tr.getAttribute('data-bid')); });
    });
  };

  /* =========================================================
     Q1.Pipeline
     ========================================================= */
  var Pipeline = {};
  Pipeline.render = function (el) {
    if (!el) return;
    injectStyles();
    var ds = deals();
    var bs = buildings();
    var buildingById = {};
    bs.forEach(function (b) { if (b && b.id != null) buildingById[b.id] = b; });

    var stages = [
      { key: 'lead', label: 'Lead' },
      { key: 'viewing', label: 'Viewing' },
      { key: 'offer', label: 'Offer' },
      { key: 'signed', label: 'Signed' }
    ];
    var grouped = { lead: [], viewing: [], offer: [], signed: [] };
    ds.forEach(function (d) {
      var st = (d && d.stage) || 'lead';
      if (!grouped[st]) grouped[st] = [];
      grouped[st].push(d);
    });

    var cols = stages.map(function (s) {
      var list = grouped[s.key] || [];
      var total = list.reduce(function (sum, d) { return sum + num(d.value); }, 0);
      var cards = list.length ? list.map(function (d) {
        var b = buildingById[d.buildingId];
        var type = (d.type === 'sale') ? 'sale' : 'lease';
        return '<div class="q1x-deal" data-bid="' + esc(d.buildingId) + '">' +
          '<div class="bn">' + esc(buildingName(b)) + '</div>' +
          '<div class="meta"><span class="bk">' + esc(d.broker || 'Unassigned') + '</span>' +
          '<span class="q1x-type ' + type + '">' + type + '</span></div>' +
          '<div class="val">' + esc(rands(d.value)) + '</div></div>';
      }).join('') : '<div class="none">No deals</div>';

      return '<div class="q1x-col"><div class="q1x-colhd ' + s.key + '">' +
        '<div class="nm"><span>' + esc(s.label) + '</span><span class="n">' + list.length + '</span></div>' +
        '<div class="tot">' + esc(money(total)) + '</div></div>' +
        '<div class="q1x-colbody">' + cards + '</div></div>';
    }).join('');

    el.innerHTML = viewHead('DEALS', 'Pipeline') +
      '<div class="q1x-kanban">' + cols + '</div>';

    Array.prototype.forEach.call(el.querySelectorAll('.q1x-deal[data-bid]'), function (card) {
      card.addEventListener('click', function () { focusOnMap(card.getAttribute('data-bid')); });
    });
  };

  /* =========================================================
     Q1.Tasks
     ========================================================= */
  var Tasks = {};

  var FOLLOWUP_RE = /(revisit|follow\s*up|call\s*back|circle\s*back|\bq[1-4]\b)/i;

  Tasks.render = function (el) {
    if (!el) return;
    injectStyles();
    var bs = buildings();
    var tById = tenantById();

    // 1. lease-expiry reminders from let units
    var reminders = [];
    var activeLeases = 0;
    bs.forEach(function (b) {
      var units = (b && Array.isArray(b.units)) ? b.units : [];
      units.forEach(function (u) {
        if (!u || u.status !== 'let') return;
        var lease = u.lease;
        if (!lease || !lease.expiry) return;
        var exp = parseDate(lease.expiry);
        if (!exp) return;
        activeLeases++;
        var months = monthsUntil(exp);
        var tenant = (u.tenantId != null && tById[u.tenantId]) ? tById[u.tenantId].name : null;
        reminders.push({
          buildingId: b.id,
          buildingName: buildingName(b),
          unitNo: u.unitNo || '—',
          tenant: tenant,
          expiry: lease.expiry,
          months: months
        });
      });
    });
    reminders.sort(function (a, b) {
      var am = a.months == null ? 9999 : a.months;
      var bm = b.months == null ? 9999 : b.months;
      return am - bm;
    });

    var within3 = reminders.filter(function (r) { return r.months != null && r.months >= 0 && r.months <= 3; }).length;
    var within6 = reminders.filter(function (r) { return r.months != null && r.months >= 0 && r.months <= 6; }).length;

    var tiles = [
      { lbl: 'Expiring ≤ 3 months', val: String(within3), sub: 'act now' },
      { lbl: 'Expiring ≤ 6 months', val: String(within6), sub: 'plan renewals' },
      { lbl: 'Active leases', val: String(activeLeases), sub: 'currently let' }
    ];
    var tilesHtml = '<div class="q1x-kpis">' + tiles.map(function (t) {
      return '<div class="q1x-kpi"><div class="lbl">' + esc(t.lbl) + '</div>' +
        '<div class="val">' + esc(t.val) + '</div><div class="sub">' + esc(t.sub) + '</div></div>';
    }).join('') + '</div>';

    function badge(months) {
      if (months == null) return '<span class="q1x-badge ok">No date</span>';
      if (months < 0) return '<span class="q1x-badge past">Expired ' + Math.abs(months) + ' mo ago</span>';
      if (months <= 6) return '<span class="q1x-badge soon">⚠ Expiring in ' + months + ' month' + (months === 1 ? '' : 's') + '</span>';
      return '<span class="q1x-badge ok">Expires in ' + months + ' months</span>';
    }

    var remHtml = reminders.length ? ('<ul class="q1x-tasklist">' + reminders.map(function (r) {
      var sub = 'Unit ' + esc(r.unitNo) +
        (r.tenant ? ' · ' + esc(r.tenant) : '') +
        ' · expires ' + esc(fmtDate(r.expiry));
      return '<li class="q1x-task" data-bid="' + esc(r.buildingId) + '">' +
        '<div class="main"><div class="ttl">' + esc(r.buildingName) + '</div>' +
        '<div class="sub">' + sub + '</div></div>' +
        badge(r.months) + '</li>';
    }).join('') + '</ul>') : '<div class="q1x-empty">No let units have a recorded lease expiry.</div>';

    // 2. call-backs — notes whose text implies a follow-up
    var callbacks = [];
    bs.forEach(function (b) {
      var notes = (b && Array.isArray(b.notes)) ? b.notes : [];
      notes.forEach(function (n) {
        if (n && n.text && FOLLOWUP_RE.test(n.text)) {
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
    callbacks.sort(function (a, b) {
      var da = parseDate(a.date), db = parseDate(b.date);
      return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
    });

    var cbHtml = callbacks.length ? ('<ul class="q1x-tasklist">' + callbacks.map(function (c) {
      var meta = (c.broker ? esc(c.broker) : 'Note') + (c.date ? ' · ' + esc(fmtDate(c.date)) : '');
      return '<li class="q1x-task q1x-cb" data-bid="' + esc(c.buildingId) + '">' +
        '<div class="main"><div class="ttl">' + esc(c.buildingName) + '</div>' +
        '<div class="sub">' + esc(c.text) + '</div>' +
        '<div class="src">' + meta + '</div></div>' +
        '<span class="q1x-badge soon">↻ Follow up</span></li>';
    }).join('') + '</ul>') : '<div class="q1x-empty">No notes flagged for follow-up.</div>';

    el.innerHTML = viewHead('FOLLOW-UPS', 'Tasks & lease expiries') +
      tilesHtml +
      '<div class="q1x-sec">Lease expiries</div>' + remHtml +
      '<div class="q1x-sec">Call-backs</div>' + cbHtml;

    Array.prototype.forEach.call(el.querySelectorAll('.q1x-task[data-bid]'), function (row) {
      row.addEventListener('click', function () { focusOnMap(row.getAttribute('data-bid')); });
    });
  };

  window.Q1.Reports = Reports;
  window.Q1.Pipeline = Pipeline;
  window.Q1.Tasks = Tasks;
})();
