{
const root = document.documentElement, $ = s => document.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Motion: one switch for the animations and the parallax.
const btn = $('#anim'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let on = !calm.matches;
const setMotion = v => {
  on = v; root.classList.toggle('still', !on); root.classList.toggle('play', on);
  btn.title = btn.lastElementChild.textContent = on ? 'Pause motion' : 'Play motion'; scene();
};

// Parallax. data-top: 0 at the top of the page; data-end: 0 at the bottom; data-mid: 0 when the layer is mid-screen.
// Above 0 is further away (it lags behind the scroll), below 0 is nearer. data-tile layers repeat, so they wrap around.
const layers = $$('[data-top],[data-mid],[data-end]').map(el => {
  const kind = ['top', 'mid', 'end'].find(k => k in el.dataset);
  return { el, kind, p: +el.dataset[kind], tiled: 'tile' in el.dataset, home: el.closest('[data-scene]') };
});
let queued = false, max = 0;
const measure = () => {
  max = root.scrollHeight - innerHeight;
  for (const l of layers) {
    l.tile = l.tiled ? parseFloat(getComputedStyle(l.el).backgroundSize.split(' ')[1]) : 0;
    if (l.kind === 'mid') l.base = l.el.parentElement.getBoundingClientRect().top + scrollY + l.el.offsetTop + l.el.offsetHeight / 2;
  }
  scene();
};
function scene() {
  queued = false;
  const y = scrollY;
  for (const l of layers) {
    if (on && l.home.classList.contains('off')) continue;
    let d = !on ? 0 : Math.round(l.p * (l.kind === 'top' ? y : l.kind === 'end' ? max - y : y + innerHeight / 2 - l.base));
    if (l.tile) d = ((d % l.tile) + l.tile) % l.tile;
    if (d !== l.d) l.el.style.transform = `translate3d(0,${l.d = d}px,0)`;
  }
}
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(scene); } };
addEventListener('scroll', ask, { passive: true });
new ResizeObserver(measure).observe(document.body);
addEventListener('resize', measure);
const seen = new IntersectionObserver(es => { for (const e of es) e.target.classList.toggle('off', !e.isIntersecting); ask(); }, { rootMargin: '200px' });
$$('[data-scene]').forEach(s => seen.observe(s));
btn.hidden = false; btn.addEventListener('click', () => setMotion(!on)); calm.addEventListener('change', () => setMotion(!calm.matches));
setMotion(on);

// Search, filters and sorting. The rows of the full list hold the data; everything else points to them by data-i.
const rows = $$('#list tr'), book = [];
for (const r of rows) book[r.dataset.i] = { row: r, words: fold(r.dataset.s), genres: r.dataset.g.split('|'), title: r.cells[1].textContent, author: r.cells[2].textContent, h: +r.dataset.h, pg: +r.dataset.pg, len: +r.dataset.l, i: +r.dataset.i };
function fold(s) { return s.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase(); }
const covers = $$('.loot li'), floors = $$('.floor').map(el => ({ books: $$('.sp', el), tot: el.querySelector('.tot'), html: el.querySelector('.tot').innerHTML }));
const lanes = $$('.lane'), bar = $('.tools'), form = $('#find'), open = $('#open'), sheet = $('#filters'), q = $('#q'), genre = $('#genre'), author = $('#author'), sort = $('#sort'), count = $('#count'), whole = count.textContent;
const amount = bs => {
  const h = bs.reduce((t, b) => t + b.h, 0), pg = bs.reduce((t, b) => t + b.pg, 0);
  return [h && `${Math.round(h).toLocaleString('en')} hours`, pg && `${pg.toLocaleString('en')} pages`].filter(Boolean).join(', ');
};
const plain = s => s.replace(/^(the|a|an) /i, '');
const by = { new: (a, b) => b.i - a.i, old: (a, b) => a.i - b.i, long: (a, b) => b.len - a.len, short: (a, b) => a.len - b.len,
  title: (a, b) => plain(a.title).localeCompare(plain(b.title), 'en', { numeric: true }), author: (a, b) => a.author.split(' ').pop().localeCompare(b.author.split(' ').pop(), 'en') || a.author.localeCompare(b.author, 'en') || a.i - b.i };

