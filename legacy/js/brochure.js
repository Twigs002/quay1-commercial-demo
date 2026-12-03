/* ============================================================
   js/brochure.js — Q1.Photos (upload/persist) + Q1.Brochure (builder)
   Client-side only. Uploaded photos are stored as data URLs in
   localStorage per building (demo persistence). Brochure = branded
   A4 preview with a photo picker, printed to PDF via the browser.
   Production (Phase B): photos -> Supabase Storage / Google Drive
   folder per property; brochure PDF generated server-side.
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};
  var PKEY = "q1_photos";
  var LOGO = (function () { try { return new URL("assets/quay1-logo-crop.png", location.href).href; } catch (e) { return "assets/quay1-logo-crop.png"; } })();

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n.toLocaleString("en-ZA") : "—"; }

  /* ---------------- persistence ---------------- */
  function loadSaved() { try { return JSON.parse(localStorage.getItem(PKEY) || "{}"); } catch (e) { return {}; } }
  function persist(building) {
    var map = loadSaved();
    map[building.id] = (building.photos || []);
    try { localStorage.setItem(PKEY, JSON.stringify(map)); }
    catch (e) { if (window.console) console.warn("[Q1] photo kept in memory only (local storage full)"); }
  }
  // restore saved photos onto the seed buildings at load
  (function restore() {
    var saved = loadSaved(); var d = window.Q1.data || {};
    (d.buildings || []).forEach(function (b) {
      if (saved[b.id] && saved[b.id].length) b.photos = saved[b.id];
    });
  })();

  /* ---------------- photo upload ---------------- */
  Q1.Photos = {
    add: function (building, onDone) {
      var input = document.createElement("input");
      input.type = "file"; input.accept = "image/*"; input.multiple = true;
      input.style.display = "none";
      input.onchange = function () {
        var files = Array.prototype.slice.call(input.files || []);
        if (!files.length) return;
        var remaining = files.length;
        building.photos = building.photos || [];
        files.forEach(function (file) {
          var reader = new FileReader();
          reader.onloadend = function () {
            if (reader.result) building.photos.push({ url: reader.result, name: file.name });
            if (--remaining === 0) { persist(building); if (onDone) onDone(); }
          };
          reader.readAsDataURL(file);
        });
      };
      document.body.appendChild(input);
      input.click();
      setTimeout(function () { if (input.parentNode) input.parentNode.removeChild(input); }, 60000);
    }
  };

  /* ---------------- brochure builder ---------------- */
  function ownerOf(b) {
    var d = window.Q1.data || {}; var owners = d.owners || [];
    var id = (b.ownerIds || [])[0];
    for (var i = 0; i < owners.length; i++) if (owners[i].id === id) return owners[i];
    return null;
  }
  function statusLabel(s) { return ({ available: "Available", let: "Let", for_sale: "For sale", owner_occupied: "Owner occupied" })[s] || s || ""; }

  function unitsRows(b) {
    var u = b.units || [], out = "";
    for (var i = 0; i < u.length; i++) {
      var x = u[i];
      var price = x.salePrice ? "R " + num(x.salePrice) : (x.grossRentalPerSqm ? "R " + x.grossRentalPerSqm + "/m²" : "—");
      out += "<tr><td>" + esc(x.unitNo || "—") + "</td><td>" + esc(x.unitType || "—") + "</td><td>" + num(x.sizeSqm) +
        " m²</td><td>" + (x.amps ? x.amps + "A" : "—") + "</td><td>" + esc(statusLabel(x.status)) + "</td><td>" + price + "</td></tr>";
    }
    return out || '<tr><td colspan="6" style="color:#889;">No units listed.</td></tr>';
  }

  // the brochure body (shared by preview + print)
  function brochureHTML(b, selectedUrls, opts) {
    opts = opts || {};
    var owner = ownerOf(b);
    var agent = (window.Q1.currentUser && window.Q1.currentUser.name) || "Quay 1 Commercial";
    var photos = (b.photos || []).filter(function (p) { return selectedUrls.indexOf(p.url) > -1; });
    var photosHtml = "";
    if (photos.length) {
      photosHtml = '<div class="br-photos br-n' + Math.min(photos.length, 4) + '">';
      for (var i = 0; i < photos.length && i < 4; i++) photosHtml += '<div class="br-ph" style="background-image:url(' + photos[i].url + ')"></div>';
      photosHtml += "</div>";
    }
    return '' +
      '<div class="br-band">' +
        '<img class="br-logo" src="' + LOGO + '" alt="Quay 1 International Realty">' +
        '<div class="br-band-r"><div class="br-div">COMMERCIAL DIVISION</div><div class="br-ref">' + esc(b.erfNo ? "ERF " + b.erfNo : "") + "</div></div>" +
      "</div>" +
      '<div class="br-flags"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="br-body">' +
      '<div class="br-hero">' +
        '<div class="br-status br-' + esc(b.status || "") + '">' + esc(statusLabel(b.status)) + "</div>" +
        "<h1>" + esc(b.name || "Property") + "</h1>" +
        '<div class="br-addr">' + esc([b.address, b.suburb, b.city].filter(Boolean).join(", ")) + "</div>" +
      "</div>" +
      photosHtml +
      (opts.blurb ? '<div class="br-blurb">' + esc(opts.blurb) + "</div>" : "") +
      '<div class="br-facts">' +
        fact("Erf size", num(b.erfSize) + " m²") + fact("GLA", num(b.gla) + " m²") +
        fact("Zoning", esc(b.zoning || "—")) + fact("Type", esc(b.propertyType || "—")) +
      "</div>" +
      '<div class="br-sec"><h3>Available units</h3>' +
        '<table class="br-table"><thead><tr><th>Unit</th><th>Type</th><th>Size</th><th>Amps</th><th>Status</th><th>Rate / price</th></tr></thead>' +
        "<tbody>" + unitsRows(b) + "</tbody></table></div>" +
      '<div class="br-foot">' +
        '<div><b>Marketed by ' + esc(agent) + "</b><br>Quay 1 International Realty &middot; Commercial Division</div>" +
        "<div class=\"br-foot-r\">commercial@quay1.co.za<br>" + (owner ? "Ref: " + esc(owner.companyName || "") : "") + "</div>" +
      "</div>" +
      "</div>"; // .br-body
  }
  function fact(k, v) { return '<div class="br-fact"><span>' + k + "</span><b>" + v + "</b></div>"; }

  // CSS shared by preview + print window — Quay 1 brand guidelines
  // Blue #3D5BA6 · Yellow #FDC503 · Light Blue #98C5ED · Red #D20A03
  // Titles UPPERCASE bold; rounded edges; signal-flag motif.
  // (Gotham is licensed & can't be web-embedded — geometric fallback used.)
  function brochureCSS() {
    return "" +
      "*{box-sizing:border-box;margin:0;padding:0;}" +
      ".br-page{width:210mm;min-height:297mm;background:#fff;color:#1b2a4a;" +
        "font-family:'Avenir Next','Century Gothic','Futura','Questrial',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;padding:0 0 15mm;}" +
      /* header band — Quay 1 Blue with white logo + flag strip */
      ".br-band{background:#3D5BA6;padding:15mm 15mm 11mm;display:flex;align-items:center;justify-content:space-between;}" +
      ".br-logo{height:46px;display:block;}" +
      ".br-band-r{text-align:right;color:#fff;}" +
      ".br-div{font-size:13px;font-weight:800;letter-spacing:3px;}" +
      ".br-ref{font-size:11px;color:#cdddf5;margin-top:4px;letter-spacing:.5px;}" +
      /* nautical signal-flag accent strip */
      ".br-flags{display:flex;height:7px;}" +
      ".br-flags i{flex:1;display:block;}" +
      ".br-flags i:nth-child(1){background:#FDC503;}.br-flags i:nth-child(2){background:#fff;}" +
      ".br-flags i:nth-child(3){background:#98C5ED;}.br-flags i:nth-child(4){background:#D20A03;}" +
      ".br-flags i:nth-child(5){background:#3D5BA6;}" +
      ".br-body{padding:22px 15mm 0;}" +
      ".br-hero{margin-bottom:18px;}" +
      ".br-status{display:inline-block;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;padding:5px 13px;border-radius:20px;margin-bottom:11px;}" +
      ".br-available{background:#3D5BA6;color:#fff;}.br-let{background:#D20A03;color:#fff;}" +
      ".br-for_sale{background:#FDC503;color:#1b2a4a;}.br-owner_occupied{background:#98C5ED;color:#1b2a4a;}" +
      ".br-hero h1{font-size:32px;font-weight:800;text-transform:uppercase;letter-spacing:-.005em;color:#3D5BA6;line-height:1.08;}" +
      ".br-addr{font-size:14px;color:#6b7589;margin-top:7px;}" +
      ".br-photos{display:grid;gap:9px;margin-bottom:20px;}" +
      ".br-photos.br-n1{grid-template-columns:1fr;}.br-n1 .br-ph{height:300px;}" +
      ".br-photos.br-n2{grid-template-columns:1fr 1fr;}.br-n2 .br-ph{height:220px;}" +
      ".br-photos.br-n3{grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr;}.br-n3 .br-ph:first-child{grid-row:span 2;}.br-n3 .br-ph{height:135px;}.br-n3 .br-ph:first-child{height:auto;}" +
      ".br-photos.br-n4{grid-template-columns:1fr 1fr;}.br-n4 .br-ph{height:155px;}" +
      ".br-ph{background-size:cover;background-position:center;border-radius:12px;background-color:#e5eaf2;border:1px solid #e5eaf2;}" +
      ".br-blurb{font-size:13.5px;line-height:1.6;color:#3a4350;margin-bottom:20px;border-left:4px solid #FDC503;padding-left:14px;}" +
      ".br-facts{display:grid;grid-template-columns:repeat(4,1fr);gap:11px;margin-bottom:22px;}" +
      ".br-fact{background:#eef4fc;border:1px solid #d7e6f7;border-radius:12px;padding:12px 14px;}" +
      ".br-fact span{display:block;font-size:9.5px;text-transform:uppercase;letter-spacing:.7px;color:#3D5BA6;font-weight:800;}" +
      ".br-fact b{font-size:18px;color:#1b2a4a;font-weight:800;}" +
      ".br-sec h3{font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#3D5BA6;font-weight:800;margin-bottom:10px;}" +
      ".br-table{width:100%;border-collapse:separate;border-spacing:0;font-size:12px;border-radius:12px;overflow:hidden;border:1px solid #d7e6f7;}" +
      ".br-table th{text-align:left;background:#3D5BA6;color:#fff;padding:9px 11px;font-size:9.5px;text-transform:uppercase;letter-spacing:.6px;font-weight:800;}" +
      ".br-table td{padding:9px 11px;border-bottom:1px solid #eef1f7;}" +
      ".br-table tr:last-child td{border-bottom:0;}" +
      ".br-foot{display:flex;justify-content:space-between;align-items:flex-end;margin-top:28px;padding-top:15px;border-top:3px solid #FDC503;font-size:11.5px;color:#3a4350;}" +
      ".br-foot b{text-transform:uppercase;letter-spacing:.5px;color:#3D5BA6;}" +
      ".br-foot-r{text-align:right;color:#6b7589;}" +
      "@media print{.br-page{box-shadow:none;margin:0;}@page{size:A4;margin:0;}}";
  }

  function injectModalStyle() {
    if (document.getElementById("q1br-style")) return;
    var css = "" +
      "#q1br-modal{position:fixed;inset:0;z-index:7000;background:rgba(10,18,34,.55);display:none;align-items:stretch;}" +
      "#q1br-modal.show{display:flex;}" +
      ".q1br-panel{width:360px;flex:none;background:var(--surface);color:var(--text);border-right:1px solid var(--border);display:flex;flex-direction:column;overflow:hidden;}" +
      ".q1br-phead{padding:18px 18px 12px;border-bottom:1px solid var(--border);}" +
      ".q1br-phead h3{font-size:18px;font-weight:800;text-transform:uppercase;letter-spacing:-.01em;color:var(--text);}" +
      ".q1br-phead p{font-size:12.5px;color:var(--text-muted);margin-top:3px;}" +
      ".q1br-pbody{flex:1;min-height:0;overflow-y:auto;padding:16px 18px;}" +
      ".q1br-lbl{font-size:10px;text-transform:uppercase;letter-spacing:.8px;color:var(--text-muted);font-weight:700;margin:4px 0 9px;}" +
      ".q1br-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}" +
      ".q1br-pick{position:relative;border:2px solid var(--border);border-radius:8px;overflow:hidden;cursor:pointer;height:70px;}" +
      ".q1br-pick.on{border-color:var(--royal);}" +
      ".q1br-pick img{width:100%;height:100%;object-fit:cover;display:block;}" +
      ".q1br-pick .tick{position:absolute;top:5px;right:5px;width:19px;height:19px;border-radius:50%;background:var(--royal);color:#fff;font-size:12px;display:none;align-items:center;justify-content:center;}" +
      ".q1br-pick.on .tick{display:flex;}" +
      ".q1br-none{font-size:12.5px;color:var(--text-muted);background:var(--surface-2);border:1px dashed var(--border);border-radius:8px;padding:14px;text-align:center;}" +
      ".q1br-blurb{width:100%;border:1px solid var(--border);border-radius:8px;padding:9px;font-size:13px;font-family:var(--font);min-height:60px;resize:vertical;background:var(--surface);color:var(--text);margin-top:4px;}" +
      ".q1br-pfoot{flex:none;padding:14px 18px;border-top:1px solid var(--border);display:flex;gap:8px;}" +
      ".q1br-stage{flex:1;min-width:0;overflow:auto;padding:28px;display:flex;justify-content:center;}" +
      ".q1br-paper{box-shadow:0 10px 40px rgba(10,18,34,.3);transform-origin:top center;}";
    var tag = document.createElement("style"); tag.id = "q1br-style"; tag.textContent = css;
    document.head.appendChild(tag);
  }

  function ensureModal() {
    var m = document.getElementById("q1br-modal");
    if (m) return m;
    m = document.createElement("div");
    m.id = "q1br-modal";
    m.innerHTML =
      '<div class="q1br-panel">' +
        '<div class="q1br-phead"><h3>Build brochure</h3><p>Tick photos to include, then preview &amp; download.</p></div>' +
        '<div class="q1br-pbody">' +
          '<div class="q1br-lbl">Photos</div><div id="q1br-picker"></div>' +
          '<div class="q1br-lbl" style="margin-top:18px;">Headline note (optional)</div>' +
          '<textarea class="q1br-blurb" id="q1br-blurb" placeholder="e.g. Prime warehouse with 500A power, immediate occupation."></textarea>' +
        "</div>" +
        '<div class="q1br-pfoot">' +
          '<button class="q-btn ghost" id="q1br-close" style="flex:none;">Close</button>' +
          '<button class="q-btn" id="q1br-dl" style="flex:1;">Download / Print PDF</button>' +
        "</div>" +
      "</div>" +
      '<div class="q1br-stage"><div class="q1br-paper"><div class="br-page" id="q1br-preview"></div></div></div>';
    document.body.appendChild(m);
    // brochure CSS (used by the in-modal preview too)
    if (!document.getElementById("q1br-paper-style")) {
      var s = document.createElement("style"); s.id = "q1br-paper-style"; s.textContent = brochureCSS();
      document.head.appendChild(s);
    }
    m.addEventListener("click", function (e) { if (e.target === m) hide(); });
    m.querySelector("#q1br-close").onclick = hide;
    return m;
  }
  function hide() { var m = document.getElementById("q1br-modal"); if (m) m.classList.remove("show"); }

  function fitPaper() {
    var stage = document.querySelector(".q1br-stage"); var paper = document.querySelector(".q1br-paper");
    if (!stage || !paper) return;
    var avail = stage.clientWidth - 56; // padding
    var pw = 794; // ~210mm @ 96dpi
    var scale = Math.min(1, avail / pw);
    paper.style.transform = "scale(" + scale + ")";
  }

  Q1.Brochure = {
    open: function (building) {
      injectModalStyle();
      var m = ensureModal();
      var selected = (building.photos || []).map(function (p) { return p.url; }); // default all on
      var blurbEl = m.querySelector("#q1br-blurb");

      function renderPreview() {
        m.querySelector("#q1br-preview").innerHTML = brochureHTML(building, selected, { blurb: blurbEl.value });
      }
      function renderPicker() {
        var picker = m.querySelector("#q1br-picker");
        var photos = building.photos || [];
        if (!photos.length) {
          picker.innerHTML = '<div class="q1br-none">No photos yet. Close this and use <b>+ Add photos</b> on the property first.</div>';
          return;
        }
        var h = '<div class="q1br-grid">';
        photos.forEach(function (p, i) {
          var on = selected.indexOf(p.url) > -1;
          h += '<div class="q1br-pick' + (on ? " on" : "") + '" data-i="' + i + '"><img src="' + esc(p.url) + '"><span class="tick">✓</span></div>';
        });
        h += "</div>";
        picker.innerHTML = h;
        Array.prototype.forEach.call(picker.querySelectorAll(".q1br-pick"), function (el) {
          el.onclick = function () {
            var url = photos[+el.getAttribute("data-i")].url;
            var ix = selected.indexOf(url);
            if (ix > -1) selected.splice(ix, 1); else selected.push(url);
            el.classList.toggle("on");
            renderPreview();
          };
        });
      }

      blurbEl.value = "";
      blurbEl.oninput = renderPreview;
      m.querySelector("#q1br-dl").onclick = function () { printBrochure(building, selected, blurbEl.value); };

      renderPicker(); renderPreview();
      m.classList.add("show");
      setTimeout(fitPaper, 30);
      window.addEventListener("resize", fitPaper);
    }
  };

  function printBrochure(building, selected, blurb) {
    var w = window.open("", "_blank", "width=900,height=1100");
    if (!w) { alert("Please allow pop-ups to download the brochure."); return; }
    var doc = "<!doctype html><html><head><meta charset='utf-8'><title>" +
      esc(building.name || "Brochure") + " — Quay 1 Commercial</title><style>" + brochureCSS() +
      "body{background:#eef1f7;display:flex;justify-content:center;padding:0;}</style></head><body>" +
      '<div class="br-page">' + brochureHTML(building, selected, { blurb: blurb }) + "</div>" +
      "<script>window.onload=function(){setTimeout(function(){window.print();},350);};<\/script></body></html>";
    w.document.open(); w.document.write(doc); w.document.close();
  }
})();
