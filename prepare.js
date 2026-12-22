/* Look back, Life wheel, Vision board */
const QS = [
  ['good', 'What went well in 2026?', 'Big or small. What are you proud of?'],
  ['hard', 'What was hard?', 'Say it plainly. This page is for you.'],
  ['learned', 'What did you learn?', 'About work, people or yourself.'],
  ['people', 'Who was good for you?', 'Who do you want to see more of in 2027?'],
  ['energy', 'What gave you energy, and what took it?', ''],
  ['leave', 'What do you leave behind in 2026?', 'A habit, a worry, a way of working.'],
  ['keep', 'What do you take with you into 2027?', 'What already works and should stay.']
];
const lookN = () => QS.filter(([k]) => String(Store.get('look:' + k)?.x || '').trim()).length;
VIEWS.lookback = () => head('Look back', 'Close 2026 before you open 2027. Your answers save while you type.', `<span class="mut" id="lookn">${lookN()} of ${QS.length} answered</span>`) +
  QS.map(([k, q, h]) => `<section class="card ask"><label for="lb-${k}"><h2>${q}</h2></label>${h ? `<p class="mut" id="lh-${k}">${h}</p>` : ''}<textarea id="lb-${k}" data-look="${k}" rows="3" maxlength="4000" ${h ? `aria-describedby="lh-${k}"` : ''}>${esc(Store.get('look:' + k)?.x)}</textarea></section>`).join('') +
  `<section class="card nextup"><p>Finished? See where you stand today.</p><a class="btn" href="#wheel">Go to Life wheel</a></section>`;

