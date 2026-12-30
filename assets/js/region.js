/* ==========================================================================
   Tutee Connect — Ireland: which region a page speaks to.
   "in" is the India page (/in), which is also what the rest of the world sees.
   "ae" is the UAE page (/uae). _redirects sends visitors from / to one of the
   two by country; nobody is redirected away from /in or /uae.

   Runs in <head>, before first paint, on every page:
   - ireland-india.html and ireland-uae.html (made from index.html) carry their region in <html data-region>.
   - universities.html and 404.html are shared (<html data-region-auto>): the
     region is the one named in the link that opened them (?region=in|ae, added
     to the home page's directory links by main.js), else the home page this
     browser saw last, else the visitor's own choice (the cookie below), else
     the UAE for a Dubai time zone, else India. It picks the office and phone
     number in the footer (see [data-region-only] in tc-footer.css) and which
     home page the links go to.
   - The "See our UAE page" / "See our India page" links remember the choice in
     a cookie, tc_uae or tc_india, which _redirects reads before the country.
     Opening /uae directly (an ad link) sets no cookie, so it does not change
     what "/" shows; it is only remembered as the page seen last.
   ========================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;
  var auto = root.hasAttribute('data-region-auto');
  var DAYS_180 = 180 * 24 * 60 * 60;

  function chosen() {
    var m = /(?:^|;\s*)tc_(india|uae)=1/.exec(document.cookie || '');
    return m ? (m[1] === 'uae' ? 'ae' : 'in') : '';
  }
  // ?region= in this page's address, and the home page this browser saw last
  function asked() {
    var m = /[?&]region=(in|ae)(?:&|$)/.exec(location.search);
    return m ? m[1] : '';
  }
  var SEEN = 'tc_ie_region';
  function seen(region) {
    try {
      if (region) localStorage.setItem(SEEN, region);
      var v = localStorage.getItem(SEEN);
      return v === 'ae' || v === 'in' ? v : '';
    } catch (e) { return ''; }   // storage off
  }
  function byTimeZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Dubai' ? 'ae' : 'in'; } catch (e) { return 'in'; }
  }
  function remember(region) {
    var end = '; path=/; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
    document.cookie = (region === 'ae' ? 'tc_uae' : 'tc_india') + '=1; max-age=' + DAYS_180 + end;
    document.cookie = (region === 'ae' ? 'tc_india' : 'tc_uae') + '=; max-age=0' + end;
  }

  // Netlify serves /universities, /in and /uae without ".html". A page opened as a file, or through a basic local
  // server, has no such addresses, so there (and only there) links go to the files themselves.
  var FILES = { '/': './index.html', './': './index.html', '/in': './ireland-india.html', '/uae': './ireland-uae.html', '/universities': './universities.html' };
  var onDisk = !/^https?:$/.test(location.protocol) ||
    /^(localhost|\[::1\]|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);
  function path(p) { return onDisk && FILES[p] ? FILES[p] : p; }
  function localLinks() {
    [].slice.call(document.querySelectorAll('a[href^="/"], a[href="./"], a[href^="./#"]')).forEach(function (a) {
      var m = /^([^#]*)(#.*)?$/.exec(a.getAttribute('href'));
      if (FILES[m[1]]) a.setAttribute('href', FILES[m[1]] + (m[2] || ''));
    });
  }

  function get() { return root.getAttribute('data-region') === 'ae' ? 'ae' : 'in'; }
  function home() { return path(get() === 'ae' ? '/uae' : '/in'); }

  // Shared pages: links to the home page go to the visitor's own one.
  function pointLinks() {
    [].slice.call(document.querySelectorAll('a[href^="/"]:not([data-set-region]), a[href^="./"]:not([data-set-region])')).forEach(function (a) {
      var m = /^(?:\/(?:in|uae)?|\.\/(?:index|ireland-india|ireland-uae)\.html)(#.*)?$/.exec(a.getAttribute('href'));
      if (m) a.setAttribute('href', home() + (m[1] || ''));
    });
    // and the WhatsApp button to the visitor's own office (the footer has a row for each)
    [].slice.call(document.querySelectorAll('a[href^="https://wa.me/"]')).forEach(function (a) {
      if (a.closest('[data-region-only]')) return;
      a.setAttribute('href', a.getAttribute('href').replace(/wa\.me\/\d+/, 'wa.me/' + (get() === 'ae' ? '971502088099' : '917358364959')));
    });
  }

  if (auto) {
    if (asked()) seen(asked());
    root.setAttribute('data-region', asked() || seen() || chosen() || byTimeZone());
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pointLinks);
    else pointLinks();
  } else seen(get());
  if (onDisk) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', localLinks);
    else localLinks();
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-set-region]');
    if (!a) return;
    var region = a.getAttribute('data-set-region') === 'ae' ? 'ae' : 'in';
    remember(region);
    if (!auto) return;            // a home page: the link itself opens the other one
    e.preventDefault();           // a shared page: change it in place
    root.setAttribute('data-region', region);
    seen(region);
    // the address must not bring the old one back on a reload
    if (asked()) try { history.replaceState(history.state, '', location.href.replace(/([?&]region=)(in|ae)/, '$1' + region)); } catch (err) { /* opened as a file */ }
    pointLinks();
    var back = document.querySelector('.tcf-region [data-set-region="' + (region === 'ae' ? 'in' : 'ae') + '"]');
    if (back) back.focus();       // the link just used is hidden now
  });

  window.tcRegion = { get: get, home: home, path: path };
})();
