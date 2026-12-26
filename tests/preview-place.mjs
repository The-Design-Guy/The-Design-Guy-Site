// The preview toolbar: changing the device or turning it keeps the page and the section, and never plays the intro again.
// REACT_DIR=<node_modules with react umd> node tests/preview-place.mjs
import { createRequire } from 'module'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), R = process.env.REACT_DIR, port = 8100 + Math.floor(Math.random() * 90);
const sv = spawn('python3', ['-m', 'http.server', '' + port, '-d', root], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch(); let bad = 0, n = 0;
const only = process.argv[2];
const STEPS = ['Computer', 'Full', 'Tablet', 'Turn', 'Mobile', 'Turn', 'Computer', 'Page'];
const where = () => { const mid = innerHeight / 2, v = document.querySelector('[data-view]'); const s = [...v.children].filter((e) => e.tagName === 'SECTION').find((e) => { const r = e.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
  return (v.dataset.pjid && v.dataset.view === 'project' ? v.dataset.pjid + ':' : '') + (s ? s.id || s.dataset.screenLabel || ('reelsection' in s.dataset ? 'reel' : '?') : 'none') + (v.dataset.intro === 'wave' ? ' INTRO' : ''); };
const run = async (hash, first) => {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); await p.addInitScript(() => sessionStorage.setItem('dg-omni-greeted', '1'));
  if (R) await p.context().route('**://unpkg.com/**', (r) => r.fulfill({ path: `${R}/${r.request().url().includes('react-dom') ? 'react-dom/umd/react-dom' : 'react/umd/react'}.production.min.js`, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto(`http://localhost:${port}/${hash}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500);
  if (hash === '#intro' && first > 0) { await p.evaluate((i) => document.querySelectorAll('[data-view] > header a[href^="#"]')[i].click(), first); await p.waitForTimeout(2000); }
  else await p.evaluate((i) => { const s = [...document.querySelectorAll('[data-view] > section')].filter((e) => e.offsetHeight > 50 && e.id !== 'intro')[i]; const st = document.querySelector('[data-view]'); if (st.dataset.intro === 'wave') return; scrollTo({ top: s.getBoundingClientRect().top + scrollY - document.querySelector('[data-view] > header').offsetHeight, behavior: 'instant' }); }, first);
  await p.waitForTimeout(700); const want = await p.evaluate(where), got = [];
  for (const s of STEPS) {
    await p.evaluate((s) => document.querySelector(s === 'Turn' ? '.pvturn button:last-child' : s === 'Full' ? '.pvturn [data-mode=Full]' : `.pvsw [data-size=${s}]`).click(), s);
    await p.waitForTimeout(3300);
    const f = s === 'Page' ? p.mainFrame() : p.frames().find((x) => x !== p.mainFrame()); const g = await f.evaluate(where); n++;
    const part = want === 'reel' && g === 'about' && /Tablet|Turn|Mobile/.test(s); // Meet the real boss is part of About there
    if (g !== want && !part) { bad++; got.push(s + '=' + g); }
  }
  console.log(hash || '/', want, got.length ? 'WRONG ' + got.join(', ') : 'ok'); await p.close();
};
const jobs = []; for (let i = 0; i < 7; i++) jobs.push(['', i]); for (const i of [0, 2, 4]) jobs.push(['#intro', i]); for (const h of ['#project/the-15-project', '#project/biotec']) for (const i of [0, 3, 6]) jobs.push([h, i]);
const list = jobs.filter((j) => !only || j[0] === (only === '/' ? '' : only)); 
await Promise.all([0, 1, 2].map(async () => { while (list.length) { const j = list.shift(); await run(...j).catch((e) => { bad++; console.log(j, 'ERROR', e.message.split('\n')[0]); }); } }));
await b.close(); sv.kill(); console.log(bad ? `${bad} of ${n} wrong` : `OK, ${n} changes`); process.exit(bad ? 1 : 0);
