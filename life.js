/* Travel, Home and meals, Library */
const oldest = l => l.sort((a, b) => num(a.o) - num(b.o));

/* ---------- travel ---------- */
const PACK = ['Passport or ID', 'Wallet and cards', 'Phone charger', 'Medicine', 'Toothbrush and toiletries', 'Clothes', 'Keys'];
const trips = () => Store.list('trip').map(x => { const d = isD(x.d) ? x.d : '', until = isD(x.until) && x.until > d ? x.until : d; return { ...x, d, until }; }).sort((a, b) => (a.d || '9').localeCompare(b.d || '9'));
const packs = id => oldest(recs('pack').filter(([k]) => k.startsWith(id + ':')).map(([k, v]) => ({ ...v, k: 'pack:' + k })));
const tripEvent = id => 'event:trip-' + id;
// The id Google Calendar gives this trip's event, the same rule as gid_ in the script
const tripG = id => 'p27' + [...`trip-${id}`].map(c => c.charCodeAt(0).toString(16)).join('');
const tripItems = () => trips().filter(x => x.d).map(x => ({ id: x.id, type: 'event', trip: true, key: 'trip:' + x.id, title: x.place, d: x.d, until: x.until > x.d ? x.until : '', time: '', o: x.o }));
const inDays = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
const nextTrip = () => trips().find(x => x.d > today());
const nights = x => { const n = diff(x.d, x.until); return n ? `, ${n} ${n === 1 ? 'night' : 'nights'}` : ''; };
const tripDates = x => { const o = { day: 'numeric', month: 'short', year: 'numeric' }; return x.d ? (x.until > x.d ? `${fmt(x.d, x.d.slice(0, 4) === x.until.slice(0, 4) ? { day: 'numeric', month: 'short' } : o)} to ${fmt(x.until, o)}` : fmt(x.d, o)) + nights(x) : 'No dates yet'; };
// Setting the event again changes the same one in Google Calendar, it never adds a second.
function tripToCalendar(id) {
  const x = trips().find(y => y.id === id);
  if (x?.d) Store.set(tripEvent(id), { title: 'Trip: ' + x.place, d: x.d, time: '', days: diff(x.d, x.until) + 1, o: x.o });
  else if (Store.mem.has(tripEvent(id))) Store.del(tripEvent(id));
}
function editTrip(id) {
  const x = (id && Store.get('trip:' + id)) || {};
  openDlg(id ? 'Edit trip' : 'New trip', 'trip', id, `<label>Where to?<input name="place" required maxlength="80" value="${esc(x.place)}" autofocus></label>
  <div class="cols"><label>From <span class="opt">optional</span><input name="d" type="date" value="${esc(x.d)}"></label><label>Until <span class="opt">optional</span><input name="until" type="date" value="${esc(x.until)}"></label></div>
  <label>Budget in € <span class="opt">optional</span><input name="budget" inputmode="decimal" maxlength="14" autocomplete="off" placeholder="800" value="${x.budget ? (x.budget / 100).toFixed(2).replace('.', ',') : ''}"></label>
  <label>Notes <span class="opt">optional</span><textarea name="note" rows="3" maxlength="2000">${esc(x.note)}</textarea></label><p class="err" role="alert"></p>`);
}
let openPack = null;
function tripCard(x) {
  const t = today(), l = packs(x.id), n = l.filter(p => p.on).length, now = x.d && x.d <= t && t <= x.until, past = x.d && x.until < t, open = openPack === x.id;
  return `<article class="card trip ${past ? 'past' : ''}"><div class="ch"><span class="pic">${icon('plane')}</span><div class="hn"><h2>${esc(x.place)}</h2><p class="mut">${tripDates(x)}</p></div>${now ? '<span class="badge">Now</span>' : x.d > t ? `<span class="badge">${inDays(diff(t, x.d))}</span>` : ''}<button class="link" data-act="trip-edit" data-id="${x.id}" aria-label="Edit ${esc(x.place)}">${icon('pencil')} Edit</button></div>
  ${x.budget ? `<p>Budget <b>${eur(num(x.budget))}</b></p>` : ''}${x.note ? `<p class="note">${esc(x.note)}</p>` : ''}
  <button class="link" id="pk-${x.id}" data-act="pack-show" data-id="${x.id}" aria-expanded="${open}">${icon(open ? 'chevron-down' : 'chevron-right')} Packing list${l.length ? `, ${n} of ${l.length} packed` : ''}</button>
  ${open ? `<ul class="items packl">${l.map(p => `<li class="item">${tick(!!p.on, p.text, `id="${p.k.replace(/:/g, '-')}" data-act="flip" data-k="${p.k}"`)}<span class="ibody ${p.on ? 'done' : ''}">${esc(p.text)}</span><button class="del" data-act="drop" data-k="${p.k}" aria-label="Remove ${esc(p.text)}">${icon('x')}</button></li>`).join('')}</ul>${adder('pack', 'Add something to pack', x.id)}` : ''}</article>`;
}
const adder = (form, ph, id = '') => `<form class="quick" data-form="${form}" data-id="${id}"><div class="row"><input id="new-${form}" name="text" maxlength="200" required autocomplete="off" enterkeyhint="done" placeholder="${ph}" aria-label="${ph}"><button class="btn white">${icon('plus')} Add</button></div></form>`;
VIEWS.travel = () => {
  const t = today(), l = trips(), sec = (h, a) => a.length ? `${h ? `<h2 class="sech">${h}</h2>` : ''}<div class="trips">${a.map(tripCard).join('')}</div>` : '';
  const coming = l.filter(x => x.d && x.until >= t), some = l.filter(x => !x.d), past = l.filter(x => x.d && x.until < t).reverse();
  return head('Travel', 'Trips, packing lists and places to see.', `<button class="btn" data-act="trip-edit">${icon('plus')} New trip</button>`) +
    (l.length ? sec(some.length || past.length ? 'Coming up' : '', coming) + sec('Places to see one day', some) + sec('Been there', past) : `<section class="card empty"><span class="pic">${icon('plane')}</span><p>Add a trip with its dates, or just a place you want to see one day. Trips with dates also go into your Google Calendar.</p><button class="btn" data-act="trip-edit">${icon('plus')} Add your first trip</button></section>`);
};

