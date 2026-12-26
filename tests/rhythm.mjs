// The owner's standing rule, on every page and in every section, in a real browser (Playwright):
// 1. the eyebrow's letters start at one distance below the header (sideways tablet 60, computer 84 or 44 in a low window, upright tablet 40, phone 20)
// 2. the title's letters start at one distance below the eyebrow everywhere (31)
// 2b. running text above a button row stands 40 below its title (computer and tablet; less only in a very low window)
// 3. LET'S TALK ends at one distance above the bottom of its section everywhere (100; 72 on a computer or a sideways tablet no taller than 740), and no text runs into it
// The one exception is the client section on a phone or an upright tablet: its picture comes first, so only rule 2 applies.
// Run: node tests/rhythm.mjs [WxH ...]   (REACT_DIR=<node_modules> serves React from disk, CHROME=<path> picks the browser)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.css': 'text/css' };
const server = http.createServer(async (q, r) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  try { if (!f.startsWith(root)) throw 0; const b = await readFile(f); r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const bad = [], TITLE = 31;
const all = [[1112, 764], [1180, 820], [1024, 660], [834, 1092], [834, 1001], [390, 844], [390, 664], [360, 640], [1440, 900], [1920, 960], [1440, 700], [1366, 650]];
const sizes = process.argv.length > 2 ? process.argv.slice(2).map((a) => a.split('x').map(Number)) : all;
const pages = ['', '#project/the-15-project', '#project/biotec', '#project/huliot'];
const run = async ([w, h], hash) => {
  const touch = w < 1300;
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch })).newPage();
  if (process.env.REACT_DIR) await page.route('**://unpkg.com/**', (r) => { const n = r.request().url().includes('react-dom') ? 'react-dom' : 'react'; return r.fulfill({ path: `${process.env.REACT_DIR}/${n}/umd/${n}.production.min.js`, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await page.goto(`http://localhost:${server.address().port}/${hash || '#work'}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(hash ? '[data-projsec] [data-eb]' : '#services [data-svstrip]', { state: 'attached' });
  await page.addStyleTag({ content: '[data-reveal]{transform:none !important;translate:none !important;opacity:1 !important}' }); // entrance movements are not part of the layout
  await page.waitForTimeout(4000);
  const n = await page.locator('[data-homesec],[data-projsec]').count();
  const want = touch && w > h ? 60 : !touch ? (h <= 740 ? 44 : 84) : w > 560 ? 40 : 20;
  const BUTTON = w > h && w >= 1000 && h <= 740 ? 72 : 100;
  for (let k = 0; k < n; k++) {
    const seen = await page.evaluate((k) => { const s = document.querySelectorAll('[data-homesec],[data-projsec]')[k]; if (!s.offsetHeight || s.id === 'intro') return false; scrollTo({ top: s.getBoundingClientRect().top + scrollY - document.querySelector('[data-view] > header').offsetHeight, behavior: 'instant' }); return true; }, k);
    if (!seen) continue;
    await page.waitForTimeout(1700);
    await page.waitForFunction(() => !document.querySelector('[data-view] [data-entering="1"]'), null, { timeout: 6000 }).catch(() => {}); // the entrance is over
    const m = await page.evaluate((k) => {
      const s = document.querySelectorAll('[data-homesec],[data-projsec]')[k], T = s.getBoundingClientRect();
      const cv = document.createElement('canvas').getContext('2d');
      const ink = (el) => { // top and bottom of the capital letters inside the element
        let y0 = 1e9, y1 = -1e9; const w = document.createTreeWalker(el, 4);
        while (w.nextNode()) {
          if (!w.currentNode.data.replace(/\u200B/g, '').trim()) continue;
          const c = getComputedStyle(w.currentNode.parentElement); cv.font = `${c.fontWeight} 100px ${c.fontFamily}`; const t = cv.measureText('H'), f = parseFloat(c.fontSize) / 100, r = document.createRange(); r.selectNodeContents(w.currentNode);
          for (const q of r.getClientRects()) { if (!q.width) continue; const base = q.top + (q.height - (t.fontBoundingBoxAscent + t.fontBoundingBoxDescent) * f) / 2 + t.fontBoundingBoxAscent * f; y0 = Math.min(y0, base - t.actualBoundingBoxAscent * f); y1 = Math.max(y1, base); }
        }
        return [y0, y1];
      };
      const out = { name: s.id || s.dataset.screenLabel || s.dataset.seckey };
      const eb = [...s.querySelectorAll('[data-eb]')].find((e) => e.offsetHeight);
      if (eb) { const e = ink(eb); out.top = e[0] - T.top; const h = [...s.querySelectorAll('h1,h2')].find((x) => x.offsetHeight && (eb.compareDocumentPosition(x) & 4)); if (h) { out.title = ink(h)[0] - e[1]; out.lines = Math.round((e[1] - e[0]) / 8); out.wrap = eb.offsetHeight > 2 * parseFloat(getComputedStyle(eb).fontSize); } }
      const run = [...s.querySelectorAll('[data-btmtext]')].find((e) => e.offsetHeight), hd = [...s.querySelectorAll('h1,h2')].filter((x) => x.offsetHeight).pop();
      if (run && hd) out.under = ink(run.querySelector('p') || run)[0] - ink(hd)[1];
      const row = [...s.querySelectorAll('[data-btmrow]')].find((e) => e.offsetHeight), a = row && row.querySelector('a');
      if (a) {
        const r = a.getBoundingClientRect(); out.btn = T.bottom - r.bottom; out.textGap = 1e9;
        s.querySelectorAll('p,h2').forEach((p) => { if (row.contains(p) || !p.offsetHeight) return; const q = p.getBoundingClientRect(); if (q.left < r.right && q.right > r.left && q.top < r.bottom) out.textGap = Math.min(out.textGap, r.top - q.bottom); });
      }
      return out;
    }, k);
    const at = `${w}x${h} ${hash.slice(9) || 'home'} ${m.name}`;
    if (process.env.VERBOSE) console.log(at, JSON.stringify(m, (q, v) => (typeof v === 'number' ? +v.toFixed(1) : v)));
    const first = w < 1000 && m.name === 'P8 Client';
    if (m.top != null && !first && Math.abs(m.top - want) > 2) bad.push(`${at}: eyebrow ${m.top.toFixed(1)} below the header, not ${want}`);
    if (m.title != null && Math.abs(m.title - TITLE) > 2) bad.push(`${at}: title ${m.title.toFixed(1)} below the eyebrow, not ${TITLE}`);
    if (m.wrap) bad.push(`${at}: the eyebrow takes two lines, so the title starts lower than in the other sections`);
    if (m.btn != null && Math.abs(m.btn - BUTTON) > 2) bad.push(`${at}: LET'S TALK ${m.btn.toFixed(1)} above the bottom, not ${BUTTON}`);
    if (m.under != null && w > 560 && (m.under > 42 || m.under < (h <= 660 ? 22 : 38))) bad.push(`${at}: text ${m.under.toFixed(1)} under its title, not 40`);
    if (m.textGap < 12) bad.push(`${at}: text ${m.textGap.toFixed(1)} above LET'S TALK`);
  }
  await page.context().close();
};
for (const s of sizes) await Promise.all(pages.map((p) => run(s, p)));
await browser.close(); server.close();
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`OK: one eyebrow, title and button position in every section, ${pages.length} pages on ${sizes.length} screens`);
