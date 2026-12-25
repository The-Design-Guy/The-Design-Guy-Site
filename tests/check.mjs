// Quick checks that need no installs: node tests/check.mjs
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { current } from '../scripts/omni-knowledge.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const html = readFileSync(root + 'index.html', 'utf8');
const problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };

check(/<html lang="en">/.test(html), 'index.html: page language is missing');
check(/<title>[^<]{10,70}<\/title>/.test(html), 'index.html: title is missing or too long');
check(/<meta name="description" content="[^"]{50,170}">/.test(html), 'index.html: description is missing or too long');
check(!/2155550123|hello@designguy\.com/.test(html), 'index.html: sample contact details are back');

// Site content is stored as JSON strings inside the first script.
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
const data = JSON.parse(html.slice(start, end + 1));
const projects = JSON.parse(data['dg-projects']);
const pageData = JSON.parse(data['dg-pages']);
const pages = pageData.map((page) => page.id);

const checkLink = (href, where) => {
  if (href.startsWith('#project/')) check(pages.includes(href.slice(9)), `${where}: no project page for ${href}`);
  else if (href.startsWith('./')) check(existsSync(root + href.slice(2)), `${where}: missing file ${href}`);
};
for (const project of projects) {
  check(project.name !== 'New project', 'An empty "New project" card is back');
  check(project.thumb, `${project.name}: card has no image`);
  for (const key of ['link', 'thumb', 'video']) if (project[key]) checkLink(project[key], project.name);
}
for (const group of JSON.parse(data['dg-footer'])) {
  for (const item of group.children) {
    check(item.href, `Footer: "${item.label}" has no link`);
    checkLink(item.href, 'Footer');
  }
}
for (const page of pageData) {
  const next = page.sections.find((section) => section.id === 'p-next');
  if (next) check(next.href && next.href !== `#project/${page.id}`, `${page.name}: next project has no link`);
  if (next?.href) checkLink(next.href, `${page.name}: next project`);
}
for (const [path] of html.matchAll(/\.\/(?:images|icons)\/(?:[\w-]+\/)*[\w.-]+\.\w+/g)) check(existsSync(root + path.slice(2)), `Missing file ${path}`);

check(current(), 'What DG OMNI knows is older than the content: run node scripts/omni-knowledge.mjs');
const greeting = (file) => readFileSync(root + file, 'utf8').match(/GREETING = (".*?");/)?.[1];
check(greeting('omni/omni.js') && greeting('omni/omni.js') === greeting('api/_lib/omni.mjs'), 'The greeting on the page and the spoken one differ');

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`OK: ${projects.length} project cards, contacts, links and page details`);
