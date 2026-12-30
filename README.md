# Tutee Connect — Ireland landing page

The Ireland study-abroad landing page and its university directory. Hand-written static HTML, CSS
and vanilla JS: no framework, no build step.

## Design

The page is a **route map**. Its palette joins the Irish tricolour (shamrock green, white, orange)
to the Tutee Connect mark (deep teal and claret rings, gold eagle): forest `#0c3a33`, shamrock
`#169b62`, amber `#f2922b`, gold `#f9c74f`, claret `#7a1414` on mist `#eff4ee`. Headings use
Bricolage Grotesque (Google Fonts); body copy uses the self-hosted Quicksand.

| Section | Layout and motion |
| --- | --- |
| Hero | The Cliffs of Moher sunset photo as a WebGL cinemagraph (`assets/js/hero-fx.js`): the sea swells shorewards in perspective and glitters where the sun hits it, foam breathes at the cliff foot, clouds drift and reshape (slower near the horizon), the foreground grass sways in gusts, and the low sun glows. Cliffs, sea stack, tower and beach stay perfectly still, using sea, sky and grass masks computed from the photo's own colours at load time. Runs at 30 fps, pauses off-screen, and falls back to the still photo without WebGL, with reduced motion or with data saver. A deck of seven polaroids sits alongside. |
| Marquee band | Tricolour-edged ticker of the 12 ranked universities. |
| Why Ireland | Five photo panels, all photographed in Ireland, that expand on hover or tap and auto-cycle (with a progress bar) until the visitor takes over. |
| Live news | A rotating photo banner of current Ireland study, visa and career stories from `/api/news` (`netlify/functions/news.mjs`). It reads Irish publishers' own RSS feeds (RTÉ, Irish Independent, The Irish Times, TheJournal.ie, Silicon Republic, The PIE News, University Times, Trinity News), sorts headlines into six topics, and drops school-level, UK and Northern Ireland, crime, court and negative stories, near-duplicates, and any monetary amounts. Each story shows its own publisher's picture; one without gets a unique stock photo matched to its topic (see `assets/img/photos/CREDITS.md`). It falls back to four official links when the feed is unavailable or the page is opened from disk. |
| What we do | Bento grid of the nine services: every tile is a photo of its service, tinted in the tile's colour, with 3D tilt and a cursor spotlight. Any tile opens a detail dialog (bottom sheet on phones) with previous/next. |
| Universities | Airport departures board of the top 8 ranked universities, with a button to the directory for all 113 institutions; it has split-flap codes; picking a row flips the boarding pass beside it, whose button pre-fills the counselling form. The pass's departure code is the visitor's country, guessed from the browser's time zone (no network lookup), falling back to IND or UAE. |
| Funding | Two tabs: scholarships, and loans with partner logos. |
| Settle | Four-stop route that draws on scroll. Tapping a stop flies a pin along the line and opens its details: what it is, key facts, how we help. |
| Stories | Two counter-scrolling rows of testimonials (one on phones) that pause on hover, or with a tap on a touch screen. |
| FAQ | Questions grouped by topic, all closed until someone taps one. The Tutee AI chat lives behind its button in the quick-contact dock. |
| Free counselling | A two-step boarding-pass check-in: step 1 takes the name, study level, start date (both must be chosen; nothing is preselected) and any shortlisted universities; step 2 the email, phone (with country code), how our counsellor should reach them, and state. The stub previews the passenger name and level live, a plane flies from the visitor's country to DUB as fields are filled, and a "Checked in" stamp lands on success. Email, phone, name and state are checked as the visitor types or leaves a field. After sending, a "Form completed" panel replaces the form for 30 days in that browser (localStorage `tc_ie_lead_done`), with "+ Submit another enquiry" to start again. |

A quick-contact dock sits on both pages: Ask Tutee AI (bottom-left), Reserve a call (scrolls to Free
counselling) and WhatsApp (+91 73583 64959, or +971 50 208 8099 for the UAE) bottom-right. On phones the three share one slim bar fixed
to the bottom of the screen, and the page ends with matching padding so the bar never covers content.

