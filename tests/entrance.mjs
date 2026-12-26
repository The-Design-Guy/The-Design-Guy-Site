// The way the sections come in (entrance.js), in a real browser (Playwright), on a computer and a tablet both ways:
// 1. every section below the first screen waits invisible and comes in when it is reached, one thing after another
// 2. when it is over nothing is left behind: every text, picture and button is as visible, and in the same place, as for a visitor with reduced motion
// 3. with reduced motion nothing waits and nothing moves; on a phone the script stays out
// 4. jumping straight to the end and back never leaves a hidden section on screen
// Run: node tests/entrance.mjs [WxH …]   (REACT_DIR=<node_modules> serves React from disk)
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
const sizes = process.argv.length > 2 ? process.argv.slice(2) : ['1440x900', '1112x764', '834x1092', '390x844'];
const pages = ['work', 'project/the-15-project', 'project/biotec', 'project/huliot'];
const bad = [];
const helpers = () => {
  sessionStorage.setItem('dg-omni-greeted', '1');
  window.entered = {};
  addEventListener('section-enter', (e) => { const s = e.target, l = mine(s); entered[s.dataset.seckey + (s.dataset.reelsection || '')] = new Set(l.map((a) => a.effect.getTiming().delay)).size; });
  window.mine = (s) => s.getAnimations({ subtree: true }).filter((a) => !a.animationName && !a.transitionProperty && a.effect.getKeyframes()[0] && a.effect.getKeyframes()[0].transform === undefined && a.playState !== 'finished' || (a.effect.getTiming().duration === 1));
  window.secs = () => [...document.querySelectorAll('[data-view] > section')].filter((e) => e.offsetHeight > 50 && e.id !== 'intro');
  window.goSec = (i) => { const e = secs()[i]; scrollTo({ top: e.getBoundingClientRect().top + scrollY - document.querySelector('[data-view] > header').offsetHeight, behavior: 'instant' }); };
  window.read = (i) => { // what a visitor sees of a section: each thing with words or a picture, its place and how visible it is
    const s = secs()[i], o = s.getBoundingClientRect(), out = {};
    const turns = s.matches('[data-ovsec],[data-screen-label="P2 Overview"]'); // its steps change by themselves after a few seconds: only the place is compared
    s.querySelectorAll('[data-eb],h1,h2,h3,p,li,a,button,[data-pmedia],[data-ctmedia],[data-svbox],[data-parallax]').forEach((e, n) => {
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right < 0 || r.left > innerWidth) return;
      let v = 1; for (let q = e; q && q !== document.body; q = q.parentElement) v *= +getComputedStyle(q).opacity;
      out[n + ' ' + e.tagName + ' ' + (e.textContent || '').trim().slice(0, 24)] = [Math.round(r.left - o.left), Math.round(r.top - o.top), v > .5 && !turns ? 1 : 0];
    });
    return out;
  };
};
for (const size of sizes) {
  const [w, h] = size.split('x').map(Number), touch = w < 1200;
  await Promise.all(pages.map(async (hash) => {
    const name = `${size} ${hash}`, got = {};
    for (const calm of [true, false]) {
      const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, reducedMotion: calm ? 'reduce' : 'no-preference' })).newPage();
      page.on('pageerror', (e) => bad.push(`${name}: ${e.message}`));
      await page.addInitScript(helpers);
      if (process.env.REACT_DIR) await page.route('**://unpkg.com/**', (r) => { const n = r.request().url().includes('react-dom') ? 'react-dom' : 'react'; return r.fulfill({ path: `${process.env.REACT_DIR}/${n}/umd/${n}.production.min.js`, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
      await page.goto(`http://localhost:${server.address().port}/#${hash}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.documentElement.dataset.omniIn === '1', null, { timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(3000);
      const n = await page.evaluate(() => secs().length), waits = await page.evaluate(() => secs().filter((s) => [...s.children].some((c) => +getComputedStyle(c).opacity === 0 && mine(s).length)).length);
      if (w >= 700 && !calm && waits < n - 2) bad.push(`${name}: only ${waits} of ${n} sections wait to come in`);
      if ((w < 700 || calm) && waits) bad.push(`${name}${calm ? ' reduced motion' : ''}: ${waits} sections wait hidden`);
      got[calm] = [];
      for (let i = 0; i < n; i++) {
        await page.evaluate((k) => goSec(k), i);
        await page.waitForTimeout(calm ? 3200 : 3600);
        got[calm].push(await page.evaluate((k) => read(k), i));
        const left = await page.evaluate((k) => mine(secs()[k]).length, i);
        if (left) bad.push(`${name}: section ${i} still has ${left} movements running${calm ? ' with reduced motion' : ''}`);
      }
      const entered = await page.evaluate(() => window.entered);
      if (calm || w < 700) { if (Object.keys(entered).length) bad.push(`${name}: sections move where they should not`); }
      else {
        if (Object.keys(entered).length < n - 1) bad.push(`${name}: only ${Object.keys(entered).length} of ${n} sections came in`);
        for (const [k, v] of Object.entries(entered)) if (v < 2 && !/^undefined|manifesto/.test(k)) bad.push(`${name}: in ${k} everything comes in at once`);
        // a fast jump, on a fresh page
        await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4500);
        for (const i of [n - 1, 1, Math.floor(n / 2)]) {
          await page.evaluate((k) => goSec(k), i); await page.waitForTimeout(2400);
          const hid = await page.evaluate(() => secs().filter((s) => { const r = s.getBoundingClientRect(); return r.top < innerHeight * .6 && r.bottom > innerHeight * .4 && [...s.children].some((c) => mine(s).length && +getComputedStyle(c).opacity === 0); }).length);
          if (hid) bad.push(`${name}: a section on screen is still hidden after a jump`);
        }
      }
      await page.context().close();
    }
    let n = 0; if (w < 700) return; // the phone has its own older way in
    got[true].forEach((a, i) => { const b = got[false][i] || {}; for (const k of Object.keys(a)) { const x = a[k], y = b[k]; n++;
      if (!y) continue; // words and cards that take turns
      if (x[2] && !y[2]) bad.push(`${name}: section ${i} "${k}" stayed hidden`);
      if (x[2] && y[2] && (Math.abs(x[0] - y[0]) > 5 || Math.abs(x[1] - y[1]) > 5)) bad.push(`${name}: section ${i} "${k}" ends at ${y[0]},${y[1]} and not at ${x[0]},${x[1]}`);
    } });
    console.log(name, n, 'things compared');
  }));
}
await browser.close(); server.close();
if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); }
console.log('entrance OK');
