// Speech as raw 16-bit mono PCM. GET: the greeting, kept by the CDN so it is paid for once, not per visitor.
// POST { text, lang, sig }: one reply, only if this site's own server wrote it.
import { MAX_SPEAK_CHARS, SAMPLE_RATE, speech } from './_lib/eleven.mjs';
import { GREETING, VOICE, isOurs, json, ownPage, tooMany } from './_lib/omni.mjs';

const audio = (stream, cache) => new Response(stream, { headers: { 'content-type': 'audio/pcm', 'x-sample-rate': String(SAMPLE_RATE), 'cache-control': cache } });

export async function GET() {
  if (!VOICE) return json({ error: 'off' }, 503);
  const stream = await speech(GREETING, 'en').catch(() => null);
  return stream ? audio(stream, 'public, max-age=86400, s-maxage=2592000') : json({ error: 'unavailable' }, 503);
}

export async function POST(req) {
  if (!ownPage(req)) return json({ error: 'forbidden' }, 403);
  if (!VOICE) return json({ error: 'off' }, 503);
  const b = await req.json().catch(() => null);
  if (typeof b?.text !== 'string' || !b.text || b.text.length > MAX_SPEAK_CHARS || !isOurs(b.text, b.sig)) return json({ error: 'bad request' }, 400);
  if (tooMany(req, 'speak')) return json({ error: 'limit' }, 429);
  const stream = await speech(b.text, b.lang === 'he' ? 'he' : 'en', req.signal).catch(() => null);
  return stream ? audio(stream, 'no-store') : json({ error: 'unavailable' }, 503);
}
