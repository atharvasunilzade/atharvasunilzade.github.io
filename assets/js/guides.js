/* AI visibility guides: theme switch and copy buttons (no dependencies) */
(function () {
  var btn = document.getElementById('theme-toggle');
  function apply(t) {
    document.documentElement.setAttribute('data-theme', t);
    if (btn) btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#0d0c0b' : '#ffffff';
  }
  apply(document.documentElement.getAttribute('data-theme') || 'light');
  if (btn) btn.addEventListener('click', function () {
    var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    apply(t); try { localStorage.setItem('bf-theme', t); } catch (e) {}
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copytext]'); if (!b) return;
    var text = b.parentNode.querySelector('pre').textContent;
    var done = function () { var o = b.textContent; b.textContent = 'Copied'; setTimeout(function () { b.textContent = o; }, 1500); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fb); else fb();
    function fb() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (x) {} ta.remove();
    }
  });

  // light check before leaving for the tool, so a typo gets a message here
  document.querySelectorAll('.g-check').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      var i = f.querySelector('input'), v = i.value.trim();
      if (!/\./.test(v) || /\s/.test(v)) { e.preventDefault(); i.focus(); f.querySelector('.aic-row').classList.add('bad'); setTimeout(function () { f.querySelector('.aic-row').classList.remove('bad'); }, 500); }
    });
  });
})();
