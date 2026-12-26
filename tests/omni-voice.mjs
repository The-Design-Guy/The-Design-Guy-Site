// A spoken conversation with DG OMNI: the microphone stays on from the first word to the end, talking over an answer stops it, and it can always be seen and ended.
// Everything outside the page is faked: microphone (a tone we turn up and down), ElevenLabs, the chat, and the browser's own recogniser.
//   REACT_DIR=…/node_modules node tests/omni-voice.mjs
import { createRequire } from 'node:module';
import http from 'node:http'; import path from 'node:path'; import { readFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(new URL('..', import.meta.url).pathname), REACT = process.env.REACT_DIR;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer(async (q, r) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  try { if (!f.startsWith(root)) throw 0; const b = await readFile(f); r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const bad = []; const ok = (yes, what) => { console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}`); if (!yes) bad.push(what); };

const fake = () => {
  sessionStorage.setItem('dg-omni-greeted', '1');
  const F = (window.F = { opened: 0, live: 0, sockets: [], recs: [], sent: 0 });
  navigator.mediaDevices.getUserMedia = async () => {
    const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(), d = c.createMediaStreamDestination(); g.gain.value = 0; o.frequency.value = 300; o.connect(g).connect(d); o.start();
    F.loud = (v) => { g.gain.value = v; }; F.opened++; F.live++;
    const t = d.stream.getTracks()[0], stop = t.stop.bind(t); t.stop = () => { if (t.readyState === 'live') F.live--; stop(); };
    return d.stream;
  };
  const Real = window.WebSocket;
  window.WebSocket = function (u) { if (!/fake/.test(u)) return new Real(u); this.readyState = 0; F.sockets.push(this); setTimeout(() => { this.readyState = 1; }, 60); this.sent = 0; this.send = () => { this.sent++; }; this.close = () => { this.readyState = 3; }; };
  
  F.part = (t) => { const w = F.sockets.at(-1); w.onmessage({ data: JSON.stringify({ message_type: 'partial_transcript', text: t }) }); }; F.commit = (t) => { const w = F.sockets.at(-1); w.onmessage({ data: JSON.stringify({ message_type: 'committed_transcript', text: t }) }); };
  F.say = (t) => { const w = F.sockets.at(-1); w.onmessage({ data: JSON.stringify({ message_type: 'partial_transcript', text: t }) }); setTimeout(() => w.onmessage && w.onmessage({ data: JSON.stringify({ message_type: 'committed_transcript', text: t }) }), 150); };
  window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { F.recs.push(this); setTimeout(() => this.onstart && this.onstart()); } stop() { setTimeout(() => this.onend && this.onend()); } abort() {} };
  F.type = (t) => { const r = F.recs.at(-1); r.onresult({ results: [Object.assign([{ transcript: t }], { isFinal: true })] }); };
};
const run = async (name, { voice, viewport = { width: 1440, height: 900 }, touch = false }, steps) => {
  const c = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch }), p = await c.newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => ok(false, `${name}: ${e.message}`));
  await p.addInitScript(fake);
  if (REACT) await p.route('**://unpkg.com/**', (r) => r.fulfill({ path: `${REACT}/${r.request().url().includes('react-dom') ? 'react-dom/umd/react-dom' : 'react/umd/react'}.production.min.js`, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  let asked = [];
  await p.route('**/api/omni', async (r) => { if (r.request().method() === 'GET') return r.fulfill({ json: { chat: voice, voice } }); asked = r.request().postDataJSON().messages; const go = /projects/.test(asked.at(-1).text) ? '#services' : undefined; return r.fulfill({ json: { say: 'A long answer about the work.', lang: 'en', sig: 'x', go } }); });
  await p.route('**/api/omni-listen', (r) => r.fulfill({ json: { url: 'ws://fake' } }));
  const pcm = Buffer.alloc(24000 * 2 * 3); for (let i = 0; i < pcm.length / 2; i++) pcm.writeInt16LE(Math.sin(i / 8) * 3000, i * 2); // three seconds of sound
  await p.route('**/api/omni-speak', (r) => r.fulfill({ body: pcm, contentType: 'audio/pcm' }));
  await p.goto(url + '#work', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.iv-dock[data-enter="run"] .iv-mic', { timeout: 30000 }); await p.waitForTimeout(1300);
  const phase = (x) => p.waitForFunction((x) => { const s = document.querySelector('[data-omni-look]').shadowRoot.querySelector('.iv-root'); return s && s.dataset.phase === x; }, x);
  const pill = () => p.locator('.iv-live').isVisible(), open = () => p.evaluate(() => document.querySelector('[data-omni-look]').shadowRoot.querySelector('.iv-dock').dataset.active === 'true');
  const F = (f, a) => p.evaluate(f, a);
  await steps({ p, phase, pill, open, F, asked: () => asked, name });
  await c.close();
};
const mic = (p) => p.locator('.iv-mic').click();

await run('voice', { voice: true }, async ({ p, phase, pill, open, F, asked }) => {
  await mic(p); await phase('listening'); await p.waitForFunction(() => F.sockets.length === 1); await p.waitForTimeout(500);
  ok(await pill(), 'the page says the microphone is on');
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/omni-listen.png` });
  await F(() => F.say('Hi, I am Dana')); await phase('thinking'); ok(await F(() => F.live) === 1, 'the microphone stays on while OMNI thinks');
  await phase('speaking'); await p.waitForTimeout(700); ok(await F(() => F.live) === 1 && (await pill()), 'and while OMNI speaks, and the page says so');
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/omni-speak.png` });
  await F(() => F.loud(0.02)); await p.waitForTimeout(700); ok(await p.locator('.iv-root').getAttribute('data-phase') === 'speaking', 'a faint echo does not stop the answer');
  await F(() => F.loud(0.4)); const t = Date.now(); await phase('listening'); ok(Date.now() - t < 700, `talking over the answer stops it (${Date.now() - t} ms)`);
  await p.waitForFunction(() => F.sockets.length === 2 && F.sockets[1].sent > 10); ok(true, 'and what was said before the connection was ready is sent too');
  await F(() => { F.loud(0); F.say('What do you do'); }); await phase('speaking'); await phase('listening'); ok(true, 'after a full answer it listens again without a press');
  ok(await F(() => F.opened) === 1, 'one microphone for the whole conversation');
  await p.waitForFunction(() => F.sockets.length === 3); await F(() => F.say('Show me the projects')); await phase('speaking');
  await p.waitForFunction(() => location.hash === '#services'); await p.waitForTimeout(700);
  ok(!(await open()) && (await pill()) && await F(() => F.live) === 1, 'when OMNI shows a section the page is free and the microphone stays on');
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/omni-page.png` });
  await F(() => F.say('And')); await p.waitForFunction(() => document.querySelector('[data-omni-look]').shadowRoot.querySelector('.iv-dock').dataset.active === 'true'); ok(true, 'talking there brings the conversation back');
  await phase('speaking'); await p.locator('.iv-live').click(); await p.waitForTimeout(500);
  ok(await F(() => F.live) === 0 && !(await pill()) && !(await open()), 'one press on End closes the microphone');
  ok(asked().every((m, i, a) => !i || m.role !== a[i - 1].role), 'the turns of the conversation alternate');
});
await run('pauses', { voice: true }, async ({ p, phase, pill, F, asked }) => {
  await p.clock.install(); await mic(p); await phase('listening'); await p.waitForFunction(() => F.sockets.length === 1); await p.clock.runFor(200);
  const say = async (t, wait) => { await F((t) => F.part(t), t); await p.clock.runFor(1000); await F((t) => F.commit(t), t); await p.clock.runFor(wait - 1000); };
  await say('I run a clinic.', 1400); await say('A small one', 2600); await say('I need a site', 4800);
  ok(await p.locator('.iv-root').getAttribute('data-phase') === 'listening', 'before 5 seconds of silence it is still the same turn');
  await p.clock.runFor(300); await phase('thinking'); await p.clock.runFor(1500); await p.waitForTimeout(100);
  ok(asked().at(-1).text === 'I run a clinic, A small one. I need a site', `after 5 seconds it answers, 1 second is a comma and 2 a full stop: "${asked().at(-1).text}"`);
});
await run('quiet', { voice: true }, async ({ p, phase, pill, F }) => {
  await p.clock.install(); await mic(p); await phase('listening'); await p.waitForFunction(() => F.sockets.length === 1); await p.clock.runFor(9000); await p.waitForTimeout(100);
  ok(await F(() => F.live) === 1, 'after 9 quiet seconds the microphone is still on');
  await p.clock.runFor(1500); await p.waitForTimeout(200); ok(await F(() => F.live) === 0 && !(await pill()), 'after 10 it turns itself off');
});
for (const touch of [false, true]) await run('browser', { voice: false, touch, ...(touch ? { viewport: { width: 390, height: 844 } } : {}) }, async ({ p, phase, pill, F }) => {
  const at = touch ? 'phone, no voice yet: ' : 'computer, no voice yet: ';
  await mic(p); await phase('listening'); await p.waitForFunction(() => F.recs.length === 1); await F(() => F.type('Hello')); await phase('thinking'); await phase('listening');
  await p.waitForFunction(() => F.recs.length === 2); ok(await pill(), at + 'listens again after an answer without a press');
  await p.waitForTimeout(1600); await F(() => { const r = F.recs[1]; r.onresult({ results: [Object.assign([{ transcript: 'I need' }], { isFinal: true })] }); r.onend(); }); await p.waitForFunction(() => F.recs.length === 3); await F(() => F.recs[2].onresult({ results: [Object.assign([{ transcript: 'a site' }], { isFinal: false })] }));
  ok(await p.locator('.iv-captions').innerText().then((t) => /^I need.? a site$/.test(t.replace(/\s+/g, ' ').trim())), at + 'when the browser stops after a pause, the same turn goes on');
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/omni-b${+touch}.png` });
  await p.keyboard.press('Escape'); await p.waitForTimeout(500); ok(await F(() => F.live) === 0 && !(await pill()), at + 'Esc ends it');
});
await browser.close(); server.close();
if (bad.length) { console.error(`${bad.length} failed`); process.exit(1); }
console.log('omni voice OK');
