// KONRAD – kleine Interaktionen (ohne externe Dienste, ohne Cookies)
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  root.classList.add('js');

  // Header beim Scrollen verdichten
  var header = document.querySelector('.k-header');
  function onScroll() { if (header) header.classList.toggle('is-scrolled', window.scrollY > 12); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Mobiles Menü
  var burger = document.querySelector('.k-burger');
  if (burger && header) burger.addEventListener('click', function () {
    var open = header.classList.toggle('is-open'); burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  // Dropdown schließen bei Klick außerhalb
  document.addEventListener('click', function (e) {
    document.querySelectorAll('.k-nav__drop[open]').forEach(function (d) { if (!d.contains(e.target)) d.removeAttribute('open'); });
  });

  // Einblenden beim Scrollen
  var items = document.querySelectorAll('.reveal');
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  }

  // Zahlen hochzählen
  document.querySelectorAll('[data-count]').forEach(function (el) {
    var end = parseFloat(el.getAttribute('data-count')); var suf = el.getAttribute('data-suffix') || '';
    if (reduce) { el.textContent = end.toLocaleString('de-DE') + suf; return; }
    var done = false;
    new IntersectionObserver(function (en, obs) {
      if (!en[0].isIntersecting || done) return; done = true; obs.disconnect();
      var t0 = performance.now(), d = 1200;
      (function step(now) {
        var t = Math.min(1, (now - t0) / d), v = Math.round(end * (1 - Math.pow(1 - t, 3)));
        el.textContent = v.toLocaleString('de-DE') + suf; if (t < 1) requestAnimationFrame(step);
      })(t0);
    }, { threshold: 0.6 }).observe(el);
  });

  // Text kopieren
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var el = document.querySelector(btn.getAttribute('data-copy')); if (!el) return;
      var txt = el.innerText, label = btn.textContent;
      function done() { btn.textContent = 'Kopiert ✓'; setTimeout(function () { btn.textContent = label; }, 1800); }
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, function () {});
      else { var r = document.createRange(); r.selectNodeContents(el); var s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('copy'); done(); }
    });
  });

  // Scroll-Fortschritt für Sticky-Szenen
  var scenes = document.querySelectorAll('[data-scene]');
  function sceneProgress() {
    scenes.forEach(function (s) {
      var r = s.getBoundingClientRect(), total = s.offsetHeight - window.innerHeight;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      s.style.setProperty('--p', p.toFixed(4));
      s.__p = p;
      var steps = s.querySelectorAll('[data-step]');
      steps.forEach(function (st) {
        var a = parseFloat(st.getAttribute('data-from')), b = parseFloat(st.getAttribute('data-to'));
        st.classList.toggle('is-active', p >= a && p < b);
      });
    });
  }
  if (scenes.length) { window.addEventListener('scroll', sceneProgress, { passive: true }); window.addEventListener('resize', sceneProgress); sceneProgress(); }
  window.KONRAD_sceneProgress = function (el) { return el.__p || 0; };

  // Parallax für markierte Bilder
  var par = document.querySelectorAll('[data-parallax]');
  if (par.length && !reduce) {
    var tick = false;
    function pr() {
      par.forEach(function (el) {
        var r = el.getBoundingClientRect(), k = parseFloat(el.getAttribute('data-parallax')) || 0.15;
        var c = (r.top + r.height / 2 - window.innerHeight / 2);
        el.style.transform = 'translate3d(0,' + (-c * k).toFixed(1) + 'px,0) scale(1.12)';
      });
      tick = false;
    }
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(pr); } }, { passive: true }); pr();
  }
})();
