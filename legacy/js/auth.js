/* ============================================================
   js/auth.js — Quay 1 split-screen login gate (demo)
   Account cards restricted to @quay1.co.za. Mock auth only.
   Production: swap for Google Identity Services / Supabase Auth
   with hosted-domain (hd=quay1.co.za).
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};
  var ALLOWED_DOMAIN = "quay1.co.za";
  var SESSION_KEY = "q1_session";

  var login = document.getElementById("login-screen");
  var app = document.getElementById("app");
  var uName = document.getElementById("user-name");
  var uEmail = document.getElementById("user-email");
  var uAv = document.getElementById("user-av");
  var signoutBtn = document.getElementById("btn-signout");

  function colorFor(email) {
    var colors = ["#3d5ba6", "#d20a03", "#2f8f63", "#b98a02", "#2c4788"];
    var s = 0; for (var i = 0; i < email.length; i++) s += email.charCodeAt(i);
    return colors[s % colors.length];
  }

  function signIn(user) {
    if (!user || !/@quay1\.co\.za$/i.test(user.email || "")) return; // domain gate
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(user)); } catch (e) {}
    if (login) login.classList.add("hide");
    if (app) app.classList.add("show");
    if (uName) uName.textContent = user.name;
    if (uEmail) uEmail.textContent = user.email;
    if (uAv) { uAv.textContent = (user.name || user.email)[0].toUpperCase(); uAv.style.background = user.color || colorFor(user.email); }
    if (typeof Q1.onAuthed === "function") Q1.onAuthed(user);
  }

  function signOut() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    location.reload();
  }

  // wire account cards
  Array.prototype.forEach.call(document.querySelectorAll(".gacct[data-email]"), function (row) {
    row.addEventListener("click", function () {
      signIn({
        name: row.getAttribute("data-name"),
        email: row.getAttribute("data-email"),
        color: row.getAttribute("data-color")
      });
    });
  });

  if (signoutBtn) signoutBtn.addEventListener("click", signOut);

  Q1.Auth = { signOut: signOut, allowedDomain: ALLOWED_DOMAIN };

  // restore session (demo convenience)
  try {
    var saved = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (saved && saved.email) signIn(saved);
  } catch (e) {}
})();
