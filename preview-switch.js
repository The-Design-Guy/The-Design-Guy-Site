// TEMPORARY, remove before the site is launched: delete this file and its <script> tag in index.html.
// Icons on the left edge: layout grid, desktop, tablet, mobile. Tablet and Mobile open the real page in a frame of that size,
// with a button at the bottom left that turns the device 90 degrees. A reload comes back to the same device, turn, grid and section.
(() => {
  if (window.top !== window.self) return;
  const SIZES = { Tablet: [834, 1112, 22], Mobile: [390, 844, 34] };
  const css = document.createElement('style');
  css.textContent = `
.pvsw,.pvturn{position:fixed;left:0;z-index:100001;display:flex;flex-direction:column;background:rgba(16,16,16,.92);border:1px solid rgba(255,255,255,.18);border-left:none;border-radius:0 8px 8px 0}
.pvsw{top:50%;transform:translateY(-50%)}
.pvturn{bottom:24px}
.pvturn[hidden]{display:none}
.pvsw button,.pvturn button{position:relative;width:42px;height:42px;padding:0;border:none;background:transparent;color:rgba(255,255,255,.65);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:color .2s,background .2s}
.pvsw button:first-child,.pvturn button{border-radius:0 7px 0 0}.pvsw button:last-child{border-radius:0 0 7px 0}.pvturn button{border-radius:0 7px 7px 0}
.pvsw svg,.pvturn svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.pvsw button:hover,.pvturn button:hover{color:#fff}
.pvsw button[aria-pressed="true"]{background:#fff;color:#101010}
.pvsw .pvgridbtn{border-bottom:1px solid rgba(255,255,255,.18)}
.pvsw .pvgridbtn[aria-pressed="true"]{background:#ff2e88;color:#fff}
.pvsw button:focus-visible,.pvturn button:focus-visible{outline:2px solid #fff;outline-offset:-4px}
.pvsw button::after,.pvturn button::after{content:attr(aria-label);position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);padding:5px 9px;border-radius:5px;background:#050505;border:1px solid rgba(255,255,255,.18);color:#fff;font:500 11px/1.4 'JetBrains Mono',monospace;letter-spacing:.06em;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .15s}
.pvsw button:hover::after,.pvturn button:hover::after,.pvsw button:focus-visible::after,.pvturn button:focus-visible::after{opacity:1}
.pvstage{position:fixed;inset:0;z-index:100000;background:#2a2a2a;display:none}
.pvstage.on{display:block}
.pvframe{position:absolute;left:50%;top:50%;border:none;background:#101010;box-shadow:0 0 0 10px #050505,0 24px 80px rgba(0,0,0,.6)}
@media (max-width:1024px){.pvsw,.pvturn,.pvstage{display:none !important}}`;
  document.head.appendChild(css);
  const bar = document.createElement('div');
  bar.className = 'pvsw'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Preview size');
  const stage = document.createElement('div'); stage.className = 'pvstage';
  let current = 'Desktop', frame = null, turned = false;
  const ICON = {
    Grid: '<rect x="3.5" y="4" width="17" height="16" rx="1.5"/><path d="M9.2 4v16M14.8 4v16"/>',
    Desktop: '<rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M12 16.5v3.5M8.5 20h7"/>',
    Tablet: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M11 18h2"/>',
    Mobile: '<rect x="7.5" y="3" width="9" height="18" rx="2"/><path d="M11.4 18h1.2"/>',
    Turn: '<rect x="4" y="9.5" width="8.5" height="11.5" rx="1.5"/><path d="M15.5 21h3a1.5 1.5 0 0 0 1.5-1.5v-5a1.5 1.5 0 0 0-1.5-1.5h-3M9 5.5a7 7 0 0 1 9.5 3.8M18.9 5.6v3.9H15"/>',
  };
  const iconButton = (icon, label) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[icon] + '</svg>'; return b; };
  // kept for this browser tab only
  const KEY = 'dg-preview';
  const keep = () => { try { const at = place(frame && frame.contentDocument && frame.contentDocument.body ? frame.contentWindow : window); sessionStorage.setItem(KEY, JSON.stringify({ size: current, turned, grid: gridOn, hash: at.hash, label: at.label })); } catch (e) {} };

  const sections = (doc) => [...doc.querySelectorAll('[data-view] > section')].filter((s) => s.offsetHeight > 50);
  const headHeight = (doc) => { const h = doc.querySelector('[data-view] > header'); return h ? h.getBoundingClientRect().height : 0; };
  // the section in view, so every size opens at the same place
  const place = (win) => {
    const mid = win.innerHeight / 2;
    const sec = sections(win.document).find((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
    return { hash: win.location.hash, label: sec && sec.getAttribute('data-screen-label') };
  };
  const goTo = (win, label, tries = 40, settle = false) => {
    if (!label) return;
    const sec = sections(win.document).find((s) => s.getAttribute('data-screen-label') === label);
    if (!sec) { if (tries) setTimeout(() => goTo(win, label, tries - 1, settle), 150); return; }
    const jump = () => win.scrollTo({ top: sec.getBoundingClientRect().top + win.scrollY - headHeight(win.document), behavior: 'instant' });
    jump(); setTimeout(jump, 700); if (settle) setTimeout(jump, 1800);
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
    const [a, b, r] = SIZES[current], [w, h] = turned ? [b, a] : [a, b];
    const k = Math.min(1, (innerHeight - 48) / h, (innerWidth - 120) / w);
    Object.assign(frame.style, { width: w + 'px', height: h + 'px', borderRadius: r + 'px', transform: `translate(-50%,-50%) scale(${k})` });
  };
  const show = (name, saved) => {
    if (name === current) return;
    const at = saved || place(frame ? frame.contentWindow : window);
    if (frame) { frame.remove(); frame = null; }
    current = name;
    [...bar.querySelectorAll('[data-size]')].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === name)));
    stage.classList.toggle('on', name !== 'Desktop'); turnBox.hidden = name === 'Desktop';
    if (name === 'Desktop') {
      if (at.hash !== location.hash) location.hash = at.hash;
      goTo(window, at.label); redrawGrid();
      return;
    }
    document.querySelectorAll('video,audio').forEach((m) => { m.muted = true; });
    frame = document.createElement('iframe');
    frame.className = 'pvframe'; frame.name = 'dg-preview-touch'; frame.title = name + ' preview'; frame.allow = 'autoplay; fullscreen';
    frame.src = location.pathname + location.search + (at.hash || '#work');
    frame.addEventListener('load', () => { const st = frame.contentDocument.createElement('style'); st.textContent = '*{scrollbar-width:none !important}::-webkit-scrollbar{display:none !important}'; frame.contentDocument.head.appendChild(st); goTo(frame.contentWindow, at.label, 40, true); gridWhenReady(frame.contentDocument); frame.contentWindow.focus(); }, { once: true });
    stage.appendChild(frame); fit();
  };
  const gridBtn = iconButton('Grid', 'Grid');
  gridBtn.className = 'pvgridbtn';
  const setGrid = (on) => { gridOn = on; gridBtn.setAttribute('aria-pressed', String(on)); redrawGrid(); };
  gridBtn.setAttribute('aria-pressed', 'false');
  gridBtn.addEventListener('click', () => setGrid(!gridOn));
  bar.appendChild(gridBtn);
  ['Desktop', 'Tablet', 'Mobile'].forEach((name) => {
    const b = iconButton(name, name);
    b.dataset.size = name; b.setAttribute('aria-pressed', String(name === current));
    b.addEventListener('click', () => show(name));
    bar.appendChild(b);
  });
  const turnBox = document.createElement('div'); turnBox.className = 'pvturn'; turnBox.hidden = true;
  const turnBtn = iconButton('Turn', 'Rotate 90\u00b0');
  turnBtn.addEventListener('click', () => {
    if (!frame) return;
    const at = place(frame.contentWindow);
    turned = !turned; fit();
    setTimeout(() => { goTo(frame.contentWindow, at.label, 40, true); redrawGrid(); }, 350);
  });
  turnBox.appendChild(turnBtn);
  addEventListener('resize', () => { fit(); setTimeout(redrawGrid, 300); });
  document.body.append(stage, bar, turnBox);
  let was = null; try { was = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (was && innerWidth > 1024) {
    turned = !!was.turned;
    if (was.grid) { setGrid(true); gridWhenReady(document); }
    if (SIZES[was.size]) show(was.size, was); else goTo(window, was.label, 40, true);
  }
  addEventListener('pagehide', keep); addEventListener('beforeunload', keep);
})();
