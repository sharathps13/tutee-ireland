/* Links to another page open in a new tab; links to a part of this page stay in it (owner, 30 Dec 2026).
   One rule for every link, including those other scripts add or change later: it is applied when the page is
   ready and checked again at each click. Phone, email and in-page links are left alone.

   Links within this site use rel="opener": the browser then copies this tab's session storage to the new one,
   so campaign tags and the chat go along. Other websites get rel="noopener".
   Scripts that go to another page call tcOpenPage(address). */
(function () {
  'use strict';
  function key(u) { return u.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/(.)\/$/, '$1').replace(/\/[a-z]+-(?:india|uae)$/, function (m) { return u.protocol === 'file:' ? m : m.slice(-4) === '-uae' ? '/uae' : '/in'; }); }
  function mark(a) {
    var h = a.getAttribute('href'), u;
    if (!h || h.charAt(0) === '#' || a.hasAttribute('download')) return;
    // the shared pages switch between India and the UAE in place
    if (a.hasAttribute('data-set-region') && document.documentElement.hasAttribute('data-region-auto')) return;
    try { u = new URL(h, location.href); } catch (e) { return; }
    if (!/^(https?|file):$/.test(u.protocol)) return;
    var ours = u.protocol === location.protocol && u.host === location.host;
    if (ours && key(u) === key(location)) {
      if (a.rel === 'opener') { a.removeAttribute('target'); a.removeAttribute('rel'); a.removeAttribute('aria-describedby'); }   // its address changed
      return;
    }
    if (a.target !== '_blank') { a.target = '_blank'; a.rel = ours ? 'opener' : 'noopener'; }
    if (!/new tab/i.test(a.textContent + (a.getAttribute('aria-label') || '')) && !a.hasAttribute('aria-describedby')) a.setAttribute('aria-describedby', 'tc-new-tab');
  }
  function ready() {
    var s = document.createElement('span');
    s.id = 'tc-new-tab'; s.hidden = true; s.textContent = 'Opens in a new tab';
    document.body.appendChild(s);
    [].forEach.call(document.querySelectorAll('a[href]'), mark);
  }
  // after the other scripts have settled the addresses (deferred scripts run just before this event)
  if (document.readyState === 'complete') ready(); else document.addEventListener('DOMContentLoaded', ready);
  ['click', 'auxclick'].forEach(function (t) {
    window.addEventListener(t, function (e) { var a = e.target && e.target.closest && e.target.closest('a[href]'); if (a) mark(a); }, true);
  });
  window.tcOpenPage = function (url) {
    if (!window.open(url, '_blank')) location.href = url;   // the browser blocked the tab
  };
})();
