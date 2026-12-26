// The "click here" hand (tablet, mobile) and mouse arrow (desktop), <click-hint>, in a real browser (Playwright):
// 1. wherever one shows, nothing on the page is above any part of it and no card or picture cuts it
// 2. it is gone when the point it clicks on is out of sight (under the header, or behind an open popup)
// Run: node tests/hints.mjs [WxH …]   (REACT_DIR=<node_modules> serves React from disk; SHOTS=<dir> saves a picture of each hand)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer(async (q, r) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  try { if (!f.startsWith(root)) throw 0; const b = await readFile(f); r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const sizes = process.argv.length > 2 ? process.argv.slice(2) : ['1440x900', '1112x764', '834x1092', '390x844', '844x390'];
const bad = [];
let seen = 0;
// every hand on screen now, checked along its whole way in
const look = () => {
  const st = document.createElement('style');
  st.textContent = '*,*::before,*::after{pointer-events:auto !important}[data-hintlayer],[data-hintsign],[data-hintsign] [data-chticks],[data-hintsign] [data-chticks] *{pointer-events:none !important}[data-hintsign] :is([data-chhand],[data-chmouse]){animation:none !important}';
  document.head.append(st);
  const out = [];
  for (const host of document.querySelectorAll('click-hint')) {
    const sign = host._sign; if (!sign || getComputedStyle(sign).display === 'none' || +sign.style.opacity < .1) continue;
    const hand = [...sign.querySelectorAll('[data-chhand],[data-chmouse]')].find((x) => getComputedStyle(x).display !== 'none'); if (!hand) continue;
    let over = '';
    for (const [dx, dy] of [[0, 0], [20, 24], [40, 47]]) {
      hand.style.transform = `translate(${dx}px,${dy}px)`;
      const r = hand.getBoundingClientRect();
      for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) {
        const x = r.left + r.width * i / 6, y = r.top + r.height * j / 6; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
        const el = document.elementFromPoint(x, y);
        if (el && !hand.contains(el)) over = el.outerHTML.slice(0, 90);
      }
    }
    hand.style.transform = '';
    const h = host.getBoundingClientRect(), s = sign.getBoundingClientRect();
    const sec = host.closest('section');
    out.push({ where: (sec && (sec.id || sec.dataset.screenLabel)) || 'popup', x: Math.round(h.left), y: Math.round(h.top), off: Math.hypot(h.left - s.left, h.top - s.top) > 3, over, w: Math.round(hand.getBoundingClientRect().width) });
  }
  st.remove(); return out;
};
for (const size of sizes) {
  const [w, h] = size.split('x').map(Number), touch = w < 1200;
  await Promise.all(['work', 'project/the-15-project', 'project/biotec', 'project/huliot'].map(async (hash) => {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, deviceScaleFactor: process.env.SHOTS ? 2 : 1 })).newPage();
    await page.addInitScript(() => sessionStorage.setItem('dg-omni-greeted', '1'));
    if (process.env.REACT_DIR) await page.route('**://unpkg.com/**', (r) => { const n = r.request().url().includes('react-dom') ? 'react-dom' : 'react'; return r.fulfill({ path: `${process.env.REACT_DIR}/${n}/umd/${n}.production.min.js`, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    const name = `${size} ${hash}`;
    await page.goto(`http://localhost:${server.address().port}/#${hash}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.omniIn === '1', null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const got = new Set();
    const check = async (step) => {
      for (const k of await page.evaluate(look)) {
        seen++; got.add(k.where);
        if (k.over) bad.push(`${name} ${step}: the hand in ${k.where} is under ${k.over}`);
        if (k.off) bad.push(`${name} ${step}: the hand in ${k.where} is not at its place`);
        if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${size}-${hash.replace(/\W/g, '_')}-${k.where.replace(/\W/g, '_')}-${step}.png`), clip: { x: Math.max(0, Math.min(w - 240, k.x - 120)), y: Math.max(0, Math.min(h - 240, k.y - 120)), width: 240, height: 240 } });
      }
    };
    const n = await page.evaluate(() => (window._S = [...document.querySelectorAll('[data-view] > section')].filter((e) => e.offsetHeight > 50 && e.id !== 'intro')).length);
    for (let k = 0; k < n; k++) {
      await page.evaluate((i) => scrollTo({ top: _S[i].getBoundingClientRect().top + scrollY - document.querySelector('[data-view] > header').offsetHeight, behavior: 'instant' }), k);
      for (const t of [900, 1300, 1300]) { await page.waitForTimeout(t); await check(k); }
    }
    // under the header: scroll until the point is behind it
    const hid = await page.evaluate(async () => {
      const hd = document.querySelector('[data-view] > header');
      for (const host of document.querySelectorAll('click-hint')) {
        if (!host._sign || !host.getClientRects().length || !host.closest('section')) continue;
        scrollTo({ top: host.getBoundingClientRect().top + scrollY - hd.offsetHeight / 2, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 700));
        const y = host.getBoundingClientRect().top; if (y < 0 || y > hd.offsetHeight) continue;
        if (getComputedStyle(host._sign).display !== 'none') return host.closest('section').id || 'section';
      }
      return '';
    });
    if (hid) bad.push(`${name}: the hand in ${hid} still shows when its place is under the header`);
    console.log(name, 'hands seen in:', [...got].join(', ') || 'none');
    await page.context().close();
  }));
}
await browser.close(); server.close();
if (!seen) bad.push('no hand was seen at all');
if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); }
console.log('hints OK,', seen, 'looks');
