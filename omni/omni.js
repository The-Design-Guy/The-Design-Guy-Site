/*
 * DG OMNI on the portfolio site. It has the look, texts and voice of DG OMNI in DG Work Hub, but nothing of its back office:
 * it only talks with visitors about what is written on this site.
 *   omni-look.js   draws it (dock, waveform, squares, captions)
 *   this file      when it comes in, what it says, listening and speaking
 *   /api/omni*     the conversation and the ElevenLabs voice, behind a monthly cap
 * While the conversation is switched off or its cap is reached, it answers with the ready texts below.
 */
(() => {
  const GREETING = "Hi, how are you? What's your name?"; // same text as in api/_lib/omni.mjs
  const ENTER_AFTER = 3000; // after the intro was watched or skipped
  const GREET_AFTER = 1700; // after the microphone landed
  /* How long a visitor is silent, in ms, and what that means (owner, for every system). All the timing of a conversation is here. */
  const PAUSE = {
    comma: 1000,    // then goes on: probably a comma
    sentence: 2000, // the sentence is finished
    answer: 5000,   // OMNI answers; talking before that goes on with the same turn
    off: 10000,     // the microphone turns itself off; counted only while OMNI listens, not while it thinks or speaks
  };
  const BLUE = '#00A6F4', VIOLET = '#B79CFF';
  const touch = matchMedia('(hover: none)').matches || window.name === 'dg-preview-touch';
  const store = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} } };

  const view = () => document.querySelector('[data-view]');
  let look = null, on = { chat: false, voice: false };
  let messages = [], turn = 0, listener = null, speaker = null, aloud = store.get('dg-omni-mute') !== '1', heardAny = false;

  /* ------------------------------------------------ colours: the page's accent, and OMNI's own */
  const hue = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    if (!d) return 0;
    return ((max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) * 60;
  };
  const accent = () => { const v = view(); const c = v ? getComputedStyle(v).getPropertyValue('--accent').trim() : ''; return /^#[0-9a-f]{6}$/i.test(c) ? c : '#FFB600'; };
  const colors = (user) => {
    const own = Math.abs(hue(user) - hue(BLUE)) < 50 ? VIOLET : BLUE; // blue, as in Work Hub, unless the page itself is close to blue
    return { dark: { user, userText: user, focus: user, onUser: '#101010', assistant: own, assistantText: own, surface: '#0b0b0b', dock: '#0b0b0b', dockLine: '#3a3a3a', ink: '#F0EDE8' } };
  };

  /* ------------------------------------------------ ready texts */
  const hebrew = (s) => (s.match(/[\u0590-\u05ff]/g) || []).length > (s.match(/[a-z]/gi) || []).length;
  const READY = [
    [/recruit|hiring|resume|\bcv\b|position|\brole\b|\bjob\b|גיוס|מגייס|קורות|משרה|תפקיד/i, "Great. Royi is based in the Philadelphia area and open to hybrid and remote work. The projects show best how Royi thinks, so I'm taking you there.", 'מעולה. רועי באזור פילדלפיה, ועבודה היברידית או מרחוק מתאימה. הפרויקטים הכי מראים את דרך החשיבה, אז אני לוקחת אותך לשם.', '#work'],
    [/service|offer|branding|marketing|website|ui|ux|שירות|מיתוג|שיווק|אתר/i, "Six disciplines, one system: UI/UX, branding, marketing, experience, content and growth. Let me show you.", 'שישה תחומים, מערכת אחת: ממשק וחוויית משתמש, מיתוג, שיווק, חללים, תוכן וצמיחה. בוא נראה.', '#services'],
    [/contact|call|phone|email|price|cost|budget|talk to|whatsapp|קשר|טלפון|מייל|מחיר|עלות|וואטסאפ/i, "The best way is to talk with Royi directly, by phone, WhatsApp or email. I'm taking you to the details.", 'הכי טוב לדבר עם רועי ישירות, בטלפון, בוואטסאפ או במייל. אני לוקחת אותך לפרטים.', '#cta'],
    [/project|work|portfolio|case|פרויקט|עבודות|תיק/i, "Here are the projects. The 15 Project is a good one to start with.", 'הנה הפרויקטים. The 15 Project הוא מקום טוב להתחיל בו.', '#work'],
  ].map((r) => (r[2] = r[2].replace('בוא נראה', 'מיד רואים'), r));
  const nameIn = (s) => {
    const n = s.replace(/[.!?,]/g, ' ').replace(/^\s*(hi|hey|hello|well|good|great|fine|thanks|thank you|and you|היי|הי|שלום|טוב|תודה|מצוין|בסדר)\b\s*/gi, '').replace(/^.*\b(my name is|my name's|i am|i'm|it's|this is|call me)\s+/i, '').replace(/^.*(קוראים לי|שמי|השם שלי|אני)\s+/, '').trim();
    return n && n.split(/\s+/).length <= 2 && n.length <= 30 && !/\d/.test(n) ? n : '';
  };
  const ready = (text) => {
    const he = hebrew(text), hit = READY.find((r) => r[0].test(text));
    if (hit) return { say: hit[he ? 2 : 1], lang: he ? 'he' : 'en', go: hit[3] };
    if (messages.filter((m) => m.role === 'user').length === 1) {
      const n = nameIn(text);
      return he ? { say: `${n ? `נעים להכיר, ${n}.` : 'נעים להכיר.'} מה הביא אותך לכאן היום?`, lang: 'he' } : { say: `Nice to meet you${n ? `, ${n[0].toUpperCase() + n.slice(1)}` : ''}. What brought you in today?`, lang: 'en' };
    }
    return he ? { say: 'אני יכולה לספר על השירותים, להראות את הפרויקטים, או לקחת אותך לפרטי הקשר של רועי. מה יעזור יותר?', lang: 'he' } : { say: "I can tell you about the services, show you the projects, or take you to Royi's contact details. What would help most?", lang: 'en' };
  };

  /* ------------------------------------------------ speaking: the real sound also draws the waveform */
  class Speaker {
    constructor(onEnd) { this.onEnd = onEnd; this.abort = new AbortController(); this.sources = []; this.done = false; }
    async play(request) {
      try {
        const ctx = (this.ctx = new AudioContext({ sampleRate: 24000 }));
        if (ctx.state === 'suspended') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 250))]);
        if (ctx.state !== 'running') return this.end(false); // the browser blocks sound until the visitor clicked something
        const res = await request(this.abort.signal);
        if (!res.ok || !res.body) return this.end(false);
        const an = (this.an = ctx.createAnalyser()); an.fftSize = 1024; an.connect(ctx.destination);
        look.set({ phase: 'speaking', analyser: an });
        const reader = res.body.getReader();
        let at = ctx.currentTime + 0.05, left = new Uint8Array(0), last = null;
        for (;;) {
          const { value, done } = await reader.read();
          if (done || this.done) break;
          const all = new Uint8Array(left.length + value.length); all.set(left); all.set(value, left.length);
          const even = all.length - (all.length % 2); left = all.slice(even);
          if (!even) continue;
          const pcm = new Int16Array(all.buffer.slice(0, even)), buf = ctx.createBuffer(1, pcm.length, 24000), ch = buf.getChannelData(0);
          for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 0x8000;
          const s = ctx.createBufferSource(); s.buffer = buf; s.connect(an);
          at = Math.max(at, ctx.currentTime); s.start(at); at += buf.duration;
          this.sources.push(s); last = s;
        }
        if (this.done) return;
        if (last) last.onended = () => this.end(true); else this.end(false);
      } catch { this.end(false); }
    }
    stop() { this.onEnd = null; this.end(false); }
    end(ok) {
      if (this.done) return;
      this.done = true; this.abort.abort();
      for (const s of this.sources) try { s.stop(); } catch {}
      if (this.ctx) this.ctx.close().catch(() => {});
      look.set({ analyser: null });
      if (this.onEnd) this.onEnd(ok);
    }
  }

  /* ------------------------------------------------ listening */
  const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
  /*
   * The microphone, open from the first word of a conversation to its end (owner: in every system), also while OMNI thinks and speaks.
   * It only measures, on this device, how loud it is, and keeps the last second and a half in memory, so that someone who
   * talks over OMNI loses no words. Sound leaves the browser only while a listener below takes it.
   */
  class Mic {
    constructor() { this.last = []; this.sink = null; this.timer = 0; this.floor = 0.01; }
    async open(chunks) {
      if (!this.stream) {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 } });
        if (this.closed) return this.close();
        const ctx = (this.ctx = new AudioContext({ sampleRate: 16000 })); this.src = ctx.createMediaStreamSource(this.stream);
        this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024; this.src.connect(this.analyser);
      }
      if (chunks && !this.node) {
        await this.ctx.audioWorklet.addModule('./omni/pcm-worklet.js');
        if (this.closed) return;
        this.node = new AudioWorkletNode(this.ctx, 'omni-pcm-capture'); this.src.connect(this.node);
        this.node.port.onmessage = (e) => { this.last.push(e.data); if (this.last.length > 15) this.last.shift(); if (this.sink) this.sink(e.data); };
      }
    }
    // Calls back once when someone clearly talks. `sound` gives OMNI's own voice while it plays: the microphone has to be louder than its echo.
    watch(sound, heard) {
      this.unwatch();
      const a = new Float32Array(1024), rms = (an) => { an.getFloatTimeDomainData(a); let t = 0; for (const x of a) t += x * x; return Math.sqrt(t / a.length); };
      const began = performance.now(); let since = 0;
      this.timer = setInterval(() => {
        if (!this.analyser) return;
        const now = performance.now(), m = rms(this.analyser), an = sound && sound(), out = an ? rms(an) : 0;
        if (out < 0.01 || now - began < 300) this.floor += (Math.min(m, 0.05) - this.floor) * 0.1; // the room's own noise
        const loud = now - began > 400 && m > Math.max(sound ? 0.04 : 0.02, this.floor * 4, out * 0.9);
        since = loud ? since || now : 0;
        if (since && now - since > 250) { this.unwatch(); heard(); }
      }, 40);
    }
    unwatch() { clearInterval(this.timer); this.timer = 0; }
    close() {
      this.closed = true; this.unwatch(); this.sink = null; this.last = [];
      if (this.node) { this.node.port.onmessage = null; this.node.disconnect(); }
      if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
      if (this.ctx) this.ctx.close().catch(() => {});
      this.stream = this.ctx = this.node = this.analyser = null;
    }
  }
  // ElevenLabs, as in Work Hub: the microphone goes straight there, with a single-use address. Nothing is recorded.
  // It is connected only while someone talks; in longer silences the open microphone is just measured here.
  class CloudListener {
    constructor(h, mic, over) { this.h = h; this.mic = mic; this.done = false; this.queue = over ? [...mic.last] : []; }
    async start() {
      this.mic.sink = (c) => this.queue.push(c); // nothing said while connecting is lost
      const r = await fetch('/api/omni-listen', { method: 'POST' }).catch(() => null);
      const url = r && r.ok ? (await r.json()).url : null;
      if (this.done) return true;
      if (!url) { this.mic.sink = null; return false; }
      this.h.analyser(this.mic.analyser);
      const at = new URL(url); at.searchParams.set('vad_silence_threshold_secs', PAUSE.comma / 1000); // a new piece of text after every pause
      const ws = (this.ws = new WebSocket(at.href));
      const send = (c) => ws.send(JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: b64(c), commit: false, sample_rate: 16000 }));
      this.mic.sink = (c) => { if (ws.readyState !== 1) return this.queue.push(c); this.queue.splice(0).forEach(send); send(c); };
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.message_type === 'partial_transcript') this.h.words(m.text || '');
        else if (m.message_type === 'committed_transcript') this.h.words(m.text || '', true);
        else if (m.error || /error$|exceeded$|^rate_limited$/.test(m.message_type || '')) this.finish();
      };
      ws.onclose = ws.onerror = () => this.finish();
      this.h.on();
      return true;
    }
    finish(deliver = true) {
      if (this.done) return;
      this.done = true; this.mic.sink = null;
      if (this.ws) { this.ws.onclose = this.ws.onerror = this.ws.onmessage = null; this.ws.close(); }
      if (deliver) this.h.done();
    }
  }
  // Without the ElevenLabs voice: the browser's own speech recognition, where it has one.
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  class BrowserListener {
    constructor(h, mic) { this.h = h; this.mic = mic; this.taken = 0; this.done = false; }
    async start() {
      if (!Recognition) return false;
      const rec = (this.rec = new Recognition());
      rec.lang = messages.length && hebrew(messages[messages.length - 1].text) ? 'he-IL' : 'en-US'; rec.interimResults = true; rec.continuous = true;
      rec.onstart = () => this.h.on();
      rec.onresult = (e) => {
        const all = [...e.results];
        for (; this.taken < all.length && all[this.taken].isFinal; this.taken++) this.h.words(all[this.taken][0].transcript, true);
        const rest = all.slice(this.taken).map((x) => x[0].transcript).join('');
        if (rest) this.h.words(rest);
      };
      rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.h.blocked(); else if (e.error !== 'no-speech' && e.error !== 'aborted') this.h.failed(); };
      rec.onend = () => this.finish();
      rec.start();
      if (this.mic) this.h.analyser(this.mic.analyser);
      return true;
    }
    finish(deliver = true) {
      if (this.done) return;
      this.done = true;
      try { this.rec.abort(); } catch {}
      if (deliver) this.h.done();
    }
  }

  /* ------------------------------------------------ the conversation */
  const hush = () => { if (speaker) { speaker.stop(); speaker = null; } };
  const deaf = () => { if (listener) { listener.finish(false); listener = null; } };
  // other sound on the page waits while OMNI is open
  let quieted = [];
  const quiet = (yes) => {
    if (yes) { for (const m of document.querySelectorAll('video,audio')) if (!m.muted) { m.muted = true; quieted.push(m); } }
    else { quieted.forEach((m) => { m.muted = false; }); quieted = []; }
  };
  const open = (patch) => { quiet(true); document.documentElement.dataset.omni = 'open'; look.set({ open: true, say: null, note: '', ...patch }); };
  /*
   * talking: a spoken conversation is on. Its microphone stays open through every answer until the visitor ends it (the pill above the
   * microphone, X, Esc), writes instead, leaves the tab, plays something with sound, or is silent for PAUSE.off.
   */
  let talking = false, mic = null, quietTimer = 0, asked = 0;
  const silence = (count) => { clearTimeout(quietTimer); if (count) quietTimer = setTimeout(() => { if (look.get().open) { micOff(); look.set({ phase: 'idle', analyser: null, note: 'It was quiet, so I turned the microphone off. Press it to talk again.' }); } else close(); }, PAUSE.off); };
  const micOff = () => { turn++; talking = false; silence(false); clearTimeout(answerTimer); deaf(); if (mic) { mic.close(); mic = null; } look.set({ live: false }); };
  const useMic = async (chunks) => { if (!mic) mic = new Mic(); const m = mic; await m.open(chunks); return m; };
  const close = () => {
    asked++; hush(); micOff(); said.clear(); quiet(false);
    delete document.documentElement.dataset.omni;
    look.set({ open: false, phase: 'idle', analyser: null, typing: false, heard: '', heardFinal: '' });
  };
  // talking while OMNI thinks or speaks stops it at once, and what was said so far is heard too
  const guard = async (sound) => {
    if (!talking) return;
    const mine = turn;
    try { const m = await useMic(false); if (mine === turn && talking) m.watch(sound, () => { if (mine === turn) listen({ over: true }); }); } catch {}
  };
  const lastReply = () => { const m = messages[messages.length - 1]; return m && m.role === 'assistant' ? m.text : ''; };

  // What the visitor says in one turn, over all its pauses. A new piece after a pause gets the comma or the full stop the pause stands for.
  const said = {
    settled: '', open: '', at: 0,
    clear() { this.settled = this.open = ''; this.at = 0; },
    get text() { return `${this.settled} ${this.open}`.trim(); },
    add(text, final) { // true when there are new words, not just the same ones written better
      const plain = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); text = text.trim();
      const fresh = !!plain(text) && plain(text) !== plain(this.open), now = Date.now();
      if (fresh) {
        const gap = now - this.at;
        if (this.settled && !this.open && !/[?!]$/.test(this.settled)) {
          if (gap >= PAUSE.sentence) this.settled = this.settled.replace(/[,.;:]*$/, '.');
          else if (gap >= PAUSE.comma) this.settled = this.settled.replace(/[,.;:]*$/, ',');
        }
        this.at = now;
      }
      if (final) { this.settled = `${this.settled} ${text || this.open}`.trim(); this.open = ''; } else if (text) this.open = text;
      return fresh;
    },
  };
  let answerTimer = 0;
  const sendNow = () => { const text = said.text; if (listener) deaf(); answer(text); };
  let duds = 0; // recognisers that ended at once, one after another
  async function listen({ again = false, over = false } = {}) { // again: the visitor was quiet, keep listening; over: they are already talking
    const mine = ++turn, began = Date.now();
    hush(); deaf(); if (mic) mic.unwatch();
    if (!again) { duds = 0; said.clear(); silence(false); }
    clearTimeout(answerTimer);
    if (said.text) wait();
    talking = true;
    const patch = { phase: 'listening', heard: said.text, heardFinal: said.settled, reply: lastReply(), typing: false, live: true };
    if (again && !look.get().open) look.set(patch); else open({ ...patch, ...(again || over ? {} : { analyser: null }) });
    function wait() { clearTimeout(answerTimer); answerTimer = setTimeout(() => { if (talking && look.get().phase === 'listening') sendNow(); }, Math.max(0, said.at + PAUSE.answer - Date.now())); }
    const type = (note) => { micOff(); open({ phase: 'idle', analyser: null, typing: true, note }); };
    const h = {
      analyser: (a) => mine === turn && look.set({ analyser: a }),
      on: () => { if (mine === turn && !again) silence(true); }, // from here on it can be heard: a question about permission does not count as silence
      words: (text, final) => {
        if (mine !== turn) return;
        const fresh = said.add(text, final);
        if (!said.text) return;
        if (fresh) { duds = 0; silence(true); wait(); }
        if (!look.get().open) open({});
        look.set({ heard: said.text, heardFinal: said.settled });
      },
      blocked: () => mine === turn && type('Microphone access was blocked. You can keep typing.'),
      failed: () => { duds++; },
      done: () => { // the recogniser stopped by itself; the turn goes on
        if (mine !== turn) return;
        listener = null;
        if (Date.now() - began < 1500) duds++;
        if (duds > 3) return type("I can't hear you in this browser, so type to me here.");
        // nothing was said: stay open. With the cloud voice the microphone is only measured until someone talks.
        if (cloud && !said.text) mic.watch(null, () => { if (mine === turn) listen({ again: true, over: true }); });
        else setTimeout(() => { if (mine === turn) listen({ again: true }); }, cloud ? 0 : 250);
      },
    };
    let cloud = on.voice;
    try {
      if (cloud) {
        const m = await useMic(true); if (mine !== turn) return;
        listener = new CloudListener(h, m, over);
        if (await listener.start()) return;
        if (mine !== turn) return;
        cloud = false;
      }
      // phones allow one user of the microphone at a time
      if (touch) { if (mic) { mic.close(); mic = null; } } else if (Recognition) await useMic(false);
      if (mine !== turn) return;
      listener = new BrowserListener(h, touch ? null : mic);
      if (await listener.start()) return;
    } catch { h.blocked(); return; }
    if (mine === turn) type("This browser can't recognise speech, so type to me here.");
  }

  async function answer(text) {
    const mine = ++turn, typing = look.get().typing, began = Date.now();
    hush(); deaf(); heardAny = true; silence(false); clearTimeout(answerTimer); said.clear();
    if (typing && talking) micOff(), turn = mine;
    const ask = ++asked, before = messages[messages.length - 1];
    if (before && before.role === 'user') before.text = `${before.text} ${text}`.slice(0, 600); // went on talking before the answer came
    else messages.push({ role: 'user', text: text.slice(0, 600) });
    open({ phase: 'thinking', reply: '', analyser: null });
    if (!touch || on.voice) guard(null);
    let a = null;
    if (on.chat) {
      const r = await fetch('/api/omni', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: messages.slice(-16) }) }).catch(() => null);
      if (r && r.ok) a = await r.json().catch(() => null);
    }
    if (!a || !a.say) a = ready(text);
    const rest = 1100 - (Date.now() - began);
    if (rest > 0) await new Promise((r) => setTimeout(r, rest));
    if (mine !== turn) return;
    messages.push({ role: 'assistant', text: a.say });
    look.set({ phase: 'idle', reply: a.say });
    const after = (spoken) => {
      if (mine !== turn) return;
      speaker = null;
      look.set({ phase: 'idle' });
      if (talking) listen(); // the microphone stays on, as in Work Hub
      if (a.go) setTimeout(() => { if (ask === asked && !(talking && look.get().heard)) go(a.go); }, spoken ? 500 : 1500 + a.say.length * 45);
    };
    if (aloud && on.voice && a.sig) {
      speaker = new Speaker(after);
      speaker.play((signal) => fetch('/api/omni-speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: a.say, lang: a.lang, sig: a.sig }), signal }));
      const sp = speaker; guard(() => sp.an);
    } else after(false);
  }

  function go(hash) {
    // in a spoken conversation the page shows itself and the microphone stays on, with its pill
    if (talking) { delete document.documentElement.dataset.omni; look.set({ open: false }); } else close();
    if (location.hash === hash) { const t = document.getElementById(hash.slice(1)); if (t) t.scrollIntoView({ behavior: 'smooth' }); } else location.hash = hash;
  }
  function typeInstead() {
    const heard = look.get().phase === 'listening' ? look.get().heard : '';
    asked++; hush(); micOff(); said.clear();
    open({ phase: 'idle', analyser: null, typing: true, reply: lastReply(), heard: '', heardFinal: '' });
    if (heard) look.type(heard);
  }

  /* ------------------------------------------------ coming in: after the intro, the microphone first and then the greeting */
  function greet() {
    if (store.get('dg-omni-greeted') || look.get().open || document.documentElement.dataset.omni === 'open') return;
    store.set('dg-omni-greeted', '1');
    messages = [{ role: 'assistant', text: GREETING }];
    look.set({ say: { text: GREETING, buttons: [
      { icon: 'mic', label: 'Answer', onClick: () => listen() },
      { icon: 'keyboard', label: 'Type', onClick: typeInstead },
      { icon: 'close', title: 'Not now', onClick: () => { hush(); look.set({ say: null, phase: 'idle' }); } },
    ] } });
    if (aloud && on.voice) { speaker = new Speaker(() => { speaker = null; look.set({ phase: 'idle' }); }); speaker.play((signal) => fetch('/api/omni-speak', { signal })); }
    // left alone, it steps aside; the microphone stays
    setTimeout(() => { if (!heardAny && look.get().say) look.set({ say: null }); }, 25000);
  }

  function start() {
    const mute = document.createElement('button');
    const paintMute = () => { mute.innerHTML = OmniLook.ICONS[aloud ? 'speaker' : 'muted']; mute.setAttribute('aria-pressed', String(aloud)); };
    mute.type = 'button'; mute.className = 'iv-foot'; mute.title = 'Voice replies'; mute.setAttribute('aria-label', 'Voice replies');
    mute.addEventListener('click', () => { aloud = !aloud; store.set('dg-omni-mute', aloud ? '0' : '1'); paintMute(); if (!aloud) { const cut = look.get().phase === 'speaking'; hush(); if (cut) look.set({ phase: 'idle' }); if (cut && talking) listen(); } });
    // the strip: at rest the copyright line and the footer's own social links; while talking a notice and the sound switch
    const foot = (idle, openPart) => {
      const box = document.createElement('div');
      [[idle, 'idle'], [openPart, 'open']].forEach(([nodes, name]) => { const d = document.createElement('div'); d.dataset.foot = name; d.append(...nodes); box.appendChild(d); });
      return box;
    };
    const span = (html) => { const e = document.createElement('span'); e.innerHTML = html; return e; };
    const social = [...document.querySelectorAll('[data-footer] a[target="_blank"][aria-label]')].filter((a) => a.querySelector('img')).map((a) => {
      const c = document.createElement('a'), i = document.createElement('i');
      c.href = a.href; c.target = '_blank'; c.rel = 'noopener'; c.title = a.getAttribute('aria-label'); c.setAttribute('aria-label', c.title);
      i.style.setProperty('--ic', `url(${a.querySelector('img').src})`); c.appendChild(i); return c;
    });

    const notice = () => span('AI assistant. This site doesn’t save the conversation. <a href="./privacy.html" target="_blank" rel="noopener">Privacy</a>');
    // phones: the contact bar's buttons sit in the strip, two on each side
    const contacts = document.createElement('div');
    document.querySelectorAll('[data-stickybar] a').forEach((a) => {
      const c = document.createElement('a'), i = document.createElement('i'), icon = a.querySelector('[data-stic]').getAttribute('style').match(/--ic:\s*url\(["']?([^"')]+)/)[1];
      c.href = a.href; if (a.download) c.download = a.download; c.title = a.title; c.setAttribute('aria-label', a.title);
      i.style.setProperty('--ic', `url(${new URL(icon, document.baseURI)})`); if (/contact/.test(icon)) i.style.width = i.style.height = '33px';
      c.appendChild(i); contacts.appendChild(c);
    });

    look = OmniLook.create({
      lang: 'en', theme: 'dark', font: 'Manrope,Helvetica,sans-serif', entrance: true, colors: colors(accent()),
      labels: { overlay: 'DG OMNI', dock: 'DG OMNI', open: 'Talk to DG OMNI', stop: 'Send, or end if nothing was said', live: 'Microphone on', end: 'End', talk: 'Talk to DG OMNI', interrupt: 'Interrupt and talk', close: 'Cancel and close (Esc)', placeholder: 'Type to DG OMNI', send: 'Send' },
      zIndex: { dock: 94, overlay: 200, activeDock: 210 },
      buttons: { start: [{ icon: 'keyboard', label: 'Switch to text', onClick: typeInstead }] },
      footStart: foot([span('© ' + new Date().getFullYear() + ' The Design Guy LLC')], [notice()]), contacts, notice,
      footEnd: foot(social, [mute]),
      onMic: ({ open: isOpen, phase }) => (!isOpen || phase !== 'listening' ? listen() : said.text ? sendNow() : close()),
      onClose: close, onEnd: close, onText: answer,
    });
    paintMute();
    document.documentElement.dataset.omniOn = '1';
    look.set({ hint: 'Speak naturally, in English, Hebrew or both.', hidden: true, phone: false });
    fetch('/api/omni').then((r) => (r.ok && /json/.test(r.headers.get('content-type')) ? r.json() : null)).then((x) => { if (x) on = x; }).catch(() => {});

    let entered = false, timer = 0, was = '';
    const sync = () => {
      const v = view(); if (!v) return;
      const head = document.querySelector('header[data-hdrintro]');
      const intro = document.documentElement.dataset.intro === 'wave' || (head && head.dataset.hdrintro === '1');
      const phone = v.dataset.dev === 'Mobile', user = accent(), inset = parseFloat(getComputedStyle(v).getPropertyValue('--margin')) || 16, now = [intro, phone, user, inset].join();
      if (now === was) return;
      was = now;
      look.set({ hidden: intro, phone, inset, colors: colors(user) });
      if (!intro && !entered && !timer) timer = setTimeout(() => {
        entered = true; document.documentElement.dataset.omniIn = '1'; look.enter(); setTimeout(greet, GREET_AFTER);
      }, ENTER_AFTER);
      if (intro && !entered) { clearTimeout(timer); timer = 0; }
    };
    sync(); setInterval(sync, 300);
    document.addEventListener('visibilitychange', () => { if (document.hidden && talking) close(); });
    // a video with sound, started on the page while the microphone is on, would be heard as the visitor
    for (const t of ['play', 'volumechange']) document.addEventListener(t, (e) => { if (talking && !look.get().open && e.target.muted === false && !e.target.paused) close(); }, true);
    // keep the text field above a phone's keyboard
    if (window.visualViewport) visualViewport.addEventListener('resize', () => look.set({ keyboard: Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) }));
  }

  // not in the site's own editing windows
  if (/^dg-admin/.test(window.name)) return;
  const wait = setInterval(() => { if (view() && window.OmniLook) { clearInterval(wait); start(); } }, 200);
})();
