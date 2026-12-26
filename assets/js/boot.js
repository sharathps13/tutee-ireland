/* Runs in <head> before first paint: flags that JS is available so the CSS can
   hide reveal-on-scroll content until main.js animates it in. Without JS the
   page stays fully visible. External because the CSP forbids inline scripts. */
document.documentElement.className = document.documentElement.className.replace(/\bno-js\b/, 'js');
/* Safety net: if main.js never boots (blocked, failed to load), show everything. */
setTimeout(function () {
  if (!window.TC_READY) document.documentElement.className = document.documentElement.className.replace(/\bjs\b/, 'no-js');
}, 4000);
/* A reload always starts at the top (the hero), even if the address still
   carries a #section from an earlier click. Links from other pages that point
   at a section (e.g. universities.html -> index.html#contact) still work. */
(function () {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var reloaded = nav ? nav.type === 'reload' : (performance.navigation && performance.navigation.type === 1);
  if (reloaded) {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo(0, 0);
    window.addEventListener('load', function () { window.scrollTo(0, 0); });
  }
})();
/* The first paint comes first. As a deferred script, main.js was in a race with it: whenever the
   script won, the page stayed blank until the script had finished. So a page can name it in
   <link rel="preload" as="script" data-run-after-paint>: it downloads just as early, and starts here,
   after the other deferred scripts, as soon as the page is on the screen. */
document.addEventListener('DOMContentLoaded', function () {
  var link = document.querySelector('link[data-run-after-paint]'), started = false;
  if (!link) return;
  function start() {
    if (started) return;
    started = true;
    var s = document.createElement('script');
    s.src = link.href;
    document.body.appendChild(s);
  }
  var types = window.PerformanceObserver && PerformanceObserver.supportedEntryTypes;
  if (document.hidden || !types || types.indexOf('paint') < 0) { start(); return; }   // a tab in the background paints nothing
  new PerformanceObserver(function (list, watch) {
    if (!list.getEntriesByName('first-contentful-paint').length) return;
    watch.disconnect();
    start();
  }).observe({ type: 'paint', buffered: true });
  setTimeout(start, 600);   // never wait longer than this
});
