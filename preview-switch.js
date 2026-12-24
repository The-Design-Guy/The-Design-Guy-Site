// TEMPORARY, remove before the site is launched: delete this file and its <script> tag in index.html.
// A small Desktop / Tablet / Mobile switch on the left edge. Tablet and Mobile open the real page in a frame of that size.
(() => {
  if (window.top !== window.self) return;
  const SIZES = { Tablet: [834, 1112, 22], Mobile: [390, 844, 34] };
  const css = document.createElement('style');
  css.textContent = `
.pvsw{position:fixed;left:0;top:50%;transform:translateY(-50%) rotate(180deg);writing-mode:vertical-rl;z-index:100001;display:flex;background:rgba(16,16,16,.92);border:1px solid rgba(255,255,255,.18);border-right:none;border-radius:8px 0 0 8px;overflow:hidden}
.pvsw button{writing-mode:inherit;width:26px;padding:14px 0;border:none;background:transparent;color:rgba(255,255,255,.65);font:500 10px/26px 'JetBrains Mono',monospace;letter-spacing:.18em;cursor:pointer;transition:color .2s,background .2s}
.pvsw button:hover{color:#fff}
.pvsw button[aria-pressed="true"]{background:#fff;color:#101010}
.pvsw button:focus-visible{outline:2px solid #fff;outline-offset:-4px}
.pvstage{position:fixed;inset:0;z-index:100000;background:#2a2a2a;display:none}
.pvstage.on{display:block}
.pvframe{position:absolute;left:50%;top:50%;border:none;background:#101010;box-shadow:0 0 0 10px #050505,0 24px 80px rgba(0,0,0,.6)}
@media (max-width:1023px){.pvsw,.pvstage{display:none !important}}`;
  document.head.appendChild(css);
  const bar = document.createElement('div');
  bar.className = 'pvsw'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Preview size');
  const stage = document.createElement('div'); stage.className = 'pvstage';
  let current = 'Desktop', frame = null;

  const sections = (doc) => [...doc.querySelectorAll('[data-view] > section')].filter((s) => s.offsetHeight > 50);
  const headHeight = (doc) => { const h = doc.querySelector('[data-view] > header'); return h ? h.getBoundingClientRect().height : 0; };
  // the section in view, so every size opens at the same place
  const place = (win) => {
    const mid = win.innerHeight / 2;
    const sec = sections(win.document).find((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
    return { hash: win.location.hash, label: sec && sec.getAttribute('data-screen-label') };
  };
  const goTo = (win, label, tries = 40) => {
    if (!label) return;
    const sec = sections(win.document).find((s) => s.getAttribute('data-screen-label') === label);
    if (!sec) { if (tries) setTimeout(() => goTo(win, label, tries - 1), 150); return; }
    const jump = () => win.scrollTo({ top: sec.getBoundingClientRect().top + win.scrollY - headHeight(win.document), behavior: 'instant' });
    jump(); setTimeout(jump, 700);
  };
  const fit = () => {
    if (!frame) return;
    const [w, h, r] = SIZES[current];
    const k = Math.min(1, (innerHeight - 48) / h, (innerWidth - 120) / w);
    Object.assign(frame.style, { width: w + 'px', height: h + 'px', borderRadius: r + 'px', transform: `translate(-50%,-50%) scale(${k})` });
  };
  const show = (name) => {
    if (name === current) return;
    const at = place(frame ? frame.contentWindow : window);
    if (frame) { frame.remove(); frame = null; }
    current = name;
    [...bar.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === name)));
    stage.classList.toggle('on', name !== 'Desktop');
    if (name === 'Desktop') {
      if (at.hash !== location.hash) location.hash = at.hash;
      goTo(window, at.label);
      return;
    }
    document.querySelectorAll('video,audio').forEach((m) => { m.muted = true; });
    frame = document.createElement('iframe');
    frame.className = 'pvframe'; frame.title = name + ' preview'; frame.allow = 'autoplay; fullscreen';
    frame.src = location.pathname + location.search + (at.hash || '#work');
    frame.addEventListener('load', () => { const st = frame.contentDocument.createElement('style'); st.textContent = '*{scrollbar-width:none !important}::-webkit-scrollbar{display:none !important}'; frame.contentDocument.head.appendChild(st); goTo(frame.contentWindow, at.label); frame.contentWindow.focus(); }, { once: true });
    stage.appendChild(frame); fit();
  };
  ['Desktop', 'Tablet', 'Mobile'].forEach((name) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.size = name; b.textContent = name.toUpperCase();
    b.setAttribute('aria-pressed', String(name === current));
    b.addEventListener('click', () => show(name));
    bar.appendChild(b);
  });
  addEventListener('resize', fit);
  document.body.append(stage, bar);
})();
