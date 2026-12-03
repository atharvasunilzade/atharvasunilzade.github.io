/* Google Analytics 4 for blackforge.group.
   Privacy: the page address is sent WITHOUT its "?..." part, so a website someone types into the
   AI check (?url=...) never reaches Google. No advertising features, no cross-site signals. */
(function () {
  var ID = 'G-Q5D5BE61T0';
  if (!/^G-[A-Z0-9]{6,}$/.test(ID) || ID === 'G-XXXXXXXXXX') return;
  if (location.hostname !== 'blackforge.group' && location.hostname !== 'www.blackforge.group') return; // no local/test visits
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', ID, {
    page_location: location.origin + location.pathname,
    page_referrer: document.referrer ? document.referrer.split('?')[0] : undefined,
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.appendChild(s);
})();
