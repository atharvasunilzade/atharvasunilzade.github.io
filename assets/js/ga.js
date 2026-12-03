/* Google Analytics 4 for blackforge.group.
   Privacy: the page address is sent WITHOUT its "?..." part, so a website someone types into the
   AI check (?url=...) never reaches Google. No advertising features, no cross-site signals. */
(function () {
  var ID = 'G-Q5D5BE61T0';
  if (!/^G-[A-Z0-9]{6,}$/.test(ID) || ID === 'G-XXXXXXXXXX') return;
  if (location.hostname !== 'blackforge.group' && location.hostname !== 'www.blackforge.group') return; // no local/test visits
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  var clean = {
    page_location: location.origin + location.pathname,
    page_referrer: document.referrer ? document.referrer.split('?')[0] : ''
  };
  window.gtag('js', new Date());
  // 'set' makes the clean address stick to EVERY event, including ones sent after the AI check
  // writes ?url=... into the address bar. (The stream's "history change" page views are switched
  // off in GA admin too, because those would read the address bar again.)
  window.gtag('set', clean);
  window.gtag('set', { allow_google_signals: false, allow_ad_personalization_signals: false });
  // The automatic page view is off: we send it ourselves, with the clean address.
  window.gtag('config', ID, { page_location: clean.page_location, page_referrer: clean.page_referrer, send_page_view: false });
  window.gtag('event', 'page_view', { page_location: clean.page_location, page_referrer: clean.page_referrer, page_title: document.title });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.appendChild(s);
})();
