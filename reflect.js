/* Months, Sunday reset, Year in review */
const txt = k => String(Store.get(k)?.x || '');
const area = (key, label, hint = '') => `<label class="ta">${label}<textarea id="sv-${key.replace(/:/g, '-')}" data-save="${key}" rows="2" maxlength="4000" placeholder="${hint}">${esc(txt(key))}</textarea></label>`;
// three lines with a tick, saved under key 1 to 3
const three = (base, hints, c = '#4c7a57') => `<ul class="top3">${[1, 2, 3].map(i => { const k = base + i, t = Store.get(k) || {}, id = k.replace(/:/g, '-'); return `<li>${tick(!!t.done, `Mark number ${i} done`, `id="tg-${id}" data-act="tog" data-k="${k}"`, c)}<input id="tx-${id}" class="${t.done ? 'done' : ''}" data-line="${k}" maxlength="140" value="${esc(t.text)}" placeholder="${hints[i - 1]}" aria-label="Number ${i}"></li>`; }).join('')}</ul>`;
const recs = type => [...Store.mem].filter(([k, r]) => k.startsWith(type + ':') && r.v).map(([k, r]) => [k.slice(type.length + 1), r.v]);
const doneOn = x => x.done && num(x.doneAt) ? iso(new Date(num(x.doneAt))) : '';
const avg = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
const dec = n => (Math.round(n * 10) / 10).toString();

/* ---------- months ---------- */
let vMonth = null;
VIEWS.months = () => {
  const t = today(), m = vMonth || (t.startsWith('2027') ? t.slice(0, 7) : '2027-01'), name = fmt(m + '-01', { month: 'long' }), q = Math.ceil(+m.slice(5) / 3), end = iso(new Date(2027, +m.slice(5), 0, 12));
  const l = items().filter(x => !x.rep && x.d && x.d <= end && (x.until || x.d) >= m + '-01'), goals = Store.list('goal'), ms = Store.list('ms').filter(x => x.q === q && goals.some(g => g.id === x.goal));
  return head('Months', 'One focus at a time.') + `<div class="wtabs" role="group" aria-label="Month">${Array.from({ length: 12 }, (_, i) => { const p = `2027-${String(i + 1).padStart(2, '0')}`; return `<button id="mt-${p}" class="${p === m ? 'on' : ''}" aria-pressed="${p === m}" aria-label="${fmt(p + '-01', { month: 'long' })}" data-act="month-see" data-m="${p}">${fmt(p + '-01', { month: 'short' }).slice(0, 3)}</button>`; }).join('')}</div>
  <section class="card focus"><h2>${name}</h2><label for="mfocus">My focus this month</label><input id="mfocus" data-save="month:${m}:focus" maxlength="80" value="${esc(txt(`month:${m}:focus`))}" placeholder="For example: sleep before midnight"></section>
  <div class="two"><section class="card"><div class="ch"><h2>Three things to do</h2></div>${three(`month:${m}:`, ['The one that matters most', 'Then this', 'And this'])}</section>
  <section class="card sand"><div class="ch"><h2>Milestones for Q${q}</h2><a href="#goals">Goals ${icon('chevron-right')}</a></div>${ms.length ? `<ul class="items">${ms.map(x => { const g = goals.find(y => y.id === x.goal); return `<li class="item">${tick(!!x.done, x.text, `id="m-${x.id}" data-act="ms" data-id="${x.id}"`)}<span class="ibody"><span class="${x.done ? 'done' : ''}">${esc(x.text)}</span><small>${esc(g.title)}</small></span></li>`; }).join('')}</ul>` : `<p class="mut">No milestones for Q${q} yet. Add them on the Goals page.</p>`}</section></div>
  <section class="card"><div class="ch"><h2>In ${name}</h2><a href="#year">Year at a glance ${icon('chevron-right')}</a></div>${l.length ? `<ul class="items">${l.slice(0, 40).map(x => itemRow(x)).join('')}</ul>` : `<p class="mut">No events or tasks in ${name} yet.</p>`}<p class="mut small">Repeating events are left out here.</p></section>
  <section class="card"><h2>Looking back at ${name}</h2><p class="mut">Fill this in at the end of the month.</p>${area(`month:${m}:good`, 'What went well?')}${area(`month:${m}:bad`, 'What did not?')}${area(`month:${m}:change`, 'What do I change next month?')}</section>`;
};

