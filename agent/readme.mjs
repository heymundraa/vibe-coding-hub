// Shared reading of the README's tool list.
const SKIP = new Set(['Contents', 'Contributing', 'Related Lists', 'Cost Comparison', 'Community & Resources']);

export const today = () => new Date().toISOString().slice(0, 10);

// GitHub repos are told apart by owner and repo, other products by host.
export function key(url) {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  return host === 'github.com' ? `${host}/${u.pathname.split('/').slice(1, 3).join('/').toLowerCase()}` : host;
}

export function parse(text) {
  const entries = [];
  const sections = [];
  let section = '';
  let count = 0; // tools and resources; links to other lists do not count
  for (const line of text.split('\n')) {
    let m;
    if ((m = line.match(/^## (.+)/))) section = m[1].trim();
    else if ((m = line.match(/^- \[([^\]]+)\]\((https?:[^)]+)\)/))) {
      entries.push({ name: m[1], url: m[2] });
      if (section !== 'Related Lists') count++;
      if (!SKIP.has(section) && !sections.includes(section)) sections.push(section);
    }
  }
  return { entries, sections, count };
}
