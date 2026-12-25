// One listening session: the browser streams the microphone straight to ElevenLabs with the single-use address made here.
import { listenUrl } from './_lib/eleven.mjs';
import { VOICE, json, ownPage, tooMany } from './_lib/omni.mjs';

export async function POST(req) {
  if (!ownPage(req)) return json({ error: 'forbidden' }, 403);
  if (!VOICE) return json({ error: 'off' }, 503);
  if (tooMany(req, 'listen')) return json({ error: 'limit' }, 429);
  const url = await listenUrl().catch(() => null);
  return url ? json({ url }) : json({ error: 'unavailable' }, 503);
}
