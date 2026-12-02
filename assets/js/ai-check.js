/* BlackForgeX AI Visibility Check: page logic (no dependencies) */
(function () {
  // The checker service. On this laptop's preview server it is the same address as the page.
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = LOCAL ? '' : 'https://blackforge-ai-check.SUBDOMAIN.workers.dev';
  var PAGE = 'https://blackforge.group/ai-check/';
  var WA_NUM = '918308966290';
  var REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var $ = function (id) { return document.getElementById(id); };
  var form = $('aic-form'), input = $('aic-url'), row = $('aic-row'), err = $('aic-err'), go = $('aic-go');
  var results = $('aic-results'), scanner = $('scanner'), steps = $('aic-steps');
  var report = null, timers = [], logTimer = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shareLink(host) { return PAGE + '?url=' + encodeURIComponent(host); }
  function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
  function toast(msg) {
    var t = $('aic-toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  // ---------- theme ----------
  var themeBtn = $('theme-toggle');
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#0a0b0d' : '#f7f6f3';
  }
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
  themeBtn.addEventListener('click', function () {
    var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(t);
    try { localStorage.setItem('bf-theme', t); } catch (e) {}
  });

  // ---------- rotating headline word ----------
  var rot = $('rotator');
  if (rot && !REDUCE) {
    var words = rot.querySelectorAll('span'), wi = 0;
    var fit = function () { rot.style.width = words[wi].offsetWidth + 'px'; };
    fit(); window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    setInterval(function () {
      var cur = words[wi]; wi = (wi + 1) % words.length; var nxt = words[wi];
      cur.className = 'off'; nxt.className = 'on'; fit();
      rot.setAttribute('aria-label', nxt.textContent);
      setTimeout(function () { cur.className = ''; }, 650);
    }, 2400);
  }

  // ---------- typing placeholder + live address in the scanner ----------
  var examples = ['yourshop.com', 'yourclinic.in', 'yourfactory.co.in', 'yourschool.org', 'yourhotel.com'];
  var scUrl = $('sc-url');
  if (!REDUCE) {
    var ei = 0, ci = 0, del = false;
    (function typeLoop() {
      if (document.activeElement !== input && !input.value) {
        var w = examples[ei];
        ci += del ? -1 : 1;
        input.placeholder = w.slice(0, ci) || ' ';
        if (!del && ci === w.length) { del = true; return setTimeout(typeLoop, 1600); }
        if (del && ci === 0) { del = false; ei = (ei + 1) % examples.length; }
      }
      setTimeout(typeLoop, del ? 45 : 95);
    })();
  }
  input.addEventListener('input', function () {
    if (err.textContent) showError('');
    scUrl.textContent = input.value.trim().replace(/^https?:\/\//i, '') || 'yourshop.com';
  });
  document.querySelectorAll('[data-try]').forEach(function (b) {
    b.addEventListener('click', function () { input.value = b.getAttribute('data-try'); scUrl.textContent = input.value; run(input.value, false); });
  });

  // ---------- form ----------
  function showError(msg) {
    err.textContent = msg || '';
    row.classList.remove('bad');
    if (msg) { void row.offsetWidth; row.classList.add('bad'); input.focus(); }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.trim();
    if (!v) return showError('Type your website address, for example yourshop.com');
    if (!/\./.test(v) || /\s/.test(v)) return showError("That doesn't look like a website address. Try yourshop.com");
    run(v, false);
  });

  var LOG = ['Opening the website…', 'Reading robots.txt rules…'];
  ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Googlebot', 'bingbot',
   'meta-externalagent', 'Amazonbot', 'CCBot', 'DuckAssistBot', 'Bytespider'].forEach(function (b) { LOG.push('Visiting as ' + b + '…'); });
  LOG.push('Reading page text without JavaScript…', 'Looking for sitemap.xml…', 'Looking for llms.txt…', 'Adding up the score…');

  function setBusy(on) {
    go.disabled = on; go.classList.toggle('busy', on);
    go.querySelector('.lbl').textContent = on ? 'Checking' : 'Check my website';
    timers.forEach(clearTimeout); timers = []; clearInterval(logTimer);
    var bars = steps.querySelectorAll('span');
    if (on) {
      scanner.setAttribute('data-state', 'scanning');
      scanner.querySelectorAll('.chip').forEach(function (c) { c.className = 'chip'; });
      steps.classList.add('show');
      bars.forEach(function (b) { b.className = ''; });
      [0, 1200, 2800, 5200, 8000].forEach(function (d, i) {
        later(function () { if (i) bars[i - 1].className = 'done'; bars[i].className = 'now'; }, d);
      });
      var li = 0, log = $('sc-log');
      log.textContent = LOG[0];
      logTimer = setInterval(function () { li = Math.min(li + 1, LOG.length - 1); log.textContent = LOG[li]; }, 520);
    } else {
      bars.forEach(function (b) { b.className = 'done'; });
      later(function () { steps.classList.remove('show'); }, 600);
    }
  }

  function run(value, fresh) {
    showError('');
    setBusy(true);
    var url = API + '/check?url=' + encodeURIComponent(value) + (fresh ? '&fresh=1' : '');
    fetch(url).then(function (res) {
      return res.json().catch(function () { return { error: 'The checker sent back something unexpected. Please try again.' }; });
    }).then(function (data) {
      setBusy(false);
      if (!data || data.error) {
        scanner.setAttribute('data-state', 'idle'); $('sc-log').textContent = 'Check stopped.';
        return showError((data && data.error) || 'Something went wrong. Please try again.');
      }
      report = data;
      revealScanner(data);
      render(data);
      try { history.replaceState(null, '', location.pathname + '?url=' + encodeURIComponent(data.host)); } catch (e) {}
    }).catch(function () {
      setBusy(false);
      scanner.setAttribute('data-state', 'idle'); $('sc-log').textContent = 'Check stopped.';
      showError("We couldn't reach the checker. Check your internet connection and try again.");
    });
  }

  // ---------- orbiting chips (upright, speed eases between idle and scanning) ----------
  (function orbit() {
    var chips = Array.prototype.slice.call(scanner.querySelectorAll('.chip'));
    var base = chips.map(function (c) { return parseFloat(c.style.getPropertyValue('--a')) || 0; });
    var angle = 0, speed = 0, last = performance.now(), hover = false;
    scanner.addEventListener('mouseenter', function () { hover = true; });
    scanner.addEventListener('mouseleave', function () { hover = false; });
    function radius() { return parseFloat(getComputedStyle(scanner).getPropertyValue('--r')) || 196; }
    var R = radius(); window.addEventListener('resize', function () { R = radius(); });
    function place() {
      chips.forEach(function (c, i) {
        var a = (base[i] + angle - 90) * Math.PI / 180;
        c.style.transform = 'translate(' + (Math.cos(a) * R).toFixed(1) + 'px,' + (Math.sin(a) * R).toFixed(1) + 'px)';
      });
    }
    if (REDUCE) { place(); window.addEventListener('resize', place); return; }
    (function frame(t) {
      var dt = Math.min(64, t - last); last = t;
      var target = hover ? 0 : scanner.getAttribute('data-state') === 'scanning' ? 26 : 4.5; // degrees per second
      speed += (target - speed) * Math.min(1, dt / 400);
      angle = (angle + speed * dt / 1000) % 360;
      place();
      requestAnimationFrame(frame);
    })(last);
  })();

  // ---------- scanner result: chips light up one by one ----------
  var CHIP = { chatgpt: ['OAI-SearchBot', 'ChatGPT-User'], claude: ['Claude-SearchBot', 'Claude-User'], gemini: ['Google-Extended'],
    perplexity: ['PerplexityBot', 'Perplexity-User'], google: ['Googlebot'], copilot: ['bingbot'], meta: ['meta-externalagent'], duck: ['DuckAssistBot'] };
  function botState(b) {
    if (!b) return 'unsure';
    if (!b.robotsAllowed) return 'bad';
    if (!b.fetch) return 'ok';
    if (b.fetch.ok) return 'ok';
    return b.fetch.uncertain ? 'unsure' : 'bad';
  }
  function revealScanner(r) {
    scanner.setAttribute('data-state', 'done');
    $('sc-url').textContent = r.host;
    $('sc-log').textContent = r.limited ? 'Site blocks automatic checks' : 'Done · ' + r.bots.length + ' bots checked';
    countUp($('sc-num'), r.score, 900);
    var chips = scanner.querySelectorAll('.chip');
    chips.forEach(function (c, i) {
      later(function () {
        var ids = CHIP[c.getAttribute('data-k')] || [];
        var states = ids.map(function (id) { return botState(r.bots.filter(function (b) { return b.id === id; })[0]); });
        var st = states.indexOf('bad') >= 0 ? 'bad' : states.indexOf('unsure') >= 0 ? 'unsure' : 'ok';
        c.className = 'chip ' + st + ' pop';
        c.querySelector('em').textContent = st === 'ok' ? '✓' : st === 'bad' ? '✕' : '?';
      }, REDUCE ? 0 : 140 * i);
    });
  }

  function countUp(el, to, ms) {
    if (REDUCE) { el.textContent = to; return; }
    var t0 = performance.now();
    (function tick(t) {
      var k = Math.min(1, (t - t0) / ms);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }

  // ---------- results ----------
  var LVL = { high: ['lvl-high', 'Fix first'], medium: ['lvl-medium', 'Worth fixing'], low: ['lvl-low', 'Nice to have'], info: ['lvl-info', 'Good to know'] };
  var GRADE = { good: 'AI-ready', partial: 'Partly visible', poor: 'Mostly invisible' };
  var RING = { good: ['#22c55e', '#10b981', 'rgba(34,197,94,.18)'], partial: ['#f2541b', '#ffb020', 'rgba(245,158,11,.18)'], poor: ['#ef4444', '#f97316', 'rgba(239,68,68,.16)'] };
  var PARTS = [['robots', 'AI bots allowed in', 30], ['reach', 'Bots get through the door', 20], ['text', 'Text readable without JavaScript', 20],
    ['index', 'Listed in search', 10], ['meta', 'Title and description', 5], ['sitemap', 'Sitemap', 5], ['schema', 'Business details', 5], ['llms', 'llms.txt', 5]];

  function render(r) {
    results.classList.add('show');
    // ring
    var c = RING[r.grade];
    $('g1').setAttribute('stop-color', c[0]); $('g2').setAttribute('stop-color', c[1]);
    $('aic-scorecard').style.setProperty('--ring-glow', c[2]);
    var bar = $('aic-bar');
    bar.style.transition = 'none'; bar.style.strokeDashoffset = 326.7; void bar.getBoundingClientRect(); bar.style.transition = '';
    later(function () { bar.style.strokeDashoffset = 326.7 * (1 - r.score / 100); }, 80);
    countUp($('aic-num'), r.score, 1300);
    var g = $('aic-grade'); g.className = 'aic-grade ' + r.grade; g.textContent = GRADE[r.grade];
    $('aic-verdict').textContent = r.verdict;
    $('aic-host').textContent = r.host + ' · checked ' + new Date(r.checkedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

    // breakdown
    var bl = '';
    PARTS.forEach(function (p, i) {
      var v = r.parts[p[0]];
      var na = v == null;
      var cls = na ? 'na' : v === p[2] ? 'full' : v === 0 ? 'zero' : '';
      bl += '<div class="brk ' + cls + '"><span class="lbl">' + p[1] + '</span><span class="val">' + (na ? '<small>not checked</small>' : v + '<small> / ' + p[2] + '</small>')
        + '</span><span class="track"><i data-w="' + (na ? 0 : Math.round(100 * v / p[2])) + '" style="transition-delay:' + (i * 80) + 'ms"></i></span></div>';
    });
    $('aic-break-list').innerHTML = bl;
    $('aic-break-sum').textContent = r.score + ' / 100';
    later(function () { document.querySelectorAll('#aic-break-list .track i').forEach(function (i) { i.style.width = i.getAttribute('data-w') + '%'; }); }, 120);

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
      $('aic-cta-p').textContent = 'Your site is readable. The next step is being the business AI recommends: better pages, reviews and local details. Talk to BlackForgeX.';
      $('aic-cta-wa').textContent = 'Chat on WhatsApp';
    } else {
      $('aic-cta-h').textContent = 'Want us to fix this for you?';
      $('aic-cta-p').textContent = 'BlackForgeX can make your website readable to ChatGPT, Gemini and Google, usually in a day or two. Send us your report on WhatsApp.';
      $('aic-cta-wa').textContent = 'Send my report on WhatsApp';
    }

    renderFixes(r); renderBots(r); renderSees(r); fillMaker(r);

    $('aic-badge').classList.toggle('show', r.score >= 85 && !r.limited);
    $('aic-badge-code').textContent = '<a href="' + link + '" title="Checked by BlackForgeX AI Visibility Check"><img src="https://blackforge.group/assets/ai-ready-badge.svg" alt="AI-ready website" width="180" height="54"></a>';

    selectTab('tab-fix', true);
    later(function () { results.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' }); }, REDUCE ? 0 : 1300);
  }

  var CHEV = '<span class="chev"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></span>';
  function codebox(text) { return '<div class="codebox"><pre>' + esc(text) + '</pre><button type="button" data-copytext>Copy</button></div>'; }

  function renderFixes(r) {
    var real = r.fixes.filter(function (f) { return f.level !== 'info'; });
    var cnt = $('aic-fixcount'); cnt.textContent = real.length; cnt.style.display = real.length ? '' : 'none';
    var nHigh = r.fixes.filter(function (f) { return f.level === 'high'; }).length;
    var html = '';
    if (!real.length) html += '<div class="aic-allgood"><b>Nothing to fix 🎉</b>AI tools and search engines can find and read this page.</div>';
    else html += '<p class="aic-fix-sum">' + real.length + (real.length === 1 ? ' thing' : ' things') + ' to look at' + (nHigh ? ', ' + nHigh + ' of them important' : '') + '. Most important first.</p>';
    html += '<div class="stagger">';
    var opened = false;
    r.fixes.forEach(function (f, i) {
      var l = LVL[f.level] || LVL.low;
      var open = !opened && (f.level === 'high' || f.level === 'medium'); if (open) opened = true;
      var how = '';
      if (f.how) {
        var lines = f.how.split('\n'); var first = lines.shift();
        how = '<div class="how"><b>How to fix</b>' + esc(first) + (lines.length ? codebox(lines.join('\n').replace(/^\n+/, '')) : '') + '</div>';
      }
      html += '<details class="aic-fix ' + f.level + '" style="--i:' + i + '"' + (open ? ' open' : '') + '><summary><span class="lvl ' + l[0] + '">' + l[1] + '</span><h3>' + esc(f.title) + '</h3>' + CHEV + '</summary>'
        + '<div class="body"><p>' + esc(f.detail) + '</p>' + how + '</div></details>';
    });
    $('panel-fix').innerHTML = html + '</div>';
  }

  var MONO = { 'OAI-SearchBot': 'CG', 'ChatGPT-User': 'CG', 'Claude-SearchBot': 'CL', 'Claude-User': 'CL', 'PerplexityBot': 'PX', 'Perplexity-User': 'PX', 'DuckAssistBot': 'DD',
    'Googlebot': 'G', 'bingbot': 'B', 'GPTBot': 'OA', 'ClaudeBot': 'AN', 'Google-Extended': 'GM', 'Applebot-Extended': 'AP', 'meta-externalagent': 'MA', 'Amazonbot': 'AZ', 'CCBot': 'CC', 'Bytespider': 'BD' };

  function botCard(b, i) {
    var st = botState(b);
    var rules = b.robotsAllowed ? '<span class="t-ok">✓ Allowed</span>' : '<span class="t-no">✕ Told to stay out</span>';
    var door;
    if (b.tokenOnly) door = '<span class="t-na">Rules only, never visits</span>';
    else if (b.fetch.ok) door = '<span class="t-ok">✓ Got the page</span>';
    else if (b.fetch.uncertain) door = '<span class="t-maybe">? Can\'t tell from outside</span>';
    else door = '<span class="t-no">✕ ' + esc(b.fetch.reason.replace(/^Turned away \(error (\d+)\)$/, 'Turned away (error $1)')) + '</span>';
    return '<div class="bot ' + st + '" style="--i:' + i + '"><div class="bot-h"><i>' + (MONO[b.id] || b.id.slice(0, 2)) + '</i><div><b>' + esc(b.name) + '</b><small>' + esc(b.company) + ' · ' + esc(b.id) + '</small></div></div>'
      + '<div class="bot-row"><span>robots.txt</span>' + rules + '</div><div class="bot-row"><span>Your server</span>' + door + '</div></div>';
  }

  function renderBots(r) {
    var groups = [
      ['answer', 'AI answer tools', 'These read your site when people ask ChatGPT, Claude, Perplexity or DuckDuckGo a question. Most important.'],
      ['search', 'Search engines', 'Google and Bing. Their results feed Google AI Overviews, Gemini and Microsoft Copilot.'],
      ['training', 'AI training bots', 'These collect pages to train AI models. Blocking them is your choice and does not hide you from AI answers.'],
    ];
    var html = '', k = 0;
    groups.forEach(function (g) {
      var list = r.bots.filter(function (b) { return b.kind === g[0]; });
      var okN = list.filter(function (b) { return botState(b) === 'ok'; }).length;
      var unN = list.filter(function (b) { return botState(b) === 'unsure'; }).length;
      var sum = unN === list.length ? "Can't tell from outside" : okN + ' of ' + list.length + ' can read you' + (unN ? " · " + unN + " can't tell" : '');
      html += '<div class="aic-group"><div class="aic-group-h"><h3>' + g[1] + '</h3><span>' + sum + '</span></div><p>' + g[2] + '</p>'
        + '<div class="aic-bots stagger">' + list.map(function (b) { return botCard(b, k++ % 9); }).join('') + '</div></div>';
    });
    html += '<p class="aic-small">' + esc(r.robots.found ? 'Your robots.txt file was found and read.' : r.robots.note)
      + ' We visit as each bot; some firewalls also check where a visit comes from, so real bots can occasionally get a different answer.</p>';
    $('panel-bots').innerHTML = html;
  }

  function fact(state, icon, label, value) {
    return '<div class="fact f-' + state + '"><span class="ic">' + icon + '</span><div><span>' + esc(label) + '</span><b>' + value + '</b></div></div>';
  }
  var typing = null;
  function renderSees(r) {
    var s = r.site;
    if (r.limited) {
      $('panel-sees').innerHTML = '<div class="aic-fix high" style="padding:22px"><h3 style="margin-bottom:6px">We couldn\'t open this page</h3><p style="color:var(--muted)">The website turned our visit away ('
        + esc(s.blockedForBrowser) + '), so we can\'t show what AI tools would read. Many AI tools will hit the same wall.</p></div>';
      return;
    }
    var words = s.words >= 150 ? 'ok' : s.words >= 60 ? 'mid' : 'no';
    var facts = ''
      + fact(words, s.words >= 150 ? '✓' : '!', 'Words AI can read (no JavaScript)', s.words + ' words')
      + fact(s.noindex ? 'no' : 'ok', s.noindex ? '✕' : '✓', 'Listed in search', s.noindex ? 'No: page says "noindex"' : 'Yes')
      + fact(s.jsonLdTypes.length ? 'ok' : 'no', s.jsonLdTypes.length ? '✓' : '✕', 'Business details (structured data)', s.jsonLdTypes.length ? esc(s.jsonLdTypes.slice(0, 4).join(', ')) : 'None found')
      + fact(r.sitemap.found ? 'ok' : 'no', r.sitemap.found ? '✓' : '✕', 'Sitemap', r.sitemap.found ? (r.sitemap.index ? 'Found (index of sitemaps)' : 'Found · ' + r.sitemap.count + ' pages') : 'Not found')
      + fact(r.llms.found ? 'ok' : 'mid', r.llms.found ? '✓' : '–', 'llms.txt', r.llms.found ? 'Found' : 'Not yet, use the maker tab')
      + fact(s.lang ? 'ok' : 'na', s.lang ? '✓' : '–', 'Language', s.lang ? esc(s.lang) : 'Not set')
      + fact(s.og ? 'ok' : 'na', s.og ? '✓' : '–', 'Social preview', s.og ? 'Yes' : 'No')
      + fact(s.ms < 2500 ? 'ok' : 'mid', '⏱', 'Page answered in', (s.ms / 1000).toFixed(1) + ' seconds')
      + (s.builder ? fact('na', '◆', 'Website made with', esc(s.builder)) : '')
      + (r.finalUrl !== r.url ? fact('na', '↪', 'Your address sends visitors to', esc(r.finalUrl)) : '');
    $('panel-sees').innerHTML = '<div class="aic-sees"><div class="reader"><div class="reader-h"><span class="dot"></span>What a bot reads on ' + esc(r.host) + '<small>no JavaScript</small></div>'
      + '<div class="reader-b"><div class="t">' + (s.title ? esc(s.title) : '<span class="t-no">No page title</span>') + '</div>'
      + '<div class="d">' + (s.description ? esc(s.description) : '<span class="t-no">No description</span>') + '</div>'
      + '<div class="x" id="aic-typed"></div></div></div><div class="facts stagger">' + facts + '</div></div>';
    $('aic-typed').setAttribute('data-text', s.snippet ? s.snippet + (s.snippet.length >= 600 ? '…' : '') : 'Nothing. Without JavaScript this page has no readable text.');
  }
  function typeInto(el, text) {
    clearInterval(typing);
    if (REDUCE) { el.textContent = text; el.classList.add('done'); return; }
    var i = 0; el.textContent = ''; el.classList.remove('done');
    typing = setInterval(function () {
      i = Math.min(text.length, i + 4);
      el.textContent = text.slice(0, i);
      if (i >= text.length) { clearInterval(typing); el.classList.add('done'); }
    }, 18);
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
    $('lm-name').value = (s.title || r.host).split(/\s[|–—-]\s|\s·\s/)[0].trim();
    $('lm-sum').value = s.description || '';
    $('lm-city').value = ''; $('lm-phone').value = ''; $('lm-email').value = '';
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
  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  $('lm-dl').addEventListener('click', function () {
    download(new Blob([$('lm-out').value], { type: 'text/plain;charset=utf-8' }), 'llms.txt');
    toast('llms.txt downloaded. Upload it to the top folder of your website.');
  });
  $('lm-copy').addEventListener('click', function () { copy($('lm-out').value, 'llms.txt copied.'); });

  // ---------- tabs with sliding highlight ----------
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.aic-tabs [role=tab]'));
  var ind = $('aic-ind');
  function moveInd(t) { ind.style.width = t.offsetWidth + 'px'; ind.style.transform = 'translateX(' + t.offsetLeft + 'px)'; }
  function selectTab(id, quiet) {
    tabs.forEach(function (t) {
      var on = t.id === id;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      var p = $(t.getAttribute('aria-controls'));
      if (on && p.hidden) { p.hidden = false; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; }
      else if (!on) p.hidden = true;
      if (on) { moveInd(t); if (!quiet) t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
    });
    var typed = $('aic-typed');
    if (id === 'tab-sees' && typed && !typed.hasAttribute('data-typed')) { typed.setAttribute('data-typed', '1'); typeInto(typed, typed.getAttribute('data-text')); }
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectTab(t.id); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      var n = tabs[(i + d + tabs.length) % tabs.length]; selectTab(n.id); n.focus();
    });
  });
  window.addEventListener('resize', function () { var t = tabs.filter(function (x) { return x.getAttribute('aria-selected') === 'true'; })[0]; if (t) moveInd(t); });

  // ---------- copy / again / score card ----------
  function copy(text, ok, btn) {
    var done = function () {
      if (btn) { var old = btn.textContent; btn.textContent = 'Copied ✓'; setTimeout(function () { btn.textContent = old; }, 1500); }
      if (ok) toast(ok);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      ta.remove();
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copytext],[data-copy]');
    if (!b) return;
    var pre = b.hasAttribute('data-copy') ? $(b.getAttribute('data-copy')) : b.parentNode.querySelector('pre');
    copy(pre.textContent, '', b);
  });
  $('aic-copy').addEventListener('click', function () { if (report) copy(shareLink(report.host), 'Link copied. Paste it anywhere to share your result.'); });
  $('aic-again').addEventListener('click', function () {
    if (!report) return;
    input.value = report.host; scUrl.textContent = report.host;
    window.scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' });
    run(report.host, true);
  });

  $('aic-card').addEventListener('click', function () {
    if (!report) return;
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var draw = function () {
      var c = document.createElement('canvas'); c.width = 1200; c.height = 630;
      var x = c.getContext('2d');
      var BG = dark ? '#0a0b0d' : '#f7f6f3', INK = dark ? '#e8eaed' : '#14161b', MUTED = dark ? '#9aa3af' : '#555c69', TRACK = dark ? '#242a31' : '#e6e2da';
      x.fillStyle = BG; x.fillRect(0, 0, 1200, 630);
      var glow = x.createRadialGradient(1050, 0, 0, 1050, 0, 700);
      glow.addColorStop(0, dark ? 'rgba(255,90,31,0.28)' : 'rgba(249,115,22,0.22)'); glow.addColorStop(1, 'rgba(255,90,31,0)');
      x.fillStyle = glow; x.fillRect(0, 0, 1200, 630);
      var col = RING[report.grade];
      var grad = x.createLinearGradient(100, 150, 480, 520); grad.addColorStop(0, col[0]); grad.addColorStop(1, col[1]);
      var cx = 290, cy = 315, rr = 170;
      x.lineWidth = 32; x.strokeStyle = TRACK; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = grad; x.lineCap = 'round'; x.beginPath();
      x.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(report.score, 1) / 100); x.stroke();
      x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '700 124px "Space Grotesk", sans-serif'; x.fillText(String(report.score), cx, cy - 8);
      x.fillStyle = MUTED; x.font = '400 28px Inter, sans-serif'; x.fillText('out of 100', cx, cy + 72);
      x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      x.fillStyle = '#f2541b'; x.font = '600 24px "Space Grotesk", sans-serif'; x.fillText('AI VISIBILITY CHECK', 540, 140);
      x.fillStyle = INK;
      var host = report.host.replace(/^www\./, ''), size = 54;
      do { x.font = '700 ' + size + 'px "Space Grotesk", sans-serif'; size -= 2; } while (x.measureText(host).width > 610 && size > 26);
      while (x.measureText(host).width > 610 && host.length > 4) host = host.slice(0, -2) + '…';
      x.fillText(host, 540, 215);
      x.fillStyle = report.grade === 'good' ? '#16a34a' : report.grade === 'partial' ? '#d97706' : '#dc2626';
      x.font = '600 40px "Space Grotesk", sans-serif'; x.fillText(GRADE[report.grade], 540, 285);
      x.fillStyle = MUTED; x.font = '400 28px Inter, sans-serif';
      wrap(x, report.verdict, 540, 340, 600, 38);
      x.fillStyle = grad; x.fillRect(540, 465, 600, 3);
      x.fillStyle = INK; x.font = '600 30px "Space Grotesk", sans-serif'; x.fillText('Can ChatGPT read your website?', 540, 520);
      x.fillStyle = '#f2541b'; x.font = '500 28px Inter, sans-serif'; x.fillText('Check free: blackforge.group/ai-check', 540, 565);
      c.toBlob(function (blob) {
        var file = new File([blob], 'ai-score-' + report.host + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
          navigator.share({ files: [file], text: 'My website scored ' + report.score + '/100 on the AI Visibility Check: ' + shareLink(report.host) }).catch(function () {});
        } else {
          download(blob, file.name);
          toast('Score card saved. Post it on WhatsApp Status, Instagram or LinkedIn.');
        }
      }, 'image/png');
    };
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load('700 54px "Space Grotesk"'), document.fonts.load('400 28px Inter')]).then(draw, draw);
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

  // ---------- reveal on scroll ----------
  var rv = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !REDUCE) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  // ---------- open a shared link: ?url=example.com ----------
  var q = new URLSearchParams(location.search).get('url');
  if (q) { input.value = q; scUrl.textContent = q; run(q, false); }
})();
