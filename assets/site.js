/* Unicorn Electric & Installer - site behaviour. No dependencies. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* header state on scroll + mobile dock */
  var header = document.querySelector('.site-header');
  var dock = document.querySelector('.dock');
  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-solid', y > 24);
    if (dock) dock.classList.toggle('show', y > 420);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* mobile menu */
  var burger = document.querySelector('.burger');
  var menu = document.querySelector('.mobile-menu');
  if (burger && menu) {
    burger.addEventListener('click', function () {
      var open = burger.getAttribute('aria-expanded') === 'true';
      burger.setAttribute('aria-expanded', String(!open));
      menu.classList.toggle('open', !open);
      document.body.style.overflow = !open ? 'hidden' : '';
    });
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        burger.setAttribute('aria-expanded', 'false');
        menu.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }

  /* reveal on scroll */
  var items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || reduce) {
    items.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* booking flow: compose a WhatsApp message from the form */
  var form = document.querySelector('[data-book]');
  if (!form) return;
  var send = form.querySelector('[data-send]');
  var preview = document.querySelector('[data-preview]');
  var hint = form.querySelector('[data-hint]');
  var lang = form.getAttribute('data-lang') || 'en';
  var phone = form.getAttribute('data-phone') || '917303526145';
  var note = document.querySelector('[data-book-note]');

  var T = {
    en: {
      svc: 'I would like to book: ',
      name: 'Name: ', phone: 'Phone: ', area: 'Area: ', when: 'Preferred time: ', extra: 'Note: ',
      tail: '\n\nSent from unicorn-electric.surge.sh',
      hello: 'Hello Unicorn Electric & Installer,',
      need: 'Add your name and a 10-digit phone number so we can reply.',
      badphone: 'That phone number looks short. Please enter 10 digits.',
      needname: 'Please add your name.',
      ok: 'Your message is ready. The button opens WhatsApp with it written.'
    },
    hi: {
      svc: 'मुझे बुक करना है: ',
      name: 'नाम: ', phone: 'फ़ोन: ', area: 'इलाक़ा: ', when: 'समय: ', extra: 'कुछ और: ',
      tail: '\n\n(unicorn-electric.surge.sh से भेजा गया)',
      hello: 'नमस्ते Unicorn Electric & Installer,',
      need: 'नाम और 10 अंकों का फ़ोन नंबर भरें ताकि हम जवाब दे सकें।',
      badphone: 'फ़ोन नंबर छोटा लग रहा है। 10 अंक डालें।',
      needname: 'कृपया अपना नाम लिखें।',
      ok: 'संदेश तैयार है। बटन दबाने पर WhatsApp में यही संदेश खुलेगा।'
    }
  }[lang];

  function digits(s) { return (s || '').replace(/\D/g, ''); }
  function value(name) {
    var el = form.elements[name];
    return el && el.value ? el.value.trim() : '';
  }
  function chosenService() {
    var el = form.querySelector('input[name="service"]:checked');
    return el ? el.getAttribute('data-label') || el.value : '';
  }
  function cleanPhone() {
    var d = digits(value('phone'));
    if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
    return d;
  }
  function message() {
    var lines = [T.hello, '', T.svc + (chosenService() || '-')];
    lines.push(T.name + (value('name') || '-'));
    lines.push(T.phone + (value('phone') || '-'));
    if (value('area')) lines.push(T.area + value('area'));
    if (value('when')) lines.push(T.when + value('when'));
    if (value('note')) lines.push(T.extra + value('note'));
    return lines.join('\n') + T.tail;
  }
  function refresh() {
    var text = message();
    if (preview) preview.textContent = text;
    if (send) send.setAttribute('href', 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text));
  }
  function validate() {
    var name = value('name'), d = cleanPhone();
    if (!name) return { ok: false, msg: T.needname, field: 'name' };
    if (d.length !== 10) return { ok: false, msg: T.badphone, field: 'phone' };
    return { ok: true, msg: T.ok };
  }
  form.addEventListener('input', function () {
    refresh();
    if (hint) {
      var v = validate();
      hint.classList.toggle('bad', !v.ok);
      hint.textContent = v.ok ? T.ok : T.need;
    }
  });
  form.addEventListener('change', refresh);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = validate();
    if (!v.ok) {
      if (hint) { hint.classList.add('bad'); hint.textContent = v.msg; }
      var f = form.elements[v.field];
      if (f) f.focus();
      return;
    }
    if (send) send.click();
  });
  if (send) {
    send.addEventListener('click', function (e) {
      var v = validate();
      if (!v.ok) {
        e.preventDefault();
        if (hint) { hint.classList.add('bad'); hint.textContent = v.msg; }
        var f = form.elements[v.field];
        if (f) f.focus();
      }
    });
  }
  /* prefill the service from ?service= */
  var want = new URLSearchParams(window.location.search).get('service');
  if (want) {
    var match = form.querySelector('input[name="service"][value="' + want.replace(/[^a-z-]/g, '') + '"]');
    if (match) { match.checked = true; }
  }
  if (hint) { hint.classList.remove('bad'); hint.textContent = T.need; }
  refresh();
})();