/* ---------- sunday reset ---------- */
const STEPS = [['d1', 'Check my money'], ['d2', 'Plan meals and shopping'], ['d3', 'Tidy my desk'], ['d4', 'Look at my goals']];
const steps = () => [...STEPS.map(([id, text], i) => { const r = Store.mem.get('reset:step-' + id); return r ? (r.v ? { ...r.v, id, o: i } : null) : { id, text, o: i }; }).filter(Boolean),
  ...recs('reset').filter(([k]) => /^step-(?!d\d$)/.test(k)).map(([k, v]) => ({ ...v, id: k.slice(5) }))].sort((a, b) => num(a.o) - num(b.o));
// Saturday and Sunday close the running week; from Monday on it is still the week before.
const closing = () => { const t = today(), wd = (toD(t).getDay() + 6) % 7; return wd >= 5 ? monday(t) : add(monday(t), -7); };
const stepOn = (w, id) => !!Store.get(`reset:${w}:${id}`)?.on;
const span = w => `${fmt(w, { day: 'numeric', month: 'short' })} to ${fmt(add(w, 6), { day: 'numeric', month: 'short' })}`;
VIEWS.sunday = () => {
  const t = today(), w = closing(), nx = add(w, 7), days = week(w), hs = Store.list('habit'), st = steps(), n = st.filter(s => stepOn(w, s.id)).length;
  const fin = clean('task').filter(x => days.includes(doneOn(x))), sleep = avg(days.map(d => Store.get('sleep:' + d)?.h).filter(h => h != null).map(Number)), moods = days.map(d => Store.get('mood:' + d)?.m);
  const late = clean('task').filter(x => !x.done && x.d && x.d < nx && x.d <= t), to = nx > t ? nx : t, ahead = items().filter(x => !x.done && x.d && x.d < add(nx, 7) && (x.until || x.d) >= nx);
  return head('Sunday reset', 'Close one week and prepare the next.', `<span class="mut">${n} of ${st.length} steps done</span>`) +
  `<section class="card"><div class="ch"><h2>1. The week behind you</h2><span class="mut">${span(w)}</span></div><div class="stats"><p><strong>${fin.length}</strong>${fin.length === 1 ? 'task' : 'tasks'} finished</p><p><strong>${sleep == null ? '–' : dec(sleep)}</strong>hours of sleep on average</p></div>
  ${hs.length ? `<ul class="weekh">${hs.map(h => { const c = days.filter(d => checked(h.id, d)).length, x = num(h.times, 7); return `<li><span>${esc(h.name)}</span><span class="dots" aria-hidden="true">${days.map(d => `<i style="${checked(h.id, d) ? `background:${col(h.color).ink}` : ''}"></i>`).join('')}</span><b>${c} of ${x}</b></li>`; }).join('')}</ul>` : '<p class="mut">Your habits will show here.</p>'}
  ${moods.some(m => m != null) ? `<div class="wmood">${days.map((d, i) => `<span>${MOODS[moods[i]] ? face(moods[i]) : '<i></i>'}<small>${fmt(d, { weekday: 'short' })}</small><em>${MOODS[moods[i]] || 'Not logged'}</em></span>`).join('')}</div>` : ''}
  ${area(`reset:${w}:note`, 'What do I want to remember about this week?')}</section>
  <section class="card"><div class="ch"><h2>2. Clean up</h2><span class="mut">${late.length ? `${late.length} unfinished` : ''}</span></div>${late.length ? `<ul class="items">${late.map(x => `<li class="item late">${tick(false, x.text, `id="t-${x.id}" data-act="task" data-id="${x.id}"`)}<button class="ibody" data-act="item-edit" data-id="${x.key}"><span>${esc(x.text)}</span><small>${near(x.d)}</small></button><span class="acts"><button class="link" data-act="task-move" data-id="${x.id}" data-d="${to}" aria-label="Move ${esc(x.text)} to ${near(to)}">${to === t ? 'Today' : 'Monday'}</button><button class="link" data-act="task-move" data-id="${x.id}" data-d="" aria-label="Remove the date from ${esc(x.text)}">No date</button><button class="del" data-act="task-drop" data-id="${x.id}" aria-label="Delete ${esc(x.text)}">${icon('x')}</button></span></li>`).join('')}</ul>` : '<p class="mut">Nothing left over. Well done.</p>'}</section>
  <section class="card"><div class="ch"><h2>3. The week ahead</h2><span class="mut">${span(nx)}</span></div><h3>My three most important things</h3>${three(`reset:${nx}:big`, ['The one that matters most', 'Then this', 'And this'])}
  <h3>Already planned</h3>${ahead.length ? `<ul class="items">${ahead.slice(0, 30).map(x => itemRow(x)).join('')}</ul>` : '<p class="mut">Nothing planned yet.</p>'}${quick('', 'Add something, like gym Tuesday 18:00')}</section>
  <section class="card"><div class="ch"><h2>4. My checklist</h2></div><ul class="items">${st.map(s => { const on = stepOn(w, s.id); return `<li class="item">${tick(on, s.text, `id="st-${s.id}" data-act="step" data-id="${s.id}" data-w="${w}"`)}<span class="ibody ${on ? 'done' : ''}">${esc(s.text)}</span><button class="del" data-act="step-del" data-id="${s.id}" aria-label="Remove ${esc(s.text)} from the checklist">${icon('x')}</button></li>`; }).join('')}</ul>
  <form class="quick" data-form="step"><div class="row"><input id="newstep" name="text" maxlength="100" required placeholder="Add your own step" aria-label="Add your own step" autocomplete="off"><button class="btn white">${icon('plus')} Add</button></div></form></section>
  ${st.length && n === st.length ? `<section class="card empty">${flower('#b7a4e3')}<p>Your reset is done. Have a good week.</p></section>` : ''}`;
};
function sundayCard() { // shown on Today every Sunday until the checklist is done
  if (toD(today()).getDay() !== 0) return '';
  const w = closing(), st = steps(), n = st.filter(s => stepOn(w, s.id)).length; if (st.length && n === st.length) return '';
  return `<section class="card nextup purple"><div><h2>Time for your Sunday reset</h2><p>Look back at the week and plan the next one.${n ? ` ${n} of ${st.length} steps done.` : ''}</p></div><a class="btn" href="#sunday">${n ? 'Continue' : 'Start'}</a></section>`;
}
function weekBig() { // the week's three things, under Top three on Today
  const w = monday(today()), l = [1, 2, 3].map(i => ({ k: `reset:${w}:big${i}`, ...(Store.get(`reset:${w}:big${i}`) || {}) })).filter(x => x.text);
  return l.length ? `<div class="big3"><h3>This week</h3><ul>${l.map(x => `<li>${tick(!!x.done, x.text, `id="wb-${x.k.slice(-1)}" data-act="tog" data-k="${x.k}"`, '#6f5fa8')}<span class="${x.done ? 'done' : ''}">${esc(x.text)}</span></li>`).join('')}</ul></div>` : '';
}

