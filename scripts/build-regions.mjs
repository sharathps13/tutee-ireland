/**
 * Writes the two pages visitors get from index.html: ireland-india.html (/in: India and every other
 * country, the same words as index.html) and ireland-uae.html (/uae).
 *
 *   node scripts/build-regions.mjs            write both pages
 *   node scripts/build-regions.mjs --check    only say whether they are up to date (exit code 1 if not)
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
const india = page;   // the India page is index.html as it is, with that note
swap('<html lang="en" class="no-js" data-region="in">', '<html lang="en" class="no-js" data-region="ae">');
between('<title>', '</title>', TITLE);
between('<meta property="og:title" content="', '">', TITLE);
between('<meta name="twitter:title" content="', '">', TITLE);
between('<meta name="description" content="', '">', DESCRIPTION);
between('<meta property="og:description" content="', '">', DESCRIPTION);
between('<meta name="twitter:description" content="', '">', DESCRIPTION);
swap(`<link rel="canonical" href="${SITE}/in">`, `<link rel="canonical" href="${SITE}/uae">`);
swap(`<meta property="og:url" content="${SITE}/in">`, `<meta property="og:url" content="${SITE}/uae">`);
swap(`"@id": "${SITE}/in#faq"`, `"@id": "${SITE}/uae#faq"`);

/* ---------------------------------------------------------------- links to the home page */
swap('href="/in#contact"', 'href="/uae#contact"', 2);                 // the shortlist button and the contact bar
swap('class="header__logo" href="/in"', 'class="header__logo" href="/uae"');
swap('<a class="on" href="/in"', '<a class="on" href="/uae"');
swap('<p class="drawer__region"><img src="./assets/img/flags/ae.svg" alt="" width="22" height="22" loading="lazy">In the UAE? <a href="/uae" data-set-region="ae">See our UAE page</a></p>',
  '<p class="drawer__region">Not in the UAE? <a href="/in" data-set-region="in">See our India page</a></p>');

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
swap('<a href="tel:+917358364959"><svg><use href="#i-phone"/></svg>+91 73583 64959</a>', '<a href="tel:+971502088099"><svg><use href="#i-phone"/></svg>+971 50 208 8099</a>');
swap('<p class="offices-line"><b>Chennai office:</b> 1st Floor, ALA Corner Complex, Virugambakkam, Chennai 600092</p>',
  '<p class="offices-line"><b>Dubai office:</b> Tutee Connect LLC FZ, Meydan Grandstand, Dubai, UAE</p>');
// WhatsApp goes to the Dubai number; the footer already carries both numbers, one per region
swap('href="https://wa.me/917358364959?text=', 'href="https://wa.me/971502088099?text=');
swap('tdone__wa" href="https://wa.me/917358364959"', 'tdone__wa" href="https://wa.me/971502088099"');
swap('?text=Hi%20Tutee%20Connect%2C%20I%27d%20like%20to%20know', '?text=Hi%20Tutee%20Connect%2C%20I%27m%20in%20the%20UAE%20and%20I%27d%20like%20to%20know');

/* ---------------------------------------------------------------- Botim, for the UAE only (30 Dec 2026)
   These four pieces are never in index.html, so no India page can show them. */
