// Home page rules on tablet and mobile, in a real browser (Playwright):
// 1. the service cards are 1:1, their size follows the screen's height, and they stay above the bottom bar
// 2. the longest text of the six services sets the room for all: the pictures never move between services and, on tablet, start 32px below it
// 3. the eyebrow's letters sit as far below the header as the text sits from the side of the screen
// 4. on a tablet, upright and sideways, a service with more than one card always shows part of the next one, and swiping reaches the last one in full
// Run: node tests/services-cards.mjs   (REACT_DIR=<node_modules> serves React from disk where unpkg is not reachable)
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
const url = `http://localhost:${server.address().port}/#services`;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const bad = [];
for (const [name, w, bar, heights] of [['tablet', 834, 40, [1001, 1042, 1092]], ['mobile', 390, 60, [664, 740, 797, 844]]]) {
  let last = 0;
  for (const h of heights) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true })).newPage();
    if (process.env.REACT_DIR) await page.route('**://unpkg.com/**', (r) => { const n = r.request().url().includes('react-dom') ? 'react-dom' : 'react'; return r.fulfill({ path: `${process.env.REACT_DIR}/${n}/umd/${n}.production.min.js`, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#services [data-svstrip]', { state: 'attached' });
    await page.waitForTimeout(3500);
    const tops = [], ends = [];
    const tabs = await page.locator('#services [data-tab]').count();
    for (let t = 0; t < tabs; t++) {
      await page.evaluate((t) => { const s = document.querySelector('#services'); s.querySelectorAll('[data-tab]')[t].click(); scrollTo({ top: s.getBoundingClientRect().top + scrollY - document.querySelector('[data-view] > header').offsetHeight, behavior: 'instant' }); }, t);
      await page.waitForTimeout(1500);
      const m = await page.evaluate(() => {
        const s = document.querySelector('#services'), T = s.getBoundingClientRect();
        const eb = [...s.querySelectorAll('div')].find((e) => /JetBrains/.test(e.style.fontFamily)), r = eb.getBoundingClientRect(), fs = parseFloat(getComputedStyle(eb).fontSize);
        const strip = s.querySelector('[data-svstrip]').getBoundingClientRect().top, p = [...s.querySelectorAll('[data-svpbox] p')].filter((e) => e.offsetHeight).pop();
        return { strip, end: p.getBoundingClientRect().bottom, cards: [...s.querySelector('[data-svstrip]').children].map((c) => c.getBoundingClientRect()).map((c) => [c.width, c.height, c.bottom]), side: r.left, gap: r.top + (r.height - 1.32 * fs) / 2 + 0.29 * fs - T.top };
      });
      const at = `${name} ${w}x${h} tab ${t + 1}`;
      tops.push(m.strip); ends.push(m.end);
      m.cards.forEach(([cw, ch, b], i) => {
        if (Math.abs(cw - ch) > 1) bad.push(`${at}: card ${i + 1} is ${cw}x${ch}, not 1:1`);
        if (b > h - bar) bad.push(`${at}: card ${i + 1} goes under the bottom bar`);
      });
      if (Math.abs(m.gap - m.side) > 2) bad.push(`${at}: eyebrow ${m.gap.toFixed(1)} below the header, text ${m.side} from the side`);
      if (t === 0 && m.cards[0]) { if (m.cards[0][0] < last) bad.push(`${at}: the card got smaller on a taller screen`); last = m.cards[0][0]; console.log(at, 'card', Math.round(last), 'eyebrow gap', m.gap.toFixed(1), 'side', m.side); }
    }
    if (Math.max(...tops) - Math.min(...tops) > 1) bad.push(`${name} ${w}x${h}: the pictures move between services (${tops.map(Math.round)})`);
    if (name === 'tablet' && Math.abs(tops[0] - Math.max(...ends) - 32) > 1.5) bad.push(`${name} ${w}x${h}: pictures start ${(tops[0] - Math.max(...ends)).toFixed(1)}px below the longest text, not 32`);
    await page.context().close();
  }
}
for (const [w, h] of [[834, 1042], [834, 1170], [1024, 1342], [1112, 764], [1180, 820], [1024, 660]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true })).newPage();
  if (process.env.REACT_DIR) await page.route('**://unpkg.com/**', (r) => { const n = r.request().url().includes('react-dom') ? 'react-dom' : 'react'; return r.fulfill({ path: `${process.env.REACT_DIR}/${n}/umd/${n}.production.min.js`, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#services [data-svstrip]', { state: 'attached' });
  await page.waitForTimeout(3500);
  const tabs = await page.locator('#services [data-tab]').count();
  let many = 0;
  for (let t = 0; t < tabs; t++) {
    await page.evaluate((t) => document.querySelectorAll('#services [data-tab]')[t].click(), t);
    await page.waitForTimeout(900);
    const cards = () => page.evaluate(() => [...document.querySelector('#services [data-svstrip]').children].map((c) => c.getBoundingClientRect()).map((c) => [c.left, c.right, c.width, c.height]));
    const c = await cards(), at = `tablet ${w}x${h} tab ${t + 1}`;
    c.forEach((x, i) => { if (!x[2] || Math.abs(x[2] - x[3]) > 1) bad.push(`${at}: card ${i + 1} is ${x[2]}x${x[3]}, not 1:1`); });
    if (c.length < 2) continue;
    many++;
    if (w - c[1][0] < (w > h ? 24 : 60)) // sideways the card ends in the middle of column 12 (owner), so half a column is left
       bad.push(`${at}: only ${Math.round(w - c[1][0])}px of the next card show`);
    await page.evaluate(() => { const s = document.querySelector('#services [data-svstrip]'); s.scrollTo({ left: 1e5, behavior: 'instant' }); });
    await page.waitForTimeout(700);
    const e = (await cards()).pop();
    if (e[0] < 0 || e[1] > w) bad.push(`${at}: the last card cannot be reached in full`);
  }
  if (!many) bad.push(`tablet ${w}x${h}: no service with more than one card to check`);
  await page.context().close();
}
await browser.close(); server.close();
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log('OK: service cards 1:1, follow the height; eyebrow gap equals the side margin');
