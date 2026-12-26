/* The site's one "click here" sign, used by every page: <click-hint hand="1">.
   A white hand (tablet, mobile) or a mouse arrow (desktop) comes in and taps on the point to click. No target or rings around it (owner's rule).
   play="1" = there is a video here: a play triangle under the hand; without hand="1" only the triangle shows.
   The disc behind the triangle is flat, no blur and no soft edge, and the hand has only a hint of a shadow (owner's rules).
   ALWAYS THE TOP LAYER (owner's rule): the hand is not drawn inside the card it points at, where the card's edge would cut it or a neighbour cover it.
   It is drawn in one layer above the whole page, [data-hintlayer], and follows its place on every frame. It hides when the point it clicks on
   is itself out of sight: scrolled out of its card row, under the header, or behind an open popup.
   It never takes clicks itself. The place comes from its style: left/top = the point to click. */
(function () {
  if (customElements.get('click-hint')) return;
  var css = `
click-hint{display:block;position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:60}
[data-hintlayer]{position:fixed;inset:0;z-index:95000;pointer-events:none;overflow:hidden;contain:strict}
[data-hintsign]{position:absolute;left:0;top:0;width:0;height:0;display:none}
click-hint :is([data-chticks],[data-chhand],[data-chmouse]){visibility:hidden}
click-hint :is([data-chticks] i,[data-chhand],[data-chmouse]){animation:none !important}
[data-chgo]{display:none;position:absolute;left:0;top:0;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(0,0,0,.6);z-index:1}
[data-chgo] > i{position:absolute;left:50%;top:50%;width:16px;height:18px;margin:-9px 0 0 -6px;background:var(--accent);clip-path:polygon(0 0,100% 50%,0 100%)}
click-hint[play="1"] [data-chgo]{display:block}
[data-chticks]{position:absolute;left:0;top:0;width:0;height:0;z-index:2}
[data-chticks] > b{position:absolute;left:0;top:0;width:0;height:0}
[data-chticks] > b > i{position:absolute;left:-1px;bottom:7px;width:2px;height:9px;border-radius:1px;background:#fff;box-shadow:0 0 2px rgba(0,0,0,.35);transform-origin:50% 100%;animation:scClick 2.4s linear infinite}
[data-chhand]{position:absolute;left:0;top:0;width:44px;height:44px;margin:-5px 0 0 -17px;transform-origin:40% 12%;filter:drop-shadow(0 0 1px rgba(0,0,0,.5)) drop-shadow(0 1px 2px rgba(0,0,0,.25));animation:scTap 2.4s cubic-bezier(.22,.8,.25,1) infinite}
[data-chmouse]{position:absolute;left:0;top:0;width:clamp(26px,4.4cqh,40px);height:auto;filter:drop-shadow(0 1px 2px rgba(0,0,0,.25));animation:scCursor 2.4s cubic-bezier(.22,.8,.25,1) infinite}
click-hint:not([hand="1"]) :is([data-chticks],[data-chhand],[data-chmouse]){display:none}
[data-dev="Desktop"]:not([data-touch="1"]) [data-chhand],[data-view]:not([data-dev="Desktop"]) [data-chmouse],[data-touch="1"] [data-chmouse]{display:none}
@keyframes scTap{0%{transform:translate(var(--chx,46px),var(--chy,54px));opacity:0}15%{opacity:1}55%{transform:translate(0,0);opacity:1}62%{transform:translate(0,0) scale(.85)}70%{transform:translate(0,0);opacity:1}90%,100%{transform:translate(0,0);opacity:0}}
@keyframes scCursor{0%{transform:translate(70px,60px);opacity:0}15%{opacity:1}55%{transform:translate(0,0);opacity:1}62%{transform:translate(0,0) scale(.85)}70%{transform:translate(0,0) scale(1);opacity:1}90%,100%{transform:translate(0,0);opacity:0}}
@keyframes scClick{0%,60%{opacity:0;transform:scaleY(.3) translateY(4px)}66%{opacity:1;transform:scaleY(1) translateY(0)}80%{opacity:0;transform:scaleY(1) translateY(-4px)}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){:is([data-chhand],[data-chmouse]){animation:none !important}[data-chticks]{display:none}}
`;
  var st = document.createElement('style'); st.setAttribute('data-click-hint', '1'); st.textContent = css; document.head.appendChild(st);
  var tick = function (a) { return '<b style="rotate:' + a + 'deg"><i></i></b>'; };
  var html = '<span data-chgo="1"><i></i></span><span data-chticks="1">' + tick(-90) + tick(-135) + tick(180) + '</span>' +
    '<svg data-chhand="1" viewBox="0 0 24 24" fill="none" stroke="#f5f5f5" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5"></path><path d="M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5"></path><path d="M14 10.5a1.5 1.5 0 0 1 3 0v1.5"></path><path d="M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47"></path></svg>' +
    '<svg data-chmouse="1" viewBox="0 0 24 24"><path d="M5 3l14 7.5-6.2 1.6L10 18z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"></path></svg>';
  // ---- the layer above the page ----
  var layer = null, signs = new Set(), running = false, frame = 0;
  var PARTS = ['[data-chticks]', '[data-chhand]', '[data-chmouse]'];
  // the part of the page a thing belongs to: its popup or bar (anything fixed or sticky), else its section
  var partOf = function (el) {
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      if (e.tagName === 'SECTION') return e;
      var pos = getComputedStyle(e).position;
      if (pos === 'fixed' || (pos === 'sticky' && e.tagName === 'HEADER')) return e;
    }
    return null;
  };
  var inSight = function (host, x, y) {
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
    for (var e = host.parentElement; e && e !== document.body; e = e.parentElement) {
      var o = getComputedStyle(e);
      if (o.overflowX !== 'visible' || o.overflowY !== 'visible') {
        var r = e.getBoundingClientRect();
        if (x < r.left - 1 || x > r.right + 1 || y < r.top - 1 || y > r.bottom + 1) return false;
      }
      if (o.position === 'fixed') break; // a popup is not cut by what it sits in
    }
    var top = document.elementFromPoint(x, y);
    return !top || partOf(top) === partOf(host);
  };
  var follow = function (host) {
    var sign = host._sign, near = host.getClientRects().length > 0, r, op = 1;
    if (near) { r = host.getBoundingClientRect(); near = r.top > -60 && r.top < innerHeight + 60 && r.left > -60 && r.left < innerWidth + 60; }
    if (near) for (var e = host; e && op > .01; e = e.parentElement) { var cs = getComputedStyle(e); op = cs.visibility === 'hidden' && e === host ? 0 : op * cs.opacity; }
    if (near && op > .01 && (host._seen === undefined || frame % 5 === 0)) host._seen = inSight(host, r.left, r.top);
    if (!near || op <= .01 || !host._seen) { if (sign.style.display !== 'none') sign.style.display = 'none'; if (!near) host._seen = undefined; return; }
    PARTS.forEach(function (q, i) {
      var from = host.querySelector(q), to = sign.children[i]; if (!from) return;
      var c = getComputedStyle(from); to.style.display = c.display;
      if (i === 2 && c.display !== 'none') to.style.width = c.width; // sized by its card, which the layer does not have
    });
    var h = getComputedStyle(host);
    sign.style.setProperty('--chx', h.getPropertyValue('--chx') || '46px'); sign.style.setProperty('--chy', h.getPropertyValue('--chy') || '54px');
    sign.style.transform = 'translate(' + r.left + 'px,' + r.top + 'px)'; sign.style.opacity = op; sign.style.display = 'block';
  };
  var loop = function () {
    if (!signs.size) { running = false; return; }
    frame++; signs.forEach(follow); requestAnimationFrame(loop);
  };
  customElements.define('click-hint', class extends HTMLElement {
    connectedCallback() {
      if (this.closest('x-dc')) return; // the page's raw template, not a sign on the page: filling it would be undone by the next render
      this.setAttribute('aria-hidden', 'true'); if (!this.firstChild) this.innerHTML = html;
      if (!layer) { layer = document.createElement('div'); layer.setAttribute('data-hintlayer', '1'); layer.setAttribute('aria-hidden', 'true'); }
      if (!layer.isConnected) document.body.appendChild(layer);
      if (!this._sign) {
        this._sign = document.createElement('div'); this._sign.setAttribute('data-hintsign', '1');
        PARTS.forEach((q) => this._sign.appendChild(this.querySelector(q).cloneNode(true)));
      }
      layer.appendChild(this._sign); signs.add(this);
      if (!running) { running = true; requestAnimationFrame(loop); }
    }
    disconnectedCallback() { signs.delete(this); if (this._sign) this._sign.remove(); }
  });
})();
