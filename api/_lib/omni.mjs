// Shared by the DG OMNI functions. Nothing a visitor says is stored or logged here.
import { createHmac, timingSafeEqual } from 'node:crypto';

/*
 * Cost limits:
 *  - The monthly cap ($20, owner) is enforced by the providers themselves: the Anthropic key belongs to a workspace with a
 *    monthly spend limit, and the ElevenLabs key has a monthly credit limit. When either refuses, the page answers with ready text.
 *  - Per visitor (below): counted in this server instance's memory, so it slows abuse down but is not the hard cap.
 *  - Nothing paid runs unless OMNI_PUBLIC=on.
 */
export const ON = process.env.OMNI_PUBLIC === 'on';
export const CHAT = ON && !!process.env.ANTHROPIC_API_KEY;
export const VOICE = ON && !!process.env.ELEVENLABS_API_KEY;
export const GREETING = "Hi, how are you? What's your name?";

const LIMITS = { chat: [40, 3600e3], listen: [60, 3600e3], speak: [60, 3600e3] }; // [times, per ms]
const seen = new Map();
export function tooMany(req, what) {
  const [max, span] = LIMITS[what];
  const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const key = `${what}:${ip}`, now = Date.now();
  if (seen.size > 5000) seen.clear();
  const times = (seen.get(key) || []).filter((t) => now - t < span);
  times.push(now);
  seen.set(key, times);
  return times.length > max;
}

/** Only this site's own pages may call. */
export function ownPage(req) {
  const origin = req.headers.get('origin');
  try { return !!origin && new URL(origin).host === (req.headers.get('x-forwarded-host') || req.headers.get('host')); } catch { return false; }
}

export const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// The page can only have texts spoken that this server wrote: each reply comes with a signature.
const sign = (text) => createHmac('sha256', process.env.ELEVENLABS_API_KEY || '').update(text).digest('hex');
export const signed = (text) => (VOICE ? sign(text) : null);
export function isOurs(text, sig) {
  const a = Buffer.from(sign(text)), b = Buffer.from(String(sig || ''));
  return a.length === b.length && timingSafeEqual(a, b);
}
