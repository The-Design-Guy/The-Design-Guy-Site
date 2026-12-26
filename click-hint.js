/* The site's one "click here" sign, used by every page: <click-hint>.
   Rings in the page's accent colour run inward to a dot; with hand="1" a hand (tablet, mobile) or a mouse arrow (desktop) taps on it.
   play="1" = there is a video here: a play triangle instead of the dot.
   kind="ring" = only the rings, around a small round button. kind="rect" = the same movement around a rectangular button.
   It never takes clicks itself. The place comes from its style: left/top = the point to click. */
(function () {
  if (customElements.get('click-hint')) return;
  var css = `
click-hint{display:block;position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
[data-chgo]{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:radial-gradient(circle,rgba(0,0,0,.72) 0%,rgba(0,0,0,.5) 60%,transparent 72%);z-index:1}
[data-chgo]::before,[data-chgo]::after{content:"";position:absolute;inset:3px;border-radius:50%;border:1.5px solid var(--accent);animation:scInward 2.4s cubic-bezier(.4,0,.6,1) infinite}
[data-chgo]::after{animation-delay:1.2s}
[data-chgo] > i{position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--accent)}
[data-dev="Mobile"] [data-chgo]{width:34px;height:34px;margin:-17px 0 0 -17px}
click-hint[play="1"] [data-chgo]{width:60px;height:60px;margin:-30px 0 0 -30px}
click-hint[play="1"] [data-chgo] > i{width:16px;height:18px;margin:-9px 0 0 -6px;border-radius:0;clip-path:polygon(0 0,100% 50%,0 100%)}
[data-chticks]{position:absolute;left:0;top:0;width:0;height:0;z-index:2}
[data-chticks] > b{position:absolute;left:0;top:0;width:0;height:0}
[data-chticks] > b > i{position:absolute;left:-1px;bottom:7px;width:2px;height:9px;border-radius:1px;background:#fff;box-shadow:0 0 6px rgba(0,0,0,.6);transform-origin:50% 100%;animation:scClick 2.4s linear infinite}
[data-chhand]{position:absolute;left:0;top:0;width:44px;height:44px;margin:-5px 0 0 -17px;transform-origin:40% 12%;filter:drop-shadow(0 0 1px #000) drop-shadow(0 2px 5px rgba(0,0,0,.9));animation:scTap 2.4s cubic-bezier(.22,.8,.25,1) infinite}
[data-chmouse]{position:absolute;left:0;top:0;width:clamp(26px,4.4cqh,40px);height:auto;filter:drop-shadow(0 3px 8px rgba(0,0,0,.7));animation:scCursor 2.4s cubic-bezier(.22,.8,.25,1) infinite}
click-hint:not([hand="1"]) :is([data-chticks],[data-chhand],[data-chmouse]){display:none}
[data-dev="Desktop"]:not([data-touch="1"]) [data-chhand],[data-view]:not([data-dev="Desktop"]) [data-chmouse],[data-touch="1"] [data-chmouse]{display:none}
click-hint[kind] > *{display:none}
click-hint[kind]::before,click-hint[kind]::after{content:"";position:absolute;box-sizing:border-box;border:1.5px solid var(--accent)}
click-hint[kind="ring"]::before,click-hint[kind="ring"]::after{left:calc(var(--chsize,66px) / -2);top:calc(var(--chsize,66px) / -2);width:var(--chsize,66px);height:var(--chsize,66px);border-radius:50%;animation:chRing 2.4s cubic-bezier(.4,0,.6,1) infinite}
click-hint[kind="rect"]{left:0;top:0;width:100%;height:100%}
click-hint[kind="rect"]::before,click-hint[kind="rect"]::after{inset:0;border-radius:6px;animation:chRect 2.4s cubic-bezier(.4,0,.6,1) infinite}
click-hint[kind]::after{animation-delay:1.2s !important}
@keyframes scInward{0%{transform:scale(1);opacity:0}25%{opacity:1}100%{transform:scale(.24);opacity:0}}
@keyframes scTap{0%{transform:translate(46px,54px);opacity:0}15%{opacity:1}55%{transform:translate(0,0);opacity:1}62%{transform:translate(0,0) scale(.85)}70%{transform:translate(0,0);opacity:1}90%,100%{transform:translate(0,0);opacity:0}}
@keyframes scCursor{0%{transform:translate(70px,60px);opacity:0}15%{opacity:1}55%{transform:translate(0,0);opacity:1}62%{transform:translate(0,0) scale(.85)}70%{transform:translate(0,0) scale(1);opacity:1}90%,100%{transform:translate(0,0);opacity:0}}
@keyframes scClick{0%,60%{opacity:0;transform:scaleY(.3) translateY(4px)}66%{opacity:1;transform:scaleY(1) translateY(0)}80%{opacity:0;transform:scaleY(1) translateY(-4px)}100%{opacity:0}}
@keyframes chRing{0%{transform:scale(1);opacity:0}25%{opacity:1}100%{transform:scale(.5);opacity:0}}
@keyframes chRect{0%{inset:-14px;opacity:0}25%{opacity:1}100%{inset:0;opacity:0}}
@media (prefers-reduced-motion:reduce){[data-chgo]::before,click-hint[kind]::before{animation:none !important}[data-chgo]::after,click-hint[kind]::after{display:none}}
`;
  var st = document.createElement('style'); st.setAttribute('data-click-hint', '1'); st.textContent = css; document.head.appendChild(st);
  var tick = function (a) { return '<b style="rotate:' + a + 'deg"><i></i></b>'; };
  var html = '<span data-chgo="1"><i></i></span><span data-chticks="1">' + tick(-90) + tick(-135) + tick(180) + '</span>' +
    '<svg data-chhand="1" viewBox="0 0 24 24" fill="none" stroke="#f5f5f5" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5"></path><path d="M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5"></path><path d="M14 10.5a1.5 1.5 0 0 1 3 0v1.5"></path><path d="M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47"></path></svg>' +
    '<svg data-chmouse="1" viewBox="0 0 24 24"><path d="M5 3l14 7.5-6.2 1.6L10 18z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"></path></svg>';
  customElements.define('click-hint', class extends HTMLElement {
    connectedCallback() {
      if (this.closest('x-dc')) return; // the page's raw template, not a sign on the page: filling it would be undone by the next render
      this.setAttribute('aria-hidden', 'true'); if (!this.firstChild) this.innerHTML = html;
    }
  });
})();
