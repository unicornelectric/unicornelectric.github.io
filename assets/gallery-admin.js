/* Gallery manager: sign in with a link, add photographs from the phone, remove them. */
(function () {
  var B = 'https://zsseyuahplvuyjzrzbgj.supabase.co';
  var K = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpzc2V5dWFocGx2dXlqenJ6YmdqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NzAyNjYsImV4cCI6MjExMjU0NjI2Nn0.bd5pk9HuNM-dPj2P1pb4-JeEMgCq54mctL4f2YSAOo8';
  var EMAIL = 'monu472singh@gmail.com';
  var LS = 'ue-gallery-session';
  var MAX_BYTES = 150000;
  var MAX_EDGE = 1600;

  function el(id) { return document.getElementById(id); }
  var signin = el('signin'), panel = el('panel'), statusEl = el('signin-status');
  var queueEl = el('queue'), photosEl = el('photos'), emptyAdmin = el('admin-empty');

  function session() {
    try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; }
  }
  function save(s) {
    try { if (s) localStorage.setItem(LS, JSON.stringify(s)); else localStorage.removeItem(LS); } catch (e) {}
  }
  function fromHash() {
    var h = location.hash || '';
    if (h.indexOf('error') > -1 && h.indexOf('access_token') < 0) {
      history.replaceState(null, '', location.pathname);
      return { error: decodeURIComponent(h.replace(/^#/, '')) };
    }
    if (h.indexOf('access_token') < 0) return null;
    var p = new URLSearchParams(h.slice(1));
    var s = {
      access_token: p.get('access_token'),
      refresh_token: p.get('refresh_token'),
      at: Date.now(),
      expires_in: parseInt(p.get('expires_in') || '3600', 10)
    };
    history.replaceState(null, '', location.pathname);
    return s;
  }
  function fresh(s) { return s && s.at && (Date.now() - s.at) / 1000 < (s.expires_in - 90); }

  function refresh(s) {
    if (!s || !s.refresh_token) { save(null); return Promise.resolve(null); }
    return fetch(B + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: K, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.access_token) { save(null); return null; }
      var n = { access_token: j.access_token, refresh_token: j.refresh_token, at: Date.now(), expires_in: j.expires_in || 3600 };
      save(n);
      return n.access_token;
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
      var headers = opts.headers || {};
      headers.apikey = K;
      headers.Authorization = 'Bearer ' + t;
      opts.headers = headers;
      return fetch(B + path, opts).then(function (r) {
        if (r.status === 401) { save(null); showSignin(); throw new Error('signed out'); }
        return r;
      });
    });
  }

  function showSignin() { signin.hidden = false; panel.hidden = true; }
  function showPanel() { signin.hidden = true; panel.hidden = false; loadPhotos(); }

  el('send-link').addEventListener('click', function () {
    var b = this;
    b.disabled = true;
    statusEl.textContent = 'Sending the link...';
    fetch(B + '/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + '/gallery-admin/'), {
      method: 'POST',
      headers: { apikey: K, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: EMAIL, create_user: false })
    }).then(function (r) {
      b.disabled = false;
      statusEl.textContent = r.ok
        ? 'Link sent to ' + EMAIL + '. Open your email on this phone and tap it. This page comes back signed in.'
        : 'The link did not go out. Wait a minute and try again.';
    }).catch(function () {
      b.disabled = false;
      statusEl.textContent = 'No connection. Try again when you are back online.';
    });
  });

  el('signout').addEventListener('click', function () { save(null); showSignin(); });

  function loadPhotos() {
    api('/rest/v1/photos?select=id,object_path,width,height&order=created_at.desc')
      .then(function (r) { return r.json(); })
      .then(function (items) {
        if (!items || !items.length) {
          emptyAdmin.hidden = false;
          photosEl.innerHTML = '';
          return;
        }
        emptyAdmin.hidden = true;
        photosEl.innerHTML = items.map(function (p) {
          var url = B + '/storage/v1/object/public/gallery/' + p.object_path;
          return '<figure data-id="' + p.id + '" data-path="' + p.object_path + '">' +
            '<img src="' + url + '" alt="" loading="lazy">' +
            '<button type="button" class="adm-del">Remove</button></figure>';
        }).join('');
      }).catch(function () {});
  }

  photosEl.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.adm-del') : null;
    if (!b) return;
    var fig = b.closest('figure');
    var id = fig.getAttribute('data-id');
    var path = fig.getAttribute('data-path');
    if (!confirm('Remove this photograph from the gallery page?')) return;
    b.disabled = true;
    b.textContent = 'Removing...';
    api('/rest/v1/photos?id=eq.' + id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
      .then(function () { return api('/storage/v1/object/gallery/' + path, { method: 'DELETE' }); })
      .then(function () { loadPhotos(); })
      .catch(function () {
        b.disabled = false;
        b.textContent = 'Remove';
        alert('That did not go through. Check the connection and try again.');
      });
  });

  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var obj = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, MAX_EDGE / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var c = document.createElement('canvas');
        var x = c.getContext('2d');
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
        var bin = atob(out.split(',')[1]);
        var u8 = new Uint8Array(bin.length);
        for (var j = 0; j < bin.length; j++) u8[j] = bin.charCodeAt(j);
        resolve({ blob: new Blob([u8], { type: 'image/webp' }), width: cw, height: ch });
      };
      img.onerror = function () { URL.revokeObjectURL(obj); reject(new Error('unreadable')); };
      img.src = obj;
    });
  }

  function put(path, blob, onProgress) {
    return new Promise(function (resolve, reject) {
      token().then(function (t) {
        if (!t) { reject(new Error('signed out')); return; }
        var xhr = new XMLHttpRequest();
        xhr.open('POST', B + '/storage/v1/object/gallery/' + path);
        xhr.setRequestHeader('apikey', K);
        xhr.setRequestHeader('Authorization', 'Bearer ' + t);
        xhr.setRequestHeader('Content-Type', 'image/webp');
        xhr.setRequestHeader('cache-control', 'max-age=31536000');
        xhr.upload.onprogress = function (e) {
          if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = function () {
          if (xhr.status >= 200 && xhr.status < 300) resolve(path);
          else reject(new Error('upload ' + xhr.status));
        };
        xhr.onerror = function () { reject(new Error('connection')); };
        xhr.ontimeout = function () { reject(new Error('connection')); };
        xhr.send(blob);
      }).catch(reject);
    });
  }

  function addFiles(files) {
    Array.prototype.slice.call(files).forEach(function (f) {
      var row = document.createElement('div');
      row.className = 'adm-q';
      row.innerHTML = '<span class="nm"></span><span class="bar"><i></i></span><span class="st">Working</span>';
      row.querySelector('.nm').textContent = f.name || 'photograph';
      queueEl.appendChild(row);
      var bar = row.querySelector('i'), st = row.querySelector('.st');

      shrink(f).then(function (item) {
        st.textContent = 'Uploading';
        var name = 'p-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.webp';
        return put(name, item.blob, function (pct) { bar.style.width = pct + '%'; }).then(function (path) {
          return api('/rest/v1/photos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({ object_path: path, width: item.width, height: item.height, byte_size: item.blob.size })
          });
        });
      }).then(function () {
        bar.style.width = '100%';
        st.textContent = 'Added to the gallery';
        row.className = 'adm-q ok';
        loadPhotos();
      }).catch(function (err) {
        st.textContent = (err && err.message === 'signed out')
          ? 'Signed out. Tap to sign in again.'
          : 'Did not finish. Tap here to try again.';
        row.className = 'adm-q bad';
        row.onclick = function () { row.remove(); addFiles([f]); };
      });
    });
  }

  el('pick').addEventListener('change', function () {
    if (this.files && this.files.length) addFiles(this.files);
    this.value = '';
  });

  var h = fromHash();
  if (h && h.error) {
    showSignin();
    statusEl.textContent = 'That link has expired or was already used. Send a new one.';
  } else {
    if (h && h.access_token) save(h);
    if (session()) showPanel(); else showSignin();
  }
})();
