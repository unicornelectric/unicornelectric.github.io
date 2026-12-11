/* समय संदूक - private time capsule. Sign in with the same emailed link as the gallery. */
(function () {
  var B = 'https://zsseyuahplvuyjzrzbgj.supabase.co';
  var K = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpzc2V5dWFocGx2dXlqenJ6YmdqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NzAyNjYsImV4cCI6MjExMjU0NjI2Nn0.bd5pk9HuNM-dPj2P1pb4-JeEMgCq54mctL4f2YSAOo8';
  var EMAIL = 'monu472singh@gmail.com';
  var LS = 'ue-capsule-session';
  var MAX_EDGE = 1600, MAX_BYTES = 150000;

  function el(id) { return document.getElementById(id); }
  var signin = el('signin'), panel = el('panel'), statusEl = el('signin-status');
  var listEl = el('cap-list'), emptyEl = el('cap-empty'), saveStatus = el('save-status');
  var textEl = el('cap-text'), attachEl = el('cap-attach');

  /* ---------- session ---------- */
  function session() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
  function save(s) { try { if (s) localStorage.setItem(LS, JSON.stringify(s)); else localStorage.removeItem(LS); } catch (e) {} }
  function fromHash() {
    var h = location.hash || '';
    if (h.indexOf('error') > -1 && h.indexOf('access_token') < 0) {
      history.replaceState(null, '', location.pathname);
      return { error: 1 };
    }
    if (h.indexOf('access_token') < 0) return null;
    var p = new URLSearchParams(h.slice(1));
    var s = { access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), at: Date.now(), expires_in: parseInt(p.get('expires_in') || '3600', 10) };
    history.replaceState(null, '', location.pathname);
    return s;
  }
  function fresh(s) { return s && s.at && (Date.now() - s.at) / 1000 < (s.expires_in - 90); }
  function refresh(s) {
    if (!s || !s.refresh_token) { save(null); return Promise.resolve(null); }
    return fetch(B + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.access_token) { save(null); return null; }
      var n = { access_token: j.access_token, refresh_token: j.refresh_token, at: Date.now(), expires_in: j.expires_in || 3600 };
      save(n); return n.access_token;
    }).catch(function () { return null; });
  }
  function token() {
    var s = session();
    if (!s) return Promise.resolve(null);
    if (fresh(s)) return Promise.resolve(s.access_token);
    return refresh(s);
  }
  function api(path, opts) {
    opts = opts || {};
    return token().then(function (t) {
      if (!t) { showSignin(); throw new Error('signed out'); }
      var h = opts.headers || {}; h.apikey = K; h.Authorization = 'Bearer ' + t; opts.headers = h;
      return fetch(B + path, opts).then(function (r) {
        if (r.status === 401) { save(null); showSignin(); throw new Error('signed out'); }
        return r;
      });
    });
  }
  function showSignin() { signin.hidden = false; panel.hidden = true; }
  function showPanel() { signin.hidden = true; panel.hidden = false; load(); }

  el('send-link').addEventListener('click', function () {
    var b = this; b.disabled = true;
    statusEl.textContent = 'लिंक भेजा जा रहा है...';
    fetch(B + '/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + '/samay-sandook/'), {
      method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: EMAIL, create_user: false })
    }).then(function (r) {
      b.disabled = false;
      statusEl.textContent = r.ok
        ? 'लिंक ' + EMAIL + ' पर भेज दिया है. इसी फ़ोन पर ईमेल खोलिए और लिंक दबाइए.'
        : 'लिंक नहीं गया. एक मिनट रुककर फिर दबाइए.';
    }).catch(function () { b.disabled = false; statusEl.textContent = 'इंटरनेट नहीं है. दोबारा कोशिश कीजिए.'; });
  });
  el('signout').addEventListener('click', function () { save(null); showSignin(); });

  /* ---------- crypto for sealed entries ---------- */
  function b64(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function unb64(str) { var s = atob(str), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  function seal(bytes) {
    var key, iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
      .then(function (k) { key = k; return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, bytes); })
      .then(function (ct) { return crypto.subtle.exportKey('raw', key).then(function (raw) { return { ct: b64(ct), iv: b64(iv), key: b64(raw) }; }); });
  }
  function unseal(ct, iv, key) {
    return crypto.subtle.importKey('raw', unb64(key), { name: 'AES-GCM' }, false, ['decrypt'])
      .then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, k, unb64(ct)); });
  }

  /* ---------- helpers ---------- */
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return iso; }
  }
  function fmtWhen(iso) {
    try {
      return new Date(iso).toLocaleString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return iso; }
  }
  function signedUrl(path) {
    return api('/storage/v1/object/sign/capsule/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600 })
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.signedURL ? B + '/storage/v1' + j.signedURL : null; });
  }
  function shrinkImage(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), obj = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, sc = Math.min(1, MAX_EDGE / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
        var c = document.createElement('canvas'), x = c.getContext('2d');
        function draw() { c.width = cw; c.height = ch; x = c.getContext('2d'); x.drawImage(img, 0, 0, cw, ch); }
        draw();
        var q = 0.84, out = '';
        for (var i = 0; i < 10; i++) {
          out = c.toDataURL('image/webp', q);
          if (out.length * 0.75 <= MAX_BYTES) break;
          q -= 0.08;
          if (q < 0.42) { cw = Math.round(cw * 0.85); ch = Math.round(ch * 0.85); draw(); q = 0.7; }
        }
        URL.revokeObjectURL(obj);
        var bin = atob(out.split(',')[1]), u8 = new Uint8Array(bin.length);
        for (var j = 0; j < bin.length; j++) u8[j] = bin.charCodeAt(j);
        resolve(new Blob([u8], { type: 'image/webp' }));
      };
      img.onerror = function () { URL.revokeObjectURL(obj); reject(new Error('image')); };
      img.src = obj;
    });
  }
  function put(path, blob, type) {
    return token().then(function (t) {
      if (!t) throw new Error('signed out');
      return fetch(B + '/storage/v1/object/capsule/' + path, {
        method: 'POST',
        headers: { apikey: K, Authorization: 'Bearer ' + t, 'Content-Type': type || 'application/octet-stream', 'cache-control': 'max-age=0' },
        body: blob
      }).then(function (r) { if (!r.ok) throw new Error('upload ' + r.status); return path; });
    });
  }

  /* ---------- attachments ---------- */
  var pending = { blob: null, mime: null, name: '', duration: 0 };
  var recorder = null, chunks = [];

  el('pic').addEventListener('change', function () {
    if (!this.files || !this.files.length) return;
    var f = this.files[0];
    attachEl.textContent = 'तस्वीर तैयार की जा रही है...';
    shrinkImage(f).then(function (blob) {
      pending = { blob: blob, mime: 'image/webp', name: 'photo', duration: 0 };
      attachEl.textContent = 'तस्वीर जुड़ गई.';
    }).catch(function () { attachEl.textContent = 'यह तस्वीर नहीं खुली. दूसरी चुनिए.'; });
    this.value = '';
  });

  el('rec').addEventListener('click', function () {
    var b = this;
    if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      attachEl.textContent = 'यहाँ माइक नहीं मिला. फ़ोन के रिकॉर्डर से ऑडियो फ़ाइल चुनिए.';
      el('aud').click();
      return;
    }
    var mic = Promise.race([
      navigator.mediaDevices.getUserMedia({ audio: true }),
      new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, 6000); })
    ]);
    mic.then(function (stream) {
      chunks = [];
      var mime = window.MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
      var started = Date.now();
      recorder.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        var blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        pending = { blob: blob, mime: blob.type, name: 'voice', duration: Date.now() - started };
        attachEl.textContent = 'आवाज़ रिकॉर्ड हो गई (' + Math.round(pending.duration / 1000) + ' सेकंड).';
        b.textContent = 'आवाज़ रिकॉर्ड करें';
      };
      recorder.start();
      b.textContent = 'रिकॉर्डिंग रोकें';
      attachEl.textContent = 'रिकॉर्डिंग चल रही है...';
    }).catch(function () {
      attachEl.textContent = 'माइक नहीं खुला. फ़ोन के रिकॉर्डर से ऑडियो फ़ाइल चुनिए.';
      el('aud').click();
    });
  });

  el('aud').addEventListener('change', function () {
    if (!this.files || !this.files.length) return;
    var f = this.files[0];
    if (f.size > 8 * 1024 * 1024) { attachEl.textContent = 'यह फ़ाइल बड़ी है (8 MB से ज़्यादा). छोटी फ़ाइल चुनिए.'; this.value = ''; return; }
    pending = { blob: f, mime: f.type || 'audio/webm', name: 'voice', duration: 0 };
    attachEl.textContent = 'ऑडियो जुड़ गया.';
    this.value = '';
  });

  /* ---------- save ---------- */
  el('save').addEventListener('click', function () {
    var btn = this;
    var text = (textEl.value || '').trim();
    if (!text && !pending.blob) { saveStatus.textContent = 'कुछ लिखिए या आवाज़/तस्वीर जोड़िए.'; return; }
    var years = parseInt((document.querySelector('input[name="seal"]:checked') || {}).value || '0', 10);
    var openAt = years > 0 ? new Date(Date.now() + years * 365.25 * 24 * 3600 * 1000) : null;
    var sealed = years > 0;
    btn.disabled = true;
    saveStatus.textContent = sealed ? 'मुहर लगाई जा रही है...' : 'सहेजा जा रहा है...';

    var kind = pending.blob ? (pending.mime.indexOf('image') === 0 ? 'photo' : 'voice') : 'text';
    var row = { kind: kind, sealed: sealed, open_at: openAt ? openAt.toISOString() : null };

    var work;
    if (sealed) {
      // everything goes in encrypted
      var parts = [];
      if (text) parts.push(seal(new TextEncoder().encode(text)));
      else parts.push(Promise.resolve(null));
      if (pending.blob) parts.push(pending.blob.arrayBuffer().then(function (buf) { return seal(new Uint8Array(buf)); }));
      else parts.push(Promise.resolve(null));
      work = Promise.all(parts).then(function (res) {
        var t = res[0], m = res[1];
        var meta = { text: text || null };
        if (m) {
          var path = 'sealed/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.enc';
          return put(path, new Blob([unb64(m.ct)], { type: 'application/octet-stream' }), 'application/octet-stream')
            .then(function (p) {
              row.storage_path = p; row.mime = pending.mime; row.byte_size = pending.blob.size; row.duration_ms = pending.duration || null;
              row.cipher_text = m.ct; row.cipher_iv = m.iv; row.wrap_key = m.key;
              if (t) { row.cipher_text = JSON.stringify({ text_ct: t.ct, text_iv: t.iv, text_key: t.key, media_ct: m.ct, media_iv: m.iv, media_key: m.key }); row.cipher_iv = null; row.wrap_key = null; }
              return row;
            });
        }
        row.cipher_text = t.ct; row.cipher_iv = t.iv; row.wrap_key = t.key;
        return row;
      });
    } else {
      work = Promise.resolve().then(function () {
        row.body = text || null;
        if (!pending.blob) return row;
        var ext = kind === 'photo' ? 'webp' : (pending.mime.indexOf('ogg') > -1 ? 'ogg' : 'webm');
        var path = 'open/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
        return put(path, pending.blob, pending.mime).then(function (p) {
          row.storage_path = p; row.mime = pending.mime; row.byte_size = pending.blob.size; row.duration_ms = pending.duration || null;
          return row;
        });
      });
    }

    work.then(function (r) {
      return api('/rest/v1/capsule_entries', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(r)
      });
    }).then(function (resp) {
      if (!resp.ok) throw new Error('insert ' + resp.status);
      btn.disabled = false;
      textEl.value = ''; pending = { blob: null, mime: null, name: '', duration: 0 };
      attachEl.textContent = ''; saveStatus.textContent = 'सहेज दिया.';
      document.querySelector('input[name="seal"][value="0"]').checked = true;
      load();
    }).catch(function (e) {
      btn.disabled = false;
      saveStatus.textContent = 'सहेजा नहीं गया. दोबारा कोशिश कीजिए.';
    });
  });

  /* ---------- list ---------- */
  function load() {
    api('/rest/v1/capsule_entries?select=id,kind,created_at,open_at,sealed,body,storage_path,mime,byte_size,duration_ms&order=created_at.desc')
      .then(function (r) { return r.json(); })
      .then(function (rows) {
        if (!rows || !rows.length) { emptyEl.hidden = false; listEl.innerHTML = ''; return; }
        emptyEl.hidden = true;
        var now = Date.now();
        listEl.innerHTML = rows.map(function (e) {
          var when = fmtWhen(e.created_at);
          var locked = e.sealed && e.open_at && new Date(e.open_at).getTime() > now;
          if (locked) {
            return '<article class="cap-item sealed" data-id="' + e.id + '">' +
              '<div class="cap-head"><span class="cap-badge">मुहरबंद</span><span class="cap-when">' + when + '</span></div>' +
              '<p class="cap-seal-note">यह प्रविष्टि ' + fmtDate(e.open_at) + ' को खुलेगी. तब तक इसे कोई नहीं पढ़ सकता, आप भी नहीं.</p>' +
              '</article>';
          }
          var inner = '';
          if (e.kind === 'text') inner = '<p class="cap-body"></p>';
          if (e.kind === 'photo') inner = '<div class="cap-media" data-path="' + (e.storage_path || '') + '"></div>';
          if (e.kind === 'voice') inner = '<div class="cap-media" data-path="' + (e.storage_path || '') + '" data-audio="1"></div>';
          return '<article class="cap-item" data-id="' + e.id + '">' +
            '<div class="cap-head"><span class="cap-kind">' + (e.kind === 'text' ? 'शब्द' : e.kind === 'voice' ? 'आवाज़' : 'तस्वीर') + '</span>' +
            '<span class="cap-when">' + when + '</span></div>' + inner +
            '<button type="button" class="cap-del">हटाएँ</button></article>';
        }).join('');
        // fill content
        rows.forEach(function (e) {
          var node = listEl.querySelector('[data-id="' + e.id + '"]');
          if (!node || node.classList.contains('sealed')) return;
          if (e.kind === 'text') {
            var p = node.querySelector('.cap-body');
            if (e.body != null) { p.textContent = e.body; }
            else {
              // sealed but its date has passed: ask the database for the key
              openSealed(e).then(function (txt) { if (txt != null) p.textContent = txt; });
            }
          } else if (e.storage_path) {
            var box = node.querySelector('.cap-media');
            if (!e.sealed) {
              signedUrl(e.storage_path).then(function (u) {
                if (!u) return;
                if (e.kind === 'photo') box.innerHTML = '<img src="' + u + '" alt="" loading="lazy">';
                else box.innerHTML = '<audio controls preload="metadata" src="' + u + '"></audio>';
              });
            } else {
              openSealed(e).then(function (blobUrl) {
                if (!blobUrl || typeof blobUrl !== 'string') return;
                if (e.kind === 'photo') box.innerHTML = '<img src="' + blobUrl + '" alt="">';
                else box.innerHTML = '<audio controls src="' + blobUrl + '"></audio>';
              });
            }
          }
        });
      }).catch(function () {});
  }

  // After the open date: fetch the key from the database, decrypt in the browser.
  function openSealed(e) {
    return api('/rest/v1/rpc/capsule_unseal', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: e.id })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return null;
      var meta = null;
      try { meta = JSON.parse(j.cipher_text); } catch (err) { meta = null; }
      if (e.kind === 'text') {
        var ct = meta ? meta.text_ct : j.cipher_text, iv = meta ? meta.text_iv : j.cipher_iv, key = meta ? meta.text_key : j.wrap_key;
        if (!ct) return null;
        return unseal(ct, iv, key).then(function (buf) { return new TextDecoder().decode(buf); });
      }
      var mct = meta ? meta.media_ct : j.cipher_text, miv = meta ? meta.media_iv : j.cipher_iv, mkey = meta ? meta.media_key : j.wrap_key;
      if (!mct || !e.storage_path) return null;
      return signedUrl(e.storage_path).then(function (u) {
        if (!u) return null;
        return fetch(u).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
          return unseal(mct, miv, mkey).then(function (plain) {
            var blob = new Blob([plain], { type: e.mime || 'application/octet-stream' });
            return URL.createObjectURL(blob);
          });
        });
      });
    }).catch(function () { return null; });
  }

  listEl.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('.cap-del') : null;
    if (!b) return;
    var card = b.closest('.cap-item');
    var id = card.getAttribute('data-id');
    if (!confirm('यह प्रविष्टि हट जाएगी. पक्का?')) return;
    b.disabled = true;
    api('/rest/v1/capsule_entries?id=eq.' + id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
      .then(function () { load(); })
      .catch(function () { b.disabled = false; });
  });

  /* ---------- boot ---------- */
  var h = fromHash();
  if (h && h.error) { showSignin(); statusEl.textContent = 'यह लिंक पुराना हो गया. नया लिंक भेजिए.'; }
  else { if (h && h.access_token) save(h); if (session()) showPanel(); else showSignin(); }
  window.UECapsule = { B: B, api: api, token: token };

  /* ---------- private export ---------- */
  (function () {
    var btn = el('exp-btn'), st = el('exp-status'), box = el('exp-key'), val = el('exp-key-val'), cp = el('exp-copy');
    var ask = el('exp-confirm'), yes = el('exp-yes'), no = el('exp-no'), remind = el('exp-remind');
    if (!btn) return;
    if (ask) {
      btn.addEventListener('click', function () { ask.hidden = false; btn.hidden = true; });
      if (no) no.addEventListener('click', function () { ask.hidden = true; btn.hidden = false; });
      if (yes) yes.addEventListener('click', function () { ask.hidden = true; btn.hidden = false; run(); });
    } else {
      btn.addEventListener('click', run);
    }
    function run() {
      btn.disabled = true;
      st.textContent = 'नक़ल तैयार हो रही है...';
      box.hidden = true;
      api('/functions/v1/capsule-export', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true }) })
        .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j || {} }; }); })
        .then(function (o) {
          btn.disabled = false;
          if (o.s !== 200 || (!o.j.zip_b64 && !o.j.url)) { st.textContent = 'अभी नक़ल नहीं बन पाई. दोबारा कोशिश कीजिए.'; return; }
          var name = 'samay-sandook-' + new Date().toISOString().slice(0, 10) + '.zip';
          var got = o.j.zip_b64
            ? Promise.resolve(new Blob([unb64(o.j.zip_b64)], { type: 'application/zip' }))
            : fetch(o.j.url).then(function (r) { return r.blob(); });
          return got.then(function (blob) {
            var u = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = u; a.download = name;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(u); }, 20000);
            val.textContent = o.j.recovery_key;
            box.hidden = false;
            if (remind) remind.hidden = true;
            st.textContent = 'नक़ल उतर गई — ' + o.j.entries + ' प्रविष्टियाँ, ' + Math.round(o.j.bytes / 1024) + ' KB. ' +
              'अब नीचे दी चाबी अलग जगह रख लीजिए.';
          });
        })
        .catch(function () { btn.disabled = false; st.textContent = 'अभी नक़ल नहीं बन पाई. दोबारा कोशिश कीजिए.'; });
    }
    if (remind) {
      api('/rest/v1/capsule_exports?select=last_at')
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (rows) {
          if (!rows || !rows.length) {
            remind.textContent = 'अभी तक अपनी नक़ल नहीं उतारी. एक बार उतार कर अपने पास रख लीजिए.';
            remind.hidden = false;
            return;
          }
          var days = (Date.now() - new Date(rows[0].last_at).getTime()) / 86400000;
          if (days > 90) {
            remind.textContent = 'पिछली नक़ल कुछ महीने पहले उतरी थी. एक नई नक़ल रख लीजिए.';
            remind.hidden = false;
          } else {
            remind.hidden = true;
          }
        })
        .catch(function () {});
    }
    if (cp) cp.addEventListener('click', function () {
      var t = val.textContent || '';
      if (!t) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { cp.textContent = 'कॉपी हो गई'; setTimeout(function () { cp.textContent = 'कॉपी कीजिए'; }, 2000); });
      }
    });
  })();

})();
