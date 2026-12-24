/* New Khata 3 in 1 - shared: zaban, screen ghumana, Google translate band */
(function () {
  function lg(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  var K3 = window.K3 = {
    lang: function () { return lg('k3_lang') || 'ur'; },
    rtl: function () { var l = K3.lang(); return l === 'ur' || l === 'ps'; },
    orient: function () { return lg('k3_orient') || 'auto'; },
    applyOrient: function () {
      var o = K3.orient(), so = screen.orientation;
      if (!so) return;
      try {
        if (o === 'auto') { if (so.unlock) so.unlock(); }
        else if (so.lock) so.lock(o === 'landscape' ? 'landscape' : 'portrait').catch(function () {});
      } catch (e) {}
    }
  };
  document.documentElement.setAttribute('translate', 'no');
  document.documentElement.classList.add('notranslate');
  K3.applyOrient();
  // kuch mobile pehli tap ke baad hi ghumane dete hain
  document.addEventListener('click', function once() { K3.applyOrient(); document.removeEventListener('click', once, true); }, true);

  /* ===== Back: oopar wala, neeche wala aur mobile wala, teeno ek jaise ===== */
  var BL = {ur: '→ واپس', ps: '→ شاته', ru: '← Wapas', en: '← Back'};
  K3.backLabel = function () { return BL[K3.lang()] || BL.ur; };
  K3.bar = function (fn) {
    if (document.getElementById('k3bar')) return;
    var st = document.createElement('style');
    st.textContent = '#k3bar{position:fixed;left:0;right:0;bottom:0;height:42px;display:flex;align-items:center;justify-content:center;background:#0f172a;z-index:15}' +
      '#k3bar button{background:#facc15;color:#000;border:0;border-radius:16px;padding:5px 26px;font-size:15px;font-weight:800;font-family:inherit;cursor:pointer}' +
      'body.k3b{padding-bottom:46px}';
    document.head.appendChild(st);
    var d = document.createElement('div'); d.id = 'k3bar';
    var b = document.createElement('button'); b.type = 'button'; b.textContent = K3.backLabel();
    b.onclick = function () { (fn || K3.back)(); };
    d.appendChild(b); document.body.appendChild(d); document.body.classList.add('k3b');
  };
  K3.showBar = function (on) { var d = document.getElementById('k3bar'); if (d) d.style.display = on ? 'flex' : 'none'; document.body.classList.toggle('k3b', !!on); };
  K3.backFn = null; K3._leaving = false;
  K3.navInit = function (fn) {
    K3.backFn = fn;
    try { history.replaceState({k3base: 1}, ''); history.pushState({k3top: 1}, ''); } catch (e) {}
    window.addEventListener('popstate', function () {
      if (K3._leaving) return;
      if (K3.backFn && K3.backFn()) { try { history.pushState({k3top: 1}, ''); } catch (e) {} }
      else K3.home(true);
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) K3._leaving = false; });
    K3.bar();
  };
  K3.back = function () { if (K3.backFn && K3.backFn()) return; K3.home(false); };
  K3.home = function (popped) {
    K3._leaving = true;
    var fromHome = false; try { fromHome = sessionStorage.getItem('k3_home') === '1'; } catch (e) {}
    if (fromHome) {
      var t = setTimeout(function () { location.replace('index.html'); }, 900);
      window.addEventListener('pagehide', function () { clearTimeout(t); });
      history.go(popped ? -1 : -2);
    } else location.replace('index.html');
  };
  /* Dabaa kar rakhne par wahi menu (⋮) khule jis mein Delete hai */
  (function () {
    var tm = null, sx = 0, sy = 0, fired = false;
    document.addEventListener('touchstart', function (e) {
      fired = false; clearTimeout(tm);
      var it = e.target.closest && e.target.closest('.it'); if (!it) return;
      var d = it.querySelector('.dots'); if (!d || e.target.closest('.dots')) return;
      var p = e.touches[0]; sx = p.clientX; sy = p.clientY;
      tm = setTimeout(function () { try { if (navigator.vibrate) navigator.vibrate(30); } catch (x) {} d.click(); fired = true; }, 550);
    }, {passive: true});
    document.addEventListener('touchmove', function (e) { var p = e.touches[0]; if (Math.abs(p.clientX - sx) > 10 || Math.abs(p.clientY - sy) > 10) clearTimeout(tm); }, {passive: true});
    document.addEventListener('touchend', function () { clearTimeout(tm); if (fired) setTimeout(function () { fired = false; }, 700); }, true);
    document.addEventListener('touchcancel', function () { clearTimeout(tm); }, true);
    document.addEventListener('click', function (e) { if (fired) { fired = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('.it')) e.preventDefault(); });
  })();
  /* Karigar page ke liye: Urdu likhai ko chuni hui zaban mein badalna */
  K3.translator = function (MAP) {
    var l = K3.lang(); if (l === 'ur') return { t: function (s) { return s; }, run: function () {} };
    var idx = {en: 0, ru: 1, ps: 2}[l]; if (idx === undefined) return { t: function (s) { return s; }, run: function () {} };
    var keys = Object.keys(MAP).sort(function (a, b) { return b.length - a.length; });
    var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
    var re = new RegExp('(?<![\\u0600-\\u06FF])(' + keys.map(esc).join('|') + ')(?![\\u0600-\\u06FF])', 'g');
    var t = function (s) { return typeof s === 'string' ? s.replace(re, function (m) { return MAP[m][idx]; }) : s; };
    var done = new WeakMap();
    function node(n) {
      if (n.nodeType === 3) { var v = n.nodeValue; if (done.get(n) === v) return; var nv = t(v); if (nv !== v) n.nodeValue = nv; done.set(n, nv); return; }
      if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
      if (n.placeholder) { var p = t(n.placeholder); if (p !== n.placeholder) n.placeholder = p; }
      if (n.title) { var ti = t(n.title); if (ti !== n.title) n.title = ti; }
      for (var c = n.firstChild; c; c = c.nextSibling) node(c);
    }
    function run() { node(document.body); }
    var mo = new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === 'characterData') node(m.target); else m.addedNodes.forEach(node); }); });
    if (document.body) { run(); mo.observe(document.body, {childList: true, subtree: true, characterData: true}); }
    var oc = window.confirm; window.confirm = function (m) { return oc.call(window, t(m)); };
    var oa = window.alert; window.alert = function (m) { return oa.call(window, t(m)); };
    return { t: t, run: run };
  };
})();
