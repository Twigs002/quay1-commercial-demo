/* ============================================================
   js/auth.js — Quay 1 Google-account login gate (demo)
   Mock Google OAuth flow with @quay1.co.za domain restriction.
   Production note: swap for real Google Identity Services /
   Supabase Auth with hosted-domain (hd=quay1.co.za) — ~15 min.
   ============================================================ */
(function () {
  window.Q1 = window.Q1 || {};
  var ALLOWED_DOMAIN = "quay1.co.za";
  var SESSION_KEY = "q1_session";

  var el = {
    login: document.getElementById("login-screen"),
    app: document.getElementById("app"),
    googleBtn: document.getElementById("btn-google"),
    err: document.getElementById("login-err"),
    chooser: document.getElementById("gchooser"),
    useRow: document.getElementById("gacct-use"),
    useForm: document.getElementById("guse-form"),
    useEmail: document.getElementById("guse-email"),
    useFerr: document.getElementById("guse-ferr"),
    nextBtn: document.getElementById("guse-next"),
    cancelBtn: document.getElementById("gchooser-cancel"),
    signout: document.getElementById("btn-signout"),
    uName: document.getElementById("user-name"),
    uEmail: document.getElementById("user-email"),
    uAv: document.getElementById("user-av")
  };

  function colorFor(email) {
    var colors = ["#3d5ba6", "#d20a03", "#2f8f63", "#b98a02", "#2c4788"];
    var s = 0; for (var i = 0; i < email.length; i++) s += email.charCodeAt(i);
    return colors[s % colors.length];
  }

  function signIn(user) {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(user)); } catch (e) {}
    el.chooser.classList.remove("show");
    el.login.classList.add("hide");
    el.app.classList.add("show");
    // populate user chip
    el.uName.textContent = user.name;
    el.uEmail.textContent = user.email;
    el.uAv.textContent = (user.name || user.email)[0].toUpperCase();
    el.uAv.style.background = user.color || colorFor(user.email);
    if (typeof Q1.onAuthed === "function") Q1.onAuthed(user);
  }

  function signOut() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    location.reload();
  }

  function openChooser() {
    el.err.classList.remove("show");
    el.chooser.classList.add("show");
    el.useForm.classList.remove("show");
    el.nextBtn.style.display = "none";
    el.useFerr.classList.remove("show");
    el.useEmail.value = "";
  }

  function closeChooser() { el.chooser.classList.remove("show"); }

  function tryEmail(email) {
    email = (email || "").trim().toLowerCase();
    var ok = /^[^@\s]+@([^@\s]+)$/.exec(email);
    if (!ok) { return { ok: false, msg: "Enter a valid email address." }; }
    if (ok[1] !== ALLOWED_DOMAIN) {
      return { ok: false, msg: "Couldn’t sign you in. Your administrator only allows accounts from " + ALLOWED_DOMAIN + " to access Quay 1 Commercial." };
    }
    var local = email.split("@")[0];
    var name = local.replace(/[._]/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    return { ok: true, user: { name: name, email: email, color: colorFor(email) } };
  }

  // --- wire events ---
  el.googleBtn.addEventListener("click", openChooser);
  el.cancelBtn.addEventListener("click", closeChooser);
  el.chooser.addEventListener("click", function (e) { if (e.target === el.chooser) closeChooser(); });

  // sample workspace accounts
  Array.prototype.forEach.call(document.querySelectorAll(".gacct[data-email]"), function (row) {
    row.addEventListener("click", function () {
      signIn({ name: row.getAttribute("data-name"), email: row.getAttribute("data-email"), color: row.getAttribute("data-color") });
    });
  });

  // "use another account"
  el.useRow.addEventListener("click", function () {
    el.useForm.classList.add("show");
    el.nextBtn.style.display = "";
    el.useEmail.focus();
  });
  function submitEmail() {
    var r = tryEmail(el.useEmail.value);
    if (!r.ok) { el.useFerr.textContent = r.msg; el.useFerr.classList.add("show"); return; }
    signIn(r.user);
  }
  el.nextBtn.addEventListener("click", submitEmail);
  el.useEmail.addEventListener("keydown", function (e) { if (e.key === "Enter") submitEmail(); });

  el.signout.addEventListener("click", signOut);

  Q1.Auth = { signOut: signOut, allowedDomain: ALLOWED_DOMAIN };

  // restore session (demo convenience)
  try {
    var saved = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (saved && saved.email) { signIn(saved); }
  } catch (e) {}
})();
