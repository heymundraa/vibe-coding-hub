// Checks each candidate and adds the good ones to README.md. Nothing from the web is trusted.
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from './readme.mjs';

const MAX = 5;
let readme = readFileSync('README.md', 'utf8');
const candidates = JSON.parse(readFileSync(process.argv[2] ?? 'candidates.json', 'utf8'));
const { sections, entries, count } = parse(readme);

// Plain text only: no Markdown or HTML can get in through a name or a description.
const clean = (s, max) => String(s).replace(/[\[\]()<>`*|#\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const sentence = (s) => (s ? s[0].toUpperCase() + s.slice(1).replace(/[.\s]*$/, '.') : '');
const bare = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// GitHub repos are told apart by owner and repo, other products by host.
function key(url) {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  return host === 'github.com' ? `${host}/${u.pathname.split('/').slice(1, 3).join('/').toLowerCase()}` : host;
}

function safeUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.port) return null;
  if (!/\.[a-z]{2,}$/i.test(u.hostname) || /\.(local|internal)$/i.test(u.hostname)) return null;
  if (/^(bit\.ly|t\.co|tinyurl\.com|goo\.gl|lnkd\.in)$/i.test(u.hostname)) return null;
  u.search = '';
  u.hash = '';
  return u.href.replace(/\(/g, '%28').replace(/\)/g, '%29');
}

async function reachable(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (link check)' } });
    return r.ok || r.status === 403 || r.status === 429; // many sites refuse bots
  } catch { return false; }
}

const names = new Set(entries.map((e) => bare(e.name)));
const keys = new Set(entries.flatMap((e) => { try { return [key(e.url)]; } catch { return []; } }));
const added = [];

for (const c of candidates) {
  if (added.length === MAX) break;
  const name = clean(c.name, 60);
  const url = safeUrl(c.url);
  const description = sentence(clean(c.description, 160));
  const points = (Array.isArray(c.points) ? c.points : []).map((p) => clean(p, 100)).filter(Boolean).slice(0, 4);
  const why = !name || !url || !description ? 'missing or unsafe field'
    : !sections.includes(c.category) ? 'unknown category'
    : names.has(bare(name)) || keys.has(key(url)) ? 'already listed'
    : !(await reachable(url)) ? 'link does not load'
    : '';
  if (why) { console.log(`Skipped ${name || '(no name)'}: ${why}`); continue; }

  // Insert after the last entry (and its points) of the category.
  const lines = readme.split('\n');
  let i = lines.findIndex((l) => l.trim() === `## ${c.category}`) + 1;
  let end = 0;
  let inEntry = false;
  for (; i < lines.length && !lines[i].startsWith('## '); i++) {
    if (/^- \[/.test(lines[i])) inEntry = true;
    else if (!/^\s+- /.test(lines[i])) inEntry = false;
    if (inEntry) end = i + 1;
  }
  const block = [`- [${name}](${url}) - ${description}`, ...points.map((p) => `  - ${p}`)];
  if (points.length) block.unshift('');
  lines.splice(end, 0, ...block);
  readme = lines.join('\n');
  names.add(bare(name));
  keys.add(key(url));
  added.push(name);
  console.log(`Added ${name} to ${c.category}`);
}

if (added.length) {
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: '2-digit', timeZone: 'Asia/Kolkata' });
  readme = readme
    .replace(/^\*Last updated: .*\*$/m, `*Last updated: ${date}*`)
    .replace(/\*\*\d+\+ AI coding tools\*\*/, `**${count + added.length}+ AI coding tools**`);
  writeFileSync('README.md', readme);
}
writeFileSync('added.txt', added.join(', '));
