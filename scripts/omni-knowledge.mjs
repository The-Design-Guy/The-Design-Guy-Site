// Writes what DG OMNI knows (api/_lib/knowledge.mjs) from the text that is already public on the site.
// Run it after changing content in index.html: node scripts/omni-knowledge.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const FILE = root + 'api/_lib/knowledge.mjs';

function siteData(html) {
  const start = html.indexOf(',D={') + 3;
  let end = start, depth = 0, quoted = false;
  for (; end < html.length; end++) {
    const c = html[end];
    if (c === '\\') { end++; continue; }
    if (c === '"') quoted = !quoted;
    if (quoted) continue;
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) break;
  }
  return JSON.parse(html.slice(start, end + 1));
}

const SKIP = new Set(['id', 'type', 'accent', 'video', 'images', 'media', 'mediaSide', 'overlayPos', 'photoPos', 'paraMedia', 'paraFull', 'paraPhone', 'slides', 'href', 'thumb', 'link', 'photo', 'phone', 'whatsapp', 'email', 'logo']);
const isMedia = (s) => /^(https?:|\.\/|data:|#)/.test(s.trim()) || /PLACEHOLDER|ADD EXAMPLES|COMING SOON/i.test(s);
function text(value, out = []) {
  if (typeof value === 'string') {
    const s = value.replace(/\*\*|\u200b/g, '').replace(/[ \t]*\n[\n \t]*/g, '\n').trim();
    if (s && !isMedia(s) && !out.includes(s)) out.push(s);
  } else if (Array.isArray(value)) value.forEach((v) => text(v, out));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) if (!SKIP.has(k)) text(v, out);
  return out;
}

export function knowledge(html) {
  const data = siteData(html);
  const out = [];
  for (const page of JSON.parse(data['dg-pages'])) {
    out.push(`\n# Page: ${page.name} (${page.id === 'home' ? '#work' : '#project/' + page.id})`);
    for (const section of page.sections) {
      if (section.id === 'p-next') continue;
      const t = text({ ...section, name: undefined });
      if (t.length) out.push(`## ${section.name}${page.id === 'home' ? ` (#${section.id})` : ''}\n${t.join('\n')}`);
    }
  }
  out.push('\n# Project cards on the home page');
  for (const p of JSON.parse(data['dg-projects'])) out.push(`- ${p.name.replace(/\s*\n\s*/g, ', ')}: ${p.blurb} (${p.kind.trim().replace(/\s*\n\s*/g, ', ')})${p.link ? ' ' + p.link : ' (no case study page yet)'}`);
  return out.join('\n');
}

export const render = (html) => `// Made by scripts/omni-knowledge.mjs from index.html. Do not edit.\nexport default ${JSON.stringify(knowledge(html))};\n`;
export const current = () => readFileSync(FILE, 'utf8') === render(readFileSync(root + 'index.html', 'utf8'));
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(FILE, render(readFileSync(root + 'index.html', 'utf8')));
