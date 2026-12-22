/**
 * Writes the UAE page, ae.html (served at /ae), from the India page, index.html.
 *
 *   node scripts/build-regions.mjs            write ae.html
 *   node scripts/build-regions.mjs --check    only say whether ae.html is up to date (exit code 1 if not)
 *
 * index.html stays the one page to edit. Everything the UAE page says
 * differently is in the list below: find -> replace. Each "find" must appear
 * exactly as many times as stated, so if the India wording changes this script
 * stops and names the line to update, and the two pages cannot drift apart.
 *
 * Run it after any edit to index.html, and after scripts/build-static.mjs.
 * Zero dependencies; Node 18+.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const SITE = 'https://irelandtutee.netlify.app';

const EMBASSY = 'Embassy of Ireland in Abu Dhabi';   // plain text: the owner wants no links to other websites
const VISA_Q = 'Can I apply for an Irish study visa from Dubai or the UAE?';
const visaAnswer = (embassy) => `Yes, if you live in the UAE. The ${embassy} says applicants in the UAE submit their visa application to VFS in Abu Dhabi or Dubai, and VFS sends it on to the Embassy of Ireland, Abu Dhabi (checked October 2026). The documents you need depend on your situation, so your counsellor will confirm them. You can also plan your application with us at our Dubai office in Meydan Grandstand.`;
const TITLE = "Study in Ireland from the UAE: Master's &amp; Stamp 1G | Tutee Connect";
const DESCRIPTION = "Master's or Bachelor's in Ireland from the UAE: intakes, IELTS, Stamp 2 visa steps and Stamp 1G stay-back. Free counselling with our Dubai office.";

let page = read('index.html');
if (page.includes('\r\n')) page = page.replace(/\r\n/g, '\n');

/** Replace a text that must occur exactly n times. */
function swap(find, put, n = 1) {
  const found = page.split(find).length - 1;
  if (found !== n) throw new Error(`index.html: expected ${n} of this text, found ${found}. Update scripts/build-regions.mjs.\n  ${find.slice(0, 200)}`);
  page = page.split(find).join(put);
}
/** The whole attribute or element text between two fixed ends, wherever its middle has been edited. */
function between(start, end, put, n = 1) {
  const parts = page.split(start);
  if (parts.length - 1 !== n) throw new Error(`index.html: expected ${n} of this text, found ${parts.length - 1}. Update scripts/build-regions.mjs.\n  ${start.slice(0, 200)}`);
  page = parts[0] + parts.slice(1).map((p) => {
    const e = p.indexOf(end);
    if (e < 0) throw new Error('index.html: no end for ' + start);
    return start + put + p.slice(e);
  }).join('');
}

/* ---------------------------------------------------------------- the page */
swap('<!DOCTYPE html>\n', '<!DOCTYPE html>\n<!-- Generated from index.html by scripts/build-regions.mjs: edit index.html or that script, not this file. -->\n');
swap('<html lang="en" class="no-js" data-region="in">', '<html lang="en" class="no-js" data-region="ae">');
between('<title>', '</title>', TITLE);
between('<meta property="og:title" content="', '">', TITLE);
between('<meta name="twitter:title" content="', '">', TITLE);
between('<meta name="description" content="', '">', DESCRIPTION);
between('<meta property="og:description" content="', '">', DESCRIPTION);
between('<meta name="twitter:description" content="', '">', DESCRIPTION);
swap(`<link rel="canonical" href="${SITE}/">`, `<link rel="canonical" href="${SITE}/ae">`);
swap(`<meta property="og:url" content="${SITE}/">`, `<meta property="og:url" content="${SITE}/ae">`);
swap(`"@id": "${SITE}/#faq"`, `"@id": "${SITE}/ae#faq"`);

/* ---------------------------------------------------------------- links to the home page */
swap('href="/#contact"', 'href="/ae#contact"', 2);                 // the shortlist button and the contact bar
swap('class="header__logo" href="/"', 'class="header__logo" href="/ae"');
swap('<a class="on" href="./"', '<a class="on" href="/ae"');
swap('<p class="drawer__region"><img src="./assets/img/flags/ae.svg" alt="" width="22" height="22" loading="lazy">In the UAE? <a href="/ae" data-set-region="ae">See our UAE page</a></p>',
  '<p class="drawer__region">Not in the UAE? <a href="/" data-set-region="in">See our India page</a></p>');

/* ---------------------------------------------------------------- hero */
swap('India desk · Free 1-on-1 consultation', 'Dubai desk · Free 1-on-1 consultation');
swap('Compare Irish universities, map education loans and scholarships, and plan your Stamp 2 visa and post-study pathway with our team in Chennai.',
  'Compare Irish universities, map education loans and scholarships, and plan your Stamp 2 visa and post-study pathway from the UAE with our team in Dubai.');
