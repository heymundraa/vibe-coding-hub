// Builds site/dist from README.md. No dependencies: `node site/build.mjs`.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const PROFILE = 'https://github.com/heymundraa';
const REPO = `${PROFILE}/vibe-coding-hub`;
const readme = readFileSync(join(here, '..', 'README.md'), 'utf8');

// README accepts pull requests, so everything from it is escaped and only http(s) links survive.
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? esc(u) : '#');
const inline = (s) =>
  s.split(/(`[^`]*`|\[[^\]]*\]\([^)]*\)|\*\*[^*]+\*\*)/).map((part) => {
    let m;
    if ((m = part.match(/^`([^`]*)`$/))) return `<code>${esc(m[1])}</code>`;
    if ((m = part.match(/^\[([^\]]*)\]\(([^)]*)\)$/))) return `<a href="${safeUrl(m[2])}" rel="noopener">${inline(m[1])}</a>`;
    if ((m = part.match(/^\*\*([^*]+)\*\*$/))) return `<strong>${inline(m[1])}</strong>`;
    return esc(part);
  }).join('');
const plain = (s) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const SKIP = new Set(['Contents', 'Contributing', 'Related Lists']);
const categories = [];
const table = [];
const skipped = [];
let cat = null, sub = '', tool = null;

for (const line of readme.split('\n')) {
  let m;
  if ((m = line.match(/^## (.+)/))) {
    cat = SKIP.has(m[1]) ? null : { name: m[1].trim(), id: slug(m[1]), tools: [] };
    if (cat) categories.push(cat);
    sub = ''; tool = null;
  } else if (!cat) continue;
  else if ((m = line.match(/^### (.+)/))) { sub = m[1].trim(); tool = null; }
  else if ((m = line.match(/^\*\*(.+?):?\*\*\s*$/))) { sub = m[1].replace(/:$/, ''); tool = null; }
  else if (line.startsWith('|')) {
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (!cells.every((c) => /^:?-+:?$/.test(c))) table.push(cells);
  } else if ((m = line.match(/^- \[([^\]]+)\]\(([^)]+)\)\s*(?:[-–—:]\s*)?(.*)$/))) {
    tool = { name: m[1], url: m[2], desc: m[3], sub, points: [] };
    cat.tools.push(tool);
  } else if ((m = line.match(/^\s+- (.+)/)) && tool) tool.points.push(m[1]);
  else if (/^- /.test(line)) { skipped.push(`${cat.name}: ${line}`); tool = null; }
}

const listed = categories.filter((c) => c.tools.length);
const all = listed.flatMap((c) => c.tools);
for (const t of all) {
  const text = plain([t.desc, ...t.points].join('. '));
  t.free = /\bfree\b/i.test(text.replace(/no free[^.]*|free for (open[- ]source|public repos)/gi, ''));
  t.open = t.sub === 'Open Source' || /open[- ]source|\bMIT\b|Apache[- ]2|\bA?GPL/i.test(text.replace(/closed[- ]source|free for open[- ]source/gi, ''));
}
// The same product can sit in two categories; count it once.
const unique = new Set(all.map((t) => t.url.replace(/\/$/, ''))).size;
const updated = readme.match(/^\*Last updated: (.+)\*$/m)?.[1];

const chip = (t, kind, label) =>
  `<a class="chip chip--${kind}" href="${safeUrl(t.url)}" rel="noopener" aria-label="${label}: visit ${esc(t.name)}">${label}</a>`;

const row = (t) => `
<li class="tool" data-free="${t.free ? 1 : 0}" data-open="${t.open ? 1 : 0}" data-search="${esc(plain([t.name, t.desc, t.sub, ...t.points].join(' ')).toLowerCase())}">
  <div class="tool__name"><a href="${safeUrl(t.url)}" rel="noopener">${esc(t.name)}</a></div>
  <div class="tool__body">
    <p>${inline(t.desc)}</p>
    ${t.points.length ? `<details><summary>Details</summary><ul>${t.points.map((p) => `<li>${inline(p)}</li>`).join('')}</ul></details>` : ''}
  </div>
  <div class="tool__tags">${t.free ? chip(t, 'free', 'Free option') : ''}${t.open ? chip(t, 'open', 'Open source') : ''}</div>
</li>`;

const section = (c) => {
  const groups = [];
  for (const t of c.tools) {
    if (groups.at(-1)?.sub !== t.sub) groups.push({ sub: t.sub, tools: [] });
    groups.at(-1).tools.push(t);
  }
  return `
<section class="cat" id="${c.id}" aria-labelledby="${c.id}-h">
  <div class="cat__head"><h2 id="${c.id}-h">${esc(c.name)}</h2><span class="measured" data-count>${c.tools.length}</span></div>
  ${groups.map((g) => `<div class="group">${g.sub ? `<h3>${esc(g.sub)}</h3>` : ''}<ul class="tools">${g.tools.map(row).join('')}</ul></div>`).join('')}
</section>`;
};

const compare = table.length > 1 ? `
<section class="compare" id="compare" aria-labelledby="compare-h">
  <h2 id="compare-h">Compare the top assistants</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-label="Comparison table">
    <table>
      <thead><tr>${table[0].map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead>
      <tbody>${table.slice(1).map((r) => `<tr>${r.map((c, i) => {
        const v = c.replace('✅', 'Yes').replace('❌', 'No');
        return i ? `<td>${inline(v)}</td>` : `<th scope="row">${inline(v)}</th>`;
      }).join('')}</tr>`).join('')}</tbody>
    </table>
  </div>
</section>` : '';

const title = 'Vibe Coding Hub';
const description = `A searchable directory of ${unique} AI coding tools, agents and resources.`;
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}: AI coding tools directory</title>
<meta name="description" content="${description}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta name="theme-color" content="#0d1014">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%230d1014'/%3E%3Cpath d='M8 9l8 14 8-14' fill='none' stroke='%23f5b83d' stroke-width='4'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Host+Grotesk:wght@400;500&family=Atkinson+Hyperlegible+Mono:wght@400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="styles.css">
<script>document.documentElement.classList.add('js')</script>
<script src="app.js" defer></script>
</head>
<body>
<a class="skip" href="#directory">Skip to the list</a>
<header class="nav">
  <div class="container"><nav class="nav__pill" aria-label="Main">
    <a class="brand" href="./">${title}</a>
    <div class="nav__links"><a href="#directory">Tools</a>${compare ? '<a href="#compare">Compare</a>' : ''}<a href="${REPO}/blob/main/CONTRIBUTING.md">Submit a tool</a></div>
    <div class="nav__actions"><a class="btn" href="${PROFILE}">Follow</a><a class="btn btn--primary" href="${REPO}">Star repo</a></div>
  </nav></div>
</header>
<main>
  <div class="hero container">
    <h1>Find your AI coding tool</h1>
    <p class="lead">${unique} editors, agents and resources, searchable in one place.</p>
    <form class="search" role="search">
      <label class="visually-hidden" for="q">Search tools</label>
      <input id="q" name="q" type="search" placeholder="Search tools or features" autocomplete="off">
      <kbd aria-hidden="true">/</kbd>
    </form>
    <div class="filters">
      <label><input type="checkbox" id="free"><span>Free option</span></label>
      <label><input type="checkbox" id="open"><span>Open source</span></label>
      <p class="status" aria-live="polite"><span class="measured" id="shown">${all.length}</span> listings</p>
    </div>
  </div>
  <div class="directory container" id="directory">
    <nav class="cats" aria-label="Categories"><ul>${listed.map((c) => `<li><a href="#${c.id}">${esc(c.name)}<span class="measured">${c.tools.length}</span></a></li>`).join('')}</ul></nav>
    <div class="list">
      ${listed.map(section).join('')}
      <div class="empty" hidden><h2>No tool matches that</h2><p>Try a shorter word, or clear the filters.</p><button type="button" class="btn" id="reset">Clear search</button></div>
    </div>
  </div>
  ${compare ? `<div class="container">${compare}</div>` : ''}
</main>
<footer class="foot container">
  <p class="foot__mast">${title}</p>
  <div class="foot__cta"><a class="btn btn--primary" href="${REPO}">Star on GitHub</a><a class="btn" href="${PROFILE}">Follow @heymundraa</a></div>
  <div class="foot__links"><a href="${REPO}">Source on GitHub</a><a href="${REPO}/blob/main/CONTRIBUTING.md">Contribute</a><a href="${REPO}/blob/main/LICENSE">CC0 licence</a></div>
  <p>Maintained by <a href="https://github.com/heymundraa">Priyanshu Mundra</a>.${updated ? ` List updated ${esc(updated)}.` : ''} Prices and plans change, so check the tool's own site.</p>
</footer>
</body>
</html>
`;

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
for (const f of ['styles.css', 'tokens.css', 'base.css', 'app.js']) copyFileSync(join(here, f), join(out, f));
console.log(`${listed.length} categories, ${all.length} listings, ${unique} unique, ${table.length - 1} table rows`);
if (skipped.length) console.log(`Not listed (no link at line start):\n${skipped.join('\n')}`);
if (all.length < 50) throw new Error('Too few listings parsed; check the README format.');