Sections overlap like stacked sheets, the header hides on scroll down, and a route-line rail on the
right (desktop) or a tricolour progress bar (mobile) shows where you are and how much is left.
Everything respects `prefers-reduced-motion`.

`universities.html` opens on an Ireland map that draws itself; each town is a pulsing dot sized by
its number of institutions, and clicking one filters the directory. Type chips (with live counts),
sort, grid/list view, a shortlist tray and an apply modal complete it.

On phones (up to 640px) the same page is "map first", the owner's pick of three designs (22 Dec 2026): the map
fills the top, then search, the towns as buttons, the count beside Filters, and one row per institution that
opens on a tap. Its styles are the last block of `site.css`.

Links use the live addresses (`/universities`, `/uae`). Opened as files or from a local server, `region.js` points
them at the `.html` files instead, so the pages work without Netlify.

**No monetary amounts appear anywhere** on the site, including the chatbot replies. Keep it that
way when editing copy.

## India and UAE pages

| Visitor | Page | Says |
| --- | --- | --- |
| India and the rest of the world | `/in` (`ireland-india.html`) | Chennai office, +91 number, INR, partner lenders, study visa from India |
| United Arab Emirates | `/uae` (`ireland-uae.html`) | Dubai office, +971 number, AED, the same partner lenders, study visa from the UAE |

- **`ireland-india.html` and `ireland-uae.html` are generated. Do not edit them.** Edit `index.html`, then run `node scripts/build-regions.mjs`.
  Everything the UAE page says differently is a find-and-replace list in that script. If the India
  wording it looks for has changed, the script stops and names the line. `--check` tells you whether
  `ireland-uae.html` is up to date. If you also run `scripts/build-static.mjs`, run it first.
