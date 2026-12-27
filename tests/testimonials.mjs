// The words on the testimonial cards keep their size and their place on the card while the cards move, on a computer and on a tablet.
// REACT_DIR=<node_modules with react umd> node tests/testimonials.mjs [WxH ...]
import { createRequire } from 'module'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), R = process.env.REACT_DIR, port = 8300 + Math.floor(Math.random() * 90);
const sv = spawn('python3', ['-m', 'http.server', '' + port, '-d', root], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 800));
const b = await chromium.launch(); let bad = 0;
const sizes = process.argv.length > 2 ? process.argv.slice(2) : ['1440x900', '1366x650', '834x1092', '1112x764'];
for (const size of sizes) {
  const [width, height] = size.split('x').map(Number), touch = width < 1200;
  const p = await b.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch }); await p.addInitScript(() => sessionStorage.setItem('dg-omni-greeted', '1'));
  if (R) await p.route('**://unpkg.com/**', (r) => r.fulfill({ path: `${R}/${r.request().url().includes('react-dom') ? 'react-dom/umd/react-dom' : 'react/umd/react'}.production.min.js`, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto(`http://localhost:${port}/#testimonials`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(8000);
  await p.evaluate(() => document.querySelector('#testimonials').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(3000);
  const seen = await p.evaluate(async () => {
    const row = document.querySelector('#testimonials [data-tsrow]'), out = new Set(); let on = true, frames = 0;
    const look = () => {
      frames++; out.add([...row.children].map((c) => { const q = c.querySelector('[data-tsq]'), w = q.lastElementChild; return [getComputedStyle(q).fontSize, w.offsetTop, w.offsetHeight].join(); }).join(' '));
      if (on) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    for (let i = 0; i < 4; i++) {
      if (row.scrollWidth > row.clientWidth + 5 && getComputedStyle(row).overflowX === 'auto') row.scrollBy({ left: row.firstElementChild.offsetWidth, behavior: 'smooth' });
      else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await new Promise((r) => setTimeout(r, 1300));
    }
    on = false; return { looks: [...out], frames };
  });
  const ok = seen.looks.length === 1 && seen.frames > 20; if (!ok) { bad++; console.log(seen.looks.slice(0, 3).join('\n')); }
  console.log(size, ok ? 'ok' : 'WRONG: the words changed ' + (seen.looks.length - 1) + ' times', seen.looks[0].split(',')[0], seen.frames + ' frames'); await p.close();
}
await b.close(); sv.kill(); console.log(bad ? 'testimonials WRONG' : 'testimonials OK'); process.exit(bad ? 1 : 0);