/* ---------- home and meals ---------- */
const EVERY = { '1d': 'Every day', '2d': 'Every 2 days', '3d': 'Every 3 days', '7d': 'Every week', '14d': 'Every 2 weeks', '21d': 'Every 3 weeks', '1m': 'Every month', '2m': 'Every 2 months', '3m': 'Every 3 months', '6m': 'Every 6 months', '12m': 'Every year' };
function after(d, every) {
  const n = parseInt(every, 10) || 7; if (!/m$/.test(every)) return add(d, n);
  const [y, m, day] = d.split('-').map(Number), last = new Date(y, m - 1 + n + 1, 0, 12); return iso(new Date(last.getFullYear(), last.getMonth(), Math.min(day, last.getDate()), 12));
}
const chores = () => Store.list('chore').map(c => ({ ...c, due: isD(c.due) ? c.due : today() })).sort((a, b) => a.due.localeCompare(b.due) || num(a.o) - num(b.o));
const choreRow = (c, edit) => { const t = today(); return `<li class="item">${tick(false, c.name + ', done today', `id="ch-${c.id}" data-act="chore" data-id="${c.id}"`)}<${edit ? `button class="ibody" data-act="chore-edit" data-id="${c.id}"` : 'span class="ibody"'}><span>${esc(c.name)}</span><small>${c.due < t ? 'Since ' + near(c.due).replace('Yesterday', 'yesterday') : near(c.due)} · ${EVERY[c.every] || ''}</small></${edit ? 'button' : 'span'}></li>`; };
let mealWeek = today(), mealDay = null; // the phone shows one day, larger screens the whole week
const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
VIEWS.home = () => {
  const t = today(), wk = week(mealWeek), cur = wk.includes(t), sel = wk.includes(mealDay) ? mealDay : cur ? t : wk[0], shop = Store.list('shop').sort((a, b) => !!a.on - !!b.on), got = shop.filter(x => x.on).length, ch = chores(), due = ch.filter(c => c.due <= t), later = ch.filter(c => c.due > t);
  return head('Home and meals', 'What to eat, what to buy, what to clean.') +
  `<section class="card"><div class="ch"><h2>Meals</h2></div><div class="pager"><button id="mw-p" class="round" data-act="meal-week" data-n="-7" aria-label="Previous week">${icon('chevron-left')}</button><b>${span(wk[0])}</b><button id="mw-n" class="round" data-act="meal-week" data-n="7" aria-label="Next week">${icon('chevron-right')}</button>${cur ? '' : '<button class="link" data-act="meal-week" data-n="0">This week</button>'}</div>
  <div class="mdays" role="group" aria-label="Choose a day">${wk.map(d => `<button id="md-${d}" class="${d === sel ? 'on' : ''} ${d === t ? 'now' : ''}" aria-pressed="${d === sel}" aria-label="${long(d)}" data-act="meal-day" data-d="${d}"><small>${fmt(d, { weekday: 'short' }).slice(0, 2)}</small>${+d.slice(8)}</button>`).join('')}</div>
  <div class="meals"><span class="mh"></span>${MEALS.map(m => `<b class="mh" aria-hidden="true">${m[1]}</b>`).join('')}<span class="mh"></span>${wk.map(d => `<div class="mday ${d === sel ? 'sel' : ''}"><p class="${d === t ? 'now' : ''}">${fmt(d, { weekday: 'short' })} <small>${+d.slice(8)}</small></p>${MEALS.map(([m, n]) => `<label><span>${n}</span><input id="ml-${d}-${m}" data-save="meal:${d}:${m}" maxlength="120" value="${esc(txt(`meal:${d}:${m}`))}" aria-label="${n}, ${long(d)}" autocomplete="off"></label>`).join('')}<button id="mc-${d}" class="mcopy" data-act="meal-copy" data-d="${d}" title="Copy from the day before" aria-label="Copy the day before into the empty fields of ${long(d)}">${icon('copy')}<span>Copy from the day before</span></button></div>`).join('')}</div></section>
  <div class="two"><section class="card"><div class="ch"><h2>Shopping list</h2>${got ? `<button class="link" data-act="shop-clear">Clear ticked</button>` : `<span class="mut">${shop.length || ''}</span>`}</div>${adder('shop', 'milk, eggs, bread')}
  ${shop.length ? `<ul class="items">${shop.map(x => `<li class="item">${tick(!!x.on, x.text, `id="shop-${x.id}" data-act="flip" data-k="shop:${x.id}"`)}<span class="ibody ${x.on ? 'done' : ''}">${esc(x.text)}</span><button class="del" data-act="drop" data-k="shop:${x.id}" aria-label="Remove ${esc(x.text)}">${icon('x')}</button></li>`).join('')}</ul>` : '<p class="mut pad">Nothing to buy. The list also works offline in the shop.</p>'}</section>
  <section class="card"><div class="ch"><h2>Chores</h2><button class="link" data-act="chore-edit">${icon('plus')} New chore</button></div>${ch.length ? `${due.length ? `<h3>To do now</h3><ul class="items">${due.map(c => choreRow(c, true)).join('')}</ul>` : ''}${later.length ? `<h3>Later</h3><ul class="items">${later.map(c => choreRow(c, true)).join('')}</ul>` : ''}` : '<p class="mut">Add things that come back, like cleaning the bathroom every 2 weeks.</p>'}</section></div>`;
};
function choresToday() {
  const l = chores().filter(c => c.due <= today());
  return l.length ? `<section class="card"><div class="ch"><h2>Chores</h2><a href="#home">Home and meals ${icon('chevron-right')}</a></div><ul class="items">${l.map(c => choreRow(c)).join('')}</ul></section>` : '';
}