/* ---------- life wheel ---------- */
const PARTS = [
  ['health', 'Health', '#8cc08a', 'Health'], ['work', 'Work', '#7fb0e0', 'Work'], ['money', 'Money', '#e9c46a', 'Money'], ['learning', 'Learning', '#ab98dd', 'Growth'],
  ['family', 'Family and friends', '#f2a779', 'People'], ['love', 'Love', '#ee9bad', 'People'], ['fun', 'Fun', '#7cc7bd', 'Fun'], ['home', 'Home', '#c9a585', 'Home']
];
let wSel = null;
const checkins = () => [...Store.mem].filter(([k, r]) => k.startsWith('wheel:') && r.v && isD(k.slice(6))).map(([k, r]) => ({ d: k.slice(6), s: Object.fromEntries(PARTS.map(([p]) => [p, Math.max(0, Math.min(10, Math.round(num(r.v[p]))))])) })).sort((a, b) => a.d.localeCompare(b.d));
function wheelSvg(cur, old) {
  const C = 210, R = 162, pt = (r, a) => `${(C + r * Math.cos(a)).toFixed(1)} ${(C + r * Math.sin(a)).toFixed(1)}`, st = Math.PI / 4;
  const wedge = (r, i, g = .025) => `M${C} ${C}L${pt(r, i * st - Math.PI / 2 + g)}A${r} ${r} 0 0 1 ${pt(r, (i + 1) * st - Math.PI / 2 - g)}Z`;
  const say = PARTS.map(([p, n]) => `${n} ${cur[p] || 'no score'}`).join(', ');
  return `<svg class="wheel" viewBox="-34 14 488 396" role="img" aria-label="Life wheel: ${say}">${[2, 4, 6, 8, 10].map(n => `<circle cx="${C}" cy="${C}" r="${R * n / 10}" fill="none" stroke="#e3e8e2"/>`).join('')}
  ${PARTS.map(([p, n, c], i) => { const a = (i + .5) * st - Math.PI / 2, x = C + (R + 20) * Math.cos(a), y = C + (R + 20) * Math.sin(a), anc = Math.cos(a) > .5 ? 'start' : Math.cos(a) < -.5 ? 'end' : Math.cos(a) > 0 ? 'start' : 'end';
    return `${cur[p] ? `<path d="${wedge(R * cur[p] / 10, i)}" fill="${c}"/>` : ''}${old?.[p] ? `<path d="${wedge(R * old[p] / 10, i)}" fill="none" stroke="#4b544f" stroke-width="1.6" stroke-dasharray="5 4"/>` : ''}<text x="${x}" y="${y + (Math.sin(a) > 0 ? 8 : 0)}" text-anchor="${anc}">${n === 'Family and friends' ? 'Family' : n}<tspan class="wn"> ${cur[p] || ''}</tspan></text>`; }).join('')}</svg>`;
}
VIEWS.wheel = () => {
  const all = checkins(), t = today(), d = wSel || all.at(-1)?.d || t, i = all.findIndex(c => c.d === d), cur = i >= 0 ? all[i].s : {}, prev = (i >= 0 ? all.slice(0, i) : all.filter(c => c.d < d)).at(-1), old = prev?.s;
  const scored = PARTS.filter(([p]) => cur[p]), full = scored.length === PARTS.length, low = full ? Math.min(...scored.map(([p]) => cur[p])) : 0, lows = full && low < 10 ? scored.filter(([p]) => cur[p] === low) : [];
  const diffs = old ? scored.filter(([p]) => old[p] && old[p] !== cur[p]).map(([p, n]) => [n, cur[p] - old[p]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])) : [];
  const day = x => x === t ? 'Today' : fmt(x, { day: 'numeric', month: 'short', year: 'numeric' }), tabs = [...new Set([...all.map(c => c.d), d])].sort();
  return head('Life wheel', 'How does each part of your life feel right now? 1 is low, 10 is great.', d !== t && !all.some(c => c.d === t) ? `<button class="btn" data-act="wheel-new">${icon('plus')} Score again today</button>` : '') +
  (tabs.length > 1 ? `<div class="wtabs" role="group" aria-label="Check-ins">${tabs.map(x => `<button id="wt-${x}" class="${x === d ? 'on' : ''}" aria-pressed="${x === d}" data-act="wheel-see" data-d="${x}">${day(x)}</button>`).join('')}</div>` : '') +
  `<div class="two wide"><section class="card wcard">${wheelSvg(cur, old)}${old ? `<p class="mut dash">Dashed line: ${day(prev.d)}</p>` : ''}</section>
  <section class="card"><div class="ch"><h2>${day(d)}</h2><span class="mut">${scored.length} of ${PARTS.length} scored</span></div><div class="scores">${PARTS.map(([p, n, c]) => `<fieldset style="--c:${c}"><legend>${n}<b>${cur[p] || ''}</b></legend><div>${Array.from({ length: 10 }, (_, k) => `<label class="${k < (cur[p] || 0) ? 'on' : ''}"><input type="radio" id="w-${p}-${k + 1}" name="w-${p}" value="${k + 1}" data-wheel="${p}" data-d="${d}" aria-label="${n}: ${k + 1}" ${cur[p] === k + 1 ? 'checked' : ''}><i></i></label>`).join('')}</div></fieldset>`).join('')}</div>
  ${i >= 0 ? `<button class="link danger" data-act="wheel-del" data-d="${d}">Delete this check-in</button>` : ''}</section></div>
  ${full ? `<section class="card"><h2>What it shows</h2>${lows.length ? `<p class="wsay">${lows.map(x => x[1]).join(' and ').replace(/ and (?=.* and )/g, ', ')} ${lows.length > 1 ? 'have' : 'has'} your lowest score: ${low}. One small goal there could help most.</p><div class="row">${lows.slice(0, 3).map(x => `<button class="btn white" data-act="wheel-goal" data-area="${x[3]}">Add a goal for ${x[1]}</button>`).join('')}</div>` : '<p class="wsay">Ten out of ten everywhere.</p>'}${diffs.length ? `<p class="wsay">Since ${day(prev.d)}: ${diffs.slice(0, 3).map(([n, v]) => `${n} ${v > 0 ? 'up' : 'down'} ${Math.abs(v)}`).join(', ')}.</p>` : ''}</section>` : ''}`;
};

