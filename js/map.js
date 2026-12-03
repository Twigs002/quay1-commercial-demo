/* ============================================================
   js/map.js — Q1.Map (Leaflet map + Street View overlay)
                + Q1.Detail (full property card)
   Brand: Quay 1 International Realty. Royal blue + yellow accents.
   Vanilla JS, no framework. Leaflet loaded globally as `L`.
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};

  /* ---- status -> marker colour (per build brief) ---- */
  var STATUS_COLOR = {
    available: "#2f8f63",
    let: "#d20a03",
    for_sale: "#fdc503",
    owner_occupied: "#3d5ba6"
  };
  var STATUS_LABEL = {
    available: "Available",
    let: "Let / occupied",
    for_sale: "For sale",
    owner_occupied: "Owner occupied"
  };

  /* ---- data helpers (defensive) ---- */
  function buildings() { return (Q1.data && Q1.data.buildings) || []; }
  function owners() { return (Q1.data && Q1.data.owners) || []; }
  function tenants() { return (Q1.data && Q1.data.tenants) || []; }
  function ownerById(id) {
    var all = owners();
    for (var i = 0; i < all.length; i++) { if (all[i].id === id) return all[i]; }
    return null;
  }
  function tenantById(id) {
    var all = tenants();
    for (var i = 0; i < all.length; i++) { if (all[i].id === id) return all[i]; }
    return null;
  }
  function buildingById(id) {
    var all = buildings();
    for (var i = 0; i < all.length; i++) { if (all[i].id === id) return all[i]; }
    return null;
  }

  /* ---- misc helpers ---- */
  function esc(s) {
    if (s === null || s === undefined) return "";
    return String(s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function num(n) {
    if (n === null || n === undefined || n === "" || isNaN(n)) return "—";
    return Number(n).toLocaleString("en-ZA");
  }
  function rand(min, max) { return Math.floor(min + Math.random() * (max - min)); }

  /* ============================================================
     CSS — scoped with q1mv- prefix, injected once
     ============================================================ */
  function injectStyle() {
    if (document.getElementById("q1mv-style")) return;
    var css = [
      /* ---- leaflet popup, brand-tuned ---- */
      ".q1mv-pop{min-width:170px;font-family:var(--font);}",
      ".q1mv-pop h4{font-family:var(--serif);color:var(--navy);font-size:15px;margin:0 0 4px;}",
      ".q1mv-pop .q1mv-addr{font-size:11.5px;color:var(--muted);margin-bottom:8px;}",
      ".q1mv-pop .q1mv-popbtns{display:flex;gap:6px;margin-top:10px;}",
      ".q1mv-pop .q1mv-popbtns button{flex:1;font-size:11.5px;padding:6px 8px;border-radius:6px;border:0;font-weight:600;font-family:var(--font);cursor:pointer;}",
      ".q1mv-pop .q1mv-sv{background:var(--yellow);color:var(--navy-ink);}",
      ".q1mv-pop .q1mv-sv:hover{background:#ffd42a;}",
      ".q1mv-pop .q1mv-open{background:var(--royal);color:#fff;}",
      ".q1mv-pop .q1mv-open:hover{background:var(--royal2);}",

      /* ---- street view overlay ---- */
      "#streetview-overlay{position:fixed;inset:0;z-index:5000;display:none;flex-direction:column;background:rgba(19,32,63,.72);backdrop-filter:blur(2px);}",
      "#streetview-overlay.show{display:flex;}",
      "#streetview-overlay .q1mv-svhead{flex:none;display:flex;align-items:center;gap:14px;background:var(--royal);color:#fff;padding:0 18px;height:60px;border-bottom:3px solid var(--yellow);box-shadow:0 2px 12px rgba(19,32,63,.4);}",
      "#streetview-overlay .q1mv-svhead .q1mv-svicon{font-size:22px;}",
      "#streetview-overlay .q1mv-svhead .q1mv-svttl{font-family:var(--serif);font-size:17px;line-height:1.15;}",
      "#streetview-overlay .q1mv-svhead .q1mv-svttl small{display:block;font-family:var(--font);font-size:11.5px;color:#cdd8ec;margin-top:2px;letter-spacing:.3px;}",
      "#streetview-overlay .q1mv-svhead .q1mv-svspacer{flex:1;}",
      "#streetview-overlay .q1mv-svclose{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);color:#fff;width:38px;height:38px;border-radius:9px;font-size:22px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;}",
      "#streetview-overlay .q1mv-svclose:hover{background:rgba(255,255,255,.24);}",
      "#streetview-overlay .q1mv-svbody{flex:1;min-height:0;position:relative;}",
      "#streetview-overlay .q1mv-svbody iframe{position:absolute;inset:0;width:100%;height:100%;border:0;}",

      /* ---- detail card ---- */
      ".q1mv-detail{padding:0 0 28px;}",
      ".q1mv-photo{height:170px;background:linear-gradient(135deg,var(--royal) 0%,var(--navy) 100%);display:flex;flex-direction:column;justify-content:flex-end;padding:16px 18px;position:relative;overflow:hidden;}",
      ".q1mv-photo:after{content:'';position:absolute;top:-40px;right:-30px;width:150px;height:150px;border:3px solid var(--yellow);border-radius:50%;opacity:.18;}",
      ".q1mv-photo .q1mv-ph-kick{font-size:9.5px;letter-spacing:2px;text-transform:uppercase;color:var(--yellow);font-weight:700;position:relative;}",
      ".q1mv-photo .q1mv-ph-name{font-family:var(--serif);color:#fff;font-size:20px;line-height:1.2;margin-top:3px;position:relative;}",
      ".q1mv-photo .q1mv-ph-sub{color:#cdd8ec;font-size:12px;margin-top:4px;position:relative;}",
      ".q1mv-sec{padding:16px 18px;border-bottom:1px solid var(--line2);}",
      ".q1mv-sec:last-child{border-bottom:0;}",
      ".q1mv-sec h5{font-family:var(--font);font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:var(--muted);font-weight:700;margin:0 0 10px;}",
      ".q1mv-facts{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px;}",
      ".q1mv-fact .k{font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);}",
      ".q1mv-fact .v{font-size:14px;color:var(--ink);font-weight:600;margin-top:1px;}",
      ".q1mv-owner{padding:10px 12px;background:var(--royal-soft);border:1px solid var(--line);border-radius:8px;margin-bottom:8px;}",
      ".q1mv-owner:last-child{margin-bottom:0;}",
      ".q1mv-owner .co{font-weight:700;color:var(--navy);font-size:13.5px;}",
      ".q1mv-owner .ent{font-size:11.5px;color:var(--muted);margin-top:1px;}",
      ".q1mv-owner .ln{font-size:12.5px;color:var(--ink2);margin-top:5px;}",
      ".q1mv-owner .ln b{color:var(--muted);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.4px;margin-right:5px;}",
      ".q1mv-utbl{width:100%;border-collapse:collapse;font-size:12px;}",
      ".q1mv-utbl th{text-align:left;font-size:9.5px;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);font-weight:700;padding:6px 7px;border-bottom:1.5px solid var(--line);white-space:nowrap;}",
      ".q1mv-utbl td{padding:7px;border-bottom:1px solid var(--line2);vertical-align:top;}",
      ".q1mv-utbl tr:last-child td{border-bottom:0;}",
      ".q1mv-utbl .uno{font-weight:700;color:var(--navy);}",
      ".q1mv-tscroll{overflow-x:auto;margin:0 -2px;}",
      ".q1mv-tenants{display:flex;flex-wrap:wrap;gap:6px;}",
      ".q1mv-svbtn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;background:var(--yellow);color:var(--navy-ink);border:0;border-radius:9px;padding:13px;font-size:14px;font-weight:700;font-family:var(--font);cursor:pointer;box-shadow:0 2px 10px rgba(185,138,2,.25);}",
      ".q1mv-svbtn:hover{background:#ffd42a;}",
      ".q1mv-note{padding:9px 11px;border-left:3px solid var(--royal);background:#fafbfe;border-radius:0 7px 7px 0;margin-bottom:8px;}",
      ".q1mv-note .meta{font-size:11px;color:var(--muted);margin-bottom:3px;}",
      ".q1mv-note .meta b{color:var(--royal);font-weight:700;}",
      ".q1mv-note .txt{font-size:12.5px;color:var(--ink2);}",
      ".q1mv-addnote{margin-top:10px;}",
      ".q1mv-addnote textarea{width:100%;border:1px solid var(--line);border-radius:7px;padding:8px 9px;font-family:var(--font);font-size:12.5px;resize:vertical;min-height:52px;color:var(--ink);}",
      ".q1mv-addnote .row{display:flex;justify-content:flex-end;margin-top:7px;}"
    ].join("\n");
    var st = document.createElement("style");
    st.id = "q1mv-style";
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ============================================================
     Q1.Map
     ============================================================ */
  var _map = null;
  var _markers = [];
  var _markerById = {};
  var _selectCb = null;
  var _didFit = false;
  var _osm = null, _sat = null, _satOn = false;
  var _pending = null;

  var Map = {
    init: function (containerId) {
      injectStyle();
      ensureOverlay();
      if (_map || typeof L === "undefined") return _map;

      _map = L.map(containerId, { zoomControl: true, scrollWheelZoom: true })
        .setView([-33.86, 18.52], 12);

      var osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
      });
      var sat = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 19, attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics" }
      );

      _osm = osm; _sat = sat; _satOn = false;
      osm.addTo(_map); // default = Map
      L.control.scale({ position: "bottomleft", imperial: false }).addTo(_map);

      return _map;
    },

    toggleSatellite: function () {
      if (!_map || !_osm || !_sat) return _satOn;
      _satOn = !_satOn;
      if (_satOn) { _map.removeLayer(_osm); _sat.addTo(_map); }
      else { _map.removeLayer(_sat); _osm.addTo(_map); }
      return _satOn;
    },

    render: function (list) {
      if (!_map) return;
      list = list || buildings();

      // if the map container is hidden (0x0), defer until it becomes visible (resize)
      var sz = _map.getSize && _map.getSize();
      if (sz && (sz.x === 0 || sz.y === 0)) { _pending = list; return; }
      _pending = null;

      // clear old markers
      for (var i = 0; i < _markers.length; i++) { _map.removeLayer(_markers[i]); }
      _markers = [];
      _markerById = {};

      var bounds = [];
      for (var j = 0; j < list.length; j++) {
        var b = list[j];
        if (typeof b.lat !== "number" || typeof b.lng !== "number") continue;
        var color = STATUS_COLOR[b.status] || "#6b7589";
        var m = L.circleMarker([b.lat, b.lng], {
          radius: 9,
          color: "#fff",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.95
        });
        m.bindPopup(popupHtml(b), { minWidth: 180, closeButton: true });
        bindPopupActions(m, b);
        (function (bld) {
          m.on("click", function () { fireSelect(bld); });
        })(b);
        m.addTo(_map);
        _markers.push(m);
        _markerById[b.id] = m;
        bounds.push([b.lat, b.lng]);
      }

      // fit bounds only on first populated render
      if (!_didFit && bounds.length) {
        try { _map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 }); } catch (e) {}
        _didFit = true;
      }
    },

    focus: function (buildingId) {
      var b = buildingById(buildingId);
      if (!b || !_map) return;
      if (typeof b.lat === "number" && typeof b.lng === "number") {
        _map.setView([b.lat, b.lng], 16, { animate: true });
      }
      var m = _markerById[b.id];
      if (m && m.openPopup) m.openPopup();
      fireSelect(b);
    },

    onSelect: function (fn) { _selectCb = fn; },

    streetView: function (building) { openStreetView(building); },

    resize: function () {
      if (_map && _map.invalidateSize) _map.invalidateSize();
      if (_pending) { Map.render(_pending); }
    }
  };

  function fireSelect(b) { if (typeof _selectCb === "function") _selectCb(b); }

  function popupHtml(b) {
    var st = b.status || "";
    return (
      '<div class="q1mv-pop">' +
      '<h4>' + esc(b.name || "Untitled property") + "</h4>" +
      '<div class="q1mv-addr">' + esc([b.suburb, b.city].filter(Boolean).join(", ")) + "</div>" +
      '<span class="q-pill ' + esc(st) + '">' + esc(STATUS_LABEL[st] || st) + "</span>" +
      '<div class="q1mv-popbtns">' +
      '<button type="button" class="q1mv-sv">Street View</button>' +
      '<button type="button" class="q1mv-open">Open details</button>' +
      "</div></div>"
    );
  }

  // Wire popup buttons after Leaflet renders the popup DOM.
  function bindPopupActions(marker, b) {
    marker.on("popupopen", function (e) {
      var root = e.popup && e.popup.getElement ? e.popup.getElement() : null;
      if (!root) return;
      var sv = root.querySelector(".q1mv-sv");
      var op = root.querySelector(".q1mv-open");
      if (sv) sv.onclick = function () { openStreetView(b); };
      if (op) op.onclick = function () { fireSelect(b); };
    });
  }

  /* ============================================================
     Street View overlay  (id #streetview-overlay)
     ============================================================ */
  function ensureOverlay() {
    if (document.getElementById("streetview-overlay")) return;
    var ov = document.createElement("div");
    ov.id = "streetview-overlay";
    ov.innerHTML =
      '<div class="q1mv-svhead">' +
      '<span class="q1mv-svicon">📍</span>' +
      '<div class="q1mv-svttl" id="q1mv-sv-title">Street View<small id="q1mv-sv-sub"></small></div>' +
      '<div class="q1mv-svspacer"></div>' +
      '<button type="button" class="q1mv-svclose" id="q1mv-sv-close" title="Close">&times;</button>' +
      "</div>" +
      '<div class="q1mv-svbody" id="q1mv-sv-body"></div>';
    document.body.appendChild(ov);

    var close = ov.querySelector("#q1mv-sv-close");
    if (close) close.onclick = closeStreetView;
    // click on backdrop (not the head/body content) closes
    ov.addEventListener("click", function (e) {
      if (e.target === ov) closeStreetView();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && ov.classList.contains("show")) closeStreetView();
    });
  }

  function openStreetView(b) {
    ensureOverlay();
    if (!b || typeof b.lat !== "number" || typeof b.lng !== "number") return;
    var ov = document.getElementById("streetview-overlay");
    var title = document.getElementById("q1mv-sv-title");
    var sub = document.getElementById("q1mv-sv-sub");
    var body = document.getElementById("q1mv-sv-body");
    if (!ov || !body) return;

    if (title) {
      title.firstChild.nodeValue = (b.name || "Street View") + " ";
    }
    if (sub) {
      sub.textContent = [b.address || b.suburb, b.city].filter(Boolean).join(", ");
    }

    var url = "https://www.google.com/maps?q=&layer=c&cbll=" +
      encodeURIComponent(b.lat + "," + b.lng) +
      "&cbp=11,0,0,0,0&output=svembed";
    // rebuild iframe each open so it reloads to the new location
    body.innerHTML = '<iframe src="' + url +
      '" allowfullscreen loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Street View"></iframe>';

    ov.classList.add("show");
  }

  function closeStreetView() {
    var ov = document.getElementById("streetview-overlay");
    if (!ov) return;
    ov.classList.remove("show");
    var body = document.getElementById("q1mv-sv-body");
    if (body) body.innerHTML = ""; // stop the iframe
  }

  /* ============================================================
     Q1.Detail — full property card
     ============================================================ */
  var Detail = {
    render: function (building, containerEl) {
      if (!containerEl) return;
      injectStyle();

      if (!building) {
        containerEl.innerHTML =
          '<div class="q-empty">' +
          '<div class="big">🏢</div>' +
          "<div><b>Select a property</b></div>" +
          '<div class="muted" style="margin-top:4px;">Click a pin on the map, or search owners / requirements on the right, to see the full property file here.</div>' +
          "</div>";
        return;
      }

      var b = building;
      var st = b.status || "";
      var html = '<div class="q1mv-detail">';

      /* photo placeholder (brand gradient, no external image) */
      html +=
        '<div class="q1mv-photo">' +
        '<div class="q1mv-ph-kick">Quay 1 Commercial</div>' +
        '<div class="q1mv-ph-name">' + esc(b.name || "Untitled property") + "</div>" +
        '<div class="q1mv-ph-sub">' + esc([b.suburb, b.city].filter(Boolean).join(", ")) + "</div>" +
        "</div>";

      /* photos section + add-photos */
      var photos = b.photos || [];
      html +=
        '<div class="q1mv-sec">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:' + (photos.length ? "10" : "6") + 'px;">' +
        "<h5 style=\"margin:0;\">Photos" + (photos.length ? " (" + photos.length + ")" : "") + "</h5>" +
        '<button type="button" class="q-btn ghost" id="q1mv-add-photos" style="padding:5px 12px;font-size:12px;">+ Add photos</button>' +
        "</div>";
      if (photos.length) {
        html += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">';
        for (var pi = 0; pi < photos.length; pi++) {
          html += '<img src="' + esc(photos[pi].url) + '" alt="" style="width:100%;height:62px;object-fit:cover;border-radius:6px;border:1px solid var(--border);">';
        }
        html += "</div>";
      } else {
        html += '<div class="muted" style="font-size:12px;">No photos yet — add photos to include them on the brochure.</div>';
      }
      html += "</div>";

      /* address + status */
      html +=
        '<div class="q1mv-sec">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">' +
        '<div><div class="q1mv-fact"><div class="k">Address</div>' +
        '<div class="v" style="font-weight:600;">' + esc(b.address || "—") + "</div></div></div>" +
        '<span class="q-pill ' + esc(st) + '">' + esc(STATUS_LABEL[st] || st) + "</span>" +
        "</div></div>";

      /* facts grid */
      html +=
        '<div class="q1mv-sec"><h5>Property facts</h5><div class="q1mv-facts">' +
        fact("Erf No", esc(b.erfNo || "—")) +
        fact("Erf Size", num(b.erfSize) + " m²") +
        fact("GLA", num(b.gla) + " m²") +
        fact("Zoning", esc(b.zoning || "—")) +
        fact("Type", esc(b.propertyType || "—")) +
        fact("Status", '<span class="q-pill ' + esc(st) + '">' + esc(STATUS_LABEL[st] || st) + "</span>") +
        "</div></div>";

      /* owners */
      html += '<div class="q1mv-sec"><h5>Owner' + (((b.ownerIds || []).length) > 1 ? "s" : "") + "</h5>";
      var oIds = b.ownerIds || [];
      if (!oIds.length) {
        html += '<div class="muted" style="font-size:12.5px;">No owner on file.</div>';
      } else {
        for (var i = 0; i < oIds.length; i++) {
          var o = ownerById(oIds[i]);
          if (!o) continue;
          html +=
            '<div class="q1mv-owner">' +
            '<div class="co">' + esc(o.companyName || o.entityName || "Owner") + "</div>" +
            (o.entityName && o.entityName !== o.companyName ? '<div class="ent">' + esc(o.entityName) + "</div>" : "") +
            (o.contact ? '<div class="ln"><b>Contact</b>' + esc(o.contact) + "</div>" : "") +
            (o.tel ? '<div class="ln"><b>Tel</b>' + esc(o.tel) + "</div>" : "") +
            (o.cell ? '<div class="ln"><b>Cell</b>' + esc(o.cell) + "</div>" : "") +
            (o.email ? '<div class="ln"><b>Email</b>' + esc(o.email) + "</div>" : "") +
            "</div>";
        }
      }
      html += "</div>";

      /* units table */
      var units = b.units || [];
      html += '<div class="q1mv-sec"><h5>Units (' + units.length + ")</h5>";
      if (!units.length) {
        html += '<div class="muted" style="font-size:12.5px;">No units captured.</div>';
      } else {
        html +=
          '<div class="q1mv-tscroll"><table class="q1mv-utbl"><thead><tr>' +
          "<th>Unit</th><th>Type</th><th>Size m²</th><th>Amps</th><th>Status</th><th>Price / Rental</th><th>Tenant</th><th>Lease expiry</th>" +
          "</tr></thead><tbody>";
        for (var u = 0; u < units.length; u++) {
          var un = units[u];
          var ust = un.status || "";
          var price = "—";
          if (un.grossRentalPerSqm !== null && un.grossRentalPerSqm !== undefined && un.grossRentalPerSqm !== "") {
            price = "R" + num(un.grossRentalPerSqm) + "/m²";
          } else if (un.salePrice !== null && un.salePrice !== undefined && un.salePrice !== "") {
            price = "R" + num(un.salePrice);
          }
          var tn = un.tenantId ? tenantById(un.tenantId) : null;
          var expiry = (un.lease && un.lease.expiry) ? un.lease.expiry : "—";
          html +=
            "<tr>" +
            '<td class="uno">' + esc(un.unitNo || "—") + "</td>" +
            "<td>" + esc(un.unitType || "—") + "</td>" +
            '<td class="tabular">' + num(un.sizeSqm) + "</td>" +
            '<td class="tabular">' + (un.amps ? num(un.amps) : "—") + "</td>" +
            '<td><span class="q-pill ' + esc(ust) + '">' + esc(STATUS_LABEL[ust] || ust) + "</span></td>" +
            '<td class="tabular">' + price + "</td>" +
            "<td>" + esc(tn ? tn.name : "—") + "</td>" +
            '<td class="tabular">' + esc(expiry) + "</td>" +
            "</tr>";
        }
        html += "</tbody></table></div>";
      }
      html += "</div>";

      /* tenants summary */
      var tSet = {};
      for (var x = 0; x < units.length; x++) {
        if (units[x].tenantId) {
          var t = tenantById(units[x].tenantId);
          if (t) tSet[t.id] = t;
        }
      }
      var tKeys = Object.keys(tSet);
      html += '<div class="q1mv-sec"><h5>Tenants</h5>';
      if (!tKeys.length) {
        html += '<div class="muted" style="font-size:12.5px;">No tenants in occupation.</div>';
      } else {
        html += '<div class="q1mv-tenants">';
        for (var k = 0; k < tKeys.length; k++) {
          html += '<span class="q-chip">' + esc(tSet[tKeys[k]].name) + "</span>";
        }
        html += "</div>";
      }
      html += "</div>";

      /* street view + brochure buttons */
      html +=
        '<div class="q1mv-sec" style="display:flex;gap:8px;">' +
        '<button type="button" class="q1mv-svbtn" id="q1mv-detail-sv" style="flex:1;">📍 Street View</button>' +
        '<button type="button" class="q1mv-svbtn" id="q1mv-detail-broch" style="flex:1;background:var(--royal);color:#fff;box-shadow:none;">🖨 Brochure</button>' +
        "</div>";

      /* notes trail + add note */
      var notes = b.notes || [];
      html += '<div class="q1mv-sec"><h5>Notes trail</h5>';
      if (!notes.length) {
        html += '<div class="muted" style="font-size:12.5px;">No notes yet.</div>';
      } else {
        for (var n = 0; n < notes.length; n++) {
          var no = notes[n];
          html +=
            '<div class="q1mv-note">' +
            '<div class="meta"><b>' + esc(no.broker || "—") + "</b> · " + esc(no.date || "") + "</div>" +
            '<div class="txt">' + esc(no.text || "") + "</div>" +
            "</div>";
        }
      }
      html +=
        '<div class="q1mv-addnote">' +
        '<textarea id="q1mv-note-input" placeholder="Add a note — call outcome, viewing, follow-up…"></textarea>' +
        '<div class="row"><button type="button" class="q-btn" id="q1mv-note-add">Add note</button></div>' +
        "</div>";
      html += "</div>";

      html += "</div>"; // .q1mv-detail
      containerEl.innerHTML = html;

      /* wire street view button */
      var svBtn = containerEl.querySelector("#q1mv-detail-sv");
      if (svBtn) svBtn.onclick = function () { openStreetView(b); };

      /* wire add-photos + brochure */
      var addPhotosBtn = containerEl.querySelector("#q1mv-add-photos");
      if (addPhotosBtn) addPhotosBtn.onclick = function () {
        if (Q1.Photos && Q1.Photos.add) Q1.Photos.add(b, function () { Detail.render(b, containerEl); });
      };
      var brochBtn = containerEl.querySelector("#q1mv-detail-broch");
      if (brochBtn) brochBtn.onclick = function () {
        if (Q1.Brochure && Q1.Brochure.open) Q1.Brochure.open(b);
      };

      /* wire add-note: unshift + re-render */
      var addBtn = containerEl.querySelector("#q1mv-note-add");
      var input = containerEl.querySelector("#q1mv-note-input");
      if (addBtn && input) {
        addBtn.onclick = function () {
          var txt = (input.value || "").trim();
          if (!txt) { input.focus(); return; }
          if (!b.notes) b.notes = [];
          b.notes.unshift({ broker: "You", date: todayISO(), text: txt });
          Detail.render(b, containerEl);
        };
      }
    }
  };

  function fact(k, vHtml) {
    return '<div class="q1mv-fact"><div class="k">' + esc(k) + '</div><div class="v">' + vHtml + "</div></div>";
  }

  function todayISO() {
    var d = new Date();
    var mm = String(d.getMonth() + 1);
    var dd = String(d.getDate());
    if (mm.length < 2) mm = "0" + mm;
    if (dd.length < 2) dd = "0" + dd;
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  // keep `rand` referenced (reserved for future jitter); silences unused lint without behaviour change
  void rand;

  Q1.Map = Map;
  Q1.Detail = Detail;
})();