/* ---------- library ---------- */
const LIB = { Book: ['book-open', 'books'], Film: ['film', 'films'], Series: ['tv', 'series'], Course: ['graduation-cap', 'courses'] };
const LST = { now: 'Doing now', want: 'Want to', done: 'Finished' };
let libKind = '';
const stars = n => num(n) ? `<span class="stars" role="img" aria-label="${n} of 5 stars">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">${icon('star')}</i>`).join('')}</span>` : '';
const libCount = l => Object.entries(LIB).map(([k, [, many]]) => { const n = l.filter(x => x.kind === k).length; return n ? `${n} ${n === 1 ? k.toLowerCase() : many}` : ''; }).filter(Boolean).join(', ');
const finished27 = () => Store.list('lib').filter(x => x.st === 'done' && String(x.fin).startsWith('2027'));
function editLib(id, st) {
  const x = { kind: libKind || 'Book', st: 'want', ...(id && Store.get('lib:' + id)), ...(st ? { st } : {}) };
  openDlg(id ? (st === 'done' ? 'Finished' : 'Edit') : 'Add to library', 'lib', id, `<label>Title<input name="title" required maxlength="140" value="${esc(x.title)}" ${st ? '' : 'autofocus'}></label>
  <div class="cols"><label>Type<select name="kind">${Object.keys(LIB).map(k => `<option ${k === x.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></label><label>By <span class="opt">optional</span><input name="by" maxlength="100" value="${esc(x.by)}"></label></div>
  <div class="seg">${Object.entries(LST).map(([k, v]) => `<label><input type="radio" name="st" value="${k}" ${k === x.st ? 'checked' : ''}><span>${v}</span></label>`).join('')}</div>
  <div class="fin fields" ${x.st === 'done' ? '' : 'hidden'}><fieldset><legend>Rating <span class="opt">optional</span></legend><div class="rate">${[5, 4, 3, 2, 1].map(n => `<input type="radio" id="rt${n}" name="stars" value="${n}" ${num(x.stars) === n ? 'checked' : ''}><label for="rt${n}" aria-label="${n} of 5 stars">${icon('star')}</label>`).join('')}</div></fieldset><label>Finished on<input name="fin" type="date" value="${isD(x.fin) ? x.fin : today()}"></label></div>
  <label>Note <span class="opt">optional</span><textarea name="note" rows="2" maxlength="1000">${esc(x.note)}</textarea></label>`);
}
VIEWS.library = () => {
  const all = Store.list('lib'), l = all.filter(x => !libKind || x.kind === libKind), n = finished27();
  const row = x => `<li class="item"><span class="evi">${icon((LIB[x.kind] || LIB.Book)[0])}</span><button class="ibody" data-act="lib-edit" data-id="${x.id}"><span>${esc(x.title)}</span><small>${[x.kind, x.by, x.st === 'done' && isD(x.fin) ? fmt(x.fin, { day: 'numeric', month: 'short', year: 'numeric' }) : ''].filter(Boolean).map(esc).join(' · ')}</small>${x.note ? `<small class="note">${esc(x.note)}</small>` : ''}</button>${x.st === 'done' ? stars(x.stars) : `<button class="link" id="lb-${x.id}" data-act="lib-next" data-id="${x.id}" aria-label="${x.st === 'now' ? 'Finish' : 'Start'} ${esc(x.title)}">${x.st === 'now' ? 'Finish' : 'Start'}</button>`}</li>`;
  const sec = k => { const a = l.filter(x => (LST[x.st] ? x.st : 'want') === k); if (k === 'done') a.sort((p, q) => String(q.fin).localeCompare(String(p.fin))); return a.length ? `<section class="card"><div class="ch"><h2>${LST[k]}</h2><span class="mut">${a.length}</span></div><ul class="items">${a.map(row).join('')}</ul></section>` : ''; };
  return head('Library', n.length ? `Finished in 2027: ${libCount(n)}.` : 'Books, films, series and courses.', `<button class="btn" data-act="lib-edit">${icon('plus')} Add</button>`) +
  (all.length ? `<div class="wtabs" role="group" aria-label="Type">${['', ...Object.keys(LIB)].map(k => `<button id="lk-${k}" class="${k === libKind ? 'on' : ''}" aria-pressed="${k === libKind}" data-act="lib-kind" data-k="${k}">${{ '': 'All', Book: 'Books', Film: 'Films', Series: 'Series', Course: 'Courses' }[k]}</button>`).join('')}</div>${l.length ? Object.keys(LST).map(sec).join('') : '<section class="card"><p class="mut">Nothing of this type yet.</p></section>'}`
    : `<section class="card empty"><span class="pic">${icon('book')}</span><p>Keep the books, films, series and courses you want to get to, and rate them when you finish.</p><button class="btn" data-act="lib-edit">${icon('plus')} Add your first one</button></section>`);
};
function libReview() {
  const l = finished27(), best = l.filter(x => num(x.stars) >= 4).sort((a, b) => b.stars - a.stars).slice(0, 5);
  return `<section class="card"><div class="ch"><h2>Library</h2><a href="#library">All ${icon('chevron-right')}</a></div>${l.length ? `<p>You finished ${libCount(l)}.</p>${best.length ? `<h3>Your favourites</h3><ul class="items">${best.map(x => `<li class="item"><span class="evi">${icon((LIB[x.kind] || LIB.Book)[0])}</span><span class="ibody">${esc(x.title)}</span>${stars(x.stars)}</li>`).join('')}</ul>` : ''}` : '<p class="mut">What you finish in 2027 will show here.</p>'}</section>`;
}

