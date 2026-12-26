/*
 * OMNI Look: the visual shell of a voice assistant. One file, no dependencies, no build step.
 *
 * It draws: a dock with a round microphone, a glow under the dock's edge, a full-screen veil,
 * a grid of squares that light up blue, a waveform line across the screen, and live captions.
 * It does NOT record, recognise speech, call an AI, speak, or send anything anywhere.
 * Your app keeps doing all of that, and tells this file what to show through set().
 *
 * Load:   with a script tag whose src is omni-look.js, or: import "./omni-look.js"
 * Use:    const omni = OmniLook.create({ onMic, onClose });
 *         omni.set({ open: true, phase: "listening", analyser });
 * See README.md for the full guide.
 */
(function () {
  "use strict";
  if (typeof window === "undefined" || window.OmniLook) return;

  /* ------------------------------------------------------------------ Look */

  // Colours per theme. Override any of them with create({ colors: { dark: {...}, light: {...} } }).
  const COLORS = {
    dark: {
      user: "#FFB600",          // the person: microphone, listening waveform, listening glow
      onUser: "#151922",        // icon on the microphone
      userText: "#FFB600",      // the person's captions
      assistant: "#00A6F4",     // the assistant: thinking line, lit squares, thinking/speaking glow
      assistantText: "#00A6F4", // the assistant's captions
      error: "#FF5B5B",
      surface: "#080F1B",       // the veil over the page
      ink: "#F5F7FA",           // text, icons, grid lines
      dock: "#040811",
      dockLine: "#34445E",
      focus: "#FFB600",
    },
    light: {
      user: "#FF0074",
      onUser: "#FFFFFF",
      userText: "#C4005A",
      assistant: "#00A6F4",
      assistantText: "#0069A3",
      error: "#FF5B5B",
      surface: "#F4F5F8",
      ink: "#151922",
      dock: "#E4E7EE",
      dockLine: "#C5CCD6",
      focus: "#C4005A",
    },
  };

  const LABELS = {
    he: { overlay: "שיחה קולית", dock: "מיקרופון", open: "פתיחת המיקרופון", stop: "עצירת ההקלטה", talk: "דיבור", interrupt: "עצירה ודיבור", close: "סגירה",
          idle: "מוכן", listening: "מקשיב לך", thinking: "מנתח את הבקשה", speaking: "משיב לך בקול", awaiting: "ממתין לאישור שלך", executing: "מבצע את הפעולה", error: "נדרשת התערבות" },
    en: { overlay: "Voice", dock: "Microphone", open: "Open the microphone", stop: "Stop recording", talk: "Talk", interrupt: "Stop and talk", close: "Close",
          idle: "Ready", listening: "Listening", thinking: "Thinking", speaking: "Speaking", awaiting: "Awaiting your approval", executing: "Executing", error: "Needs attention" },
  };

  // Icons: Lucide (ISC licence).
  const svg = (inner) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + "</svg>";
  const ICONS = {
    mic: svg('<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>'),
    stop: svg('<rect width="18" height="18" x="3" y="3" rx="2"/>'),
    send: svg('<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>'),
    speaker: svg('<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/>'),
    muted: svg('<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>'),
    close: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    keyboard: svg('<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>'),
  };

  const MATRIX = { cell: 32, gap: 4, compactBelow: 640, compactScale: 0.75 };
  const VEIL = { top: "70%", center: "97%", bottom: "70%" };
  const SPEAKING_GAIN = 1.35; // the speaking waveform is a little taller (desktop)
  const THINKING_GLOW = 0.45; // a still glow: there is no sound to follow while thinking

  const CSS = `
:host { all: initial; display: contents; font-family: var(--omni-font, inherit); line-height: 1.5; }
*, *::before, *::after { box-sizing: border-box; }
button { margin: 0; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
svg { display: block; }
p { margin: 0; }
.iv-root, .iv-dock, .iv-say {
  --iv-inset: 40px;
  --iv-mid: 50dvh; /* the waveform's centre line */
  --iv-gap: 40px;
  --iv-wave-h: clamp(88px, 18dvh, 176px);
  --iv-gt: ${VEIL.top}; --iv-gc: ${VEIL.center}; --iv-gb: ${VEIL.bottom};
  font-family: var(--omni-font, inherit);
}
@media (max-width: 1024px) { .iv-root, .iv-dock, .iv-say { --iv-inset: 40px; } }
[data-phone="true"] { --iv-inset: 20px; }
.iv-root:not([data-phone="true"]), .iv-dock:not([data-phone="true"]) { --iv-dock-peak: 116px; }
.iv-root {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  width: 100vw;
  height: 100dvh;
  z-index: var(--iv-z, 55);
  isolation: isolate;
  color: var(--iv-ink);
  overflow: hidden;
  opacity: 1;
  transition: opacity 320ms cubic-bezier(0.2, 0.7, 0.2, 1);
}
.iv-gradient, .iv-matrix, .iv-wave { animation: iv-fade-in 360ms cubic-bezier(0.2, 0.7, 0.2, 1); }
.iv-root[data-open="false"] { opacity: 0; pointer-events: none; }
.iv-gradient {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to bottom,
    color-mix(in srgb, var(--iv-surface) var(--iv-gt), transparent) 0%,
    color-mix(in srgb, var(--iv-surface) var(--iv-gc), transparent) 50%,
    color-mix(in srgb, var(--iv-surface) var(--iv-gb), transparent) 100%
  );
  backdrop-filter: blur(1.5px);
  -webkit-backdrop-filter: blur(1.5px);
}
.iv-matrix {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  --iv-mc: calc(100% - var(--iv-gc));
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, rgb(0 0 0 / var(--iv-mc)) 50%, #000 100%);
  mask-image: linear-gradient(to bottom, #000 0%, rgb(0 0 0 / var(--iv-mc)) 50%, #000 100%);
}
.iv-root[data-phase="thinking"] .iv-matrix { --iv-mc: calc(100% - var(--iv-gc) + 35%); }
.iv-wave {
  position: absolute;
  left: var(--iv-inset);
  right: var(--iv-inset);
  top: var(--iv-mid);
  height: var(--iv-wave-h);
  transform: translateY(-50%);
  pointer-events: none;
  -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 18%, #000 82%, transparent 100%);
  mask-image: linear-gradient(to right, transparent 0%, #000 18%, #000 82%, transparent 100%);
}
.iv-wave canvas { width: 100%; height: 100%; display: block; }
.iv-top {
  position: absolute;
  inset-inline: var(--iv-inset);
  top: env(safe-area-inset-top);
  height: 88px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.iv-cards {
  position: absolute;
  inset-inline: var(--iv-inset);
  top: calc(env(safe-area-inset-top) + 88px);
  bottom: calc(100dvh - var(--iv-mid) + var(--iv-wave-h) / 2 + 16px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.iv-cards > * { width: 100%; max-width: 42rem; flex-shrink: 0; }
.iv-cards > :first-child { margin-top: auto; }
.iv-status {
  position: absolute;
  inset-inline: 0;
  top: calc(var(--iv-mid) + var(--iv-wave-h) / 2 + 10px);
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  transition: color 320ms ease;
}
.iv-meta {
  position: absolute;
  inset-inline: 0;
  top: calc(var(--iv-mid) + var(--iv-wave-h) / 2 + 36px);
  display: flex;
  justify-content: center;
}
.iv-captions {
  position: absolute;
  inset-inline: var(--iv-inset);
  bottom: calc(env(safe-area-inset-bottom) + var(--iv-dock-peak) + var(--iv-gap));
  max-height: calc(100dvh - var(--iv-mid) - var(--iv-wave-h) / 2 - var(--iv-dock-peak) - var(--iv-gap) - 72px - env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  overflow-y: auto;
  scrollbar-width: none;
  text-align: center;
  font-size: clamp(17px, 1.1vw + 8px, 24px);
  line-height: 1.4;
  font-weight: 500;
}
.iv-caption { max-width: 46rem; margin: 0; transition: opacity 240ms ease; unicode-bidi: plaintext; }
.iv-caption[data-who="user"] { color: var(--iv-user-text); }
.iv-caption[data-who="assistant"] { color: var(--iv-assistant-text); }
.iv-provisional { opacity: 0.55; transition: opacity 200ms ease; }
.iv-dock[data-enter="wait"] .iv-dockRow { visibility: hidden; }
.iv-dock[data-enter="wait"] .iv-bell .iv-dockEdge { opacity: 0; }
.iv-dock[data-enter="wait"] .iv-dockFoot > * { visibility: hidden; }
.iv-dock[data-enter="run"] .iv-mic { animation: iv-land 820ms cubic-bezier(0.2, 0.9, 0.25, 1) 260ms backwards; }
.iv-dock[data-enter="run"] .iv-dockMic::before, .iv-dock[data-enter="run"] .iv-dockMic::after {
  content: ""; position: absolute; inset: 0; border-radius: 50%; border: 2px solid var(--iv-user); opacity: 0; pointer-events: none;
  animation: iv-ring 1400ms ease-out 900ms;
}
.iv-dock[data-enter="run"] .iv-dockMic::after { animation-delay: 1250ms; }
.iv-dock[data-enter="run"] .iv-dockEdge { animation: iv-fade-in 900ms ease backwards; }
/* the line at the bottom: the left side first, then the icons rise one after another */
.iv-dock[data-enter="run"] .iv-dockFoot > :first-child, .iv-dock[data-enter="run"] .iv-dockFoot > :last-child a { animation: iv-rise 620ms cubic-bezier(0.22, 0.8, 0.25, 1) 500ms backwards; }
.iv-dock[data-enter="run"] .iv-dockFoot > :last-child a:nth-child(1) { animation-delay: 710ms; }
.iv-dock[data-enter="run"] .iv-dockFoot > :last-child a:nth-child(2) { animation-delay: 800ms; }
.iv-dock[data-enter="run"] .iv-dockFoot > :last-child a:nth-child(3) { animation-delay: 890ms; }
.iv-dock[data-enter="run"] .iv-dockFoot > :last-child a:nth-child(4) { animation-delay: 980ms; }
.iv-dock[data-enter="run"] .iv-dockFoot > :last-child a:nth-child(5) { animation-delay: 1070ms; }
.iv-dock[data-enter="run"] .iv-dockFoot > :last-child a:nth-child(6) { animation-delay: 1160ms; }
.iv-dock[data-enter="run"] .iv-dockFoot > :last-child a:nth-child(7) { animation-delay: 1250ms; }
@keyframes iv-rise { from { opacity: 0; transform: translateY(16px); } }
@keyframes iv-land { 0% { transform: translateY(90px) scale(0.3); opacity: 0; } 55% { transform: translateY(-12px) scale(1.12); opacity: 1; } 78% { transform: translateY(3px) scale(0.97); } 100% { transform: none; } }
@keyframes iv-ring { 0% { transform: scale(1); opacity: 0.8; } 100% { transform: scale(2.3); opacity: 0; } }
/* what the assistant says before the overlay was opened: over the page, which stays usable */
.iv-say {
  position: fixed; left: 0; width: 100vw; bottom: 0; z-index: calc(var(--dk-z, 30) - 1);
  padding: 130px var(--iv-inset) calc(env(safe-area-inset-bottom) + 100px);
  display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; pointer-events: none;
  background: linear-gradient(to top, color-mix(in srgb, var(--iv-surface) 97%, transparent) 60%, transparent);
  animation: iv-fade-in 500ms ease;
}
.iv-say[data-phone="true"] { padding-bottom: calc(env(safe-area-inset-bottom) + 108px); }
.iv-say p { max-width: 46rem; font-size: clamp(19px, 1.2vw + 9px, 27px); font-weight: 500; line-height: 1.35; color: var(--iv-assistant-text); }
.iv-say p span { opacity: 0; animation: iv-word 420ms ease forwards; }
@keyframes iv-word { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
.iv-say p span { display: inline-block; white-space: pre; }
.iv-sayRow { display: flex; gap: 10px; pointer-events: auto; }
.iv-pill { height: 40px; padding: 0 16px; border-radius: 99px; border: 1px solid var(--dk-line); background: var(--dk-surface); color: var(--iv-ink); font-size: 14px; font-weight: 600; display: inline-flex; align-items: center; gap: 8px; }
.iv-pill svg { width: 16px; height: 16px; }
.iv-pill:hover { border-color: color-mix(in srgb, var(--iv-ink) 45%, transparent); }
.iv-pill:focus-visible { outline: 2px solid var(--iv-focus); outline-offset: 2px; }
.iv-dockFoot a { color: inherit; }
.iv-notice { position: absolute; inset-inline: var(--iv-inset); top: 20px; font-size: 12px; text-align: center; color: color-mix(in srgb, var(--iv-ink) 65%, transparent); }
.iv-root:not([data-phone="true"]) .iv-notice { display: none; }
.iv-notice a { color: inherit; }
.iv-dock[data-phone="true"] [data-foot] > span { display: none; }
/* phones: the site's contact buttons, two on each side of the microphone */
.iv-contacts { display: none; }
.iv-dock[data-phone="true"] .iv-contacts {
  position: absolute; inset-inline: 0; bottom: env(safe-area-inset-bottom); height: 58px; display: grid; grid-template-columns: 1fr 1fr 96px 1fr 1fr; padding: 0 12px;
  transition: opacity .25s, visibility .25s;
}
.iv-contacts a { display: grid; place-items: center; pointer-events: auto; border-radius: 6px; }
.iv-contacts a:nth-child(3) { grid-column: 4; }
.iv-contacts i { width: 26px; height: 26px; background: var(--iv-user); -webkit-mask: var(--ic) center / contain no-repeat; mask: var(--ic) center / contain no-repeat; }
.iv-contacts a:hover i { background: #fff; }
.iv-contacts a:focus-visible { outline: 2px solid var(--iv-focus); outline-offset: -4px; }
.iv-dock[data-active="true"] .iv-contacts { opacity: 0; visibility: hidden; }
.iv-foot { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; }
.iv-foot svg { width: 17px; height: 17px; }
[data-foot] { display: none; align-items: center; gap: 4px; letter-spacing: .02em; }
.iv-dock:not([data-active="true"]) [data-foot="idle"], .iv-dock[data-active="true"] [data-foot="open"] { display: flex; }
.iv-dockFoot [data-foot="idle"] a { display: grid; place-items: center; width: 32px; height: 32px; }
.iv-dockFoot i { width: 15px; height: 15px; background: #fff; opacity: .8; transition: background .3s, opacity .3s; -webkit-mask: var(--ic) center / contain no-repeat; mask: var(--ic) center / contain no-repeat; }
.iv-dockFoot a:focus-visible i { background: var(--iv-user); opacity: 1; }
@media (hover: hover) { .iv-dockFoot a:hover i { background: var(--iv-user); opacity: 1; } }
.iv-foot[aria-pressed="false"] { opacity: .7; }
.iv-dockFoot a:focus-visible, .iv-foot:focus-visible { outline: 2px solid var(--iv-focus); outline-offset: 2px; }
.iv-type {
  position: absolute;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom) + var(--iv-dock-peak) + 24px + var(--iv-kb, 0px));
  transform: translateX(-50%);
  width: min(560px, 100% - 2 * var(--iv-inset));
  display: flex;
  gap: 8px;
  padding: 6px;
  border-radius: 999px;
  border: 1px solid var(--dk-line);
  background: var(--dk-surface);
}
.iv-type:focus-within { border-color: var(--iv-user); }
.iv-type input { flex: 1; min-width: 0; height: 40px; padding: 0 14px; border: 0; outline: 0; background: none; color: var(--iv-ink); font: 400 16px/1.4 inherit; font-family: inherit; }
.iv-type input::placeholder { color: color-mix(in srgb, var(--iv-ink) 60%, transparent); }
.iv-type button { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 50%; background: var(--iv-user); color: var(--iv-on-user); }
.iv-type button:focus-visible { outline: 2px solid var(--iv-focus); outline-offset: 2px; }
.iv-type button svg { width: 18px; height: 18px; }
.iv-root[data-typing="true"] .iv-captions { bottom: calc(env(safe-area-inset-bottom) + var(--iv-dock-peak) + 96px + var(--iv-kb, 0px)); }
.iv-dock {
  position: fixed;
  left: 0;
  width: 100vw; 
  bottom: 0;
  z-index: var(--dk-z, 30);
  pointer-events: none;
  height: calc(var(--dk-mic) + 40px + env(safe-area-inset-bottom));
}
.iv-dockBar {
  position: absolute;
  inset-inline: 0;
  bottom: -4px; /* past the screen's edge, so nothing shows in a hairline below the strip on scaled screens */
  height: calc(env(safe-area-inset-bottom) + 5px);
  background: var(--dk-surface, var(--iv-surface, #111c2c));
  pointer-events: auto;
}
.iv-bell {
  position: absolute;
  inset-inline: 0;
  bottom: env(safe-area-inset-bottom);
  display: block;
  overflow: visible;
  pointer-events: none;
  filter: drop-shadow(0 -4px 14px rgba(0, 0, 0, 0.18));
}
.iv-dock[data-glow="true"] .iv-bell {
  filter: drop-shadow(0 -6px calc(12px + 22px * var(--dk-glow, 0)) color-mix(in srgb, var(--dk-glow-color, #ffb600) calc(15% + 70% * var(--dk-glow, 0)), transparent));
}
.iv-dockFill { fill: var(--dk-surface, #111c2c); pointer-events: auto; }
.iv-dockEdge { stroke: var(--dk-line, rgba(127, 127, 127, 0.25)); stroke-width: 1; }
.iv-dockRow {
  position: absolute;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom) + var(--dk-mic-bottom));
  transform: translateX(-50%);
  pointer-events: auto;
}
.iv-dockMic { position: relative; }
.iv-root[data-live="true"][data-phone] { --iv-gap: 54px; } /* room for the pill below */
.iv-live {
  position: absolute; left: 50%; bottom: calc(100% + 20px); transform: translateX(-50%); height: 30px; padding: 0 10px 0 12px; border-radius: 99px; white-space: nowrap;
  display: flex; align-items: center; gap: 7px; border: 1px solid var(--dk-line); background: var(--dk-surface); color: var(--iv-ink); font-size: 12px; animation: iv-fade-in 300ms ease;
}
.iv-live[hidden] { display: none; }
.iv-live i { width: 8px; height: 8px; border-radius: 50%; background: #FF5B5B; animation: iv-live 1.6s ease-in-out infinite; }
.iv-live b { font-weight: 700; padding-left: 7px; border-left: 1px solid var(--dk-line); }
.iv-live svg { width: 12px; height: 12px; }
.iv-live:hover { border-color: color-mix(in srgb, var(--iv-ink) 45%, transparent); }
.iv-live:focus-visible { outline: 2px solid var(--iv-focus); outline-offset: 2px; }
@keyframes iv-live { 50% { opacity: 0.35; } }
@media (prefers-reduced-motion: reduce) { .iv-live i { animation: none; } }
.iv-dockFoot {
  position: absolute;
  inset-inline: 0;
  bottom: env(safe-area-inset-bottom);
  height: var(--dk-base, 40px);
  padding-inline: max(16px, env(safe-area-inset-left)) max(16px, env(safe-area-inset-right));
  padding-left: var(--iv-foot-inset, 16px);
  padding-right: calc(var(--iv-foot-inset, 16px) + var(--iv-sbw, 0px));
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: color-mix(in srgb, var(--iv-ink, #888) 60%, transparent);
  pointer-events: none;
}
.iv-dockFoot > * { pointer-events: auto; }
.iv-dock[data-phone="true"] .iv-dockFoot { opacity: calc(var(--dk-t, 0) * 2 - 1); }
.iv-dock[data-phone="true"]:not([data-active="true"]) .iv-dockFoot { visibility: hidden; }
.iv-dockSide {
  position: absolute;
  top: 50%;
  display: flex;
  align-items: flex-end; 
  gap: 10px;
  opacity: 0;
  transform: translateY(-50%) scale(0.9);
  visibility: hidden;
  transition: opacity 280ms ease, transform 320ms cubic-bezier(0.2, 0.7, 0.2, 1), visibility 0s linear 320ms;
  pointer-events: none;
}
.iv-dockSide[data-side="start"] { inset-inline-end: calc(100% + 18px); flex-direction: row-reverse; }
.iv-dockSide[data-side="end"] { inset-inline-start: calc(100% + 18px); }
.iv-dock[data-active="true"] .iv-dockSide { opacity: 1; transform: translateY(-50%) scale(1); pointer-events: auto; visibility: visible; transition-delay: 0s; }
.iv-round {
  display: grid;
  place-items: center;
  --iv-round: 48px;
  width: var(--iv-round);
  height: var(--iv-round);
  border-radius: 999px;
  border: 1px solid var(--dk-line, rgba(127, 127, 127, 0.3));
  background: var(--dk-surface, #111c2c);
  color: var(--iv-ink, currentColor);
  transition: border-color 160ms ease, color 160ms ease;
}
.iv-round:hover { border-color: color-mix(in srgb, var(--iv-ink, #888) 45%, transparent); }
.iv-round[aria-pressed="false"] { color: color-mix(in srgb, var(--iv-ink, #888) 55%, transparent); }
.iv-round svg { width: 20px; height: 20px; }
.iv-round[data-size="sm"] { width: calc(var(--iv-round) * 0.7); height: calc(var(--iv-round) * 0.7); }
.iv-round[data-size="sm"] svg { width: 15px; height: 15px; }
.iv-mic {
  display: grid;
  place-items: center;
  width: var(--dk-mic);
  height: var(--dk-mic);
  border-radius: 999px;
  background: var(--iv-mic-bg, var(--iv-user, #ffb600));
  color: var(--iv-mic-ink, var(--iv-on-user, #1a1200));
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--iv-mic-bg, var(--iv-user, #ffb600)) 18%, transparent), 0 10px 30px -12px rgba(0, 0, 0, 0.45);
  transition: transform 180ms ease, box-shadow 320ms ease;
}
.iv-mic:hover { transform: scale(1.04); }
.iv-mic[aria-pressed="true"] { box-shadow: 0 0 0 10px color-mix(in srgb, var(--iv-mic-bg, var(--iv-user, #ffb600)) 26%, transparent), 0 10px 30px -12px rgba(0, 0, 0, 0.45); }
.iv-mic svg { width: calc(var(--dk-mic) * .42); height: calc(var(--dk-mic) * .42); }
.iv-round:focus-visible, .iv-mic:focus-visible { outline: 2px solid var(--iv-focus, #ffb600); outline-offset: 3px; }
[data-phone="true"] { --iv-dock-peak: 100px; --iv-mid: 36dvh; --iv-gap: 24px; }
@media (max-height: 480px) {
  .iv-root { --iv-mid: 25dvh !important; --iv-wave-h: 56px !important; --iv-gap: 10px !important; }
  .iv-status { font-size: 10px; }
  .iv-notice { display: none; }
  .iv-dock[data-phone="true"] .iv-contacts { height: 42px; }
}
.iv-root[data-typing="true"][data-phone="true"] .iv-captions { max-height: calc(100dvh - var(--iv-mid) - var(--iv-wave-h) / 2 - var(--iv-dock-peak) - 96px - 44px - var(--iv-kb, 0px)); }
[data-phone="true"] .iv-top { height: 72px; }
[data-phone="true"] .iv-cards { top: calc(env(safe-area-inset-top) + 64px); }
.iv-dock[data-phone="true"] { height: calc(var(--dk-mic-sm) + 40px + env(safe-area-inset-bottom)); }
[data-phone="true"] .iv-mic { width: var(--dk-mic-sm); height: var(--dk-mic-sm); }
[data-phone="true"] .iv-mic svg { width: 26px; height: 26px; }
[data-phone="true"] .iv-round { --iv-round: 42px; }
[data-phone="true"] .iv-dockSide { gap: 8px; }
[data-phone="true"] .iv-dockSide[data-side="start"] { inset-inline-end: calc(100% + 12px); }
[data-phone="true"] .iv-dockSide[data-side="end"] { inset-inline-start: calc(100% + 12px); }
@keyframes iv-fade-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .iv-say, .iv-say p span, .iv-dock .iv-mic, .iv-dockMic::before, .iv-dockMic::after { animation: none !important; opacity: 1; }
  .iv-dockEdge, .iv-dockFoot > *, .iv-dockFoot a { animation: none !important; }
  .iv-dockMic::before, .iv-dockMic::after { display: none; }
  .iv-root, .iv-gradient, .iv-matrix, .iv-wave, .iv-dockSide, .iv-bell, .iv-mic, .iv-round, .iv-status, .iv-caption, .iv-provisional { transition: none; animation: none; }
}
.iv-note { width: fit-content; max-width: 36rem; margin-inline: auto; padding: 8px 16px; border-radius: 16px; font-size: 12px; text-align: center;
  color: color-mix(in srgb, var(--iv-ink) 70%, transparent); background: var(--dk-surface); border: 1px solid var(--dk-line); }
.iv-cards > .iv-note { width: fit-content; margin-top: 0; }
::slotted([slot="cards"]) { width: 100%; max-width: 42rem; flex-shrink: 0; margin-top: auto; }
.iv-hint { max-width: 46rem; font-size: 16px; color: color-mix(in srgb, var(--iv-ink) 65%, transparent); }
[hidden] { display: none !important; }
`;

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktop = () => window.innerWidth > 1024;

  /* -------------------------------------------------------- Grid of squares */

  // A few squares light up at random places, each with its own strength and duration, and fade in and
  // out smoothly. "busy" (thinking) lights many more. The unlit grid is drawn once and re-used.
  class Matrix {
    constructor(canvas, colors) {
      this.canvas = canvas;
      this.colors = colors; // () => ({ ink, active })
      this.ctx = canvas.getContext("2d");
      this.base = document.createElement("canvas");
      this.reduced = reducedMotion();
      this.busy = false;
      this.live = [];
      this.raf = 0;
      this.last = 0;
      this.acc = 0;
      this.resize();
    }
    setBusy(busy) {
      this.busy = busy;
      if (this.reduced) this.drawStill();
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = this.canvas.clientWidth;
      this.h = this.canvas.clientHeight;
      for (const c of [this.canvas, this.base]) {
        c.width = Math.round(this.w * dpr);
        c.height = Math.round(this.h * dpr);
      }
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const k = this.w < MATRIX.compactBelow ? MATRIX.compactScale : 1;
      const gap = MATRIX.gap * k;
      this.size = MATRIX.cell * k;
      this.step = this.size + gap;
      this.cols = Math.ceil((this.w + gap) / this.step) + 1;
      this.rows = Math.ceil((this.h + gap) / this.step) + 1;
      this.ox = (this.w - (this.cols * this.step - gap)) / 2;
      this.oy = (this.h - (this.rows * this.step - gap)) / 2;
      const b = this.base.getContext("2d");
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      b.clearRect(0, 0, this.w, this.h);
      b.strokeStyle = this.colors().ink;
      b.globalAlpha = 0.035;
      b.lineWidth = 1;
      for (let r = 0; r < this.rows; r++)
        for (let c = 0; c < this.cols; c++) b.strokeRect(this.ox + c * this.step + 0.5, this.oy + r * this.step + 0.5, this.size - 1, this.size - 1);
      this.live = [];
      if (this.reduced) this.drawStill();
    }
    start() {
      if (this.reduced) return this.drawStill();
      const tick = (now) => {
        const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
        this.last = now;
        this.frame(now / 1000, dt);
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }
    stop() {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    frame(t, dt) {
      const busy = this.busy;
      this.acc += (busy ? 9 : 0.6) * dt; // new squares per second
      while (this.acc >= 1) {
        this.acc -= 1;
        this.live.push({
          i: Math.floor(Math.random() * this.cols * this.rows),
          born: t,
          life: busy ? 0.7 + Math.random() * 1.9 : 1.6 + Math.random() * 2.4,
          peak: busy ? Math.min(0.95, (0.3 + Math.random() * 0.5) * (desktop() ? 1.3 : 1)) : 0.05 + Math.random() * 0.1,
        });
      }
      this.live = this.live.filter((c) => t - c.born < c.life);
      const g = this.ctx;
      g.clearRect(0, 0, this.w, this.h);
      g.drawImage(this.base, 0, 0, this.w, this.h);
      g.fillStyle = this.colors().active;
      for (const c of this.live) {
        g.globalAlpha = c.peak * Math.sin((Math.PI * (t - c.born)) / c.life) ** 2;
        this.fill(c.i);
      }
      g.globalAlpha = 1;
    }
    fill(i) {
      this.ctx.fillRect(this.ox + (i % this.cols) * this.step, this.oy + Math.floor(i / this.cols) * this.step, this.size, this.size);
    }
    // Reduced motion: the grid alone, plus a fixed sparse set of lit squares while thinking.
    drawStill() {
      const g = this.ctx;
      g.clearRect(0, 0, this.w, this.h);
      g.drawImage(this.base, 0, 0, this.w, this.h);
      if (!this.busy) return;
      g.fillStyle = this.colors().active;
      for (let k = 0; k < this.cols * this.rows; k += 37) {
        g.globalAlpha = 0.08 + ((k * 7) % 5) * 0.03;
        this.fill(k);
      }
      g.globalAlpha = 1;
    }
  }

  /* --------------------------------------------------------------- Waveform */

  // Bars mirrored around the centre line, low frequencies in the middle. They move ONLY from the
  // AnalyserNode's real data; with no analyser it is a still, flat line.
  class Wave {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.raf = 0;
      this.analyser = null;
      this.buf = new Uint8Array(0);
      this.color = "#888";
      this.alpha = 1;
      this.gain = 1;
      this.loop = this.loop.bind(this);
      this.resize();
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = this.canvas.clientWidth;
      this.h = this.canvas.clientHeight;
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.bars = new Float32Array(Math.max(8, Math.floor(this.w / 6)));
      this.paint();
    }
    set({ color, alpha = 1, gain = 1, analyser = null }) {
      this.color = color;
      this.alpha = alpha;
      this.gain = gain;
      this.analyser = analyser;
      if (analyser) this.buf = new Uint8Array(analyser.frequencyBinCount);
      if (!this.raf) this.loop();
    }
    stop() {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    loop() {
      const n = this.bars.length;
      if (!this.analyser) {
        // Back to flat: the bars settle onto the line, then drawing stops.
        let max = 0;
        for (let i = 0; i < n; i++) max = Math.max(max, (this.bars[i] *= 0.8));
        if (max < 0.5) {
          this.bars.fill(0);
          this.raf = 0;
          return this.paint();
        }
      } else {
        this.analyser.getByteFrequencyData(this.buf);
        const half = n / 2;
        const usable = Math.floor(this.buf.length * 0.6); // where a voice's energy is
        const gain = desktop() ? this.gain : 1;
        for (let i = 0; i < n; i++) {
          const d = Math.abs(i + 0.5 - half) / half;
          const v = this.buf[Math.min(usable - 1, Math.floor(d * usable))] / 255;
          const target = Math.min(this.h, v * v * this.h * 0.95 * gain);
          this.bars[i] += (target - this.bars[i]) * (target > this.bars[i] ? 0.55 : 0.18); // quick up, slow down
        }
      }
      this.paint();
      this.raf = requestAnimationFrame(this.loop);
    }
    paint() {
      const g = this.ctx;
      const { w, h } = this;
      const mid = h / 2;
      g.clearRect(0, 0, w, h);
      g.fillStyle = this.color;
      if (!this.analyser && this.bars.every((x) => x === 0)) {
        g.globalAlpha = this.alpha;
        g.fillRect(0, mid - 1, w, 2);
        g.globalAlpha = 1;
        return;
      }
      const n = this.bars.length;
      const step = w / n;
      const bw = Math.max(2, step * 0.5);
      for (let i = 0; i < n; i++) {
        const bh = Math.max(2, this.bars[i]);
        g.fillRect(i * step + (step - bw) / 2, mid - bh / 2, bw, bh);
      }
    }
  }

  /* ------------------------------------------------------------ Dock shape */

  // The footer strip and its hill are one shape. The hill is a Gaussian curve around the microphone;
  // it widens a little when the overlay opens, to make room for the side buttons.
  // `open` is the size the dock was designed in; `idle` is how it rests on this site.
  const DOCK = {
    desktop: {
      idle: { base: 40, mic: 52, micBottom: 12, peakGap: 14, spread: 58 },
      open: { base: 40, mic: 76, micBottom: 20, peakGap: 20, spread: 115 },
    },
    // on phones the strip is the site's contact bar, so it rests at that bar's height
    phone: {
      idle: { base: 58, mic: 56, micBottom: 16, peakGap: 14, spread: 48 },
      open: { base: 40, mic: 60, micBottom: 20, peakGap: 20, spread: 80 },
    },
    // a phone held sideways is only about 340px high, so everything there is lower
    low: {
      idle: { base: 42, mic: 44, micBottom: 9, peakGap: 9, spread: 40 },
      open: { base: 34, mic: 52, micBottom: 14, peakGap: 14, spread: 80 },
    },
  };
  const SHAPE_W = 4000;
  const SHAPE_H = 140;
  const peakOf = (g) => g.micBottom + g.mic + g.peakGap;
  // t: 0 idle, 1 open; up: 0 flat, 1 the full hill (the entrance)
  function dockPath(d, t, up) {
    const mix = (k) => d.idle[k] * (1 - t) + d.open[k] * t;
    const g = { base: mix("base"), mic: mix("mic"), micBottom: mix("micBottom"), peakGap: mix("peakGap"), spread: mix("spread") };
    const rise = (peakOf(g) - g.base) * up;
    const half = Math.round(d.open.spread * 4.5);
    const pts = [];
    for (let x = -half; x <= half; x += 1.5) {
      const h = g.base + rise * Math.exp(-(x * x) / (2 * g.spread * g.spread));
      pts.push((SHAPE_W / 2 + x).toFixed(1) + "," + (SHAPE_H - h).toFixed(2));
    }
    const top = (SHAPE_H - g.base).toFixed(2);
    const edge = "M0," + top + " L" + pts.join(" L") + " L" + SHAPE_W + "," + top;
    return { edge, fill: edge + " L" + SHAPE_W + "," + SHAPE_H + " L0," + SHAPE_H + " Z", height: SHAPE_H, g };
  }

  /* --------------------------------------------------------------- Helpers */

  function el(tag, className, attrs) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    for (const k in attrs || {}) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    return n;
  }

  function roundButton({ icon, label, onClick, small, pressed, id }) {
    const b = el("button", "iv-round", { type: "button", "aria-label": label, title: label, "data-size": small ? "sm" : null, "data-id": id });
    if (pressed != null) b.setAttribute("aria-pressed", String(pressed));
    b.innerHTML = ICONS[icon] || icon; // a built-in name, or your own trusted SVG markup
    b.addEventListener("click", (e) => onClick && onClick(e));
    return b;
  }

  /* ---------------------------------------------------------------- Create */

  /**
   * create(options) → { set, get, destroy, cards }
   *
   * onMic({ open, phase })   the microphone was pressed. Run your existing microphone action here.
   * onClose()                the close button or Esc. Stop your recording here, then set({ open: false }).
   * lang                     "he" (default) or "en": built-in texts and direction
   * theme                    "dark" (default), "light", or "auto" (follows the device)
   * colors                   { dark: {...}, light: {...} }: override any colour
   * labels                   override any built-in text
   * font                     a CSS font-family. Default: your page's font
   * buttons                  { start: [...], end: [...] } extra round buttons beside the microphone:
   *                          { icon, label, onClick, small, pressed, id }
   * closeButton              false hides the built-in close button
   * footStart, footEnd       short texts in the footer strip
   * zIndex                   { dock: 30, overlay: 55, activeDock: 60 }
   */
  function create(options) {
    const o = options || {};
    const lang = o.lang === "en" ? "en" : "he";
    const text = Object.assign({}, LABELS[lang], o.labels);
    const z = Object.assign({ dock: 30, overlay: 55, activeDock: 60 }, o.zIndex);
    const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const phoneQuery = window.matchMedia("(max-width: 640px)");
    const isPhone = () => (state.phone == null ? phoneQuery.matches : state.phone);

    const state = {
      open: false,
      phase: "idle",      // idle | listening | thinking | speaking | awaiting | executing | error
      analyser: null,     // a Web Audio AnalyserNode with the real sound, or null
      heard: "",          // what the person has said so far
      heardFinal: "",     // the settled beginning of `heard` (the rest is shown dimmed)
      reply: "",          // the assistant's answer, as text
      status: null,       // replaces the built-in status text
      say: null,          // a line said over the page while closed
      typing: false,      // the text field is shown
      keyboard: 0,        // height of the on-screen keyboard, px
      inset: 16,          // px from the screen's sides to the strip's texts
      phone: null,        // true / false: the phone design; null: by the window's width
      hidden: false,      // the whole thing is out of sight
      hint: "",           // a quiet line shown when idle with no captions
      live: false,        // the microphone stays on for the whole conversation: a pill above it says so and ends it
      note: "",           // a small message above the waveform (e.g. "microphone blocked")
      theme: o.theme || "dark",
    };

    /* Page elements. A shadow root keeps your page's CSS and this file's CSS apart. */
    const host = el("div", "", { "data-omni-look": "" });
    if (o.font) host.style.setProperty("--omni-font", o.font);
    const root = host.attachShadow({ mode: "open" });
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      root.adoptedStyleSheets = [sheet];
    } catch (e) {
      const style = el("style");
      style.textContent = CSS;
      root.appendChild(style);
    }

    // Anything you put in `cards` keeps your page's own styling (it stays outside the shadow root).
    const cards = el("div", "", { slot: "cards" });
    host.appendChild(cards);

    const dir = lang === "he" ? "rtl" : "ltr";
    const dock = el("nav", "iv-dock", { dir, "aria-label": text.dock, "data-active": "false", "data-glow": "false", "data-enter": o.entrance ? "wait" : null });
    dock.innerHTML =
      '<div class="iv-dockBar"></div>' +
      '<svg class="iv-bell" aria-hidden="true" width="100%" preserveAspectRatio="xMidYMax slice"><path class="iv-dockFill"/><path class="iv-dockEdge" fill="none" vector-effect="non-scaling-stroke"/></svg>' +
      '<div class="iv-dockFoot"><div></div><div></div></div>' +
      '<div class="iv-dockRow"><div class="iv-dockSide" data-side="start"></div><div class="iv-dockMic"></div><div class="iv-dockSide" data-side="end"></div></div>';
    const $ = (q) => dock.querySelector(q);
    const shape = $(".iv-bell");
    const sides = [$('[data-side="start"]'), $('[data-side="end"]')];
    if (o.contacts) { o.contacts.classList.add("iv-contacts"); $(".iv-dockFoot").after(o.contacts); }
    const foot = $(".iv-dockFoot").children;
    if (o.footStart instanceof Node) foot[0].appendChild(o.footStart);
    else foot[0].textContent = o.footStart || "";
    if (o.footEnd instanceof Node) foot[1].appendChild(o.footEnd);
    else foot[1].textContent = o.footEnd || "";
    dock.style.setProperty("--dk-base", "40px");

    const mic = el("button", "iv-mic", { type: "button" });
    mic.addEventListener("click", () => o.onMic && o.onMic({ open: state.open, phase: state.phase }));
    $(".iv-dockMic").appendChild(mic);
    const live = el("button", "iv-live", { type: "button", hidden: "" });
    live.innerHTML = '<i aria-hidden="true"></i><span></span><b></b>' + ICONS.close;
    live.children[1].textContent = text.live || "";
    live.children[2].textContent = text.end || "";
    live.addEventListener("click", () => (o.onEnd ? o.onEnd() : close()));
    $(".iv-dockMic").appendChild(live);

    const extra = o.buttons || {};
    for (const b of extra.start || []) sides[0].appendChild(roundButton(b));
    for (const b of extra.end || []) sides[1].appendChild(roundButton(b));
    const close = () => (o.onClose ? o.onClose() : set({ open: false }));
    if (o.closeButton !== false) sides[1].appendChild(roundButton({ icon: "close", label: text.close, onClick: close, small: (extra.end || []).length > 0, id: "close" }));
    root.appendChild(dock);

    /* A spoken line over the page, while the overlay is closed: { text, buttons: [{ icon, label, onClick }] } or null */
    let sayEl = null, sayKey = null;
    function renderSay() {
      const say = state.open || state.hidden ? null : state.say;
      if (say === sayKey) { if (sayEl) sayEl.dataset.phone = String(isPhone()); return; }
      sayKey = say;
      if (sayEl) sayEl.remove();
      sayEl = null;
      if (!say) return;
      sayEl = el("div", "iv-say", { dir, role: "status", "data-phone": String(isPhone()) });
      const p = el("p", "", { dir: "auto" });
      say.text.split(/(?<=\s)/).forEach((w, i) => {
        const x = el("span");
        x.textContent = w;
        x.style.animationDelay = 150 + i * 130 + "ms";
        p.appendChild(x);
      });
      const row = el("div", "iv-sayRow");
      for (const b of say.buttons || []) {
        const x = el("button", b.label ? "iv-pill" : "iv-round", { type: "button", "aria-label": b.label || b.title });
        x.innerHTML = ICONS[b.icon] || "";
        if (b.label) x.append(b.label);
        x.addEventListener("click", b.onClick);
        row.appendChild(x);
      }
      sayEl.append(p, row);
      root.insertBefore(sayEl, dock);
      paintColors();
    }

    // wheel, swipes and keys inside this shell are not page scrolling
    const keep = (e) => { if (e.type === "keydown" ? e.key !== "Escape" : state.open || e.type === "wheel") e.stopPropagation(); if (e.type === "wheel" && state.open && !(e.target.closest && e.target.closest(".iv-captions,.iv-cards"))) e.preventDefault(); };
    const isolate = (node) => { for (const t of ["wheel", "touchstart", "touchmove", "touchend", "keydown"]) node.addEventListener(t, keep, { passive: false }); };
    isolate(dock);

    /* Overlay: exists only while open (and while fading out). */
    let view = null;
    function mountOverlay() {
      const section = el("section", "iv-root", { "aria-label": text.overlay, "aria-modal": "false" });
      section.innerHTML =
        '<div class="iv-gradient" aria-hidden="true"></div><canvas class="iv-matrix" aria-hidden="true"></canvas>' +
        '<div class="iv-wave" aria-hidden="true"><canvas></canvas></div>' +
        '<div class="iv-cards"><slot name="cards"></slot><p class="iv-note" role="status" hidden></p></div>' +
        '<span class="iv-status" aria-live="polite"></span><div class="iv-captions"><p dir="auto"></p></div>' +
        '<form class="iv-type" hidden><input type="text" dir="auto" autocomplete="off" enterkeyhint="send" maxlength="500"><button type="submit"></button></form>';
      if (o.notice) { const n = el("p", "iv-notice"); n.append(o.notice()); section.insertBefore(n, section.querySelector(".iv-status")); }
      root.insertBefore(section, dock);
      isolate(section);
      const q = (s) => section.querySelector(s);
      const form = q(".iv-type"), input = q(".iv-type input"), send = q(".iv-type button");
      input.placeholder = text.placeholder || "";
      input.setAttribute("aria-label", text.placeholder || "Type");
      send.setAttribute("aria-label", text.send || "Send");
      send.innerHTML = ICONS.send;
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const v = input.value.trim();
        if (v && o.onText) { input.value = ""; o.onText(v); }
      });
      view = { section, form, input, status: q(".iv-status"), note: q(".iv-note"), caption: q(".iv-captions p"), captions: q(".iv-captions"), timer: 0 };
      paintColors();
      view.matrix = new Matrix(q(".iv-matrix"), () => ({ ink: palette().ink, active: palette().assistant }));
      view.wave = new Wave(q(".iv-wave canvas"));
      view.matrix.start();
      section.addEventListener("transitionend", (e) => e.target === section && !state.open && unmountOverlay());
    }
    function unmountOverlay() {
      if (!view) return;
      clearTimeout(view.timer);
      view.matrix.stop();
      view.wave.stop();
      view.section.remove();
      view = null;
    }

    /* Colours */
    const themeName = () => (state.theme === "auto" ? (darkQuery.matches ? "dark" : "light") : state.theme === "light" ? "light" : "dark");
    const palette = () => {
      const name = themeName();
      return Object.assign({}, COLORS[name], (o.colors || {})[name]);
    };
    function paintColors() {
      const c = palette();
      const vars = { "--iv-surface": c.surface, "--iv-ink": c.ink, "--iv-user": c.user, "--iv-on-user": c.onUser, "--iv-assistant": c.assistant, "--iv-user-text": c.userText,
        "--iv-assistant-text": c.assistantText, "--iv-focus": c.focus, "--dk-surface": c.dock, "--dk-line": c.dockLine };
      for (const node of [dock, view && view.section, sayEl]) if (node) for (const k in vars) node.style.setProperty(k, vars[k]);
    }

    /* Dock shape: morphs between closed and open in 460 ms */
    const morph = { t: 0, up: o.entrance ? 0 : 1, raf: 0 };
    function drawShape() {
      const p = dockPath(!isPhone() ? DOCK.desktop : window.innerHeight <= 480 ? DOCK.low : DOCK.phone, morph.t, morph.up);
      for (const k of ["--dk-mic", "--dk-mic-sm"]) dock.style.setProperty(k, p.g.mic.toFixed(2) + "px");
      dock.style.setProperty("--dk-mic-bottom", p.g.micBottom.toFixed(2) + "px");
      dock.style.setProperty("--dk-t", morph.t.toFixed(3));
      shape.setAttribute("viewBox", "0 0 " + SHAPE_W + " " + p.height);
      shape.setAttribute("height", p.height);
      shape.children[0].setAttribute("d", p.fill);
      shape.children[1].setAttribute("d", p.edge);
    }
    function morphTo(target) {
      cancelAnimationFrame(morph.raf);
      if (morph.t === target) return;
      if (reducedMotion()) {
        morph.t = target;
        return drawShape();
      }
      const from = morph.t;
      const t0 = performance.now();
      const dur = 460 * Math.abs(target - from);
      const tick = (now) => {
        const k = Math.min(1, Math.max(0, (now - t0) / dur));
        morph.t = from + (target - from) * (1 - Math.pow(1 - k, 3));
        drawShape();
        if (k < 1) morph.raf = requestAnimationFrame(tick);
      };
      morph.raf = requestAnimationFrame(tick);
    }

    /** The entrance: the hill rises, the microphone lands in it and sends out two rings. */
    function enter() {
      if (morph.up > 0) return;
      dock.dataset.enter = "run";
      if (reducedMotion()) { morph.up = 1; return drawShape(); }
      const t0 = performance.now(), dur = 900;
      const tick = (now) => {
        const k = Math.min(1, Math.max(0, (now - t0) / dur)), c = 1.9;
        morph.up = Math.max(0.0001, 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2)); // a little over, then back
        drawShape();
        if (k < 1) requestAnimationFrame(tick);
        else morph.up = 1;
      };
      requestAnimationFrame(tick);
    }

    /* Glow under the dock's edge: follows the real loudness */
    const glow = { raf: 0, analyser: null, steady: 0, on: false };
    const setGlow = (v) => dock.style.setProperty("--dk-glow", String(v));
    function runGlow(analyser, color, steady) {
      dock.style.setProperty("--dk-glow-color", color);
      if (glow.on && glow.analyser === analyser && glow.steady === steady) return;
      cancelAnimationFrame(glow.raf);
      Object.assign(glow, { analyser, steady, on: true });
      dock.dataset.glow = String(!!analyser || steady > 0);
      if (!analyser) return setGlow(steady);
      if (reducedMotion()) return setGlow(0.6);
      const buf = new Uint8Array(analyser.fftSize);
      let level = 0;
      const tick = () => {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += ((buf[i] - 128) / 128) ** 2;
        const loud = Math.min(1, Math.sqrt(sum / buf.length) * 4);
        level += (loud - level) * (loud > level ? 0.5 : 0.12);
        setGlow(level.toFixed(3));
        glow.raf = requestAnimationFrame(tick);
      };
      glow.raf = requestAnimationFrame(tick);
    }

    /* Draws the current state */
    let shown = {};
    function render() {
      const c = palette();
      const { open, phase } = state;
      const listening = phase === "listening";
      const speaking = phase === "speaking";
      const busy = phase === "thinking" || phase === "executing";
      // Only a real signal moves anything: the microphone while listening, the reply's sound while speaking.
      const signal = (open || state.say || state.live) && (listening || speaking) ? state.analyser : null;
      renderSay();

      if (open && !view) mountOverlay();
      morphTo(open ? 1 : 0);
      dock.dataset.active = String(open);
      dock.dataset.phone = String(isPhone());
      dock.style.setProperty("--iv-foot-inset", state.inset + "px");
      dock.hidden = state.hidden && !open;
      dock.style.setProperty("--dk-z", open ? z.activeDock : z.dock);
      for (const s of sides) {
        s.toggleAttribute("inert", !open);
        s.setAttribute("aria-hidden", String(!open));
      }
      runGlow(signal, speaking || busy ? c.assistant : c.user, open && phase === "thinking" ? THINKING_GLOW : 0);

      live.hidden = !state.live;
      const icon = open && listening ? "stop" : "mic";
      if (shown.icon !== icon) mic.innerHTML = ICONS[(shown.icon = icon)];
      const label = !open ? text.open : listening ? text.stop : speaking ? text.interrupt : text.talk;
      mic.setAttribute("aria-label", label);
      mic.title = label;
      if (open) mic.setAttribute("aria-pressed", String(listening));
      else mic.removeAttribute("aria-pressed");

      if (!view) return;
      const s = view.section;
      s.dataset.open = String(open);
      s.dataset.phase = phase;
      s.dataset.phone = String(isPhone());
      s.dataset.live = String(!!state.live);
      s.dataset.typing = String(!!state.typing);
      s.style.setProperty("--iv-kb", (state.typing ? state.keyboard : 0) + "px");
      if (view.form.hidden === !!state.typing) {
        view.form.hidden = !state.typing;
        if (state.typing) view.input.focus();
      }
      s.style.setProperty("--iv-z", z.overlay);
      s.dir = dir;
      s.toggleAttribute("inert", !open);
      if (open) s.setAttribute("role", "dialog");
      else s.removeAttribute("role");
      s.setAttribute("aria-hidden", String(!open));
      clearTimeout(view.timer);
      if (!open) {
        if (reducedMotion()) return unmountOverlay();
        view.timer = setTimeout(unmountOverlay, 500); // in case the fade's end event never arrives
      }

      const color = phase === "error" ? c.error : listening ? c.user : phase === "idle" ? c.ink : c.assistant;
      view.status.style.color = color;
      const status = state.status == null ? text[phase] || "" : state.status;
      if (view.status.textContent !== status) view.status.textContent = status;
      view.wave.set({
        color: phase === "idle" ? c.user : color,
        alpha: phase === "idle" ? 0.45 : phase === "awaiting" ? 0.7 : 1,
        gain: speaking ? SPEAKING_GAIN : 1,
        analyser: signal,
      });
      view.matrix.setBusy(busy);
      view.note.hidden = !state.note;
      view.note.textContent = state.note;

      // Captions: the person's words while listening; otherwise the latest reply, until they speak again.
      const p = view.caption;
      p.textContent = "";
      p.hidden = false;
      if (listening && (state.heard || state.heardFinal)) {
        const fin = state.heardFinal.trim();
        const all = state.heard || state.heardFinal;
        const rest = all.startsWith(state.heardFinal) ? all.slice(state.heardFinal.length).trim() : all.trim();
        p.className = "iv-caption";
        p.dataset.who = "user";
        p.append(fin + (fin && rest ? " " : ""));
        if (rest) {
          const dim = el("span", "iv-provisional");
          dim.textContent = rest;
          p.append(dim);
        }
        view.captions.scrollTop = view.captions.scrollHeight;
      } else if (state.reply && phase !== "thinking") {
        p.className = "iv-caption";
        p.dataset.who = "assistant";
        p.textContent = state.reply;
      } else if (state.hint && phase === "idle") {
        p.className = "iv-hint";
        delete p.dataset.who;
        p.textContent = state.hint;
      } else p.hidden = true;
    }

    /** set({...}): change any part of the state; the rest stays as it was. */
    function set(patch) {
      const themeChanged = patch && (("theme" in patch && patch.theme !== state.theme) || "colors" in patch);
      if (patch && patch.colors) o.colors = patch.colors;
      const wasPhone = isPhone();
      Object.assign(state, patch);
      if (isPhone() !== wasPhone) drawShape();
      if (themeChanged) repaint();
      else render();
    }
    function repaint() {
      paintColors();
      render();
      if (view) {
        view.matrix.resize();
        view.wave.paint();
      }
    }

    /* Page events */
    const onResize = () => {
      if (view) {
        view.matrix.resize();
        view.wave.resize();
      }
    };
    const onKey = (e) => {
      if (e.key !== "Escape" || !state.open || e.defaultPrevented) return;
      e.preventDefault();
      close();
    };
    const onScheme = () => state.theme === "auto" && repaint();
    // The dock spans the whole window; keep the footer's end text clear of a classic scrollbar.
    const measure = () => dock.style.setProperty("--iv-sbw", Math.max(0, window.innerWidth - document.documentElement.clientWidth) + "px");
    const ro = new ResizeObserver(measure);
    window.addEventListener("resize", onResize);
    window.addEventListener("resize", measure);
    window.addEventListener("keydown", onKey);
    darkQuery.addEventListener("change", onScheme);
    phoneQuery.addEventListener("change", drawShape);

    document.body.appendChild(host);
    ro.observe(document.body);
    measure();
    paintColors();
    drawShape();
    render();

    return {
      set,
      enter,
      /** Puts text in the text field. */
      type(v) { if (view) { view.input.value = v; view.input.focus(); } },
      get: () => Object.assign({}, state),
      cards,
      destroy() {
        unmountOverlay();
        cancelAnimationFrame(morph.raf);
        cancelAnimationFrame(glow.raf);
        ro.disconnect();
        window.removeEventListener("resize", onResize);
        window.removeEventListener("resize", measure);
        window.removeEventListener("keydown", onKey);
        darkQuery.removeEventListener("change", onScheme);
        phoneQuery.removeEventListener("change", drawShape);
        host.remove();
      },
    };
  }

  /**
   * Measures a microphone so the waveform and the glow can follow it. Nothing is recorded or sent.
   * Pass the MediaStream your app already has. With no stream it opens the microphone itself (the
   * browser may ask for permission). Call stop() when listening ends: it releases what it opened,
   * and leaves your own stream alone.
   * Returns { analyser, stop }, or null when the microphone is blocked (the line then stays flat).
   */
  async function measureMic(stream) {
    let own = null;
    let ac = null;
    try {
      if (!stream) stream = own = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume().catch(() => {});
      const analyser = ac.createAnalyser();
      analyser.fftSize = 1024;
      ac.createMediaStreamSource(stream).connect(analyser);
      return {
        analyser,
        stop() {
          if (own) own.getTracks().forEach((t) => t.stop());
          if (ac.state !== "closed") ac.close().catch(() => {});
        },
      };
    } catch (e) {
      if (own) own.getTracks().forEach((t) => t.stop());
      if (ac) ac.close().catch(() => {});
      return null;
    }
  }

  window.OmniLook = { create, measureMic, COLORS, ICONS };
})();