// Moves the covers to their new places instead of jumping there.
const glide = change => {
  if (!on) return change();
  const from = new Map(covers.filter(c => !c.hidden).map(c => [c, c.getBoundingClientRect()]));
  change();
  for (const c of covers) {
    if (c.hidden) continue;
    const a = from.get(c), b = c.getBoundingClientRect();
    if (b.bottom < 0 || b.top > innerHeight) continue;
    if (!a) c.animate([{ opacity: 0 }, { opacity: 1 }], 200);
    else if (a.x !== b.x || a.y !== b.y) c.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
};
const update = () => glide(() => {
  const words = fold(q.value).split(/\s+/).filter(Boolean), any = words.length || genre.value || author.value;
  for (const b of book) b.on = words.every(w => b.words.includes(w)) && (!genre.value || b.genres.includes(genre.value)) && (!author.value || b.author === author.value);
  const hits = book.filter(b => b.on), is = el => book[el.dataset.i].on;
  for (const b of book) b.row.hidden = !b.on;
  for (const c of covers) c.hidden = !is(c);
  for (const el of $$('.sp,.bar')) { const no = !is(el); el.classList.toggle('dim', no); if (no) el.ariaHidden = 'true'; else el.removeAttribute('aria-hidden'); }
  for (const l of lanes) l.hidden = !$$('.bar', l).some(is);
  for (const f of floors) {
    if (!any || !f.books.length) { f.tot.innerHTML = f.html; continue; }
    const v = f.books.filter(is).map(el => book[el.dataset.i]), n = document.createElement('b');
    n.textContent = `${v.length} of ${f.books.length}`; f.tot.replaceChildren(n);
    if (v.length) { const c = document.createElement('span'); c.className = 'cm'; c.textContent = ', '; f.tot.append(c, document.createElement('br'), amount(v)); }
  }
  count.textContent = !any ? whole : hits.length ? `${hits.length} of ${whole}` : 'No books match';
  $('.none').hidden = hits.length > 0; $('#clear').hidden = !any; bar.classList.toggle('on', !!any);
  const picked = !!genre.value + !!author.value; open.textContent = picked ? `Filters (${picked})` : 'Filters';
  $('#done').textContent = hits.length ? `Show ${hits.length} book${hits.length === 1 ? '' : 's'}` : 'No books match';
  const order = [...book].sort(by[sort.value]);
  $('#list').append(...order.map(b => b.row));
  const c = new Map(covers.map(el => [+el.dataset.i, el])); $('.loot').append(...order.map(b => c.get(b.i)));
});
bar.hidden = false; $('.sort').hidden = false;
form.addEventListener('submit', ev => { ev.preventDefault(); q.blur(); });
form.addEventListener('reset', () => setTimeout(() => { update(); (open.checkVisibility() ? open : q).focus(); }));
for (const el of [q, genre, author, sort]) el.addEventListener('input', update);
new ResizeObserver(() => { if (!open.checkVisibility() && sheet.matches(':popover-open')) sheet.hidePopover(); }).observe(bar);   // turned to landscape
if (q.value || genre.value || author.value || sort.value !== 'new') update();   // the browser may restore the form

// Tooltips. They repeat what the full list says, so they need no focus of their own. Escape or scrolling puts them away.
const tip = $('#tip');
document.addEventListener('pointerover', ev => {
  const t = ev.target.closest('[data-t]');
  tip.hidden = !t;
  if (!t) return;
  tip.textContent = t.dataset.t;
  const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  tip.style.top = (r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10) + 'px';
});
const hideTip = () => { tip.hidden = true; };
addEventListener('keydown', ev => { if (ev.key === 'Escape') hideTip(); });
addEventListener('scroll', hideTip, { passive: true });
}