swap('<strong>Chennai</strong><span>our licensed India office</span>', '<strong>Dubai</strong><span>our licensed UAE office</span>');

/* ---------------------------------------------------------------- how it works */
swap('Our Chennai team works through every step with you.', 'Our Dubai team works through every step with you.');
swap('with a counsellor from our Chennai office.', 'with a counsellor from our Dubai office.');
swap('in one consistent AVATS application. The decision rests with', 'in one consistent AVATS application, submitted through VFS in Abu Dhabi or Dubai if you live in the UAE. The decision rests with');

/* ---------------------------------------------------------------- boarding passes (main.js also sets these) */
swap('data-origin-code>IND<', 'data-origin-code>UAE<', 3);
swap('data-origin-name>India<', 'data-origin-name>UAE<', 2);

/* ---------------------------------------------------------------- FAQ: the UAE visa question comes first */
between('"name": "How do I apply for an Irish study visa from India?",\n            "acceptedAnswer": {\n              "@type": "Answer",\n              "text": "', '"\n', visaAnswer(EMBASSY));
swap('"name": "How do I apply for an Irish study visa from India?"', `"name": "${VISA_Q}"`);
swap('prepare a personal budget for you in INR.', 'prepare a personal budget for you in AED.', 2);
{
  // pull the India visa question out of its list, reword it, put it back as the first of its topic
  const lines = page.split('\n');
  const at = lines.findIndex((l) => l.includes('<span class="qbtn__q">How do I apply for an Irish study visa from India?</span>'));
  const list = lines.findIndex((l) => l.includes('id="faq-visa"')) + 2;
  if (at < 0 || !lines[list].includes('<ul class="qlist">') || at <= list) throw new Error('index.html: the visa question is not where build-regions.mjs expects it');
  let [li] = lines.splice(at, 1);
  li = li.replace('How do I apply for an Irish study visa from India?', VISA_Q)
    .replace(/<div class="qa__a">.*<\/div><\/details>/, () => `<div class="qa__a">${visaAnswer(EMBASSY)}</div></details>`);
  if (!li.includes(EMBASSY)) throw new Error('index.html: the visa answer has a new shape; update build-regions.mjs');
  lines.splice(list + 1, 0, li);
  page = lines.join('\n');
}
swap('<div class="faqed__main is-short">', '<div class="faqed__main is-short" data-faq-start="faq-visa">');
swap('Ask our Chennai team in a free session.', 'Ask our Dubai team in a free session.');
swap('Talk to Our Chennai Team', 'Talk to Our Dubai Team');

/* ---------------------------------------------------------------- contact */
swap('<a href="tel:+917358364959"><svg><use href="#i-phone"/></svg>+91 73583 64959</a>', '<a href="tel:+971553799068"><svg><use href="#i-phone"/></svg>+971 55 379 9068</a>');
swap('<p class="offices-line"><b>Chennai office:</b> 1st Floor, ALA Corner Complex, Virugambakkam, Chennai 600092</p>',
  '<p class="offices-line"><b>Dubai office:</b> Tutee Connect LLC FZ, Meydan Grandstand, Dubai, UAE</p>');
// WhatsApp goes to the Dubai number; the footer already carries both numbers, one per region
swap('href="https://wa.me/917358364959?text=', 'href="https://wa.me/971553799068?text=');
swap('tdone__wa" href="https://wa.me/917358364959"', 'tdone__wa" href="https://wa.me/971553799068"');
swap('?text=Hi%20Tutee%20Connect%2C%20I%27d%20like%20to%20know', '?text=Hi%20Tutee%20Connect%2C%20I%27m%20in%20the%20UAE%20and%20I%27d%20like%20to%20know');

/* ---------------------------------------------------------------- nothing that belongs to the India page may be left */
const body = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
const left = body.match(/Chennai|\bINR\b|\+91\b|India desk/g);
if (left) throw new Error('ae.html would still say: ' + [...new Set(left)].join(', '));

const old = existsSync(join(ROOT, 'ae.html')) ? read('ae.html').replace(/\r\n/g, '\n') : '';
if (process.argv.includes('--check')) {
  if (old !== page) { console.error('ae.html is out of date: run node scripts/build-regions.mjs'); process.exit(1); }
  console.log('ae.html is up to date');
} else {
  writeFileSync(join(ROOT, 'ae.html'), page);
  console.log(old === page ? 'ae.html unchanged' : 'ae.html written');
}