if (/botim\.me|data-botim|i-botim/i.test(read('index.html'))) throw new Error('index.html has Botim in it: Botim is for the UAE only, so it belongs in build-regions.mjs');
const above = (line, added) => swap(line, added + '\n' + line);
above('    <symbol id="i-whatsapp"', `    <symbol id="i-botim" viewBox="-6 -3.2 34 34"><path fill="currentColor" stroke="none" d="M12.396 27.0848L9.66683 27.0704C4.34178 27.0691 0 22.7169 0 17.3683V3.26177C0 1.7379 1.23137 0.5 2.75524 0.5C4.2791 0.5 5.51047 1.73398 5.51047 3.26307V17.3748C5.51047 19.6757 7.38038 21.5508 9.67336 21.5508L12.4025 21.5652C14.6929 21.5652 16.5654 19.7109 16.5654 17.4349C16.5654 15.1589 14.6955 13.3047 12.3907 13.3047H11.0431C9.52189 13.3047 8.28791 12.0707 8.28791 10.5416C8.28791 9.01251 9.51928 7.77852 11.0431 7.77852H12.3907C17.7301 7.77852 22.0719 12.1059 22.0719 17.4297C22.0719 22.7534 17.7314 27.0808 12.3907 27.0808V27.0861L12.3946 27.0822L12.396 27.0848Z"/><path fill="#b3bcf2" stroke="none" d="M2.7461 6.05343C4.26343 6.05343 5.49219 4.82076 5.49219 3.2995C5.49219 1.77824 4.26343 0.546875 2.7461 0.546875C1.22876 0.546875 0 1.77955 0 3.30081C0 4.82206 1.22876 6.05474 2.7461 6.05474V6.05343Z"/><path fill="#b3bcf2" stroke="none" d="M11.0391 13.295C12.5564 13.295 13.7852 12.0623 13.7852 10.541C13.7852 9.01978 12.5564 7.78711 11.0391 7.78711C9.52173 7.78711 8.29297 9.01978 8.29297 10.541C8.29297 12.0623 9.52173 13.295 11.0391 13.295Z"/></symbol>`);   // the icon
above('      <a href="mailto:info@tuteeconnect.com"><svg><use href="#i-mail"/></svg>', `      <a href="https://botim.me/" target="_blank" rel="noopener noreferrer" data-region-only="ae" data-botim><svg><use href="#i-botim"/></svg>Chat on Botim</a>`);   // under the form
above('          <li class="g-end" data-region-only="in"><span class="tcf-ic tcf-tint">', `          <li data-region-only="ae"><span class="tcf-ic bt"><svg viewBox="-6 -3.2 34 34" aria-hidden="true"><path fill="currentColor" stroke="none" d="M12.396 27.0848L9.66683 27.0704C4.34178 27.0691 0 22.7169 0 17.3683V3.26177C0 1.7379 1.23137 0.5 2.75524 0.5C4.2791 0.5 5.51047 1.73398 5.51047 3.26307V17.3748C5.51047 19.6757 7.38038 21.5508 9.67336 21.5508L12.4025 21.5652C14.6929 21.5652 16.5654 19.7109 16.5654 17.4349C16.5654 15.1589 14.6955 13.3047 12.3907 13.3047H11.0431C9.52189 13.3047 8.28791 12.0707 8.28791 10.5416C8.28791 9.01251 9.51928 7.77852 11.0431 7.77852H12.3907C17.7301 7.77852 22.0719 12.1059 22.0719 17.4297C22.0719 22.7534 17.7314 27.0808 12.3907 27.0808V27.0861L12.3946 27.0822L12.396 27.0848Z"/><path fill="#b3bcf2" stroke="none" d="M2.7461 6.05343C4.26343 6.05343 5.49219 4.82076 5.49219 3.2995C5.49219 1.77824 4.26343 0.546875 2.7461 0.546875C1.22876 0.546875 0 1.77955 0 3.30081C0 4.82206 1.22876 6.05474 2.7461 6.05474V6.05343Z"/><path fill="#b3bcf2" stroke="none" d="M11.0391 13.295C12.5564 13.295 13.7852 12.0623 13.7852 10.541C13.7852 9.01978 12.5564 7.78711 11.0391 7.78711C9.52173 7.78711 8.29297 9.01978 8.29297 10.541C8.29297 12.0623 9.52173 13.295 11.0391 13.295Z"/></svg></span><span class="tcf-tx"><small>Botim</small><a href="https://botim.me/" target="_blank" rel="noopener" data-botim>+971 50 208 8099</a></span></li>`);   // footer, under WhatsApp
above('    <a class="dock__wa"', `    <a class="dock__bt" href="https://botim.me/" target="_blank" rel="noopener noreferrer" aria-label="Chat with us on Botim" data-region-only="ae" data-botim><svg aria-hidden="true"><use href="#i-botim"/></svg></a>`);   // the button above WhatsApp

/* ---------------------------------------------------------------- nothing that belongs to the India page may be left */
const body = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
const left = body.match(/Chennai|\bINR\b|\+91\b|India desk/g);
if (left) throw new Error('ireland-uae.html would still say: ' + [...new Set(left)].join(', '));

for (const [file, text] of [['ireland-india.html', india], ['ireland-uae.html', page]]) {
  const same = existsSync(join(ROOT, file)) && read(file).replace(/\r\n/g, '\n') === text;
  if (process.argv.includes('--check')) {
    if (!same) process.exitCode = 1;
    console.log(file + (same ? ' is up to date' : ' is out of date: run node scripts/build-regions.mjs'));
  } else {
    if (!same) writeFileSync(join(ROOT, file), text);
    console.log(file + (same ? ' unchanged' : ' written'));
  }
}
