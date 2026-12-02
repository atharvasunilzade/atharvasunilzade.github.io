/* BlackForgeX AI Visibility Check: page logic (no dependencies) */
(function () {
  // The checker service. On this laptop's preview server it is the same address as the page.
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = LOCAL ? '' : 'https://blackforge-ai-check.SUBDOMAIN.workers.dev';
  var PAGE = 'https://blackforge.group/ai-check/';
  var WA_NUM = '918308966290';

  var $ = function (id) { return document.getElementById(id); };
  var form = $('aic-form'), input = $('aic-url'), row = $('aic-row'), err = $('aic-err'), go = $('aic-go');
  var progress = $('aic-progress'), results = $('aic-results');
  var report = null, timers = [];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shareLink(host) { return PAGE + '?url=' + encodeURIComponent(host); }

  // ---------- form ----------
  function showError(msg) {
    err.textContent = msg || '';
    row.classList.toggle('bad', !!msg);
    if (msg) input.focus();
  }
  input.addEventListener('input', function () { if (err.textContent) showError(''); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.trim();
    if (!v) return showError('Type your website address, for example yourshop.com');
    if (!/\./.test(v) || /\s/.test(v.replace(/^\s+|\s+$/g, ''))) return showError("That doesn't look like a website address. Try yourshop.com");
    run(v, false);
  });

  function setBusy(on) {
    go.disabled = on;
    go.textContent = on ? 'Checking…' : 'Check my website →';
    var items = progress.querySelectorAll('li');
    timers.forEach(clearTimeout); timers = [];
    if (on) {
      progress.classList.add('show');
      items.forEach(function (li) { li.className = ''; });
      var delays = [0, 1200, 2600, 6500, 9500];
      items.forEach(function (li, i) {
        timers.push(setTimeout(function () {
          if (i > 0) items[i - 1].className = 'done';
          li.className = 'now';
        }, delays[i]));
      });
    } else {
      progress.classList.remove('show');
    }
  }

  function run(value, fresh) {
    showError('');
    setBusy(true);
    results.classList.remove('show');
    var url = API + '/check?url=' + encodeURIComponent(value) + (fresh ? '&fresh=1' : '');
    fetch(url).then(function (res) {
      return res.json().catch(function () { return { error: 'The checker sent back something unexpected. Please try again.' }; });
    }).then(function (data) {
      setBusy(false);
      if (!data || data.error) return showError((data && data.error) || 'Something went wrong. Please try again.');
      report = data;
      render(data);
      try { history.replaceState(null, '', location.pathname + '?url=' + encodeURIComponent(data.host)); } catch (e) {}
    }).catch(function () {
      setBusy(false);
      showError("We couldn't reach the checker. Check your internet connection and try again.");
    });
  }

  // ---------- results ----------
  var LVL = { high: ['lvl-high', 'Fix first'], medium: ['lvl-medium', 'Worth fixing'], low: ['lvl-low', 'Nice to have'], info: ['lvl-info', 'Good to know'] };
  var GRADE = { good: 'AI-ready', partial: 'Partly visible', poor: 'Mostly invisible' };

  function render(r) {
    results.classList.add('show');
    // score ring
    var num = $('aic-num'), bar = $('aic-bar');
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    bar.style.strokeDashoffset = 326.7;
    requestAnimationFrame(function () { bar.style.strokeDashoffset = 326.7 * (1 - r.score / 100); });
    if (reduce) num.textContent = r.score;
    else {
      var t0 = performance.now();
      (function tick(t) {
        var k = Math.min(1, (t - t0) / 1000);
        num.textContent = Math.round(r.score * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    }
    var g = $('aic-grade'); g.className = 'aic-grade ' + r.grade; g.textContent = GRADE[r.grade];
    $('aic-verdict').textContent = r.verdict;
    $('aic-host').textContent = r.host + ' · checked ' + new Date(r.checkedAt).toLocaleString();

    // share
    var link = shareLink(r.host);
    var msg = 'My website ' + r.host + ' scored ' + r.score + '/100 on the AI Visibility Check. Can ChatGPT read yours? Check free: ' + link;
    $('aic-share-wa').href = 'https://wa.me/?text=' + encodeURIComponent(msg);
    $('aic-share-li').href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(link);

    // CTA
    var important = r.fixes.filter(function (f) { return f.level === 'high' || f.level === 'medium'; });
    var waMsg = 'Hi BlackForgeX, I checked ' + r.host + ' on your AI Visibility Check and got ' + r.score + '/100.'
      + (important.length ? ' Main problems: ' + important.slice(0, 3).map(function (f) { return f.title; }).join('; ') + '.' : '')
      + ' Can you help? Report: ' + link;
    $('aic-cta-wa').href = 'https://wa.me/' + WA_NUM + '?text=' + encodeURIComponent(waMsg);
    if (r.grade === 'good') {
      $('aic-cta-h').textContent = 'Want more customers from AI and Google?';
      $('aic-cta-p').textContent = 'Your site is readable. Next step is being the business AI recommends: better pages, reviews and local details. Talk to BlackForgeX.';
      $('aic-cta-wa').textContent = 'Chat on WhatsApp';
    } else {
      $('aic-cta-h').textContent = 'Want us to fix this for you?';
      $('aic-cta-p').textContent = 'BlackForgeX can make your website readable to ChatGPT, Gemini and Google, usually in a day or two. Send us your report on WhatsApp.';
      $('aic-cta-wa').textContent = 'Send my report on WhatsApp';
    }

    renderFixes(r); renderBots(r); renderSees(r); fillMaker(r);

    // badge
    var badge = $('aic-badge');
    badge.classList.toggle('show', r.score >= 85 && !r.limited);
    $('aic-badge-code').textContent = '<a href="' + link + '" title="Checked by BlackForgeX AI Visibility Check"><img src="https://blackforge.group/assets/ai-ready-badge.svg" alt="AI-ready website" width="180" height="54"></a>';

    selectTab('tab-fix');
    $('aic-toast').textContent = '';
    setTimeout(function () { results.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }, 60);
  }

  function renderFixes(r) {
    var real = r.fixes.filter(function (f) { return f.level !== 'info'; });
    $('aic-fixcount').textContent = real.length;
    var html = '';
    if (!real.length) html += '<div class="aic-allgood"><b style="font-family:var(--font-head);font-size:1.15rem">Nothing to fix.</b><br>AI tools and search engines can find and read this page.</div>';
    r.fixes.forEach(function (f) {
      var l = LVL[f.level] || LVL.low;
      var how = f.how ? (/\n|User-agent|<\w/.test(f.how)
        ? '<p class="how"><b>How to fix:</b></p><pre>' + esc(f.how) + '</pre>'
        : '<p class="how"><b>How to fix:</b> ' + esc(f.how) + '</p>') : '';
      html += '<div class="aic-fix"><span class="lvl ' + l[0] + '">' + l[1] + '</span><h3>' + esc(f.title) + '</h3><p>' + esc(f.detail) + '</p>' + how + '</div>';
    });
    $('panel-fix').innerHTML = html;
  }

  function botRow(b) {
    var robots = b.robotsAllowed
      ? '<span class="ok">✓ Allowed</span>' + (b.robotsRule ? '<small>' + esc(b.robotsRule) + '</small>' : '<small>No rule against it</small>')
      : '<span class="no">✕ Told to stay out</span><small>' + esc(b.robotsRule || '') + '</small>';
    var door;
    if (b.tokenOnly) door = '<span class="na">— Not a visitor</span><small>Only a robots.txt name</small>';
    else if (b.fetch.ok) door = '<span class="ok">✓ Got the page</span><small>Answer ' + esc(b.fetch.status) + '</small>';
    else if (b.fetch.uncertain) door = '<span class="na">? Can\'t tell from outside</span><small>Sites often block fake ' + esc(b.company) + ' visits only</small>';
    else door = '<span class="no">✕ Turned away</span><small>' + esc(b.fetch.reason.replace(/^Turned away \(error (\d+)\)$/, 'Error $1')) + '</small>';
    return '<div class="aic-bot"><div class="who"><b>' + esc(b.name) + '</b><span>' + esc(b.company) + ' · ' + esc(b.id) + '</span></div>'
      + '<div class="cell">' + robots + '</div><div class="cell">' + door + '</div></div>';
  }

  function renderBots(r) {
    var groups = [
      ['answer', 'AI answer tools', 'These read your site when people ask ChatGPT, Claude, Perplexity or DuckDuckGo a question. Most important.'],
      ['search', 'Search engines', 'Google and Bing. Their results feed Google AI Overviews, Gemini and Microsoft Copilot.'],
      ['training', 'AI training bots', 'These collect pages to train AI models. Blocking them is your choice and does not hide you from AI answers.'],
    ];
    var html = '';
    groups.forEach(function (g) {
      var list = r.bots.filter(function (b) { return b.kind === g[0]; });
      html += '<div class="aic-group"><h3>' + g[1] + '</h3><p>' + g[2] + '</p>'
        + '<div class="aic-bot-head"><span>Bot</span><span>robots.txt says</span><span>Your server</span></div>'
        + '<div>' + list.map(botRow).join('') + '</div></div>';
    });
    html += '<p style="color:var(--faint);font-size:.85rem;margin-top:16px">' + esc(r.robots.found ? 'robots.txt found.' : r.robots.note)
      + ' We visit as each bot; some firewalls also check where a visit comes from, so real bots can occasionally get a different answer.</p>';
    $('panel-bots').innerHTML = html;
  }

  function fact(label, value, wide) {
    return '<div class="aic-fact' + (wide ? ' wide' : '') + '"><span>' + esc(label) + '</span>' + value + '</div>';
  }
  function yes(t) { return '<b class="ok">' + esc(t) + '</b>'; }
  function no(t) { return '<b class="no">' + esc(t) + '</b>'; }

  function renderSees(r) {
    var s = r.site;
    if (r.limited) {
      $('panel-sees').innerHTML = '<div class="aic-fix"><h3>We couldn\'t open this page</h3><p>The website turned our visit away (' + esc(s.blockedForBrowser)
        + '), so we can\'t show what AI tools would read. Many AI tools will hit the same wall.</p></div>';
      return;
    }
    var html = '<div class="aic-facts">';
    html += fact('Page title', s.title ? '<b>' + esc(s.title) + '</b>' : no('Missing'), true);
    html += fact('Description', s.description ? '<b style="font-weight:400">' + esc(s.description) + '</b>' : no('Missing'), true);
    html += fact('Words AI can read (without JavaScript)', s.words >= 150 ? yes(s.words + ' words') : s.words >= 60 ? '<b style="color:var(--ember-3)">' + s.words + ' words</b>' : no(s.words + ' words'));
    html += fact('Listed in search', s.noindex ? no('No: page says "noindex"') : yes('Yes'));
    html += fact('Business details (structured data)', s.jsonLdTypes.length ? yes(s.jsonLdTypes.slice(0, 6).join(', ')) : no('None found'));
    html += fact('Sitemap', r.sitemap.found ? yes(r.sitemap.index ? 'Found (sitemap index)' : 'Found, ' + r.sitemap.count + ' pages') : no('Not found'));
    html += fact('llms.txt', r.llms.found ? yes('Found') : no('Not found'));
    html += fact('Language', s.lang ? '<b>' + esc(s.lang) + '</b>' : '<b class="na">Not set</b>');
    html += fact('Social preview (Open Graph)', s.og ? yes('Yes') : '<b class="na">No</b>');
    html += fact('Page loaded in', '<b>' + (s.ms / 1000).toFixed(1) + ' seconds</b>');
    if (s.builder) html += fact('Website made with', '<b>' + esc(s.builder) + '</b>');
    if (r.finalUrl !== r.url) html += fact('Your address sends visitors to', '<b>' + esc(r.finalUrl) + '</b>', true);
    html += fact('The first words AI reads on your page', '<p class="quote">' + (s.snippet ? '“' + esc(s.snippet) + (s.snippet.length >= 600 ? '…' : '') + '”' : '<span class="no">Nothing. The page has no readable text without JavaScript.</span>') + '</p>', true);
    html += '</div>';
    $('panel-sees').innerHTML = html;
  }

  // ---------- llms.txt maker ----------
  var lm = ['lm-name', 'lm-sum', 'lm-city', 'lm-phone', 'lm-email', 'lm-pages'];
  function pageName(u) {
    try {
      var p = new URL(u).pathname.replace(/\/$/, '').split('/').pop().replace(/\.(html?|php|aspx?)$/i, '').replace(/[-_]+/g, ' ');
      if (!p) return 'Home';
      return p.charAt(0).toUpperCase() + p.slice(1);
    } catch (e) { return 'Page'; }
  }
  function fillMaker(r) {
    var s = r.site;
    var name = (s.title || r.host).split(/\s[|–—-]\s|\s·\s/)[0].trim();
    $('lm-name').value = name;
    $('lm-sum').value = s.description || '';
    $('lm-city').value = '';
    $('lm-phone').value = '';
    $('lm-email').value = '';
    var pages = (r.sitemap.sample || []).filter(function (u) { return !/\.xml($|\?)/i.test(u); }).slice(0, 15);
    if (!pages.length) pages = [r.finalUrl];
    $('lm-pages').value = pages.map(function (u) { return pageName(u) + ' | ' + u; }).join('\n');
    $('lm-where').textContent = r.host + '/llms.txt';
    buildLlms();
  }
  function buildLlms() {
    var v = function (id) { return $(id).value.trim(); };
    var out = '# ' + (v('lm-name') || 'Your business') + '\n\n';
    if (v('lm-sum')) out += '> ' + v('lm-sum').replace(/\n+/g, ' ') + '\n\n';
    var info = [];
    if (report) info.push('- Website: ' + new URL(report.finalUrl).origin);
    if (v('lm-phone')) info.push('- Phone / WhatsApp: ' + v('lm-phone'));
    if (v('lm-email')) info.push('- Email: ' + v('lm-email'));
    if (v('lm-city')) info.push('- Location: ' + v('lm-city'));
    if (info.length) out += info.join('\n') + '\n\n';
    var pages = v('lm-pages').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    if (pages.length) {
      out += '## Pages\n\n' + pages.map(function (l) {
        var parts = l.split('|'); var nm = parts[0].trim(); var u = (parts[1] || parts[0]).trim();
        return '- [' + nm + '](' + u + ')';
      }).join('\n') + '\n';
    }
    $('lm-out').value = out;
  }
  lm.forEach(function (id) { $(id).addEventListener('input', buildLlms); });
  $('lm-dl').addEventListener('click', function () {
    var blob = new Blob([$('lm-out').value], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'llms.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });
  $('lm-copy').addEventListener('click', function () { copy($('lm-out').value, 'llms.txt copied.', this); });

  // ---------- tabs ----------
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.aic-tabs [role=tab]'));
  function selectTab(id) {
    tabs.forEach(function (t) {
      var on = t.id === id;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectTab(t.id); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      var n = tabs[(i + d + tabs.length) % tabs.length]; selectTab(n.id); n.focus();
    });
  });

  // ---------- copy / again / score card ----------
  function copy(text, ok, btn) {
    var done = function () { var t = $('aic-toast'); if (btn && btn.closest('.aic-share')) t.textContent = ok; else { var old = btn.textContent; btn.textContent = 'Copied ✓'; setTimeout(function () { btn.textContent = old; }, 1600); } };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      ta.remove();
    }
  }
  $('aic-copy').addEventListener('click', function () { if (report) copy(shareLink(report.host), 'Link copied. Paste it anywhere to share your result.', this); });
  $('aic-badge-copy').addEventListener('click', function () { copy($('aic-badge-code').textContent, '', this); });
  $('aic-again').addEventListener('click', function () { if (report) { input.value = report.host; window.scrollTo({ top: 0, behavior: 'smooth' }); run(report.host, true); } });

  $('aic-card').addEventListener('click', function () {
    if (!report) return;
    var btn = this;
    var draw = function () {
      var c = document.createElement('canvas'); c.width = 1200; c.height = 630;
      var x = c.getContext('2d');
      x.fillStyle = '#0a0b0d'; x.fillRect(0, 0, 1200, 630);
      var glow = x.createRadialGradient(1050, 0, 0, 1050, 0, 700);
      glow.addColorStop(0, 'rgba(255,90,31,0.28)'); glow.addColorStop(1, 'rgba(255,90,31,0)');
      x.fillStyle = glow; x.fillRect(0, 0, 1200, 630);
      var grad = x.createLinearGradient(0, 0, 1200, 630); grad.addColorStop(0, '#ff5a1f'); grad.addColorStop(1, '#ffb020');
      // ring
      var cx = 290, cy = 330, rr = 170;
      x.lineWidth = 30; x.strokeStyle = '#242a31'; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = grad; x.lineCap = 'round'; x.beginPath();
      x.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * report.score / 100); x.stroke();
      x.fillStyle = '#e8eaed'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '700 120px "Space Grotesk", sans-serif'; x.fillText(String(report.score), cx, cy - 8);
      x.fillStyle = '#9aa3af'; x.font = '400 28px Inter, sans-serif'; x.fillText('out of 100', cx, cy + 70);
      // text
      x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      x.fillStyle = '#ffb020'; x.font = '600 24px "Space Grotesk", sans-serif'; x.fillText('AI VISIBILITY CHECK', 540, 150);
      x.fillStyle = '#e8eaed';
      var host = report.host.replace(/^www\./, ''), size = 52;
      do { x.font = '700 ' + size + 'px "Space Grotesk", sans-serif'; size -= 2; } while (x.measureText(host).width > 610 && size > 26);
      while (x.measureText(host).width > 610 && host.length > 4) host = host.slice(0, -2) + '…';
      x.fillText(host, 540, 225);
      x.fillStyle = report.grade === 'good' ? '#86efac' : report.grade === 'partial' ? '#ffb020' : '#fca5a5';
      x.font = '600 40px "Space Grotesk", sans-serif'; x.fillText(GRADE[report.grade], 540, 295);
      x.fillStyle = '#9aa3af'; x.font = '400 28px Inter, sans-serif';
      wrap(x, report.verdict, 540, 350, 600, 38);
      x.fillStyle = grad; x.fillRect(540, 470, 600, 2);
      x.fillStyle = '#e8eaed'; x.font = '600 30px "Space Grotesk", sans-serif'; x.fillText('Can ChatGPT read your website?', 540, 525);
      x.fillStyle = '#ffb020'; x.font = '500 28px Inter, sans-serif'; x.fillText('Check free: blackforge.group/ai-check', 540, 570);
      c.toBlob(function (blob) {
        var file = new File([blob], 'ai-score-' + report.host + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
          navigator.share({ files: [file], text: 'My website scored ' + report.score + '/100 on the AI Visibility Check: ' + shareLink(report.host) }).catch(function () {});
        } else {
          var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
          $('aic-toast').textContent = 'Score card saved. Post it on WhatsApp Status, Instagram or LinkedIn.';
        }
      }, 'image/png');
    };
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load('700 52px "Space Grotesk"'), document.fonts.load('400 28px Inter')]).then(draw, draw);
    } else draw();
  });
  function wrap(x, text, left, top, width, lh) {
    var words = text.split(' '), line = '', y = top;
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (x.measureText(t).width > width && line) { x.fillText(line, left, y); line = w; y += lh; } else line = t;
    });
    if (line) x.fillText(line, left, y);
  }

  // ---------- open a shared link: ?url=example.com ----------
  var q = new URLSearchParams(location.search).get('url');
  if (q) { input.value = q; run(q, false); }
})();
