/* 2056 conversation. The model key is not here: the Supabase Edge Function holds it. */
(function () {
  var C = window.UECapsule;
  var log = document.getElementById('c56-log');
  var form = document.getElementById('c56-form');
  var input = document.getElementById('c56-in');
  var send = document.getElementById('c56-send');
  var statusEl = document.getElementById('c56-status');
  var capEl = document.getElementById('c56-cap');
  if (!log || !form || !C) return;

  var CAP = 20;
  var pending = null;

  function bubble(role, text) {
    var d = document.createElement('div');
    d.className = 'c56-msg c56-' + role;
    d.textContent = text;
    log.appendChild(d);
    return d;
  }
  function scroll() { log.scrollTop = log.scrollHeight; }
  function busy(b) { send.disabled = b; send.textContent = b ? '…' : 'भेजें'; }
  function setCap(used, cap) {
    cap = cap || CAP;
    if (typeof used === 'number') capEl.textContent = 'आज के संदेश: ' + used + ' / ' + cap;
  }

  function loadHistory() {
    C.api('/rest/v1/chat2056_messages?select=role,content&order=created_at.asc&limit=40')
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        log.innerHTML = '';
        (rows || []).forEach(function (m) { bubble(m.role, m.content); });
        scroll();
      })
      .catch(function () {});
    C.api('/rest/v1/rpc/chat2056_used_today', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (n) { if (typeof n === 'number') setCap(n); })
      .catch(function () {});
  }

  function failed(text, mine) {
    if (mine && mine.parentNode) mine.parentNode.removeChild(mine);
    pending = text;
    input.value = text;
    statusEl.innerHTML = 'अभी व्यस्त है. आपका लिखा हुआ सुरक्षित है. ' +
      '<button type="button" class="c56-retry btn btn-ghost btn-sm">फिर कोशिश करें</button>';
    var b = statusEl.querySelector('.c56-retry');
    if (b) b.addEventListener('click', function () { if (pending) { var t = pending; statusEl.textContent = ''; sendText(t); } });
  }

  function sendText(text) {
    if (!text || !text.trim()) return;
    statusEl.textContent = '';
    var mine = bubble('user', text);
    input.value = '';
    busy(true);
    C.api('/functions/v1/chat2056', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text })
    })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j || {} }; }); })
      .then(function (o) {
        busy(false);
        if (o.s === 200 && o.j.reply) {
          pending = null;
          bubble('assistant', o.j.reply);
          scroll();
          setCap(o.j.used, o.j.cap);
          return;
        }
        if (o.s === 429) {
          setCap(o.j.used, o.j.cap);
          statusEl.textContent = 'आज के संदेश पूरे हो गए. कल फिर बात करेंगे.';
          return;
        }
        if (o.s === 401) { statusEl.textContent = 'साइन इन फिर से कीजिए.'; return; }
        failed(text, mine);
      })
      .catch(function () { busy(false); failed(text, mine); });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    sendText(input.value);
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 520) { e.preventDefault(); sendText(input.value); }
  });

  /* Load when the signed-in panel appears. */
  var panel = document.getElementById('panel');
  if (panel && !panel.hidden) loadHistory();
  else {
    var t = setInterval(function () {
      if (panel && !panel.hidden) { clearInterval(t); loadHistory(); }
    }, 700);
  }
})();
