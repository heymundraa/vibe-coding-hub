const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const form = $('.search'), q = $('#q'), free = $('#free'), open = $('#open');
const links = new Map($$('.cats a').map((a) => [a.hash.slice(1), a.parentElement]));

function apply() {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
  let total = 0;
  for (const cat of $$('.cat')) {
    let count = 0;
    for (const t of $$('.tool', cat)) {
      t.hidden = !(words.every((w) => t.dataset.search.includes(w))
        && (!free.checked || t.dataset.free === '1')
        && (!open.checked || t.dataset.open === '1'));
      if (!t.hidden) count++;
    }
    for (const g of $$('.group', cat)) g.hidden = !$('.tool:not([hidden])', g);
    cat.hidden = !count;
    $('[data-count]', cat).textContent = count;
    const li = links.get(cat.id);
    li.hidden = !count;
    $('.measured', li).textContent = count;
    total += count;
  }
  $('#shown').textContent = total;
  $('.empty').hidden = total > 0;

  // Keep the search shareable.
  const p = new URLSearchParams();
  if (q.value) p.set('q', q.value);
  if (free.checked) p.set('free', '1');
  if (open.checked) p.set('open', '1');
  history.replaceState(null, '', (p.size ? `?${p}` : location.pathname) + location.hash);
}

const p = new URLSearchParams(location.search);
q.value = p.get('q') ?? '';
free.checked = p.has('free');
open.checked = p.has('open');
if (p.size) apply();

form.addEventListener('submit', (e) => { e.preventDefault(); $('#directory').scrollIntoView(); });
q.addEventListener('input', apply);
free.addEventListener('change', apply);
open.addEventListener('change', apply);
$('#reset').addEventListener('click', () => { q.value = ''; free.checked = open.checked = false; apply(); q.focus(); });
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && document.activeElement !== q) { e.preventDefault(); q.focus(); }
});
