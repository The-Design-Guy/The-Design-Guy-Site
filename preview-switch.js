// TEMPORARY, remove before the site is launched: delete this file and its <script> tag in index.html.
// A small Desktop / Tablet / Mobile switch on the left edge, with a button for the layout grid. Tablet and Mobile open the real page in a frame of that size.
(() => {
  if (window.top !== window.self) return;
  const SIZES = { Tablet: [834, 1112, 22], Mobile: [390, 844, 34] };
  const css = document.createElement('style');
  css.textContent = `
.pvsw{position:fixed;left:0;top:50%;transform:translateY(-50%) rotate(180deg);writing-mode:vertical-rl;z-index:100001;display:flex;background:rgba(16,16,16,.92);border:1px solid rgba(255,255,255,.18);border-right:none;border-radius:8px 0 0 8px;overflow:hidden}
.pvsw button{writing-mode:inherit;width:26px;padding:14px 0;border:none;background:transparent;color:rgba(255,255,255,.65);font:500 10px/26px 'JetBrains Mono',monospace;letter-spacing:.18em;cursor:pointer;transition:color .2s,background .2s}
.pvsw button:hover{color:#fff}
.pvsw button[aria-pressed="true"]{background:#fff;color:#101010}
.pvsw button.pvgridbtn{border-left:1px solid rgba(255,255,255,.18)}
.pvsw button.pvgridbtn[aria-pressed="true"]{background:#ff2e88;color:#fff}
.pvsw button:focus-visible{outline:2px solid #fff;outline-offset:-4px}
.pvstage{position:fixed;inset:0;z-index:100000;background:#2a2a2a;display:none}
.pvstage.on{display:block}
.pvframe{position:absolute;left:50%;top:50%;border:none;background:#101010;box-shadow:0 0 0 10px #050505,0 24px 80px rgba(0,0,0,.6)}
@media (max-width:1024px){.pvsw,.pvstage{display:none !important}}`;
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
  // the columns the site itself uses at this size, read from the page's own settings
  let gridOn = false;
  const drawGrid = (doc) => {
    const old = doc.getElementById('pv-grid'); if (old) old.remove();
    const root = doc.querySelector('[data-view]');
    if (!gridOn || !root) return;
    const cs = doc.defaultView.getComputedStyle(root), v = (k) => cs.getPropertyValue(k).trim();
    const head = Math.round(headHeight(doc));
    const box = doc.createElement('div'); box.id = 'pv-grid'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = `position:fixed;left:0;right:0;top:0;bottom:0;z-index:99000;pointer-events:none;box-sizing:border-box;display:grid;grid-template-columns:repeat(${v('--pcols')},minmax(0,1fr));column-gap:${v('--gutter')};padding:0 ${v('--margin')}`;
    for (let i = 1; i <= Number(v('--pcols')); i++) {
      const col = doc.createElement('div');
      col.style.cssText = `background:rgba(255,46,136,.08);box-shadow:inset 1px 0 rgba(255,46,136,.6),inset -1px 0 rgba(255,46,136,.6);padding-top:${head + 6}px;text-align:center`;
      const n = doc.createElement('span'); n.textContent = i;
      n.style.cssText = "display:inline-block;min-width:22px;padding:0 5px;border-radius:4px;background:#ff2e88;color:#fff;font:700 13px/22px 'JetBrains Mono',monospace";
      col.appendChild(n); box.appendChild(col);
    }
    doc.body.appendChild(box);
  };
  const redrawGrid = () => { drawGrid(document); if (frame && frame.contentDocument && frame.contentDocument.body) drawGrid(frame.contentDocument); };
  const gridWhenReady = (doc, tries = 40) => {
    const root = doc.querySelector('[data-view]');
    if (root && root.style.getPropertyValue('--pcols')) { drawGrid(doc); return; }
    if (tries) setTimeout(() => gridWhenReady(doc, tries - 1), 150);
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
    [...bar.querySelectorAll('[data-size]')].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === name)));
    stage.classList.toggle('on', name !== 'Desktop');
    if (name === 'Desktop') {
      if (at.hash !== location.hash) location.hash = at.hash;
      goTo(window, at.label); redrawGrid();
      return;
    }
    document.querySelectorAll('video,audio').forEach((m) => { m.muted = true; });
    frame = document.createElement('iframe');
    frame.className = 'pvframe'; frame.title = name + ' preview'; frame.allow = 'autoplay; fullscreen';
    frame.src = location.pathname + location.search + (at.hash || '#work');
    frame.addEventListener('load', () => { const st = frame.contentDocument.createElement('style'); st.textContent = '*{scrollbar-width:none !important}::-webkit-scrollbar{display:none !important}'; frame.contentDocument.head.appendChild(st); goTo(frame.contentWindow, at.label); gridWhenReady(frame.contentDocument); frame.contentWindow.focus(); }, { once: true });
    stage.appendChild(frame); fit();
  };
  ['Desktop', 'Tablet', 'Mobile'].forEach((name) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.size = name; b.textContent = name.toUpperCase();
    b.setAttribute('aria-pressed', String(name === current));
    b.addEventListener('click', () => show(name));
    bar.appendChild(b);
  });
  const gridBtn = document.createElement('button');
  gridBtn.type = 'button'; gridBtn.className = 'pvgridbtn'; gridBtn.textContent = 'GRID OFF'; gridBtn.setAttribute('aria-pressed', 'false');
  gridBtn.addEventListener('click', () => {
    gridOn = !gridOn;
    gridBtn.textContent = gridOn ? 'GRID ON' : 'GRID OFF'; gridBtn.setAttribute('aria-pressed', String(gridOn));
    redrawGrid();
  });
  bar.appendChild(gridBtn);
  addEventListener('resize', () => { fit(); setTimeout(redrawGrid, 300); });
  document.body.append(stage, bar);
})();
