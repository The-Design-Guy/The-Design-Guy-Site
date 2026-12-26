// TEMPORARY, remove before the site is launched: delete this file and its <script> tag in index.html.
// Icons on the left edge: layout grid, plain page (no preview), computer, tablet, mobile. A device opens the real page inside a scaled-down screen.
// The buttons at the bottom left choose what is around the page: the computer in Chrome (with the Windows taskbar) or full screen (F11);
// tablet and mobile in Safari, in Chrome or saved as an app; and they turn the device 90 degrees.
// The bar heights are close to the real ones, they differ a little between versions. A reload comes back to the same view and section.
(() => {
  if (window.top !== window.self) return;
  // the computer has the proportions of the screen it is shown on
  const own = screen.width > 1024 && screen.width > screen.height;
  const SIZES = { Computer: own ? [screen.width, screen.height, 10] : [1920, 1080, 10], Tablet: [834, 1112, 22], Mobile: [390, 844, 40] };
  const MODES = { Computer: ['Chrome', 'Full'], Tablet: ['Safari', 'Chrome', 'App'], Mobile: ['Safari', 'Chrome', 'App'] };
  const modes = { Computer: 'Chrome', Tablet: 'Safari', Mobile: 'Safari' };
  // what the browser and the system take from the screen: [top, bottom, each side]
  const bars = (name, mode, wide) => {
    if (name === 'Computer') return mode === 'Full' ? [0, 0, 0] : [120, 48, 0];
    if (name === 'Tablet') return mode === 'Safari' ? [70, 0, 0] : mode === 'Chrome' ? [111, 0, 0] : [20, 0, 0];
    if (wide) return mode === 'App' ? [0, 21, 47] : mode === 'Safari' ? [48, 0, 47] : [54, 0, 47];
    return mode === 'Safari' ? [47, 133, 0] : mode === 'Chrome' ? [103, 77, 0] : [47, 0, 0];
  };
  const css = document.createElement('style');
  css.textContent = `
.pvsw,.pvturn{position:fixed;left:0;z-index:100001;display:flex;flex-direction:column;background:rgba(16,16,16,.92);border:1px solid rgba(255,255,255,.18);border-left:none;border-radius:0 8px 8px 0}
.pvsw{top:50%;transform:translateY(-50%)}
.pvturn{bottom:24px}
.pvturn[hidden]{display:none}
.pvsw button,.pvturn button{position:relative;width:42px;height:42px;padding:0;border:none;background:transparent;color:rgba(255,255,255,.65);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:color .2s,background .2s}
.pvsw button:first-child,.pvturn button{border-radius:0 7px 0 0}.pvsw button:last-child{border-radius:0 0 7px 0}.pvturn button{border-radius:0}
.pvsw svg,.pvturn svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.pvsw button:hover,.pvturn button:hover{color:#fff}
.pvsw button[aria-pressed="true"],.pvturn button[aria-pressed="true"]{background:#fff;color:#101010}
.pvsw .pvgridbtn{border-bottom:1px solid rgba(255,255,255,.18)}
.pvsw .pvgridbtn[aria-pressed="true"]{background:#ff2e88;color:#fff}
.pvsw button:focus-visible,.pvturn button:focus-visible{outline:2px solid #fff;outline-offset:-4px}
.pvsw button::after,.pvturn button::after{content:attr(aria-label);position:absolute;left:calc(100% + 8px);top:50%;transform:translateY(-50%);padding:5px 9px;border-radius:5px;background:#050505;border:1px solid rgba(255,255,255,.18);color:#fff;font:500 11px/1.4 'JetBrains Mono',monospace;letter-spacing:.06em;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .15s}
.pvsw button:hover::after,.pvturn button:hover::after,.pvsw button:focus-visible::after,.pvturn button:focus-visible::after{opacity:1}
.pvstage{position:fixed;inset:0;z-index:100000;background:#2a2a2a;display:none}
.pvstage.on{display:block}
.pvdev{position:absolute;left:50%;top:50%;overflow:hidden;background:#000;box-shadow:0 0 0 10px #050505,0 0 0 11px #555,0 24px 80px rgba(0,0,0,.6)}
.pvframe{clip-path:inset(2px 0);position:absolute;border:none;background:#101010}
.pvui{position:absolute;left:0;right:0;box-sizing:border-box;font:500 13px/1 'Segoe UI',system-ui,-apple-system,Arial,sans-serif;color:#e8e8e8;user-select:none;overflow:hidden}
.pvui svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.pvrow{display:flex;align-items:center;box-sizing:border-box}
.pvurl{display:flex;align-items:center;gap:8px;box-sizing:border-box;border-radius:99px;white-space:nowrap;overflow:hidden}
.pvsep{height:1px;width:26px;margin:0 8px;background:rgba(255,255,255,.18)}
@media (max-width:1024px){.pvsw,.pvturn,.pvstage{display:none !important}}`;
  document.head.appendChild(css);
  const bar = document.createElement('div');
  bar.className = 'pvsw'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Preview size');
  const stage = document.createElement('div'); stage.className = 'pvstage';
  let current = 'Page', frame = null, dev = null, turned = false;
  const ICON = {
    Grid: '<rect x="3.5" y="4" width="17" height="16" rx="1.5"/><path d="M9.2 4v16M14.8 4v16"/>',
    Page: '<rect x="3" y="4.5" width="18" height="15" rx="1.5"/><path d="M3 9h18M6 6.8h.01M8.6 6.8h.01"/>',
    Safari: '<circle cx="12" cy="12" r="8.5"/><path d="M15.6 8.4l-2.2 5-5 2.2 2.2-5z"/>',
    Chrome: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.4"/><path d="M12 8.6h7.8M9.05 13.7L5.2 7M14.95 13.7L11 20.4"/>',
    Full: '<path d="M4 9V4.5h4.5M15.5 4.5H20V9M20 15v4.5h-4.5M8.5 19.5H4V15"/>',
    App: '<path d="M4 9V4.5h4.5M15.5 4.5H20V9M20 15v4.5h-4.5M8.5 19.5H4V15"/>',
    Back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>', Next: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>', Reload: '<path d="M19 12a7 7 0 1 1-2-5M19 4v4h-4"/>', Lock: '<rect x="6" y="11" width="12" height="8.5" rx="1.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
    Plus: '<path d="M12 5v14M5 12h14"/>', Close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', Min: '<path d="M6 12h12"/>', Max: '<rect x="6" y="6" width="12" height="12"/>', Dots: '<path d="M12 5.5h.01M12 12h.01M12 18.5h.01" stroke-width="3"/>', DotsH: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>', Star: '<path d="M12 4l2.5 5.200 5.700.8-4.100 4 1 5.700L12 17l-5.100 2.700 1-5.700-4.100-4 5.700-.8z"/>',
    Share: '<path d="M12 14V3.5M8.5 6.5L12 3.5l3.5 3M7 10H5.5v10h13V10H17"/>', Tabs: '<rect x="4" y="8" width="12" height="12" rx="2"/><path d="M8 8V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2"/>', Book: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.500 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.500-6 0-8 1.5zM12 6.5v13"/>', Find: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M15 15l4.5 4.5"/>', Win: '<path d="M4.5 4.5h6.5v6.5H4.5zM13 4.5h6.5v6.5H13zM4.5 13h6.5v6.5H4.5zM13 13h6.5v6.5H13z" fill="currentColor" stroke="none"/>', Folder: '<path d="M3.5 7V5.5h6l2 2h9V19h-17z"/>',
    Computer: '<rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M12 16.5v3.5M8.5 20h7"/>',
    Tablet: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M11 18h2"/>',
    Mobile: '<rect x="7.5" y="3" width="9" height="18" rx="2"/><path d="M11.4 18h1.2"/>',
    Turn: '<rect x="4" y="9.5" width="8.5" height="11.5" rx="1.5"/><path d="M15.5 21h3a1.5 1.5 0 0 0 1.5-1.5v-5a1.5 1.5 0 0 0-1.5-1.5h-3M9 5.5a7 7 0 0 1 9.5 3.8M18.9 5.6v3.9H15"/>',
  };
  const iconButton = (icon, label) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[icon] + '</svg>'; return b; };
  // kept for this browser tab only
  const KEY = 'dg-preview';
  const keep = () => { try { const at = place(frame && frame.contentDocument && frame.contentDocument.body ? frame.contentWindow : window); sessionStorage.setItem(KEY, JSON.stringify({ size: current, turned, modes, grid: gridOn, hash: at.hash, label: at.label, before: at.before })); } catch (e) {} };

  const sections = (doc) => [...doc.querySelectorAll('[data-view] > section')].filter((s) => s.offsetHeight > 50);
  const headHeight = (doc) => { const h = doc.querySelector('[data-view] > header'); return h ? h.getBoundingClientRect().height : 0; };
  let stood = null;
  // the section in view, so every size opens at the same place. Home sections are known by their id, project sections by their label
  const nameOf = (s) => s.getAttribute('data-screen-label') || s.id || (s.hasAttribute('data-reelsection') ? 'reel' : s.getAttribute('data-seckey')) || '';
  const inIntro = (win) => { const v = win.document.querySelector('[data-view]'); return !!v && v.dataset.intro === 'wave'; };
  const place = (win) => {
    const mid = win.innerHeight / 2;
    const sec = sections(win.document).find((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
    // the address keeps saying #intro long after the intro is over: only someone still standing in it opens the next size with it
    const past = win.location.hash === '#intro' && !inIntro(win);
    const hash = past ? '#work' : win.location.hash, label = sec && nameOf(sec);
    // a section that another size shows as part of the one before it is remembered, so going back to the first size finds it again
    if (stood && stood.shown === label && stood.hash === hash) return { hash, label: stood.label, before: stood.before };
    const all = sections(win.document).map(nameOf);
    return { hash, label, before: sec ? all.slice(0, all.indexOf(label)).reverse() : [] };
  };
  let trip = 0; // a newer move, or the owner scrolling by hand, calls the older one off
  const goTo = (win, at, tries = 150, settle = false, ready = () => {}, id = ++trip, missed = 0) => {
    if (!at || !at.label || id !== trip) return ready();
    const all = win.document ? sections(win.document) : [], find = (name) => all.find((s) => nameOf(s) === name);
    let sec = find(at.label);
    if (!sec && missed > 5) { const n = (at.before || []).find(find); sec = n && find(n); }
    stood = sec && nameOf(sec) !== at.label ? { ...at, shown: nameOf(sec) } : null;
    if (!sec) { if (tries) setTimeout(() => goTo(win, at, tries - 1, settle, ready, id, all.length ? missed + 1 : 0), 80); else ready(); return; }
    const stop = () => { if (id === trip) trip++; };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => win.addEventListener(e, stop, { once: true, passive: true, capture: true }));
    const jump = () => { if (id !== trip || !sec.isConnected) return; const to = sec.getBoundingClientRect().top - headHeight(win.document); if (Math.abs(to) > 1) win.scrollTo({ top: to + win.scrollY, behavior: 'instant' }); };
    jump(); setTimeout(jump, 150); setTimeout(() => { jump(); ready(); }, 350); setTimeout(jump, 700); if (settle) { setTimeout(jump, 1300); setTimeout(jump, 2000); }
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
  // the browser and system bars, drawn around the page
  const svg = (k, size) => `<svg viewBox="0 0 24 24" aria-hidden="true"${size ? ` style="width:${size}px;height:${size}px"` : ''}>${ICON[k]}</svg>`;
  const HOST = location.host || 'the-design-guy-site.vercel.app';
  const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const url = (style, inner) => `<div class="pvurl" style="background:rgba(255,255,255,.09);${style}">${inner || svg('Lock', 14) + `<span>${HOST}</span>`}</div>`;
  const row = (h, css, inner) => `<div class="pvrow" style="height:${h}px;${css}">${inner}</div>`;
  const status = (h, pad) => row(h, `padding:0 ${pad}px;justify-content:space-between;font-weight:600;font-size:${h > 30 ? 16 : 12}px`, `<span>${clock().replace(/ .M/, '')}</span><span style="display:flex;align-items:center;gap:6px"><i style="width:16px;height:10px;background:linear-gradient(90deg,currentColor 3px,transparent 3px 4px,currentColor 4px 7px,transparent 7px 8px,currentColor 8px 11px,transparent 11px 12px,currentColor 12px 15px,transparent 15px);clip-path:polygon(0 70%,100% 0,100% 100%,0 100%)"></i><i style="width:23px;height:11px;border:1px solid currentColor;border-radius:3px;box-shadow:inset 0 0 0 1.5px #000;background:currentColor;box-sizing:border-box"></i></span>`);
  const barsHtml = (name, mode, wide, [t, b]) => {
    const g = 'background:#1c1c1e;';
    if (name === 'Computer') return mode === 'Full' ? ['', ''] : [
      row(41, 'background:#1f2023;padding-left:8px;align-items:flex-end', `<div class="pvrow" style="height:34px;width:250px;gap:9px;padding:0 12px;background:#3b3c40;border-radius:9px 9px 0 0"><i style="width:16px;height:16px;border-radius:3px;background:#FFB600"></i><span style="flex:1;overflow:hidden;white-space:nowrap">Royi Berkovitz | The Design</span>${svg('Close', 13)}</div><div class="pvrow" style="height:34px;padding:0 10px">${svg('Plus', 16)}</div><div class="pvrow" style="margin-left:auto;height:41px;gap:30px;padding:0 16px">${svg('Min', 15)}${svg('Max', 15)}${svg('Close', 17)}</div>`)
      + row(46, 'background:#3b3c40;padding:0 12px;gap:16px', svg('Back') + svg('Next') + svg('Reload') + url('flex:1;height:34px;padding:0 14px;background:#28292c;font-size:14px', svg('Lock', 14) + `<span style="flex:1">${HOST}</span>` + svg('Star', 16)) + '<i style="width:24px;height:24px;border-radius:50%;background:#FFB600"></i>' + svg('Dots'))
      + row(33, 'background:#3b3c40;padding:0 14px;gap:22px;font-size:12px;border-bottom:1px solid #55565a', ['Mail', 'Drive', 'Calendar', 'Work'].map((x) => `<span class="pvrow" style="gap:7px">${svg('Folder', 15)}${x}</span>`).join('')),
      row(b, 'background:#1b2230;justify-content:center;gap:22px;position:relative', `<span style="color:#4cc2ff;display:flex">${svg('Win', 26)}</span>${svg('Find', 22)}${svg('Folder', 24)}<span style="display:flex;color:#ffd35c">${svg('Chrome', 25)}</span><span style="position:absolute;right:16px;text-align:right;line-height:1.4;font-size:12px">${clock()}<br>${new Date().toLocaleDateString('en-US')}</span>`)];
    if (name === 'Tablet') return [status(20, 16) + (mode === 'Safari' ? row(50, g + 'padding:0 20px;gap:22px', svg('Book', 20) + svg('Back', 20) + svg('Next', 20) + url('flex:1;max-width:460px;height:36px;margin:0 auto;padding:0 14px;justify-content:center;border-radius:10px') + svg('Share', 20) + svg('Plus', 20) + svg('Tabs', 20))
      : mode === 'Chrome' ? row(41, 'background:#1f2023;padding-left:10px;align-items:flex-end', '<div class="pvrow" style="height:35px;width:220px;padding:0 14px;background:#35363a;border-radius:9px 9px 0 0;justify-content:space-between"><span>The Design Guy</span>' + svg('Close', 13) + '</div>') + row(50, 'background:#35363a;padding:0 18px;gap:20px', svg('Back', 20) + svg('Next', 20) + svg('Reload', 20) + url('flex:1;height:36px;padding:0 14px;justify-content:center') + svg('Share', 20) + svg('DotsH', 20)) : ''), ''];
    if (wide) return [mode === 'App' ? '' : row(t, g + 'padding:0 60px;gap:26px', svg('Back', 20) + svg('Next', 20) + url('flex:1;height:34px;padding:0 14px;justify-content:center;border-radius:10px') + svg('Share', 20) + svg(mode === 'Safari' ? 'Tabs' : 'DotsH', 20)), ''];
    if (mode === 'Safari') return [status(47, 32), row(56, g + 'padding:0 16px', url('flex:1;height:44px;padding:0 14px;justify-content:center;border-radius:12px;font-size:15px')) + row(77, g + 'padding:0 24px 30px;justify-content:space-between;color:#4da3ff', ['Back', 'Next', 'Share', 'Book', 'Tabs'].map((k) => svg(k, 23)).join(''))];
    if (mode === 'Chrome') return [status(47, 32) + row(56, g + 'padding:0 14px', url('flex:1;height:42px;padding:0 14px;justify-content:center;font-size:15px')), row(b, g + 'padding:0 24px 30px;justify-content:space-between', ['Back', 'Next', 'Plus', 'Tabs', 'DotsH'].map((k) => svg(k, 23)).join(''))];
    return [status(47, 32), ''];
  };
  const fit = () => {
    if (!frame) return;
    const [a, b, r] = SIZES[current], canTurn = current !== 'Computer', wide = canTurn && turned, [w, h] = wide ? [b, a] : [a, b];
    const mode = modes[current], [t, bt, side] = bars(current, mode, wide);
    const k = Math.min(1, (innerHeight - 48) / h, (innerWidth - 130) / w);
    Object.assign(dev.style, { width: w + 'px', height: h + 'px', borderRadius: r + 'px', transform: `translate(-50%,-50%) scale(${k})` });
    Object.assign(frame.style, { left: side + 'px', top: t + 'px', width: w - 2 * side + 'px', height: h - t - bt + 'px' });
    const html = barsHtml(current, mode, wide, [t, bt]);
    dev.querySelectorAll('.pvui').forEach((x) => x.remove());
    [[t, 'top'], [bt, 'bottom']].forEach(([size, at], i) => { if (!size) return; const u = document.createElement('div'); u.className = 'pvui'; u.setAttribute('aria-hidden', 'true'); u.style.cssText = `${at}:0;height:${size}px`; u.innerHTML = html[i]; dev.appendChild(u); });
    // the line at the bottom of a phone
    if (current === 'Mobile') { const l = document.createElement('div'); l.className = 'pvui'; l.style.cssText = `left:50%;right:auto;bottom:8px;width:${wide ? 220 : 139}px;height:5px;margin-left:-${wide ? 110 : 70}px;border-radius:3px;background:#fff;pointer-events:none`; dev.appendChild(l); }
  };
  const LABEL = { Computer: { Chrome: 'Chrome + Windows', Full: 'Full screen (F11)' }, Tablet: { Safari: 'Safari', Chrome: 'Chrome', App: 'Saved as app' }, Mobile: { Safari: 'Safari', Chrome: 'Chrome', App: 'Saved as app' } };
  // same section after the page around it changed size
  const refit = (change) => { const at = place(frame.contentWindow); change(); fit(); tools(); setTimeout(() => { goTo(frame.contentWindow, at, 150, true); redrawGrid(); }, 350); };
  const tools = () => {
    turnBox.hidden = current === 'Page'; turnBox.replaceChildren();
    if (current === 'Page') return;
    MODES[current].forEach((m) => { const b = iconButton(m, LABEL[current][m]); b.dataset.mode = m; b.setAttribute('aria-pressed', String(modes[current] === m)); b.addEventListener('click', () => { if (modes[current] !== m) refit(() => { modes[current] = m; }); }); turnBox.appendChild(b); });
    if (current !== 'Computer') turnBox.appendChild(turnBtn);
  };
  const show = (name, saved) => {
    if (name === current) return;
    const at = saved || place(frame ? frame.contentWindow : window);
    if (dev) { dev.remove(); dev = frame = null; }
    current = name;
    [...bar.querySelectorAll('[data-size]')].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === name)));
    stage.classList.toggle('on', name !== 'Page'); tools();
    if (name === 'Page') {
      // the page underneath may still be waiting in the intro
      if (inIntro(window) && at.hash !== '#intro' && !/^#project/.test(at.hash)) { const a = document.querySelector('[data-view] > header a[href="#work"]'); if (a) a.click(); }
      else if (at.hash !== location.hash && !(location.hash === '#intro' && at.hash === '#work')) location.hash = at.hash;
      goTo(window, at, 150, true); redrawGrid();
      return;
    }
    document.querySelectorAll('video,audio').forEach((m) => { m.muted = true; });
    dev = document.createElement('div'); dev.className = 'pvdev';
    frame = document.createElement('iframe');
    const touch = name !== 'Computer';
    frame.className = 'pvframe'; frame.name = touch ? 'dg-preview-touch' : 'dg-preview'; frame.title = name + ' preview'; frame.allow = 'autoplay; fullscreen';
    frame.src = location.pathname + location.search + (at.hash || '#work');
    frame.addEventListener('load', () => { if (touch) { const st = frame.contentDocument.createElement('style'); st.textContent = '*{scrollbar-width:none !important}::-webkit-scrollbar{display:none !important}'; frame.contentDocument.head.appendChild(st); } gridWhenReady(frame.contentDocument); frame.contentWindow.focus(); }, { once: true });
    if (at.label) frame.style.opacity = '0'; // shown once it stands at the right section
    dev.appendChild(frame); stage.appendChild(dev); fit();
    const f = frame; goTo(f.contentWindow, at, 150, true, () => { f.style.opacity = ''; }); // not after its load event: that waits for every picture
  };
  const gridBtn = iconButton('Grid', 'Grid');
  gridBtn.className = 'pvgridbtn';
  const setGrid = (on) => { gridOn = on; gridBtn.setAttribute('aria-pressed', String(on)); redrawGrid(); };
  gridBtn.setAttribute('aria-pressed', 'false');
  gridBtn.addEventListener('click', () => setGrid(!gridOn));
  bar.appendChild(gridBtn);
  ['Page', 'Computer', 'Tablet', 'Mobile'].forEach((name) => {
    const b = iconButton(name, name === 'Page' ? 'Page only, no preview' : name);
    b.dataset.size = name; b.setAttribute('aria-pressed', String(name === current));
    b.addEventListener('click', () => show(name));
    bar.appendChild(b);
  });
  const turnBox = document.createElement('div'); turnBox.className = 'pvturn'; turnBox.hidden = true;
  const turnBtn = iconButton('Turn', 'Rotate 90\u00b0');
  turnBtn.addEventListener('click', () => { if (frame) refit(() => { turned = !turned; }); });
  addEventListener('resize', () => { fit(); setTimeout(redrawGrid, 300); });
  document.body.append(stage, bar, turnBox);
  let was = null; try { was = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (was && innerWidth > 1024) {
    turned = !!was.turned; Object.keys(modes).forEach((k) => { if (was.modes && MODES[k].includes(was.modes[k])) modes[k] = was.modes[k]; });
    if (was.grid) { setGrid(true); gridWhenReady(document); }
    if (SIZES[was.size]) show(was.size, was); else goTo(window, was, 150, true);
  }
  addEventListener('pagehide', keep); addEventListener('beforeunload', keep);
})();