/* ---------- vision board ---------- */
const MAXPIC = 24, IMG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const board = () => Store.list('vis').map(x => ({ ...x, img: IMG.test(x.img) ? x.img : '' }));
VIEWS.vision = () => {
  const l = board(), n = l.filter(x => x.img).length;
  return head('Vision board', 'Pictures and words for the year you want.', `<div class="row"><button class="btn" data-act="pics" ${n >= MAXPIC ? 'disabled' : ''}>${icon('image')} Add pictures</button><button class="btn white" data-act="vis-word">${icon('plus')} Add words</button></div>`) +
  (l.length ? `<div class="board">${l.map(x => `<button id="v-${x.id}" class="vis ${x.img ? '' : 'word'}" style="--bg:${col(x.color).bg};--c:${col(x.color).ink}" data-act="vis-edit" data-id="${x.id}">${x.img ? `<img src="${x.img}" alt="${esc(x.text) || 'Picture without a caption'}">` : ''}${x.text ? `<span>${esc(x.text)}</span>` : ''}</button>`).join('')}</div><p class="mut">${n} of ${MAXPIC} pictures. Choose one to change, move or delete it.</p>`
    : `<section class="card empty"><span class="pic">${icon('image')}</span><p>Add photos from your device, or a sentence that should stay with you all year. Pictures are made smaller, and hidden details such as the place are removed.</p></section>`) + '<input id="pics" type="file" accept="image/*" multiple hidden>';
};
function editVis(id) {
  const x = id ? board().find(v => v.id === id) : { text: '', color: Object.keys(COLORS)[board().length % 6] }; if (!x) return;
  openDlg(id ? (x.img ? 'Edit picture' : 'Edit words') : 'Add words', 'vis', id, `${x.img ? `<img class="vprev" src="${x.img}" alt="">` : ''}<label>${x.img ? 'Caption <span class="opt">optional</span>' : 'Words'}<input name="text" maxlength="${x.img ? 80 : 160}" ${x.img ? '' : 'required'} value="${esc(x.text)}" autofocus></label>
  ${x.img ? '' : `<fieldset><legend>Colour</legend>${radios('color', Object.keys(COLORS), x.color, c => `<i style="background:${COLORS[c].petal}"></i>`)}</fieldset>`}${id && board().length > 1 ? `<div class="row"><button type="button" class="btn white" data-act="vis-move" data-id="${id}" data-n="-1">${icon('chevron-left')} Move earlier</button><button type="button" class="btn white" data-act="vis-move" data-id="${id}" data-n="1">Move later ${icon('chevron-right')}</button></div>` : ''}`);
}
// Small enough for one cell of the Google sheet. Redrawing also drops hidden data such as the location.
async function shrink(file) {
  const bmp = await createImageBitmap(file), cv = document.createElement('canvas'), cx = cv.getContext('2d');
  for (let side = 720; side >= 200; side -= 80) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height)); cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0, cv.width, cv.height);
    for (const q of [.78, .64, .5]) { const u = cv.toDataURL('image/jpeg', q); if (u.length < 42000) { bmp.close(); return u; } }
  }
  throw new Error('too big');
}

/* ---------- actions ---------- */
Object.assign(ACT, {
  'wheel-new'() { wSel = today(); render(); },
  'wheel-see'(b) { wSel = b.dataset.d; render(); },
  'wheel-del'(b) { const d = b.dataset.d; wSel = null; remove('wheel:' + d, 'Check-in deleted'); },
  'wheel-goal'(b) { editGoal(); $('#dlg [name=area]').value = b.dataset.area; },
  pics() { $('#pics').click(); },
  'vis-word'() { editVis(); },
  'vis-edit'(b) { editVis(b.dataset.id); },
  'vis-del'(b) { remove('vis:' + b.dataset.id, 'Removed from your board'); },
  'vis-move'(b) {
    const l = board(), i = l.findIndex(x => x.id === b.dataset.id), j = i + +b.dataset.n; if (i < 0 || j < 0 || j >= l.length) return;
    // place it between its new neighbours, so only this one item changes
    const a = +b.dataset.n < 0 ? l[j - 1] : l[j], z = +b.dataset.n < 0 ? l[j] : l[j + 1], lo = a ? num(a.o) : num(z.o) - 1000, hi = z ? num(z.o) : num(a.o) + 1000;
    patch('vis:' + b.dataset.id, { o: (lo + hi) / 2 }); render();
  }
});
FORMS.vis = (f, v) => {
  const id = f.dataset.id, text = v.text.trim();
  patch('vis:' + (id || uid()), { text, ...(v.color ? { color: v.color } : {}), ...(id ? {} : { o: Date.now() }) }); $('#dlg').close(); render();
};
document.addEventListener('input', e => {
  const k = e.target.dataset.look; if (!k) return;
  Store.set('look:' + k, { x: e.target.value }); $('#lookn').textContent = `${lookN()} of ${QS.length} answered`;
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.wheel) { wSel = t.dataset.d; patch('wheel:' + t.dataset.d, { [t.dataset.wheel]: +t.value }); render(); }
  if (t.id !== 'pics' || !t.files.length) return;
  const files = [...t.files], room = MAXPIC - board().filter(x => x.img).length; let bad = 0, n = 0;
  toast(files.length > 1 ? 'Adding pictures…' : 'Adding picture…');
  for (const f of files.slice(0, room)) try { if (!Store.set('vis:' + uid(), { img: await shrink(f), text: '', o: Date.now() + n })) break; n++; } catch { bad++; }
  if (page === 'vision') render();
  toast([n && `${n} ${n === 1 ? 'picture' : 'pictures'} added`, bad && `${bad} could not be opened. Try a JPG or PNG`, files.length > room && `The board is full at ${MAXPIC} pictures`].filter(Boolean).join('. '));
});