/* ---------- year in review ---------- */
const LAST = [['proud', 'What am I most proud of?'], ['surprise', 'What surprised me?'], ['thanks', 'Who do I want to thank?'], ['learned', 'What did 2027 teach me?'], ['next', 'What do I want from 2028?']];
function columns(title, note, vals, max, c, f) { // twelve labelled columns, one series
  const M = i => fmt(`2027-${String(i + 1).padStart(2, '0')}-01`, { month: 'long' });
  return `<section class="card"><h2>${title}</h2><p class="mut">${note}</p>${vals.some(v => v != null) ? `<ol class="cols12">${vals.map((v, i) => `<li title="${M(i)}: ${v == null ? 'no entries' : f(v)}"><span class="sr">${M(i)}: ${v == null ? 'no entries' : f(v)}</span><b aria-hidden="true">${v == null ? '' : dec(v)}</b><i style="height:${v == null ? 0 : Math.max(2, v / max * 110)}px;background:${c}"></i><small aria-hidden="true">${M(i).slice(0, 3)}</small></li>`).join('')}</ol>` : '<p class="mut">Nothing logged in 2027 yet.</p>'}</section>`;
}
VIEWS.review = () => {
  const inY = d => d.startsWith('2027'), goals = Store.list('goal'), gst = goals.map(g => ({ g, ...goalStats(g) })), reached = gst.filter(x => x.pct === 100), ms = Store.list('ms').filter(m => goals.some(g => g.id === m.goal)), t = today();
  const hs = Store.list('habit'), by = {}; for (const [k, v] of recs('check')) { const i = k.lastIndexOf(':'); if (v.on && inY(k.slice(i + 1))) by[k.slice(0, i)] = (by[k.slice(0, i)] || 0) + 1; }
  const top = hs.map(h => [h, by[h.id] || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 6), fin = clean('task').filter(x => inY(doneOn(x))).length;
  const mon = (type, f) => Array.from({ length: 12 }, (_, i) => avg(recs(type).filter(([k]) => k.startsWith(`2027-${String(i + 1).padStart(2, '0')}`)).map(([, v]) => f(v)).filter(Number.isFinite)));
  const cig = mon('cig', v => num(v.n, NaN)), mo = sums(cash().filter(x => inY(x.d))), ch = checkins(), a = ch[0], z = ch.at(-1), word = setting('word', '');
  return head('Year in review', t < '2027-01-01' ? 'This page fills itself from 1 January.' : 'Your 2027, from what you wrote down.') +
  `${word ? `<section class="card yword"><p>Your word for 2027</p><h2>${esc(word)}</h2></section>` : ''}
  <div class="tiles">${[[reached.length, `of ${goals.length} goals reached`], [ms.filter(m => m.done).length, `of ${ms.length} milestones done`], [fin, fin === 1 ? 'task finished' : 'tasks finished'], [Object.entries(by).filter(([id]) => hs.some(h => h.id === id)).reduce((s, x) => s + x[1], 0), 'habits done']].map(([n, l]) => `<div class="card tile"><strong>${n}</strong><p>${l}</p></div>`).join('')}</div>
  <div class="two"><section class="card"><div class="ch"><h2>Goals</h2></div>${gst.length ? `<ul class="cats green">${gst.map(x => `<li><span>${esc(x.g.title)}</span><b>${x.pct}%</b><i style="width:${x.pct}%"></i></li>`).join('')}</ul>` : '<p class="mut">Your goals will show here.</p>'}</section>
  <section class="card"><div class="ch"><h2>Strongest habits</h2></div>${top.length ? `<ul class="cats green">${top.map(([h, n]) => `<li><span>${esc(h.name)}</span><b>${n} ${n === 1 ? 'day' : 'days'}</b><i style="width:${n / top[0][1] * 100}%"></i></li>`).join('')}</ul>` : '<p class="mut">No habits ticked in 2027 yet.</p>'}</section></div>
  <div class="two">${columns('Mood', 'Average per month, from 1 (rough) to 5 (great).', mon('mood', v => num(v.m, NaN) + 1), 5, '#c0697c', v => dec(v) + ' of 5')}${columns('Sleep', 'Average hours a night.', mon('sleep', v => num(v.h, NaN)), 10, '#6f5fa8', v => dec(v) + ' hours')}
  ${columns('Cigarettes', 'Average a day, on the days you logged.', cig, Math.max(1, ...cig.filter(v => v != null)), '#8a7a5c', v => dec(v) + ' a day')}
  <section class="card"><div class="ch"><h2>Money</h2><a href="#money">By month ${icon('chevron-right')}</a></div><dl class="mny">${[['Income', mo.in], ['Spent', mo.out], ['Saved', mo.save], [mo.left < 0 ? 'Over by' : 'Left', Math.abs(mo.left)]].map(([k, v]) => `<div><dt>${k}</dt><dd>${eur(v)}</dd></div>`).join('')}</dl></section></div>
  ${libReview()}
  <section class="card"><div class="ch"><h2>Life wheel</h2><a href="#wheel">Score again ${icon('chevron-right')}</a></div>${z ? `${wheelSvg(z.s, a !== z ? a.s : null)}<p class="mut dash">${fmt(z.d, { day: 'numeric', month: 'short', year: 'numeric' })}${a !== z ? `. Dashed line: ${fmt(a.d, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</p>` : '<p class="mut">Score your Life wheel once now and once in December to see the difference.</p>'}</section>
  <section class="card"><h2>Closing questions</h2><p class="mut">For the last days of December.</p>${LAST.map(([k, l]) => area('review:' + k, l)).join('')}</section>`;
};

/* ---------- actions ---------- */
Object.assign(ACT, {
  'month-see'(b) { vMonth = b.dataset.m; render(); },
  tog(b) { const k = b.dataset.k, x = Store.get(k); if (!x?.text) { document.getElementById('tx-' + k.replace(/:/g, '-'))?.focus(); return; } patch(k, { done: !x.done }); render(); if (!x.done) petals(document.getElementById(b.id), '#b7a4e3'); },
  step(b) { const k = `reset:${b.dataset.w}:${b.dataset.id}`, on = !Store.get(k)?.on; Store.set(k, { on }); render(); if (on) petals(document.getElementById(b.id), '#b7a4e3'); },
  'step-del'(b) { const k = 'reset:step-' + b.dataset.id, old = steps().find(s => s.id === b.dataset.id); Store.del(k); render(); toast('Step removed', () => Store.set(k, { text: old.text, o: old.o })); },
  'task-move'(b) { patch('task:' + b.dataset.id, { d: b.dataset.d }); render(); toast(b.dataset.d ? 'Moved to ' + near(b.dataset.d).replace(/^(Today|Tomorrow)$/, x => x.toLowerCase()) : 'Moved to No date in Things to do'); },
  'task-drop'(b) { remove('task:' + b.dataset.id, 'Task deleted'); }
});
FORMS.step = (f, v) => { const text = v.text.trim(); if (!text) return; Store.set('reset:step-' + uid(), { text, o: Date.now() }); f.reset(); render(); $('#newstep')?.focus(); };
document.addEventListener('input', e => { const d = e.target.dataset; if (d.save) Store.set(d.save, { x: e.target.value }); if (d.line) patch(d.line, { text: e.target.value }); });
