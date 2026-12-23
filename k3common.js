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