- **Who sees which page** is decided by `_redirects` (Netlify's country lookup): visitors in the UAE
  who open `/` are sent to `/uae`, everyone else to `/in`. The old address still works and goes to `/uae`. It is not in `netlify.toml` because that file is the same on every
  country site. The local server does not read `_redirects`, so open `/uae` yourself when testing.
- **Visitors can change it** with "See our UAE page" / "See our India page" in the footer and the phone
  menu. The choice is kept in a cookie (`tc_uae` or `tc_india`, 180 days) and wins over the country.
- `universities.html` and `404.html` are one page for both. `assets/js/region.js` picks the region
  (`?region=in|ae` in the link that opened it, else the home page this browser saw last, else the visitor's
  choice, else a Dubai time zone, else India), which sets the office and phone in the footer
  (`data-region-only`) and which home page the links go to.
- Links to the directory get `region` and the visit's campaign tags (utm, gclid) added by
  `initDirectoryLinks()` in `main.js`, because it opens in a new tab, which starts with empty session
  storage. Never put contact details in an address.
- WhatsApp goes to the Chennai number on the India page and the Dubai number (+971 50 208 8099) on the UAE page.
- Leads say which office's page they came from: the form and the chat send `branch`, and the Lead Source
  column reads "Ireland Landing Page (Dubai)" or "(Chennai)". Both still go to the same inbox.

## New tabs (30 December 2026)

Every link to another page opens in a new tab, set by `assets/js/new-tab.js`; links within a page do not. A script that
goes to another page calls `tcOpenPage(address)`. Links within the site use `rel="opener"` so campaign tags carry over.

## Dropdowns (30 December 2026)

No list opens as the browser's own: `initSelectPicker` in `main.js` (same panel as the country code picker).
The native `<select>` stays underneath and holds the value.

## How we and the visitor get in touch (30 December 2026)

All of it is in `assets/js/reach.js`.

- **The form asks "How should our counsellor reach you?"**: WhatsApp me, Call me now, or Choose a call time. It replaced the
  old call time list and is optional, like that list was. The answer arrives in the sheet's **Preferred Call Time** column
  ("WhatsApp me", "Call me now", or for example "Thu 31 Dec, 1 – 4 pm (UAE time)").
- **Office hours:** `HOURS` at the top of the file: Monday to Saturday, 10 am to 7 pm, at both offices. "Call me now" shows
  only in those hours, on the office's own clock (Chennai or UAE), wherever the visitor is. **Public holidays** go in `closed`,
  e.g. `['2027-01-26']`; without them "Call me now" shows on a holiday.
- **"Call me now" sends an ordinary lead.** Nothing rings, so someone has to watch the inbox in those hours.
- **WhatsApp and Botim open with a message already written:** country, shortlisted universities, study level, course, start
  date, where they live, and the enquiry reference once the form is sent. Never the name, phone number or email address.
- **Botim is for the UAE only.** `index.html` has none of it: `scripts/build-regions.mjs` adds the icon, contact link, footer row
  and button to `ireland-uae.html`, and stops if Botim turns up in `index.html`. The directory and not-found pages serve both regions, so
  there `tc-footer.css` hides `[data-botim]` outside the UAE.
- **Botim has no link that opens a chat with a number or carries a message** (checked 30 Dec 2026), so the button copies the
  message and a card shows our number, with a button that opens Botim.

## Phone numbers

Write numbers the way their country does: India `+91 73583 64959`, UAE `+971 50 208 8099`. The form formats
the number as it is typed, and the lead arrives in the same format; the layouts are `PHONE_FORMATS` in `main.js`.

## Phone layouts (up to 640px wide)

They live at the end of `site.css` ("22 Dec 2026: phone layouts") and of `tc-footer.css`. The owner chose
them: hero on one screen, Why Ireland as swipe cards, FAQ with four topic buttons, footer with the
countries first. From the owner's pictures (22 Dec 2026):
Live news as one line that slides when the headline is long; How it works as a progress bar and one step
with Previous/Next, which also swipes; What we do as photo tiles with number and name; Funding with short copy; Settle
as four numbered stops, a ticket and a Next button; Family as a dark timeline whose
details open on a tap, so the section fits one screen; Student stories in one row;
and the counselling form without its flight strip and stub, so each step fits a screen. Its fields are 16px
or more, because iPhones zoom the page in on smaller ones. Copy that exists on phones only has the class
`m-only` (skipped by the chat), copy hidden there has `d-only`: **change a fact in both**. Text is at least 13px there
(one label is 12px on 320px phones) and buttons are at least 44px tall. The swipe cards run up to 760px.

## Files

```
index.html                      landing page (India and the rest of the world)
ae.html                         the UAE landing page, generated from index.html by scripts/build-regions.mjs
_redirects                      sends visitors in the UAE from / to /ae
universities.html               institution directory
assets/css/site.css             all styles
assets/css/fonts.css            every webfont (Quicksand, Bricolage Grotesque, Caveat), self-hosted
assets/fonts/                   their .woff2 files (latin, latin-ext and the other subsets Google serves)
assets/js/boot.js               sets the `js` class before first paint (CSP forbids inline scripts)
assets/js/region.js             which region a page speaks to, and the India / UAE switch (runs before first paint)
assets/js/hero-fx.js            the living hero photo (WebGL cinemagraph); window.TC_heroFx.snapshot(t) renders a frame for inspection
                                (it returns a Promise when the hero draws in a Web Worker, as it does in current browsers)
assets/js/main.js               every interaction on both pages
assets/js/reach.js              contact question, office hours, WhatsApp and Botim messages
assets/js/services-data.js      the nine services (title, tagline, icon id, description)
assets/js/universities-data.js  113 institutions from Ireland's official registers
assets/js/supabase-*.js         optional live copy of the dataset, bundled file as fallback
assets/img/logo/master/         the client's master logo files; everything else in logo/ is made from them
assets/img/logo/                logo.webp (transparent, original colours);
                                logo-footer-{76,152,228}h.webp: the client's on-dark logo
                                (master/tutee-connect-logo-on-dark.webp) lifted off its teal backdrop,
                                1x/2x/3x, used in the footer;
                                icon-{44,88,132}.png and icon-dark-{44,88,132}.png: the symbol at exact
                                display sizes (the dark one has cream between the rings, for the dark
                                chat button and chat header); icon.png (symbol, transparent);
                                favicon* + apple-touch-icon (symbol in a white circle: the only place
                                the logo has a white backing); share.png
                                The header shows the symbol as an image and the wordmark as live text in
                                Alegreya (the logo's typeface, colours #054041 / #8c0304), so it is sharp
                                at any size: see .header__logo / .wordmark in site.css.
assets/img/                     loan-partner logos, CC-BY photos + CREDITS.md
assets/js/chat-brain.js         what Tutee AI knows and how it answers (see "The Tutee AI chat" below)
netlify/functions/enquiry.mjs   POST /api/enquiry: the form and the chat's callback request post here; it forwards
                                each lead to the shared Apps Script (Ireland Leads tab + email), Resend only as fallback
apps-script/                    reference copy of that shared Apps Script and its setup notes (README.md)
```

The pages share the header, footer, chat and icon sprite by copy. If you change `index.html`, change
`universities.html` (and the footer in `404.html`) too, then regenerate `ireland-uae.html`.

Most photographs are hot-linked from Unsplash (`images.unsplash.com`) under the Unsplash License,
which allows free commercial use with no attribution required; the list is in
`assets/img/photos/CREDITS.md`. The CSP in `netlify.toml` allows that host for images. Scripts
remain same-origin only. All fonts are self-hosted (`assets/fonts/`, declared in
`assets/css/fonts.css`), so the CSP's `fonts.googleapis.com` / `fonts.gstatic.com` allowances are no
longer used; they can be dropped from the canonical `_tooling/netlify/netlify.toml`.

## The Tutee AI chat

The chat answers **only from this website's content**. The one exception is a callback request: "Request a
callback", "talk to a counsellor", "call me" and similar ask for a name, phone and email ("cancel" stops it),
then send them to `/api/enquiry` like the form, as a "Tutee AI chat" lead.
`assets/js/chat-brain.js` builds its knowledge when the chat is first opened, from:

- every section of both pages (read live from the DOM; the other page is fetched once), so edits to
  the copy are picked up automatically with nothing to re-sync
- the nine services (`services-data.js`), the 113 institutions (`universities-data.js`, loaded on
  demand), and the settlement stops and permitted work hours handed over by `main.js`

Questions are ranked against those passages (BM25 with a synonym table for how students phrase
things, and short names such as TCD, UCD, DCU, UL, NUIG). Town and type questions ("colleges in
Galway", "language schools", "how many universities") get the directory's own lists; contact
questions get the page's phone, WhatsApp, email, website and offices. When the site does not cover a
question (or a question uses words the site never mentions), the reply says so and offers the advisor
contacts instead of guessing. Answered replies carry a button to the matching section and a light
"Ask an advisor" link.

On top of that, as on the Finland and New Zealand pages, it fixes typos ("scholarhsip", "trinty"),
answers "which university is best for IT / business / nursing…" from the directory's subjects (QS-ranked
first, optionally in one town), compares institutions ("TCD vs UCD"), and follows the thread: "is it
ranked?", "where is it?" and "what about Cork?" lean on the previous answer. Replies offer tap-to-ask
follow-up questions (dashed chips), and the conversation follows the visitor between the two pages for
the visit (sessionStorage `tc_ie_chat`; the callback's name, phone and email are not stored there).

To teach it something new, put it on the page (or in a FAQ item); to tune matching, edit the
synonym groups and aliases at the top of `chat-brain.js`.
## Performance rules

Stress-tested in headless Chrome at 1920×1080, 1440×900 @2x, 1024×768, and phones at 4× and 6×
CPU slowdown on throttled 4G. Keep these when editing, or the jank comes back:

- **Scroll handlers never read layout.** `main.js` splits scroll work into `onMeasure` (reads page
  offsets, run only on resize, load, fonts, and page-height changes) and `onScrollFrame` (compares
  `scrollY` with the cached numbers and writes only when a value changes). Never call
  `getBoundingClientRect`/`offsetHeight` inside an `onScrollFrame`. `onMeasure` runs inside a
  `ResizeObserver`, straight after the browser's own layout, so its reads are free: it must only read.
- **The first paint comes before `main.js`.** On the two home pages it is not a `<script defer>` but a
  `<link rel="preload" as="script" data-run-after-paint>`: it downloads just as early and `boot.js` starts
  it once the page is on the screen. As a deferred script it sometimes ran first, and the page stayed
  blank until it had finished (about 90 instead of 94 in Lighthouse, from one run to the next).
- **On phones the panel photos wait for the hero photo** (`initPanelPhotos`, `.panels.is-fed`). They sit
  just below the first screen, so the browser fetched them early and `main.js` had to share the line with
  them: on real slow 4G the page now answers taps after 2.6 s instead of 3.2 s.
- **Start-up is staged.** At the bottom of `main.js`, what the first screen needs runs at once; the
  `later` list runs one part per task so the page can paint and answer taps in between. The first tap,
  key or focus finishes the list immediately. New sections go in `later`.
- **Nothing scroll-driven writes to `:root`.** A custom property on the root restyles the whole page;
  the progress bar and rail fill set their own `transform`.
- **Infinite animations use `transform`/`opacity` only**, and every section pauses its animations
  while off screen. A new animated element must be added to the `.is-offscreen` list in `site.css`
  (a `*` there restyled up to 1,400 elements each time). SVG's own animations (`animateMotion`, the
  planes over the booking section) ignore that rule, so `initOffscreen` pauses them. SVG stroke or
  `box-shadow` animations repaint every frame: the one exception, the booking section's dashed
  trails, sits in a layer of its own so that nothing else is repainted with it.
- **No `filter: drop-shadow()` on large boxes.** The booking ticket's was blurred again on every frame.
  `box-shadow` with twice the blur value looks the same on a rounded box and is drawn once.
- **No `backdrop-filter` on things that move with the page** or sit over the live hero; phones also
  drop it from the fixed header, dock and filter bar.
- **The hero canvas starts late and draws off the page's thread.** `main.js` fetches `hero-fx.js`
  only after the first paint plus two quiet seconds, with the hero on screen and no scrolling for
  1.2 seconds: compiling its shaders keeps the GPU busy for a moment, and doing that during the first
  frames or a scroll held them back. The WebGL then runs in a Web Worker
  (`OffscreenCanvas`); browsers without that draw on the page, with the shader compiled in parallel
  (`KHR_parallel_shader_compile`) and the masks built in small slices that yield to the browser. A
  software-only GPU gets the still photo, and the canvas's own photo is not downloaded there.
- **Upright phones download a tall slice of the hero photo** (the `<source>` in the hero's `<picture>`,
  90 KB instead of 166 KB). The slice is cut around the CSS `object-position`, `62% 50%`: change the
  photo or that position and the `rect=` numbers must change too.
- **The sections below the hero render lazily** (not the university ticker, which phones show on the
  first screen). `site.css` gives them `content-visibility: auto`,
  so the first paint lays out only the hero, and `initLazyRender` then draws each section once in
  idle time so the browser knows its true height. Any code that scrolls to a section must call
  `settleLayout()` first (`goToSection`, the hash on load, the FAQ deep link and plain `#` links
  already do), or the smooth scroll aims at an estimated position. Nothing inside these sections may
  reach outside its own box: the containment would clip it.
- **The hero's scroll progress `--p` is not inherited** (`@property` in `site.css`) and is set on the
  three elements that use it, so a scroll frame restyles three elements, not the whole hero.
- **Fonts are self-hosted and preloaded** (`assets/css/fonts.css`): no third-party CSS blocks the
  first paint, and text is never laid out twice for a late font swap.
- **Photos carry `srcset`/`sizes` and `decoding="async"`**, so phones fetch small files and decoding
  never holds up a frame.

Lighthouse (performance) after these changes: mobile 99–100 and desktop 99–100 in a fresh browser
without a GPU (how PageSpeed Insights tests); mobile 98–100 and desktop 100 in an everyday browser
(DevTools), where the page scored 76–82 and 96–98 before.
In a brand-new browser profile on a machine with a real GPU, mobile varies between ~70 and ~97
from run to run: Chrome compiles its GPU shaders from scratch there, which stalls the page's first
second for any page.

Re-tested on 24 December 2026 with Lighthouse 13.9, no GPU, on a calm four-core PC, the version before
that day's changes and the one after taking turns:

| | Before | After |
|---|---|---|
| Home, phone | 82, 86 | 94, 94, 94 |
| Home, desktop | 99, 100 | 100 |
| UAE home, phone | not run | 93, 94, 93, 93 |
| UAE home, desktop | not run | 100, 100 |
| Universities, phone / desktop | not run | 100 / 100 |

Scrolling the whole home page at 2,400 px a second on the PC's integrated graphics (100 Hz screen), After
averaged 74-76 fps at 1920x1080, 78-81 at 1440x900, 86-89 at 1024x768 and 94 at phone size, and 50-51 at
phone size with the processor slowed four times. One early 1920x1080 run gave 51 (Before gave 47 beside
it). Single frames of 40-90 ms still happen. Before was close behind: 70-76, 66-76, 73-86, 91-94, 47-48.

Before trusting a low score, check the run's own length: about 7 to 12 seconds is normal, 15 or more means
the browser was starved (the same page then scored 65-89). Largest paint (about 3.0 s on simulated slow 4G,
set by the hero photo's size) and layout shift (0) barely move with load; blocking time does. Serving the
hero photo from this site instead of Unsplash was tried and gained nothing.

## The institution dataset

113 providers, none invented, none padded. Sourced from the union of Ireland's two official
registers of programmes a non-EEA student's permission is valid for:

- **TrustEd Ireland Authorised Providers: List of Eligible Programmes** (Higher Education,
  Foundation and Quality Assured English Language), August 2026 — 6,784 programme rows, 38
  providers.
- **ILEP — Interim List of Eligible Programmes**, with effect from 11 February 2026 — 1,201
  programme rows, 81 providers.

Both snapshots live in `_tooling/reference/`, downloaded 2026-08-24. Rebuild with
`python3 _tooling/build_dataset_ie.py`.

**Ranks 1–12 are real and 13–113 carry no ranking meaning.** The ranked block is the Irish entries
in the **QS World University Rankings: Europe 2026** (published 28 January 2026), in QS order.
Ireland has exactly 12 entries in that table — which is exactly the number of cards the home-page
carousel renders, so every card shows a genuine published position rather than a made-up one. The
QS *world* table (2027 edition, published 18 June 2026) covers only 8 Irish universities, which is
why the Europe table was used for the ordering; both are recorded in the dataset header.

Everything past 12 is `ranked: false` and renders a dash, ordered by statutory category
(University → Technological University → Institute of Technology → Specialist → College → Language
School) and alphabetically within category. `type` comes from an explicit table, not from parsing
names; `University` is the seven Irish Universities Association members.

## Links to other websites

The owner asked for none (22 Dec 2026), except Tutee Connect's own sites, its WhatsApp and Google listing,
and the stories in the news banner. Sources stay named in plain text ("ILEP, July 2026"): keep the name and
the date, and don't add the link back.

## Things to review before launch

- **Re-check the immigration facts.** They were read from the official source on 2026-08-24 and all
  of them move: Stamp 2 work rights (20 h term time, 40 h in June–September and 15 Dec–15 Jan),
  Third Level Graduate Programme durations (12 months at NFQ Level 8, up to 24 at Level 9+), the
  90-day residence-permit registration, and the Critical Skills Employment Permit route to Stamp 4.
  The page deliberately quotes no fees, fund thresholds or wages.
- **Have a visa specialist read the family rules** (#family, three FAQ answers, the chat). They follow the
  Non-EEA Family Reunification Policy as amended on 12 June 2026, checked on 2026-12-22 through search
  extracts of the policy and solicitors' summaries, because the official site refuses automated reads.
- **Re-pull the registers** before launch and re-run `build_dataset_ie.py`. The ILEP is explicitly
  *interim* and TrustEd Ireland is actively replacing it; provider lists change monthly.
- The reference site's tie-up count, success-rate and student-count claims, and a copied
  testimonial, were removed in the October/November 2026 SEO pass. Do not bring back a figure
  or a testimonial the client cannot evidence.
- **Photo attributions are mandatory.** All four photographs are CC-BY (none is CC0, unlike the
  Canadian set), so the footer credit line cannot be emptied. See `assets/img/photos/CREDITS.md`.
- Enquiries go to business@tuteeconnect.com via `/api/enquiry`; see
  `_tooling/ENQUIRY_SETUP.md` for the environment variables it needs.

## Running it locally

### Easiest: double-click `Start Local Server.command`

It opens a Terminal window, starts the server in this folder and launches your browser. Leave the
window open while you browse; close it (or press Ctrl+C) to stop. Nothing to install.

macOS may warn the first time because the file came from another machine — right-click it and
choose **Open**, then **Open** again. After that, double-clicking works.

### Or from a terminal

```bash
python3 serve.py
```

Then open <http://localhost:8000/>. Pass a port to override: `python3 serve.py 3000`.

### Or open the file directly, with no server

Double-click `index.html`. Every path is relative so this works fine. The one difference: the
`/api/enquiry` does not exist without a server, so form submissions fail — so test **real
form submissions over the server**.

### A note on checking the reveal animations in a browser

The scroll reveals are driven by `IntersectionObserver`, which **does not fire in a
hidden or backgrounded browser tab**, and CSS transitions are frozen there too. If the reveals look
broken while automating a browser, check `document.visibilityState` before believing it — To screenshot the sections, inject
`[data-reveal]{opacity:1!important;transform:none!important;clip-path:none!important}` into a throwaway copy.

### Deploying

Run `node scripts/build-regions.mjs --check` first, so the UAE page is not left behind. There's no build
step on Netlify. Deploy the folder as-is — `index.html` at the root. Leads need the
Netlify function and its environment variables; see `apps-script/README.md`. `serve.py`, `Start Local Server.command` and `README.md`
are development-only and can be left out of the upload.

## Testimonials

The Student stories section shows eight reviews. Nandini M. (Trinity College Dublin) is a 5-star
review from Tutee Connect's Google Business listing (pulled 19 December 2026), a word-for-word
excerpt with an ellipsis where it was cut, shown with their photo. The other seven were supplied by
the client on 29 December 2026, are quoted in full, and use the illustrated avatars in
`assets/img/avatars/`. Only label a card "Google review" if it is on the listing.

When updating them:

1. Quote reviewers exactly. Do not edit what a reviewer wrote; cut with an ellipsis instead.
2. Use 5-star reviews only, and prefer ones that mention Ireland as more come in.
3. Do not add `Review` or `AggregateRating` structured data for your own testimonials.

`assets/js/placeholders.js` still hides anything marked `data-placeholder-content` on the live
hosts; nothing on this site carries that attribute any more.

## Analytics (off until configured)

`assets/js/analytics.js` loads GA4 only after the visitor accepts the consent banner, and
only once `GA_ID` is set. Before switching it on:

1. Create one GA4 property for all six sites and paste its measurement ID into `GA_ID`
   (the same file on every site; `data-country` tells the destinations apart).
2. Allow `https://www.googletagmanager.com` in `script-src` and
   `https://*.google-analytics.com https://*.analytics.google.com` in `connect-src` in `netlify.toml`.
3. Update the privacy policy to name Google Analytics, what it collects and how to withdraw consent.
4. Check in GA4 DebugView that `generate_lead` fires once per successful enquiry and never on a failed one.