/* ---------- actions ---------- */
function removeAll(keys, msg) { // several items at once, with one undo
  const old = keys.map(k => [k, Store.get(k)]).filter(x => x[1]); if ($('#dlg').open) $('#dlg').close();
  for (const [k] of old) Store.del(k); render(); toast(msg, () => { for (const [k, v] of old) Store.set(k, v); }); 
}
Object.assign(ACT, {
  'trip-edit'(b) { editTrip(b.dataset.id); },
  'trip-del'(b) {
    const id = b.dataset.id, old = ['trip:' + id, ...packs(id).map(p => p.k)].map(k => [k, Store.get(k)]); if ($('#dlg').open) $('#dlg').close();
    for (const [k] of old) Store.del(k); tripToCalendar(id); render(); toast('Trip deleted', () => { for (const [k, v] of old) Store.set(k, v); tripToCalendar(id); });
  },
  'pack-show'(b) { openPack = openPack === b.dataset.id ? null : b.dataset.id; render(); },
  flip(b) { const k = b.dataset.k, x = Store.get(k); if (!x) return; patch(k, { on: !x.on }); render(); },
  drop(b) { remove(b.dataset.k, 'Removed'); },
  'shop-clear'() { removeAll(Store.list('shop').filter(x => x.on).map(x => 'shop:' + x.id), 'Ticked things cleared'); },
  'meal-day'(b) { mealDay = b.dataset.d; render(); },
  'meal-copy'(b) {
    const d = b.dataset.d, l = MEALS.map(([m]) => [`meal:${d}:${m}`, txt(`meal:${add(d, -1)}:${m}`).trim()]).filter(([k, x]) => x && !txt(k).trim()).map(([k, x]) => [k, x, Store.get(k)]);
    if (!l.length) return toast('Nothing to copy: the day before is empty, or this day is already filled.');
    for (const [k, x] of l) Store.set(k, { x }); render(); toast('Copied from the day before', () => { for (const [k, , old] of l) Store.set(k, old); });
  },
  'meal-week'(b) { const n = +b.dataset.n; mealWeek = n ? add(mealWeek, n) : today(); render(); },
  chore(b) {
    const k = 'chore:' + b.dataset.id, x = Store.get(k); if (!x) return; const r = b.getBoundingClientRect(), due = after(today(), x.every);
    petals({ getBoundingClientRect: () => r }, '#9cc98f'); patch(k, { due, last: today() }); render(); toast(`Done. Next: ${near(due).replace('Tomorrow', 'tomorrow')}`, () => Store.set(k, x));
  },
  'chore-edit'(b) {
    const id = b.dataset.id, x = (id && Store.get('chore:' + id)) || { every: '7d', due: today() };
    openDlg(id ? 'Edit chore' : 'New chore', 'chore', id, `<label>Chore<input name="name" required maxlength="80" value="${esc(x.name)}" autofocus></label><div class="cols"><label>How often<select name="every">${Object.entries(EVERY).map(([k, v]) => `<option value="${k}" ${k === x.every ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Next time<input name="due" type="date" required value="${esc(x.due)}"></label></div>`);
  },
  'chore-del'(b) { remove('chore:' + b.dataset.id, 'Chore deleted'); },
  'lib-edit'(b) { editLib(b.dataset.id); },
  'lib-del'(b) { remove('lib:' + b.dataset.id, 'Removed from your library'); },
  'lib-kind'(b) { libKind = b.dataset.k; render(); },
  'lib-next'(b) { const k = 'lib:' + b.dataset.id; if (Store.get(k)?.st === 'now') editLib(b.dataset.id, 'done'); else { patch(k, { st: 'now' }); render(); } }
});
Object.assign(FORMS, {
  trip(f, v) {
    const place = v.place.trim(), id = f.dataset.id || uid(), err = f.querySelector('.err'), budget = v.budget.trim() ? parseEuro(v.budget) : 0; if (!place) return;
    if (v.until && !v.d) { err.textContent = 'Add the first day too.'; f.elements.d.focus(); return; }
    if (v.until && v.until < v.d) { err.textContent = 'The last day is before the first day.'; f.elements.until.focus(); return; }
    if (v.budget.trim() && !budget) { err.textContent = 'Enter a budget like 800 or 1.250,50.'; f.elements.budget.focus(); return; }
    const old = Store.get('trip:' + id), o = old?.o || Date.now();
    Store.set('trip:' + id, { place, d: v.d, until: v.until, budget, note: v.note.trim(), o });
    if (!old) { PACK.forEach((text, i) => Store.set(`pack:${id}:b${i}`, { text, on: false, o: i })); openPack = id; }
    if (!old || old.place !== place || old.d !== v.d || old.until !== v.until) tripToCalendar(id);
    finish(); render(); toast('Saved');
  },
  pack(f, v) { const text = v.text.trim(); if (!text) return; Store.set(`pack:${f.dataset.id}:${uid()}`, { text, on: false, o: Date.now() }); f.reset(); render(); $('#new-pack')?.focus(); },
  shop(f, v) { // "milk, eggs" makes two; "1,5 l milk" stays one
    const l = v.text.split(/,\s+|;/).map(s => s.trim()).filter(Boolean), o = Date.now(); if (!l.length) return;
    l.forEach((text, i) => Store.set('shop:' + uid() + i, { text, on: false, o: o + i })); f.reset(); render(); $('#new-shop')?.focus();
  },
  chore(f, v) { const name = v.name.trim(); if (!name) return; patch('chore:' + (f.dataset.id || uid()), { name, every: v.every, due: v.due, ...(f.dataset.id ? {} : { o: Date.now() }) }); $('#dlg').close(); render(); },
  lib(f, v) {
    const title = v.title.trim(); if (!title) return; const done = v.st === 'done';
    patch('lib:' + (f.dataset.id || uid()), { title, kind: v.kind, by: v.by.trim(), st: v.st, note: v.note.trim(), stars: done ? num(v.stars) : 0, fin: done ? v.fin || today() : '', ...(f.dataset.id ? {} : { o: Date.now() }) }); $('#dlg').close(); render();
  }
});
document.addEventListener('input', e => { if (e.target.name === 'st' && e.target.form?.dataset.form === 'lib') e.target.form.querySelector('.fin').hidden = e.target.value !== 'done'; });
