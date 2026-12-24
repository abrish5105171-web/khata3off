/* New Khata - Gmail (Google Drive) sync */
(function () {
  var CLIENT_ID = '851252338326-83evg9372dcaf17bk0f2v9r6r2rhai6l.apps.googleusercontent.com';
  var SCOPE = 'https://www.googleapis.com/auth/drive.file';
  var FOLDER = 'New Khata Data';
  var API = 'https://www.googleapis.com/drive/v3/', UP = 'https://www.googleapis.com/upload/drive/v3/files';
  function lg(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function ls(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function idb(db, key, val) {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(db, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onerror = function () { val === undefined ? res(null) : rej(r.error); };
      r.onsuccess = function () {
        var d = r.result, x = d.transaction('kv', val === undefined ? 'readonly' : 'readwrite'), st = x.objectStore('kv');
        var q = val === undefined ? st.get(key) : st.put(val, key);
        x.oncomplete = function () { d.close(); res(val === undefined ? q.result : true); };
        x.onerror = function () { d.close(); val === undefined ? res(null) : rej(x.error); };
      };
    });
  }
  var gisP = null;
  function loadGIS() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    if (!gisP) gisP = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = res; s.onerror = function () { gisP = null; rej(new Error('Google se rabta nahi hua')); };
      document.head.appendChild(s);
    });
    return gisP;
  }
  function tokenValid() { var t = lg('k3_gtok'); return t && t.exp > Date.now() + 60000 ? t.t : null; }
  // must be called directly inside a tap (button click)
  function requestToken(consent) {
    return new Promise(function (res, rej) {
      if (!CLIENT_ID || CLIENT_ID.indexOf('__') === 0) return rej(new Error('NOCLIENT'));
      if (!(window.google && google.accounts && google.accounts.oauth2)) { loadGIS(); return rej(new Error('LOADING')); }
      var g = lg('k3_gmail') || {};
      var tc = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID, scope: SCOPE, hint: g.email || undefined,
        callback: function (r) {
          if (r.error) return rej(new Error(r.error));
          ls('k3_gtok', {t: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000});
          res(r.access_token);
        },
        error_callback: function (e) { rej(new Error((e && e.type) || 'popup')); }
      });
      tc.requestAccessToken({prompt: consent ? 'consent' : ''});
    });
  }
  function api(tok, url, opt) {
    opt = opt || {}; var h = opt.headers || {}; h.Authorization = 'Bearer ' + tok; opt.headers = h;
    return fetch(url, opt).then(function (r) {
      if (r.status === 401) { ls('k3_gtok', null); throw new Error('TOKEN'); }
      if (!r.ok) { var e = new Error('Drive ' + r.status); e.status = r.status; throw e; }
      return r.status === 204 ? null : r.json();
    });
  }
  function q(s) { return encodeURIComponent(s); }
  function folderId(tok) {
    var g = lg('k3_gmail') || {};
    if (g.folder) return Promise.resolve(g.folder);
    return api(tok, API + 'files?fields=files(id)&q=' + q("name='" + FOLDER + "' and mimeType='application/vnd.google-apps.folder' and trashed=false"))
      .then(function (l) {
        if (l.files && l.files[0]) return l.files[0].id;
        return api(tok, API + 'files?fields=id', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name: FOLDER, mimeType: 'application/vnd.google-apps.folder'})}).then(function (f) { return f.id; });
      }).then(function (id) { var g2 = lg('k3_gmail') || {}; g2.folder = id; ls('k3_gmail', g2); return id; });
  }
  function fname(phone) { return 'New Khata 0' + phone + '.json'; }
  function findFile(tok, phone) {
    return folderId(tok).then(function (fid) {
      return api(tok, API + 'files?orderBy=modifiedTime%20desc&fields=files(id,modifiedTime)&q=' + q("name='" + fname(phone) + "' and '" + fid + "' in parents and trashed=false"));
    }).then(function (l) { return (l.files && l.files[0]) || null; });
  }
  function phone() { var L = lg('k3_license'); return L && L.phone; }
  function collect(ph) {
    return Promise.all([idb('mera_khata_v2', 'state:' + ph), idb('karigar_khata', 'state:' + ph)]).then(function (a) {
      return {app: 'new-khata-3in1', phone: ph, at: new Date().toISOString(), digi: a[0] || null, karigar: a[1] || null};
    });
  }
  function upload(tok, retried) {
    var ph = phone(); if (!ph) return Promise.resolve();
    return collect(ph).then(function (data) {
      var body = JSON.stringify(data), g = lg('k3_gmail') || {};
      var idP = (g.file && g.filePhone === ph) ? Promise.resolve(g.file) : findFile(tok, ph).then(function (f) { return f && f.id; });
      return idP.then(function (id) {
        if (id) return api(tok, UP + '/' + id + '?uploadType=media&fields=id,modifiedTime', {method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: body}).then(function (f) { return f; });
        return folderId(tok).then(function (fid) {
          var b = 'k3b' + Date.now();
          var mp = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({name: fname(ph), parents: [fid]}) + '\r\n--' + b + '\r\nContent-Type: application/json\r\n\r\n' + body + '\r\n--' + b + '--';
          return api(tok, UP + '?uploadType=multipart&fields=id,modifiedTime', {method: 'POST', headers: {'Content-Type': 'multipart/related; boundary=' + b}, body: mp});
        });
      }).then(function (f) {
        var g2 = lg('k3_gmail') || {}; g2.file = f.id; g2.remoteT = Date.parse(f.modifiedTime) || Date.now(); g2.filePhone = ph; g2.last = Date.now(); ls('k3_gmail', g2); ls('k3_dirty', 0);
      }).catch(function (e) {
        if (e.status === 404 && !retried) { var g3 = lg('k3_gmail') || {}; delete g3.file; delete g3.folder; ls('k3_gmail', g3); return upload(tok, true); }
        throw e;
      });
    });
  }
  function restore(tok) {
    var ph = phone();
    return findFile(tok, ph).then(function (f) {
      if (!f) return null;
      return fetch(API + 'files/' + f.id + '?alt=media', {headers: {Authorization: 'Bearer ' + tok}}).then(function (r) {
        if (!r.ok) throw new Error('Drive ' + r.status); return r.json();
      }).then(function (d) {
        var w = [];
        if (d.digi) w.push(idb('mera_khata_v2', 'state:' + ph, d.digi));
        if (d.karigar) w.push(idb('karigar_khata', 'state:' + ph, d.karigar));
        return Promise.all(w).then(function () { var g = lg('k3_gmail') || {}; g.file = f.id; g.filePhone = ph; g.last = Date.now(); g.remoteT = Date.parse(f.modifiedTime) || 0; ls('k3_gmail', g); ls('k3_dirty', 0); return d.at || f.modifiedTime; });
      });
    });
  }
  var timer = null;
  window.GS = {
    enabled: !!CLIENT_ID && CLIENT_ID.indexOf('__') !== 0,
    info: function () { return lg('k3_gmail'); },
    isDirty: function () { return !!lg('k3_dirty'); },
    tokenValid: tokenValid,
    preload: function () { if (window.GS.enabled) loadGIS().catch(function () {}); },
    // call inside a tap: connects Gmail, returns {email, hasFile}
    connect: function () {
      return requestToken(true).then(function (tok) {
        return api(tok, API + 'about?fields=user(emailAddress)').then(function (a) {
          var g = lg('k3_gmail') || {};
          if (g.email && g.email !== a.user.emailAddress) g = {};
          g.email = a.user.emailAddress; ls('k3_gmail', g);
          return findFile(tok, phone()).then(function (f) { return {email: g.email, hasFile: !!f, tok: tok}; });
        });
      });
    },
    // call inside a tap
    syncNow: function () { var t = tokenValid(); return (t ? Promise.resolve(t) : requestToken(false)).then(function (tok) { return upload(tok); }); },
    upload: function (tok) { return upload(tok); },
    restoreNow: function (tok) { var t = tok || tokenValid(); return (t ? Promise.resolve(t) : requestToken(false)).then(function (tk) { return restore(tk); }); },
    disconnect: function () { var t = tokenValid(); try { if (t && window.google && google.accounts) google.accounts.oauth2.revoke(t, function () {}); } catch (e) {} ls('k3_gmail', null); ls('k3_gtok', null); },
    // modules call this after every save
    dirty: function () {
      ls('k3_dirty', Date.now());
      if (!lg('k3_gmail') || !tokenValid()) return;
      clearTimeout(timer); timer = setTimeout(function () { var t = tokenValid(); if (t) upload(t).catch(function () {}); }, 4000);
    },
    // app khulte waqt aur net aate hi: naya data Gmail se lao, ya apna bhejo
    autoPull: function () {
      var t = tokenValid(), g = lg('k3_gmail'), ph = phone();
      if (!t || !g || !g.email || !ph) return Promise.resolve(false);
      if (lg('k3_dirty')) return upload(t).then(function () { return false; });
      return findFile(t, ph).then(function (f) {
        if (!f) return upload(t).then(function () { return false; });
        var mt = Date.parse(f.modifiedTime) || 0;
        if (g.file === f.id && g.remoteT && mt <= g.remoteT) return false;
        return restore(t).then(function () { return true; });
      });
    },
    autoSync: function () { var t = tokenValid(); if (t && lg('k3_gmail') && lg('k3_dirty')) return upload(t); return Promise.resolve(); }
  };

  /* ===== Auto update: net chalte waqt har 30 second baad Gmail se mila lo ===== */
  function calm() {
    var a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT')) return false;
    return !document.querySelector('.modal.on');
  }
  var busy = false;
  function tick() {
    if (busy || document.visibilityState !== 'visible' || !navigator.onLine || !calm()) return;
    if (!tokenValid() || !lg('k3_gmail')) return;
    busy = true;
    window.GS.autoPull().then(function (r) { if (r && calm()) location.reload(); }).catch(function () {}).then(function () { busy = false; });
  }
  setInterval(tick, 30000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') setTimeout(tick, 800); });
  window.addEventListener('online', function () { setTimeout(tick, 1500); });
  /* Google ki ijazat ghante baad khatam hoti hai: agli tap par chupke se nayi le lo */
  var lastAsk = 0;
  document.addEventListener('click', function () {
    var g = lg('k3_gmail');
    if (!window.GS.enabled || !g || !g.email || tokenValid() || !navigator.onLine || Date.now() - lastAsk < 300000) return;
    if (!(window.google && google.accounts && google.accounts.oauth2)) { loadGIS().catch(function () {}); return; }
    lastAsk = Date.now();
    requestToken(false).then(function () { setTimeout(tick, 500); }).catch(function () {});
  }, true);
  if (window.GS.enabled && lg('k3_gmail')) loadGIS().catch(function () {});
})();
