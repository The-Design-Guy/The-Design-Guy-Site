// ElevenLabs, with the same models, settings and voice as DG OMNI in DG Work Hub. The key never leaves the server.
const API = 'https://api.elevenlabs.io';
const VOICE_ID = process.env.OMNI_VOICE_ID || 'pFZP5JQG7iQjIQuC4Bku'; // "Lily"
const HEBREW_VOICE_ID = process.env.OMNI_HEBREW_VOICE_ID || 'MEuFCMd6dNJqQaLoEa8r'; // "Dalit": every Hebrew reply (owner, Dec 29 2026)
export const MAX_SPEAK_CHARS = 600;
export const SAMPLE_RATE = 24000;

export async function speech(text, lang, signal) {
  const say = (voice) => fetch(`${API}/v1/text-to-speech/${encodeURIComponent(voice)}/stream?output_format=pcm_${SAMPLE_RATE}`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'content-type': 'application/json', accept: 'audio/pcm' },
    body: JSON.stringify({ text, model_id: 'eleven_v4_turbo', language_code: lang, voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: 1 } }),
    signal,
  });
  let r = await say(lang === 'he' ? HEBREW_VOICE_ID : VOICE_ID);
  // Refused because of the voice itself (not found, not on this plan): the other voice answers.
  if (lang === 'he' && [400, 402, 403, 404, 422].includes(r.status)) { console.error(`[omni] Hebrew voice refused: ${r.status}`); r = await say(VOICE_ID); }
  if (!r.ok || !r.body) { console.error(`[omni] speech refused: ${r.status}`); return null; }
  return r.body;
}

/** The address of one listening session (single use, 60 seconds at most). */
export async function listenUrl() {
  const r = await fetch(`${API}/v1/single-use-token/realtime_scribe?max_session_duration_seconds=60`, { method: 'POST', headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY } });
  const token = r.ok ? (await r.json()).token : null;
  if (!token) { console.error(`[omni] listening refused: ${r.status}`); return null; }
  const q = new URLSearchParams({ model_id: 'scribe_v3_live', token, audio_format: 'pcm_16000', commit_strategy: 'vad', multilang_mode: 'true', include_language_detection: 'true', include_timestamps: 'true' });
  for (const k of ['Royi', 'Design Guy', 'OMNI', 'Huliot', 'Biotec', 'The 15 Project']) q.append('keyterms', k);
  return `wss://api.elevenlabs.io/v1/speech-to-text/realtime?${q}`;
}
