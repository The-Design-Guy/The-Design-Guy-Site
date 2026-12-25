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
        const an = ctx.createAnalyser(); an.fftSize = 1024; an.connect(ctx.destination);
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
  // ElevenLabs, as in Work Hub: the microphone goes straight there, with a single-use address. Nothing is recorded.
  class CloudListener {
    constructor(h) { this.h = h; this.final = ''; this.partial = ''; this.done = false; }
    async start() {
      const r = await fetch('/api/omni-listen', { method: 'POST' }).catch(() => null);
      const url = r && r.ok ? (await r.json()).url : null;
      if (this.done) return true;
      if (!url) return false;
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      if (this.done) { this.release(); return true; }
      const ctx = (this.ctx = new AudioContext({ sampleRate: 16000 })), src = ctx.createMediaStreamSource(this.stream), an = ctx.createAnalyser();
      an.fftSize = 1024; src.connect(an); this.h.analyser(an);
      await ctx.audioWorklet.addModule('./omni/pcm-worklet.js');
      if (this.done) { this.release(); return true; }
      const node = (this.node = new AudioWorkletNode(ctx, 'omni-pcm-capture')); src.connect(node);
      const ws = (this.ws = new WebSocket(url));
      node.port.onmessage = (e) => { if (ws.readyState === 1) ws.send(JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: b64(e.data), commit: false, sample_rate: 16000 })); };
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.message_type === 'partial_transcript') { this.partial = m.text || ''; if (this.partial) this.wait(); this.h.heard(`${this.final} ${this.partial}`.trim(), this.final); }
        else if (m.message_type === 'committed_transcript') { this.final = `${this.final} ${m.text || ''}`.trim(); this.partial = ''; this.h.heard(this.final, this.final); if (this.final) this.finish(); }
        else if (m.error || /error$|exceeded$|^rate_limited$/.test(m.message_type || '')) this.finish();
      };
      ws.onclose = ws.onerror = () => this.finish();
      this.wait();
      return true;
    }
    wait() { clearTimeout(this.idle); this.idle = setTimeout(() => this.finish(), 10000); }
    release() { if (this.node) this.node.disconnect(); if (this.stream) this.stream.getTracks().forEach((t) => t.stop()); if (this.ctx) this.ctx.close().catch(() => {}); this.node = this.stream = this.ctx = null; }
    finish(deliver = true) {
      if (this.done) return;
      this.done = true; clearTimeout(this.idle); this.release();
      if (this.ws) { this.ws.onclose = this.ws.onerror = this.ws.onmessage = null; this.ws.close(); }
      if (deliver) this.h.done(`${this.final} ${this.partial}`.trim());
    }
  }
  // Without the ElevenLabs voice: the browser's own speech recognition, where it has one.
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  class BrowserListener {
    constructor(h) { this.h = h; this.text = ''; this.done = false; }
    async start() {
      if (!Recognition) return false;
      const rec = (this.rec = new Recognition());
      rec.lang = messages.length && hebrew(messages[messages.length - 1].text) ? 'he-IL' : 'en-US'; rec.interimResults = true;
      rec.onresult = (e) => { const all = [...e.results]; this.text = all.map((x) => x[0].transcript).join(''); this.h.heard(this.text, all.filter((x) => x.isFinal).map((x) => x[0].transcript).join('')); };
      rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.h.blocked(); };
      rec.onend = () => this.finish();
      rec.start();
      if (!touch) { const m = await OmniLook.measureMic(); if (this.done) { if (m) m.stop(); } else if (m) { this.meter = m; this.h.analyser(m.analyser); } } // phones allow one user of the microphone at a time
      return true;
    }
    finish(deliver = true) {
      if (this.done) return;
      this.done = true;
      if (this.meter) this.meter.stop();
      try { deliver ? this.rec.stop() : this.rec.abort(); } catch {}
      if (deliver) this.h.done(this.text.trim());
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
  const close = () => {
    turn++; hush(); deaf(); quiet(false);
    delete document.documentElement.dataset.omni;
    look.set({ open: false, phase: 'idle', analyser: null, typing: false, heard: '', heardFinal: '' });
  };
  const lastReply = () => { const m = messages[messages.length - 1]; return m && m.role === 'assistant' ? m.text : ''; };

  async function listen() {
    const mine = ++turn;
    hush(); deaf();
    open({ phase: 'listening', heard: '', heardFinal: '', reply: lastReply(), typing: false, analyser: null });
    const type = (note) => { deaf(); look.set({ phase: 'idle', analyser: null, typing: true, note }); };
    const h = {
      analyser: (a) => mine === turn && look.set({ analyser: a }),
      heard: (heard, heardFinal) => mine === turn && look.set({ heard, heardFinal }),
      blocked: () => mine === turn && (turn++, type('Microphone access was blocked. You can keep typing.')),
      done: (text) => { if (mine !== turn) return; listener = null; look.set({ analyser: null }); if (text) answer(text); else look.set({ phase: 'idle' }); },
    };
    for (const Kind of on.voice ? [CloudListener, BrowserListener] : [BrowserListener]) {
      listener = new Kind(h);
      try { if (await listener.start()) return; } catch (e) { if (mine === turn) h.blocked(); return; }
      if (mine !== turn) return;
    }
    type("This browser can't recognise speech, so type to me here.");
  }

  async function answer(text) {
    const mine = ++turn, typing = look.get().typing, began = Date.now();
    hush(); deaf(); heardAny = true;
    messages.push({ role: 'user', text: text.slice(0, 600) });
    open({ phase: 'thinking', reply: '' });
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
      if (a.go) setTimeout(() => { if (mine === turn) go(a.go); }, spoken ? 500 : 1500 + a.say.length * 45);
      else if (spoken && !typing) listen(); // hands free, as in Work Hub
    };
    if (aloud && on.voice && a.sig) {
      speaker = new Speaker(after);
      speaker.play((signal) => fetch('/api/omni-speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: a.say, lang: a.lang, sig: a.sig }), signal }));
    } else after(false);
  }

  function go(hash) {
    close();
    if (location.hash === hash) { const t = document.getElementById(hash.slice(1)); if (t) t.scrollIntoView({ behavior: 'smooth' }); } else location.hash = hash;
  }
  function typeInstead() {
    const heard = look.get().phase === 'listening' ? look.get().heard : '';
    turn++; hush(); deaf();
    open({ phase: 'idle', analyser: null, typing: true, reply: lastReply(), heard: '', heardFinal: '' });
    if (heard) look.type(heard);
  }

  /* ------------------------------------------------ coming in: after the intro, the microphone first and then the greeting */
  function greet() {
    if (store.get('dg-omni-greeted') || look.get().open || document.documentElement.dataset.omni === 'open') return;
    store.set('dg-omni-greeted', '1');
    messages = [{ role: 'assistant', text: GREETING }];
    look.set({ say: { text: GREETING, buttons: [
      { icon: 'mic', label: 'Answer', onClick: listen },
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
    mute.addEventListener('click', () => { aloud = !aloud; store.set('dg-omni-mute', aloud ? '0' : '1'); paintMute(); if (!aloud) hush(), look.set({ phase: look.get().phase === 'speaking' ? 'idle' : look.get().phase }); });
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
      labels: { overlay: 'DG OMNI', dock: 'DG OMNI', open: 'Talk to DG OMNI', stop: 'Stop and send', talk: 'Talk to DG OMNI', interrupt: 'Interrupt and talk', close: 'Cancel and close (Esc)', placeholder: 'Type to DG OMNI', send: 'Send' },
      zIndex: { dock: 94, overlay: 200, activeDock: 210 },
      buttons: { start: [{ icon: 'keyboard', label: 'Switch to text', onClick: typeInstead }] },
      footStart: foot([span('© ' + new Date().getFullYear() + ' The Design Guy LLC')], [notice()]), contacts, notice,
      footEnd: foot(social, [mute]),
      onMic: ({ open: isOpen, phase }) => (isOpen && phase === 'listening' && listener ? listener.finish() : listen()),
      onClose: close, onText: answer,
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
    // keep the text field above a phone's keyboard
    if (window.visualViewport) visualViewport.addEventListener('resize', () => look.set({ keyboard: Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) }));
  }

  // not in the site's own editing windows
  if (/^dg-admin/.test(window.name)) return;
  const wait = setInterval(() => { if (view() && window.OmniLook) { clearInterval(wait); start(); } }, 200);
})();
