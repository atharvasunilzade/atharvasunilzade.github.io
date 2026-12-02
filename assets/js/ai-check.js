/* BlackForgeX AI Visibility Check: page logic (no dependencies) */
(function () {
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = LOCAL ? '' : 'https://blackforge-ai-check.SUBDOMAIN.workers.dev';
  var PAGE = 'https://blackforge.group/ai-check/';
  var WA_NUM = '918308966290';
  var REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  var report = null, busy = false;

  // Analytics hook: sends only event names and score bands, never the checked address.
  function track(name, params) { try { if (window.gtag) window.gtag('event', name, params || {}); } catch (e) {} }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shareLink(host) { return PAGE + '?url=' + encodeURIComponent(host); }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  // ---------- theme ----------
  var themeBtn = $('theme-toggle');
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#0d0c0b' : '#ffffff';
  }
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
  themeBtn.addEventListener('click', function () {
    var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(t); try { localStorage.setItem('bf-theme', t); } catch (e) {}
    track('theme_switch', { theme: t });
  });

  // ---------- split-flap engine ----------
  var CHARS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-'/:";
  function build(el, len) {
    el.innerHTML = new Array(len + 1).join('<i> </i>');
    el._len = len; el._timers = [];
  }
  function flap(el, text, delay) {
    if (!el._len) build(el, +el.getAttribute('data-len') || text.length);
    el._timers.forEach(clearTimeout); el._timers = [];
    var t = String(text || '').toUpperCase().replace(/[^A-Z0-9 .\-'\/:]/g, ' ');
    if (el.getAttribute('data-align') === 'right') while (t.length < el._len) t = ' ' + t;
    t = (t + new Array(el._len + 1).join(' ')).slice(0, el._len);
    var cells = el.children;
    for (var i = 0; i < el._len; i++) (function (cell, target, i) {
      if (cell.textContent === target) return;
      if (REDUCE) { cell.textContent = target; return; }
      var steps = 3 + Math.floor(Math.random() * 5), n = 0;
      function step() {
        n++;
        cell.textContent = n >= steps ? target : CHARS.charAt(1 + Math.floor(Math.random() * (CHARS.length - 1)));
        cell.classList.remove('f'); void cell.offsetWidth; cell.classList.add('f');
        if (n < steps) el._timers.push(setTimeout(step, 55));
      }
      el._timers.push(setTimeout(step, (delay || 0) + i * 22));
    })(cells[i], t.charAt(i), i);
  }

  // ---------- board rows ----------
  var ROWS = [
    ['OAI-SearchBot', 'ChatGPT Search', 'OpenAI'], ['ChatGPT-User', 'ChatGPT links', 'OpenAI'],
    ['Claude-SearchBot', 'Claude Search', 'Anthropic'], ['Claude-User', 'Claude links', 'Anthropic'],
    ['PerplexityBot', 'Perplexity', 'Perplexity'], ['DuckAssistBot', 'DuckDuckGo AI', 'DuckDuckGo'],
    ['Googlebot', 'Google Search', 'Google'], ['bingbot', 'Bing Copilot', 'Microsoft'],
    ['Google-Extended', 'Gemini', 'Google'], ['meta-externalagent', 'Meta AI', 'Meta'],
  ];
  var rowsEl = $('b-rows');
  rowsEl.innerHTML = ROWS.map(function (r, i) {
    return '<div class="board-row" style="--r:' + i + '"><span class="flaps c-name" data-len="14"></span><span class="flaps c-own" data-len="10"></span>'
      + '<span class="flaps c-rule" data-len="7"></span><span class="flaps c-door" data-len="7"></span><span class="flaps c-res" data-len="10"></span></div>';
  }).join('');
  var rowEls = rowsEl.querySelectorAll('.board-row');
  var board = $('board');
  document.querySelectorAll('.board [data-len]').forEach(function (el) { build(el, +el.getAttribute('data-len')); });
  $('b-score').setAttribute('data-align', 'right');
  ROWS.forEach(function (r, i) {
    flap(rowEls[i].querySelector('.c-name'), r[1], 100 + i * 50);
    flap(rowEls[i].querySelector('.c-own'), r[2], 200 + i * 50);
  });

  function tick() {
    var d = new Date();
    $('b-clock').textContent = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  tick(); setInterval(tick, 15000);

  function botState(b) {
    if (!b) return 'warn';
    if (!b.robotsAllowed) return 'bad';
    if (!b.fetch || b.fetch.ok) return 'ok';
    return b.fetch.uncertain ? 'warn' : 'bad';
  }
  function setCls(el, base, st) { el.className = 'flaps ' + base + (st ? ' ' + st : ''); }

  function boardResult(r) {
    board.classList.remove('busy'); board.classList.add('done');
    flap($('b-site'), r.host.replace(/^www\./, ''), 0);
    flap($('b-score'), String(r.score), 150);
    var byId = {}; r.bots.forEach(function (b) { byId[b.id] = b; });
    ROWS.forEach(function (row, i) {
      var b = byId[row[0]], el = rowEls[i], d = REDUCE ? 0 : 350 + i * 170;
      var st = botState(b);
      var rule = b && b.robotsAllowed ? 'ALLOWED' : 'BLOCKED';
      var door = !b ? '' : b.tokenOnly ? 'N/A' : b.fetch.ok ? 'OPEN' : b.fetch.uncertain ? 'UNKNOWN' : 'SHUT';
      var res = st === 'ok' ? 'CAN READ' : st === 'bad' ? 'BLOCKED' : "CAN'T TELL";
      setTimeout(function () {
        setCls(el.querySelector('.c-rule'), 'c-rule', rule === 'BLOCKED' ? 'bad' : '');
        setCls(el.querySelector('.c-door'), 'c-door', door === 'SHUT' ? 'bad' : door === 'UNKNOWN' ? 'warn' : '');
        setCls(el.querySelector('.c-res'), 'c-res', st);
      }, d);
      flap(el.querySelector('.c-rule'), rule, d);
      flap(el.querySelector('.c-door'), door, d + 60);
      flap(el.querySelector('.c-res'), res, d + 120);
    });
    var real = r.fixes.filter(function (f) { return f.level !== 'info'; }).length;
    flap($('b-tick'), r.sample ? 'SAMPLE REPORT - TRY YOUR SITE' : r.bots.length + ' BOTS CHECKED - ' + (real ? real + ' TO FIX' : 'ALL CLEAR'), 500);
  }

  var LOG = ['OPENING THE WEBSITE', 'READING ROBOTS.TXT', 'VISITING AS GPTBOT', 'VISITING AS CLAUDEBOT', 'VISITING AS PERPLEXITYBOT',
    'VISITING AS GOOGLEBOT', 'VISITING AS BINGBOT', 'VISITING AS META AI', 'VISITING AS CCBOT', 'READING PAGE TEXT', 'LOOKING FOR SITEMAP', 'LOOKING FOR LLMS.TXT', 'ADDING UP THE SCORE'];
  var logTimer = null;
  function boardBusy(host) {
    board.classList.remove('done'); board.classList.add('busy');
    flap($('b-site'), host.replace(/^https?:\/\//i, '').replace(/^www\./, '').split('/')[0], 0);
    flap($('b-score'), '', 0);
    rowEls.forEach(function (el, i) {
      setCls(el.querySelector('.c-rule'), 'c-rule'); setCls(el.querySelector('.c-door'), 'c-door'); setCls(el.querySelector('.c-res'), 'c-res');
      flap(el.querySelector('.c-rule'), '', i * 40);
      flap(el.querySelector('.c-door'), '', i * 40);
      flap(el.querySelector('.c-res'), 'CHECKING', 200 + i * 60);
    });
    var li = 0; flap($('b-tick'), LOG[0], 0);
    clearInterval(logTimer);
    logTimer = setInterval(function () { li = Math.min(li + 1, LOG.length - 1); flap($('b-tick'), LOG[li], 0); }, 1100);
  }

  // ---------- form ----------
  var form = $('aic-form'), input = $('aic-url'), row = $('aic-row'), err = $('aic-err'), go = $('aic-go');
  function showError(msg) {
    err.textContent = msg || '';
    row.classList.remove('bad');
    if (msg) { void row.offsetWidth; row.classList.add('bad'); input.focus(); }
  }
  input.addEventListener('input', function () { if (err.textContent) showError(''); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.trim();
    if (!v) return showError('Type your website address, for example yourshop.com');
    if (!/\./.test(v) || /\s/.test(v)) return showError("That doesn't look like a website address. Try yourshop.com");
    run(v, false);
  });
  document.querySelectorAll('[data-try]').forEach(function (b) {
    b.addEventListener('click', function () { input.value = b.getAttribute('data-try'); run(input.value, false); });
  });

  function run(value, fresh) {
    if (busy) return;
    busy = true; showError('');
    go.disabled = true; go.textContent = 'Checking…';
    boardBusy(value);
    var top = board.getBoundingClientRect().top;
    if (top > innerHeight * .55 || top < 0) board.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'center' });
    track('check_start');
    var t0 = Date.now();
    fetch(API + '/check?url=' + encodeURIComponent(value) + (fresh ? '&fresh=1' : '')).then(function (res) {
      return res.json().catch(function () { return { error: 'The checker sent back something unexpected. Please try again.' }; });
    }).then(function (data) {
      // let the board run a moment even on a fast answer, so the result reads as checked
      setTimeout(function () { finish(data); }, Math.max(0, 2200 - (Date.now() - t0)));
    }).catch(function () { finish({ error: "We couldn't reach the checker. Check your internet connection and try again." }); });
  }
  function finish(data) {
    busy = false; clearInterval(logTimer);
    go.disabled = false; go.textContent = 'Check my website';
    if (!data || data.error) {
      board.classList.remove('busy');
      flap($('b-tick'), 'CHECK STOPPED', 0);
      rowEls.forEach(function (el) { flap(el.querySelector('.c-res'), '', 0); });
      track('check_error');
      return showError((data && data.error) || 'Something went wrong. Please try again.');
    }
    show(data);
    track('check_done', { score_band: data.score >= 85 ? 'good' : data.score >= 60 ? 'partial' : 'poor' });
    try { history.replaceState(null, '', location.pathname + '?url=' + encodeURIComponent(data.host)); } catch (e) {}
  }

  // ---------- report ----------
  var LVL = { high: ['lvl-high', 'Fix first'], medium: ['lvl-medium', 'Worth fixing'], low: ['lvl-low', 'Nice to have'], info: ['lvl-info', 'Good to know'] };
  var GRADE = { good: 'AI-ready', partial: 'Partly visible', poor: 'Mostly invisible' };

  function show(r) {
    report = r;
    boardResult(r);
    var sc = $('v-score'); sc.className = 'score ' + r.grade;
    countUp(sc, r.score);
    $('v-title').textContent = r.verdict;
    $('v-sub').innerHTML = r.sample ? '<span class="sample">Sample</span>' + esc(r.host) + ' is an example. Type your own address above.'
      : esc(r.host) + ' · ' + esc(GRADE[r.grade]) + ' · checked ' + esc(new Date(r.checkedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }));
    document.querySelector('.share').style.display = r.sample ? 'none' : '';
    points(r);
    var link = shareLink(r.host);
    $('aic-share-wa').href = 'https://wa.me/?text=' + encodeURIComponent('My website ' + r.host + ' scored ' + r.score + '/100 on the AI Visibility Check. Can ChatGPT read yours? Check free: ' + link);
    var important = r.fixes.filter(function (f) { return f.level === 'high' || f.level === 'medium'; });
    $('cta-wa').href = 'https://wa.me/' + WA_NUM + '?text=' + encodeURIComponent(r.sample ? 'Hi BlackForgeX, I would like help making my website readable to AI tools.'
      : 'Hi BlackForgeX, I checked ' + r.host + ' on your AI Visibility Check and got ' + r.score + '/100.'
        + (important.length ? ' Main problems: ' + important.slice(0, 3).map(function (f) { return f.title; }).join('; ') + '.' : '') + ' Can you help? Report: ' + link);
    var good = !r.sample && r.grade === 'good';
    $('cta-h').textContent = good ? 'Readable. Now be the one AI recommends.' : 'Want us to fix it for you?';
    $('cta-p').textContent = good ? 'Better pages, local details and reviews make AI tools pick your business. BlackForgeX can help with all three.'
      : 'BlackForgeX makes websites readable to ChatGPT, Gemini and Google, usually in a day or two. Send us your report on WhatsApp.';
    $('cta-wa').textContent = r.sample ? 'Chat on WhatsApp' : good ? 'Talk to BlackForgeX' : 'Send my report on WhatsApp';

    renderFixes(r); renderSees(r); renderBots(r); fillMaker(r);
    $('badge').classList.toggle('show', !r.sample && r.score >= 85 && !r.limited);
    $('badge-code').textContent = '<a href="' + link + '" title="Checked by BlackForgeX AI Visibility Check"><img src="https://blackforge.group/assets/ai-ready-badge.svg" alt="AI-ready website" width="180" height="54"></a>';
  }

  function countUp(el, to) {
    var small = '<small>/100</small>';
    if (REDUCE) { el.innerHTML = to + small; return; }
    var t0 = performance.now();
    (function f(t) {
      var k = Math.min(1, (t - t0) / 1100);
      el.innerHTML = Math.round(to * (1 - Math.pow(1 - k, 3))) + small;
      if (k < 1) requestAnimationFrame(f);
    })(t0);
  }

  function points(r) {
    var p = r.parts, g = [
      ['Bots let in', (p.robots || 0) + (p.reach || 0), 50, 'var(--ember)'],
      ['Readable', (p.text || 0) + (p.index || 0) + (p.meta || 0), 35, 'var(--text)'],
      ['Extras', (p.sitemap || 0) + (p.schema || 0) + (p.llms || 0), 15, '#ffb020'],
    ];
    if (r.limited) { g[0][1] = r.score; g[1][1] = 0; g[2][1] = 0; }
    var miss = Math.max(0, 100 - g.reduce(function (a, x) { return a + x[1]; }, 0));
    $('points').innerHTML = g.map(function (x) { return '<i data-w="' + x[1] + '" style="background:' + x[3] + '"></i>'; }).join('');
    $('points-key').innerHTML = g.map(function (x) { return '<span><em style="background:' + x[3] + '"></em>' + x[0] + ' <b>' + x[1] + '/' + x[2] + '</b></span>'; }).join('')
      + (miss ? '<span class="miss"><em style="background:var(--bg-2);outline:1px solid var(--border)"></em>Missed <b>' + miss + '</b></span>' : '');
    $('points').querySelectorAll('i').forEach(function (i) { i.style.width = '0'; });
    setTimeout(function () { $('points').querySelectorAll('i').forEach(function (i) { i.style.width = i.getAttribute('data-w') + '%'; }); }, 60);
  }

  function codebox(text) { return '<div class="codebox"><pre>' + esc(text) + '</pre><button type="button" data-copytext>Copy</button></div>'; }
  function renderFixes(r) {
    var real = r.fixes.filter(function (f) { return f.level !== 'info'; });
    var high = r.fixes.filter(function (f) { return f.level === 'high'; }).length;
    $('fix-sum').textContent = real.length ? real.length + ' to look at' + (high ? ', ' + high + ' important' : '') : 'nothing to fix';
    var html = real.length ? '' : '<div class="allgood">Nothing to fix. AI tools and search engines can find and read this page.</div>';
    var opened = false;
    r.fixes.forEach(function (f) {
      var l = LVL[f.level] || LVL.low;
      var open = !opened && f.level === 'high'; if (open) opened = true;
      var how = '';
      if (f.how) {
        var lines = f.how.split('\n'), first = lines.shift();
        how = '<div class="how"><b>How to fix: </b>' + esc(first) + (lines.length ? codebox(lines.join('\n').replace(/^\n+/, '')) : '') + '</div>';
      }
      html += '<details class="fix"' + (open ? ' open' : '') + '><summary><span class="lvl ' + l[0] + '">' + l[1] + '</span><h3>' + esc(f.title) + '</h3><span class="chev" aria-hidden="true">⌄</span></summary>'
        + '<div class="body"><p>' + esc(f.detail) + '</p>' + how + '</div></details>';
    });
    $('fixes').innerHTML = html;
  }

  var typing = null;
  function renderSees(r) {
    var s = r.site;
    clearInterval(typing);
    if (r.limited) {
      $('sees').innerHTML = '<div class="reader"><div class="reader-b"><p class="t">We couldn\'t open this page</p><p class="d">The website turned our visit away ('
        + esc(s.blockedForBrowser) + '), so we can\'t show what AI tools would read. Many AI tools will hit the same wall.</p></div></div>';
      return;
    }
    function row(k, v, c) { return '<dt>' + k + '</dt><dd class="' + (c || '') + '">' + v + '</dd>'; }
    var dl = row('Readable words', s.words + ' words', s.words >= 150 ? 'y' : s.words >= 60 ? 'm' : 'n')
      + row('Listed in search', s.noindex ? 'No, says noindex' : 'Yes', s.noindex ? 'n' : 'y')
      + row('Business details', s.jsonLdTypes.length ? esc(s.jsonLdTypes.slice(0, 3).join(', ')) : 'Missing', s.jsonLdTypes.length ? 'y' : 'n')
      + row('Sitemap', r.sitemap.found ? (r.sitemap.index ? 'Found' : r.sitemap.count + ' pages') : 'Missing', r.sitemap.found ? 'y' : 'n')
      + row('llms.txt', r.llms.found ? 'Found' : 'Missing', r.llms.found ? 'y' : 'm')
      + row('Answered in', (s.ms / 1000).toFixed(1) + ' s', s.ms < 2500 ? 'y' : 'm')
      + (s.builder ? row('Made with', esc(s.builder)) : '');
    $('sees').innerHTML = '<div class="reader"><div class="reader-h"><b>' + esc(r.host) + '</b><span>as GPTBot sees it</span></div><div class="reader-b">'
      + '<div class="t">' + (s.title ? esc(s.title) : '<span style="color:var(--bad)">No page title</span>') + '</div>'
      + '<div class="d">' + (s.description ? esc(s.description) : '<span style="color:var(--bad)">No description</span>') + '</div>'
      + '<div class="x" id="typed"></div></div></div><dl class="facts">' + dl + '</dl>';
    var text = s.snippet ? s.snippet + (s.snippet.length >= 600 ? '…' : '') : 'Nothing. Without JavaScript this page has no readable text.';
    var el = $('typed');
    if (REDUCE) { el.textContent = text; el.classList.add('done'); return; }
    var i = 0;
    typing = setInterval(function () { i = Math.min(text.length, i + 3); el.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(typing); el.classList.add('done'); } }, 16);
  }

  function renderBots(r) {
    var groups = [['answer', 'AI answer tools', 'read your site when people ask a question'], ['search', 'Search engines', 'feed Google AI Overviews, Gemini and Copilot'],
      ['training', 'AI training bots', 'blocking these is your choice']];
    var okAll = r.bots.filter(function (b) { return botState(b) === 'ok'; }).length;
    $('bots-sum').textContent = okAll + ' of ' + r.bots.length + ' can read this site';
    var html = '';
    groups.forEach(function (g) {
      html += '<tr class="grp"><td colspan="4">' + g[1] + '<small>' + g[2] + '</small></td></tr>';
      r.bots.filter(function (b) { return b.kind === g[0]; }).forEach(function (b) {
        var rule = b.robotsAllowed ? '<span class="st y">Allowed</span>' : '<span class="st n">Blocked</span><small>' + esc(b.robotsRule || '') + '</small>';
        var door = b.tokenOnly ? '<span class="st z">Rules only</span>' : b.fetch.ok ? '<span class="st y">Open</span>'
          : b.fetch.uncertain ? '<span class="st m">Can\'t tell</span><small>Sites often block fake ' + esc(b.company) + ' visits only</small>'
          : '<span class="st n">Shut</span><small>' + esc(b.fetch.reason) + '</small>';
        html += '<tr><td><b>' + esc(b.name) + '</b><small>' + esc(b.id) + '</small></td><td class="c-co">' + esc(b.company) + '</td><td>' + rule + '</td><td>' + door + '</td></tr>';
      });
    });
    $('bots-body').innerHTML = html;
  }

  // ---------- llms.txt maker ----------
  function pageName(u) {
    try {
      var p = new URL(u).pathname.replace(/\/$/, '').split('/').pop().replace(/\.(html?|php|aspx?)$/i, '').replace(/[-_]+/g, ' ');
      return p ? p.charAt(0).toUpperCase() + p.slice(1) : 'Home';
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
    if (report) { try { info.push('- Website: ' + new URL(report.finalUrl).origin); } catch (e) {} }
    if (v('lm-phone')) info.push('- Phone / WhatsApp: ' + v('lm-phone'));
    if (v('lm-email')) info.push('- Email: ' + v('lm-email'));
    if (v('lm-city')) info.push('- Location: ' + v('lm-city'));
    if (info.length) out += info.join('\n') + '\n\n';
    var pages = v('lm-pages').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    if (pages.length) out += '## Pages\n\n' + pages.map(function (l) { var p = l.split('|'); return '- [' + p[0].trim() + '](' + (p[1] || p[0]).trim() + ')'; }).join('\n') + '\n';
    $('lm-out').value = out;
  }
  ['lm-name', 'lm-sum', 'lm-city', 'lm-phone', 'lm-email', 'lm-pages'].forEach(function (id) { $(id).addEventListener('input', buildLlms); });
  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  $('lm-dl').addEventListener('click', function () {
    download(new Blob([$('lm-out').value], { type: 'text/plain;charset=utf-8' }), 'llms.txt');
    toast('llms.txt downloaded. Upload it to the top folder of your website.'); track('llms_download');
  });
  $('lm-copy').addEventListener('click', function () { copy($('lm-out').value, 'llms.txt copied.'); });

  // ---------- copy / share / again / score card ----------
  function copy(text, ok, btn) {
    var done = function () {
      if (btn) { var old = btn.textContent; btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = old; }, 1500); }
      if (ok) toast(ok);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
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
  $('aic-share-wa').addEventListener('click', function () { track('share_whatsapp'); });
  $('cta-wa').addEventListener('click', function () { track('cta_whatsapp', { sample: report && report.sample ? 'yes' : 'no' }); });
  $('aic-copy').addEventListener('click', function () { if (report) { copy(shareLink(report.host), 'Link copied. Paste it anywhere to share your result.'); track('copy_link'); } });
  $('aic-again').addEventListener('click', function () {
    if (!report || report.sample) return;
    input.value = report.host; window.scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' }); run(report.host, true);
  });

  $('aic-card').addEventListener('click', function () {
    if (!report) return;
    track('score_card');
    var draw = function () {
      var c = document.createElement('canvas'); c.width = 1200; c.height = 630;
      var x = c.getContext('2d');
      x.fillStyle = '#121110'; x.fillRect(0, 0, 1200, 630);
      var s = String(report.score); while (s.length < 3) s = ' ' + s;
      var tw = 150, th = 210, gap = 14, sx = 80, sy = 130;
      for (var i = 0; i < 3; i++) {
        var tx = sx + i * (tw + gap);
        var g = x.createLinearGradient(0, sy, 0, sy + th); g.addColorStop(0, '#2a2825'); g.addColorStop(1, '#1f1d1b');
        x.fillStyle = g; x.fillRect(tx, sy, tw, th);
        x.fillStyle = '#050505'; x.fillRect(tx, sy + th / 2 - 2, tw, 4);
        x.fillStyle = '#ffb020'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = '600 150px "Space Grotesk", sans-serif'; x.fillText(s.charAt(i), tx + tw / 2, sy + th / 2 + 6);
      }
      x.fillStyle = '#a19a8e'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      x.font = '500 26px Inter, sans-serif'; x.fillText('AI visibility score, out of 100', sx, sy + th + 46);
      var col = report.grade === 'good' ? '#46d68a' : report.grade === 'partial' ? '#ffc53d' : '#ff5a3c';
      x.fillStyle = '#f4ecdc';
      var host = report.host.replace(/^www\./, ''), size = 50;
      do { x.font = '700 ' + size + 'px "Space Grotesk", sans-serif'; size -= 2; } while (x.measureText(host).width > 520 && size > 24);
      while (x.measureText(host).width > 520 && host.length > 4) host = host.slice(0, -2) + '…';
      x.fillText(host, 610, 190);
      x.fillStyle = col; x.font = '700 40px "Space Grotesk", sans-serif'; x.fillText(GRADE[report.grade].toUpperCase(), 610, 250);
      x.fillStyle = '#c9c1b3'; x.font = '400 26px Inter, sans-serif'; wrap(x, report.verdict, 610, 300, 520, 36);
      x.fillStyle = '#e8501a'; x.fillRect(0, 550, 1200, 80);
      x.fillStyle = '#fff'; x.font = '600 28px "Space Grotesk", sans-serif'; x.fillText('Can ChatGPT read your website?  Check free: blackforge.group/ai-check', 80, 600);
      c.toBlob(function (blob) {
        var file = new File([blob], 'ai-score-' + report.host + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
          navigator.share({ files: [file], text: 'My website scored ' + report.score + '/100 on the AI Visibility Check: ' + shareLink(report.host) }).catch(function () {});
        } else { download(blob, file.name); toast('Score card saved. Post it on WhatsApp Status, Instagram or LinkedIn.'); }
      }, 'image/png');
    };
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 50px "Space Grotesk"'), document.fonts.load('400 26px Inter')]).then(draw, draw);
    else draw();
  });
  function wrap(x, text, left, top, width, lh) {
    var words = text.split(' '), line = '', y = top;
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (x.measureText(t).width > width && line) { x.fillText(line, left, y); line = w; y += lh; } else line = t; });
    if (line) x.fillText(line, left, y);
  }

  // ---------- sample report the page opens with (clearly marked) ----------
  function sample() {
    var B = [['OAI-SearchBot', 'ChatGPT Search', 'OpenAI', 'answer'], ['ChatGPT-User', 'ChatGPT (opening a link)', 'OpenAI', 'answer'],
      ['Claude-SearchBot', 'Claude Search', 'Anthropic', 'answer'], ['Claude-User', 'Claude (opening a link)', 'Anthropic', 'answer'],
      ['PerplexityBot', 'Perplexity', 'Perplexity', 'answer', 0, 1], ['Perplexity-User', 'Perplexity (opening a link)', 'Perplexity', 'answer', 0, 1],
      ['DuckAssistBot', 'DuckDuckGo AI answers', 'DuckDuckGo', 'answer'], ['Googlebot', 'Google Search + AI Overviews', 'Google', 'search'],
      ['bingbot', 'Bing + Microsoft Copilot', 'Microsoft', 'search'], ['GPTBot', 'GPTBot (OpenAI training)', 'OpenAI', 'training', 0, 1],
      ['ClaudeBot', 'ClaudeBot (Anthropic training)', 'Anthropic', 'training'], ['Google-Extended', 'Gemini training', 'Google', 'training', 1],
      ['Applebot-Extended', 'Apple Intelligence training', 'Apple', 'training', 1], ['meta-externalagent', 'Meta AI', 'Meta', 'training'],
      ['Amazonbot', 'Amazon (Alexa)', 'Amazon', 'training'], ['CCBot', 'Common Crawl (used by many AI models)', 'Common Crawl', 'training', 0, 1],
      ['Bytespider', 'ByteDance (Doubao)', 'ByteDance', 'training', 0, 0, 1]];
    var bots = B.map(function (b) {
      return { id: b[0], name: b[1], company: b[2], kind: b[3], tokenOnly: !!b[4], robotsAllowed: !b[5], robotsRule: b[5] ? 'Disallow: /' : null,
        fetch: b[4] ? null : b[6] ? { status: 403, ok: false, reason: 'Turned away (error 403)' } : { status: 200, ok: true, reason: null } };
    });
    return { sample: true, host: 'yourshop.example', url: 'https://yourshop.example/', finalUrl: 'https://yourshop.example/', checkedAt: new Date().toISOString(),
      score: 74, grade: 'partial', verdict: 'AI tools can read part of this website, but some things hold it back.',
      parts: { robots: 23, reach: 19, text: 12, index: 10, meta: 5, sitemap: 5, schema: 0, llms: 0 }, bots: bots,
      robots: { found: true }, llms: { found: false },
      sitemap: { found: true, count: 4, sample: ['https://yourshop.example/', 'https://yourshop.example/paints', 'https://yourshop.example/plumbing', 'https://yourshop.example/contact'] },
      site: { title: 'Your Shop | Hardware, paints and plumbing', description: 'Hardware, paints and plumbing supplies, delivered across the city.', words: 96, noindex: false,
        jsonLdTypes: [], ms: 1400, builder: 'WordPress',
        snippet: 'Your Shop Home Paints Plumbing Tools Contact Hardware, paints and plumbing since 1998. Visit our store near the bus stand. Open Monday to Saturday, 9am to 8pm. Free delivery on orders above Rs 2,000. Call or WhatsApp us for a quote.' },
      fixes: [
        { level: 'high', title: '2 AI answer tools are told to stay out', detail: 'robots.txt keeps out Perplexity and Perplexity (opening a link). When someone asks Perplexity about shops like this one, it cannot read or quote the site.',
          how: 'Add these lines to robots.txt, or remove the Disallow lines for them:\nUser-agent: PerplexityBot\nAllow: /\n\nUser-agent: Perplexity-User\nAllow: /' },
        { level: 'medium', title: 'Very little text for AI to read', detail: 'The page has only 96 words of readable text. AI tools need plain sentences about what you sell, where, and for whom.',
          how: 'Add a few short paragraphs: what you sell, the areas you deliver to, your phone number, and common questions.' },
        { level: 'medium', title: 'Your server probably turns away 1 bot that robots.txt allows', detail: 'Turned away (error 403): ByteDance (Doubao). A firewall or security plugin blocks it at the door.',
          how: 'If you want it in, allow it in your firewall or security plugin settings.' },
        { level: 'low', title: 'Business details are not in a machine-readable form', detail: 'Structured data tells AI and Google your exact name, phone, address and hours, so answers about you are correct.',
          how: 'Add a LocalBusiness JSON-LD block to the home page.' },
        { level: 'info', title: 'This site blocks 2 AI training bots', detail: 'GPTBot and Common Crawl may not use these pages to train AI models. That is a business choice, not a mistake.', how: '' },
        { level: 'low', title: 'No llms.txt file', detail: 'A short summary of the business written for AI tools. New, free and quick to add.', how: 'Use the maker below, then upload the file to the top folder of the website.' },
      ] };
  }

  // ---------- start ----------
  var q = new URLSearchParams(location.search).get('url');
  if (q) { input.value = q; setTimeout(function () { run(q, false); }, 400); }
  else setTimeout(function () { show(sample()); }, REDUCE ? 0 : 600);
})();
