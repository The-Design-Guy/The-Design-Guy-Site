/* How the content of every section comes in, on the home page and all project pages (computer and tablet; the phone keeps its own for now).
   One rule for everything: things rise softly into place one after another, in reading order, each starting before the last one has finished.
   Big pictures and videos fade in and settle; anything with a 3D scene or its own running animation only fades.
   Nothing needs to be marked in the page: a new section gets it by itself. data-noenter="1" on a section or an element leaves it out.

   The page measures itself all the time, also while things move. It does that inside window.__still(fn), where every thing stands at its final
   place for the length of that function, so nothing is ever measured on its way.

   Safe by design: the page is hidden only by a running script, never by CSS. A section waits invisible only while it is off screen, and three
   things show it: arriving at it, a timer that looks every quarter second, and tabbing into it. When a movement ends nothing is left on the element.
   Visitors who ask their device for reduced motion get the page as it is, with no movement. */
(function () {
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  if ((calm && calm.matches) || !Element.prototype.animate || window.__entrance) return;
  window.__entrance = true; // the page's runtime can run its scripts twice
  var EASE = 'cubic-bezier(.22,.8,.25,1)';
  var STEP = 85, TIGHT = 45, LONG = 900; // ms between neighbours, between small things (links, icons), and how long the last one may wait
  var MEDIA = '[data-pmedia],[data-ovmedia],[data-exmedia],[data-ctmedia],[data-reelbox],[data-svbox],[data-parallax],[data-herofam],[data-nxcover],[data-imph],[data-keepgrad],[data-ovbig],video,canvas,img';
  var ALIVE = '[data-ringviz],[data-scbox],[data-minigame],[data-ldeck],canvas'; // moves by itself: fade only
  var RISES = '[data-parallax],[data-herofam],[data-imph]'; // figures that stand on something come up from below
  var ROWS = '[data-pjtags],[data-chiprow],[data-svtagrow] > div,[data-svstrip],[data-tsrow],[data-imgrid],[data-svtabs]'; // every child is one thing
  var ONE = '[data-card],[data-eb],h1,h2,h3,h4,p,li,a,button,svg,[data-ctvol]';
  var root = null, born = 0, page = null, waiting = new Map(), done = new WeakMap(), dirty = true;

  // data-entering: rules in the page that insist on opacity:1 make way for it while it is on
  var hold = function (el) {
    try { var a = el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' }); mark(el, a); return a; } catch (e) { return null; }
  };
  var css = document.createElement('style');
  css.textContent = 'html[data-still] [data-entering="1"]{translate:none !important;scale:none !important}';
  document.head.appendChild(css);
  window.__still = function (fn) {
    var h = document.documentElement; if (h.hasAttribute('data-still')) return fn();
    h.setAttribute('data-still', '1'); try { return fn(); } finally { h.removeAttribute('data-still'); }
  };
  var mark = function (el, a, own) { // own: it has a translate or scale of its own, which has to stay
    el._entering = a; el.setAttribute('data-entering', own ? '2' : '1');
    var off = function () { if (el._entering === a) { el._entering = null; el.removeAttribute('data-entering'); } };
    a.addEventListener('cancel', off); if (a.effect.getTiming().fill !== 'both') a.addEventListener('finish', off);
  };
  var clear = function (sec) { (waiting.get(sec) || []).forEach(function (a) { var el = a.effect.target; a.cancel(); if (el._entering === a) { el._entering = null; el.removeAttribute('data-entering'); } }); waiting.delete(sec); };
  var pageKey = function () { return (root.dataset.view || '') + '/' + (root.dataset.pjid || ''); };
  var shown = function (sec) { // how much of what can be seen of it is on screen, 0 to 1
    var r = sec.getBoundingClientRect(), h = Math.min(innerHeight, r.height);
    return h < 1 ? 0 : Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / h;
  };

  // the things of a section that come in one by one
  var collect = function (sec) {
    var out = [];
    var add = function (el, kind) {
      var r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.right < 0 || r.left > innerWidth) return;
      out.push({ el: el, kind: kind, x: r.left, y: r.top, w: r.width });
    };
    var walk = function (el) {
      if (el.tagName === 'CLICK-HINT' || el.hasAttribute('data-noenter')) return;
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .02) return; // hidden for a reason of its own
      if (cs.display === 'contents') return [].forEach.call(el.children, walk);
      if (el.matches(MEDIA)) return add(el, 'media');
      if (el.matches(ONE)) return add(el, 'text');
      if (el.matches(ROWS)) return [].forEach.call(el.children, function (c) { if (c.tagName !== 'SCRIPT') add(c, 'text'); });
      if (!el.firstElementChild) return el.textContent.trim() ? add(el, 'text') : cs.backgroundImage !== 'none' || cs.position !== 'static' ? add(el, 'media') : undefined;
      if ([].some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.data.trim(); })) return add(el, 'text');
      if (['Top', 'Bottom', 'Left', 'Right'].some(function (d) { return parseFloat(cs['border' + d + 'Width']) && !/, 0\)$|transparent/.test(cs['border' + d + 'Color']); })) add(el, 'line'); // its rule fades in with its words
      [].forEach.call(el.children, walk);
    };
    [].forEach.call(sec.children, walk);
    return out;
  };

  var come = function (el, from, opt) {
    try { var c = getComputedStyle(el), own = c.translate !== 'none' || c.scale !== 'none', a = el.animate([Object.assign({ offset: 0, easing: EASE }, from)], Object.assign({ fill: 'backwards' }, opt)); if (!from.borderColor) mark(el, a, own); return a; } catch (e) { return null; } // no end frame: it ends wherever the page wants it
  };

  // a card switches on like an old television: a thin bright line opens from the middle to both sides, stays for a blink, then opens up and down into
  // the whole card. The words inside follow at once. Used for the project cards on a computer, each one well after the one to its left.
  var TV = 420, TVLEN = 780; // ms between two cards, and how long one takes
  var tv = function (card, delay) {
    var line = 'inset(calc(50% - 1.5px) ', opt = { duration: TVLEN, delay: delay, fill: 'backwards' };
    // the white never reaches the card's own top and bottom edge, and is gone before the card is fully open: on a scaled screen it can leave a thin line there
    var glow = document.createElement('i'); glow.setAttribute('aria-hidden', 'true');
    glow.style.cssText = 'position:absolute;inset:4px 0;z-index:20;background:#fff;opacity:0;pointer-events:none;border-radius:inherit';
    card.appendChild(glow);
    mark(card, card.animate([
      { offset: 0, clipPath: line + '50%)', easing: 'cubic-bezier(.3,0,.2,1)' },
      { offset: .4, clipPath: line + '0%)' },
      { offset: .48, clipPath: line + '0%)', easing: 'cubic-bezier(.2,.75,.2,1)' },
      { offset: 1, clipPath: 'inset(calc(0% - 2px) 0%)' }], opt), true);
    var g = glow.animate([{ offset: 0, opacity: 1 }, { offset: .48, opacity: 1, easing: 'ease-out' }, { offset: .72, opacity: 0 }, { offset: 1, opacity: 0 }], opt);
    g.onfinish = g.oncancel = function () { glow.remove(); };
    card.querySelectorAll('[data-face="front"] [data-title],[data-face="front"] [data-cardkind],[data-face="front"] [data-cardq]').forEach(function (w, i) { come(w, { opacity: 0, translate: '0 14px' }, { duration: 420, delay: delay + TVLEN * .72 + i * 90 }); });
  };

  // a giant title is the picture of its section: its lines push up one after another, each out of the floor it stands on, big and quick.
  // Used for "Not your typical designer" on a computer.
  var BIG = 260, BIGLEN = 1000; // ms between two lines, and how long one takes
  var rise = function (h, delay) {
    [].forEach.call(h.children, function (line, i) {
      var a = line.animate([
        { offset: 0, clipPath: 'inset(-12% -100vw 112% -10%)', translate: '0 112%', easing: 'cubic-bezier(.16,.9,.24,1)' },
        { offset: 1, clipPath: 'inset(-12% -100vw -12% -10%)', translate: '0 0%' }], { duration: BIGLEN, delay: delay + i * BIG, fill: 'backwards' });
      mark(line, a);
    });
    return h.children.length * BIG;
  };

  // the dark cover that lies over a freshly opened page for its first seconds would hide the first entrance: it goes as soon as that starts
  var uncover = function () {
    var c = root.querySelector(':scope > [data-intro="1"]');
    if (c) c.getAnimations().forEach(function (a) { if (a.animationName === 'introOut' && a.playState !== 'finished') a.finish(); });
  };

  var play = function (sec) {
    uncover(); clear(sec);
    // the project cards wait three seconds and switch on by themselves, timed for the intro: whoever is already here does not wait for that
    if (sec.id === 'work') sec.querySelectorAll('[data-card],[data-nav]').forEach(function (c) { c.getAnimations().forEach(function (a) { if (a.animationName) a.finish(); }); });
    var all = collect(sec), foot = sec.hasAttribute('data-footer'), after = 0;
    if (sec.id === 'work' && root.dataset.dev === 'Desktop' && !root.hasAttribute('data-tabwide')) {
      var cards = all.filter(function (u) { return u.el.matches('[data-card]'); }).sort(function (a, b) { return a.x - b.x; });
      cards.forEach(function (u, i) { tv(u.el, 80 + i * TV); });
      all = all.filter(function (u) { return cards.indexOf(u) < 0; }); after = cards.length * TV; // the arrows come last
    }
    if (sec.id === 'about' && root.dataset.dev === 'Desktop' && !root.hasAttribute('data-tabwide')) {
      var big = all.find(function (u) { return u.el.tagName === 'H1' && u.el.children.length > 1; });
      if (big) { rise(big.el, 260); all.splice(all.indexOf(big), 1); }
    }
    var media = all.filter(function (u) { return u.kind === 'media'; }), text = all.filter(function (u) { return u.kind !== 'media'; });
    media.forEach(function (u, i) {
      var small = u.w < 120, wait = 60 + Math.min(i, 4) * 90;
      var moves = !small && !u.el.matches(ALIVE) && !u.el.querySelector(ALIVE);
      if (u.el.matches(RISES)) return come(u.el, { opacity: 0, translate: '0 48px' }, { duration: 1100, delay: wait + 120 });
      come(u.el, { opacity: 0 }, { duration: 1000, delay: wait });
      var pic = moves && (u.el.matches('img,video') ? null : [].find.call(u.el.querySelectorAll('img,video'), function (p) { return p.offsetWidth > u.w * .6 && +getComputedStyle(p).opacity > .02; }));
      if (pic) come(pic, { scale: '1.06' }, { duration: 1600, delay: wait });
    });
    // reading order: the eyebrow and the title, then line by line, and along a line from left to right
    var title = text.find(function (u) { return /^H[12]$/.test(u.el.tagName); });
    text.forEach(function (u) { u.first = u.el.hasAttribute('data-eb') ? 2 : u === title && !foot ? 1 : 0; });
    text.sort(function (a, b) { return b.first - a.first || (Math.abs(a.y - b.y) > 14 ? a.y - b.y : a.x - b.x); });
    var step = Math.min(foot ? TIGHT : STEP, LONG / Math.max(1, text.length - 1));
    text.forEach(function (u, i) { come(u.el, u.kind === 'line' ? { borderColor: 'transparent' } : { opacity: 0, translate: '0 ' + (foot ? 14 : 26) + 'px' }, { duration: 850, delay: after + 80 + i * step }); });
    sec.dispatchEvent(new CustomEvent('section-enter', { bubbles: true }));
  };

  var look = function () {
    if (performance.now() - born < 450) return; // a page that has just opened first finds its measures
    if (root.dataset.intro === 'wave') return; // the intro is still playing over the page
    waiting.forEach(function (_, sec) {
      if (!sec.isConnected) return clear(sec);
      if (sec.offsetHeight && shown(sec) >= .35) play(sec);
    });
  };

  // hide what is still off screen, and bring in what is already here
  var scan = function () {
    dirty = false;
    if (!root || !root.isConnected) root = document.querySelector('[data-view]');
    if (!root || root.closest('x-dc')) { root = null; return; }
    if (!root.dataset.dev) return; // the page has not measured itself yet
    header();
    if (root.dataset.dev === 'Mobile') { waiting.forEach(function (_, s) { clear(s); }); return; }
    var key = pageKey();
    if (key !== page) { page = key; born = performance.now(); }
    root.querySelectorAll(':scope > section').forEach(function (sec) {
      if (sec.id === 'intro' || sec.hasAttribute('data-noenter')) return;
      if (!sec.offsetHeight || done.get(sec) === key) return;
      done.set(sec, key); clear(sec);
      waiting.set(sec, [].map.call(sec.children, hold).filter(Boolean));
    });
    look();
  };

  // the bar at the top: logo, menu items, LET'S TALK, one after another, once the bar itself is there
  var bar = 0, barHold = [];
  var header = function () {
    if (bar === 2) return;
    var h = root.querySelector(':scope > header'); if (!h) return;
    if (root.dataset.dev === 'Mobile') { barHold.forEach(function (a) { a.cancel(); }); bar = 2; return; }
    var items = function () {
      var o = [];
      [].forEach.call(h.firstElementChild ? h.firstElementChild.children : [], function (c) { if (c.tagName === 'NAV') o.push.apply(o, c.children); else o.push(c); });
      return o.filter(function (e) { return e.getClientRects().length && e.offsetWidth; });
    };
    if (!bar) { bar = 1; barHold = items().map(function (e) { return e.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' }); }); }
    var turningOn = h.getAnimations().some(function (a) { return a.animationName === 'tvOn' && a.playState !== 'finished' && (a.currentTime || 0) < 1900; });
    if (h.dataset.hdrintro === '1' || turningOn) return;
    bar = 2; barHold.forEach(function (a) { a.cancel(); });
    items().forEach(function (e, i) { come(e, { opacity: 0, translate: '0 -14px' }, { duration: 700, delay: i * 70 }); });
  };

  new MutationObserver(function () { if (!bar) scan(); if (!dirty) { dirty = true; requestAnimationFrame(scan); } }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-pjid', 'data-view', 'data-dev', 'data-hdrintro'] });
  requestAnimationFrame(scan);
  addEventListener('scroll', function () { if (waiting.size) look(); }, { passive: true });
  setInterval(function () { if (dirty || !root || bar !== 2) scan(); else if (waiting.size) look(); }, 250);
  addEventListener('focusin', function (e) { var s = e.target.closest && e.target.closest('section'); if (s && waiting.has(s)) play(s); });
  addEventListener('beforeprint', function () { waiting.forEach(function (_, s) { clear(s); }); });
})();
