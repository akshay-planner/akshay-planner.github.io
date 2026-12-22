/* Things to do, Year at a glance, Money */
const isD = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && !isNaN(toD(d));
const isT = t => /^\d\d:\d\d$/.test(t || '');
const clean = type => Store.list(type).map(x => ({ ...x, type, key: `${type}:${x.id}`, d: isD(x.d) ? x.d : '', time: isT(x.time) ? x.time : '' }));
const onDay = (x, d) => x.d && x.d <= d && d <= (x.until || x.d);
// A trip shows from the planner itself, so its copy in Google Calendar is left out.
const items = () => [...tripItems(), ...clean('event').filter(e => e.d && !(e.id.startsWith('trip-') && Store.get('trip:' + e.id.slice(5)))), ...googleEvents().filter(((own = new Set(Store.list('trip').map(x => tripG(x.id)))) => e => e.d && !own.has(e.g))()), ...clean('task')].sort((a, b) => (a.d || '9').localeCompare(b.d || '9') || (a.time || '').localeCompare(b.time || '') || num(a.o) - num(b.o));
const near = d => { const n = diff(today(), d); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : fmt(d, { weekday: 'short', day: 'numeric', month: 'short', ...(d.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) }); };
const endT = e => { const [h, m] = e.time.split(':').map(Number), t = (h * 60 + m + num(e.mins, 60)) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

// A task can belong to a goal (goal: id) and carry its own subtasks (subs: [{id, text, done}]).
const MAX_SUBS = 150;
const subsOf = x => Array.isArray(x?.subs) ? x.subs.filter(s => s && s.id && s.text) : [];
const goalOf = x => x.goal && Store.get('goal:' + x.goal);
const openSubs = new Set(), openGoalDone = new Set(), openGoalTasks = new Set(); // task lists on the Goals page start closed
const goalOpts = cur => `<option value="">No goal</option>${Store.list('goal').map(g => `<option value="${g.id}" ${g.id === cur ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}`;
const subRow = (s = {}) => `<li data-sid="${esc(s.id || uid())}"><input type="checkbox" aria-label="Subtask done" ${s.done ? 'checked' : ''}><input type="text" data-sub maxlength="140" value="${esc(s.text)}" placeholder="Subtask" aria-label="Subtask" enterkeyhint="next" autocomplete="off"><button type="button" class="del" data-act="sub-row-del" aria-label="Remove subtask">${icon('x')}</button></li>`;
function subList(it) {
  return `<ul class="subs" id="sl-${it.id}">${subsOf(it).map(s => `<li>${tick(!!s.done, s.text, `id="s-${it.id}-${esc(s.id)}" data-act="sub" data-id="${it.id}" data-s="${esc(s.id)}"`)}<span class="${s.done ? 'done' : ''}">${esc(s.text)}</span></li>`).join('')}<li><form data-form="sub" data-id="${it.id}">${icon('plus')}<input id="sa-${it.id}" name="text" maxlength="140" placeholder="Add a subtask" aria-label="Add a subtask to ${esc(it.text)}" enterkeyhint="done" autocomplete="off"></form></li></ul>`;
}
function goalTasks(g) {
  const l = items().filter(x => x.type === 'task' && x.goal === g.id), open = l.filter(x => !x.done), done = l.filter(x => x.done).sort((a, b) => num(b.doneAt) - num(a.doneAt)), show = openGoalDone.has(g.id), opened = openGoalTasks.has(g.id);
  return `<section class="gtasks"><h3><button id="go-${g.id}" data-act="goal-tasks" data-id="${g.id}" aria-expanded="${opened}">Tasks <small>${l.length ? `${done.length} of ${l.length} done` : 'none yet'}</small>${icon('chevron-right')}</button></h3>${!opened ? '</section>' : `${l.length ? `<ul class="items">${[...open, ...(show ? done : [])].map(x => itemRow(x, { goal: false })).join('')}</ul>` : ''}${done.length ? `<button id="gd-${g.id}" class="link" data-act="goal-done" data-id="${g.id}" aria-expanded="${show}">${show ? 'Hide done' : `Show ${done.length} done`}</button>` : ''}
  <form class="addline" data-form="goaltask" data-goal="${g.id}">${icon('plus')}<input id="gt-${g.id}" name="text" maxlength="200" placeholder="Add a task, like write CV 5 January" aria-label="Add a task to ${esc(g.title)}" enterkeyhint="done" autocomplete="off"></form></section>`}`;
}

function itemRow(it, o = {}) {
  const ev = it.type === 'event', when = [o.date !== false && it.d ? near(it.d) : '', it.until && it.until > it.d ? `until ${near(it.until)}` : '', it.time ? (ev ? `${it.time} to ${endT(it)}` : it.time) : ev && !it.trip ? 'All day' : '', ev ? esc(it.cname) : ''].filter(Boolean).join(', ');
  const g = !ev && o.goal !== false && goalOf(it), sm = [when, g ? 'Goal: ' + esc(g.title) : ''].filter(Boolean).join(' · '), subs = ev ? [] : subsOf(it), opened = subs.length && openSubs.has(it.id);
  return `<li class="item ${opened ? 'opened' : ''}">${ev ? `<span class="evi">${icon(it.trip ? 'plane' : 'calendar')}</span>` : tick(!!it.done, it.text, `id="t-${it.id}" data-act="task" data-id="${it.id}"`)}
  <button class="ibody" data-act="item-edit" data-id="${esc(it.key)}"><span class="${it.done ? 'done' : ''}">${esc(ev ? it.title : it.text)}</span>${sm ? `<small>${sm}</small>` : ''}</button>${subs.length ? `<button id="so-${it.id}" class="subn" data-act="subs" data-id="${it.id}" aria-expanded="${!!opened}" aria-label="${subs.filter(s => s.done).length} of ${subs.length} subtasks done, ${esc(it.text)}">${subs.filter(s => s.done).length} of ${subs.length} ${icon('chevron-right')}</button>` : ''}${o.move ? `<button class="link" data-act="task-today" data-id="${it.id}" aria-label="Move ${esc(it.text)} to today">Move to today</button>` : ''}${opened ? subList(it) : ''}</li>`;
}
const quick = (d, ph) => `<form class="quick" data-form="quick" data-d="${d}"><div class="row"><input id="quick" name="text" maxlength="200" required autocomplete="off" enterkeyhint="done" placeholder="${ph}" aria-label="Add a task or event"><button class="btn">${icon('plus')} Add</button></div>
  <div class="qp" hidden><div class="seg"><label><input type="radio" name="kind" value="task" checked><span>Task</span></label><label><input type="radio" name="kind" value="event"><span>Event</span></label></div><p id="qprev" aria-live="polite"></p>${writable().length > 1 ? `<select name="cal" aria-label="Calendar" hidden>${writable().map(c => `<option value="${esc(c.id)}" ${c.main ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}${Store.list('goal').length ? `<select name="goal" aria-label="Goal">${goalOpts('')}</select>` : ''}</div></form>`;
function quickRead(f) {
  const p = parseQuick(f.elements.text.value), kind = f.dataset.touched ? f.elements.kind.value : p.kind;
  return { ...p, kind, d: (p.guessed && f.dataset.d) || p.d || f.dataset.d || (kind === 'event' ? today() : '') };
}
function quickShow(f) {
  const has = f.elements.text.value.trim(); f.querySelector('.qp').hidden = !has; if (!has) { delete f.dataset.touched; return; }
  const p = quickRead(f); f.elements.kind.value = p.kind; if (f.elements.cal) f.elements.cal.hidden = p.kind !== 'event'; if (f.elements.goal) f.elements.goal.hidden = p.kind === 'event';
  $('#qprev').textContent = `${p.title} · ${p.d ? long(p.d) + (p.d.slice(0, 4) === today().slice(0, 4) ? '' : ' ' + p.d.slice(0, 4)) : 'no date'}${p.time ? ', ' + p.time : p.kind === 'event' ? ', all day' : ''}`;
}

/* ---------- edit windows ---------- */
let dayOpen = null;
function finish() { dayOpen ? dayDlg(dayOpen) : $('#dlg').close(); }
function editItem(key) {
  if (key.startsWith('trip:')) return editTrip(key.slice(5));
  const g = key.startsWith('g:') && googleEvents().find(e => e.key === key), x = g || Store.get(key); if (!x) return; const ev = !key.startsWith('task:');
  if (g && !g.rw) {
    openDlg(esc(g.title), 'view', '', `<p>${near(g.d)}${g.time ? `, ${g.time} to ${endT(g)}` : ', all day'}${g.cname ? ' · ' + esc(g.cname) : ''}</p><p class="mut">${g.rep ? 'This event repeats, so change it in Google Calendar.' : 'You can view this event here. Change it in Google Calendar.'}</p>`);
    $('#dlg .btn:not(.white)').remove(); $('#dlg .btn').textContent = 'Close'; return;
  }
  openDlg(ev ? 'Edit event' : 'Edit task', 'item', esc(key), `<label>${ev ? 'Event' : 'Task'}<input name="title" required maxlength="200" value="${esc(ev ? x.title : x.text)}" autofocus></label>
  <div class="cols"><label>Date${ev ? '' : ' <span class="opt">optional</span>'}<input name="d" type="date" ${ev ? 'required' : ''} value="${esc(x.d)}"></label><label>Time <span class="opt">optional</span><input name="time" type="time" value="${esc(x.time)}"></label></div>
  ${ev ? `<label>Length<select name="mins">${[...new Set([15, 30, 45, 60, 90, 120, 180, 240, 480, num(x.mins, 60)])].sort((a, b) => a - b).map(n => `<option value="${n}" ${n === num(x.mins, 60) ? 'selected' : ''}>${n < 60 ? n + ' minutes' : Math.floor(n / 60) + (n < 120 ? ' hour' : ' hours') + (n % 60 ? ` ${n % 60} minutes` : '')}</option>`).join('')}</select></label>` : `<label>Goal <span class="opt">optional</span><select name="goal">${goalOpts(x.goal)}</select></label>
  <fieldset><legend>Subtasks <span class="opt">optional</span></legend><ul class="subedit">${subsOf(x).map(subRow).join('')}</ul><button type="button" class="link" data-act="sub-row">${icon('plus')} Add a subtask</button></fieldset>`}`);
}
function dayDlg(d) {
  const dl = $('#dlg'), a = document.activeElement, fid = dl.contains(a) && a.id; dayOpen = d;
  const l = items().filter(x => onDay(x, d));
  dl.innerHTML = `<div class="dayview"><div class="ch"><h2 id="dlg-title">${long(d)} ${d.slice(0, 4)}</h2><button class="round" data-act="day-close" aria-label="Close">${icon('x')}</button></div>
  ${l.length ? `<ul class="items">${l.map(x => itemRow(x, { date: false })).join('')}</ul>` : '<p class="mut">Nothing planned.</p>'}${quick(d, 'Add something, like lunch 12:30')}</div>`;
  if (!dl.open) dl.showModal();
  (fid && document.getElementById(fid) || $('#quick')).focus({ preventScroll: true });
}

/* ---------- things to do ---------- */
let showDone = false;
VIEWS.todo = () => {
  const t = today(), all = items(), open = all.filter(x => x.type === 'event' ? (x.until || x.d) >= t : !x.done), wk = add(t, 7);
  const over = open.filter(x => x.type === 'task' && x.d && x.d < t), done = all.filter(x => x.done).sort((a, b) => num(b.doneAt) - num(a.doneAt));
  const sec = (h, l, o) => l.length ? `<section class="card"><div class="ch"><h2>${h}</h2><span class="mut">${l.length}</span>${o?.all && l.length > 1 ? `<button class="link" data-act="all-today">Move all to today</button>` : ''}</div><ul class="items">${l.map(x => itemRow(x, o)).join('')}</ul></section>` : '';
  return head('Things to do', 'Type it the way you would say it.') + `<section class="card">${quick('', 'dentist Friday 15:00')}</section>` +
    sec('Overdue', over, { move: true, all: true }) + sec('Today', open.filter(x => onDay(x, t)), { date: false }) + sec('Next 7 days', open.filter(x => x.d > t && x.d <= wk)) + sec('Later', open.filter(x => x.d > wk && (x.type === 'task' || x.d <= add(t, 30)))) + sec('No date', open.filter(x => !x.d)) +
    (open.length ? '' : `<section class="card empty">${flower('#86b4e6')}<p>Nothing to do right now. Text with a time becomes an event, everything else becomes a task.</p></section>`) +
    (done.length ? `<section class="card"><div class="ch"><h2>Done</h2><button class="link" data-act="done-show" aria-expanded="${showDone}">${showDone ? 'Hide' : `Show ${done.length}`}</button></div>${showDone ? `<ul class="items">${done.slice(0, 100).map(x => itemRow(x)).join('')}</ul>` : ''}</section>` : '');
};
function todayPlan(d) {
  const all = items(), l = all.filter(x => onDay(x, d)), over = all.filter(x => x.type === 'task' && !x.done && x.d && x.d < d).length;
  if (!l.length && !over) return '';
  return `<section class="card"><div class="ch"><h2>Today’s plan</h2><a href="#todo">${over ? `${over} overdue` : 'Things to do'} ${icon('chevron-right')}</a></div>${l.length ? `<ul class="items">${l.map(x => itemRow(x, { date: false })).join('')}</ul>` : '<p class="mut">Nothing planned for today.</p>'}</section>`;
}
const soonItems = d => items().filter(x => !x.done && x.d > d && x.d <= add(d, 7)).slice(0, 4);

/* ---------- year at a glance ---------- */
VIEWS.year = () => {
  const by = {}, t = today(); for (const x of items()) if (x.d) for (let d = x.d, n = 0; d <= (x.until || x.d) && n < 400; d = add(d, 1), n++) if (d.startsWith('2027')) (by[d] ||= []).push(x);
  return head('Year at a glance', 'Choose a day to see it or add something.', `<div class="key"><span><i class="de"></i>Event</span><span><i class="dt"></i>Task</span><span><i class="dv"></i>Trip</span></div>`) + (nextTrip() ? `<p class="mut">Next trip: <b>${esc(nextTrip().place)}</b>, ${inDays(diff(t, nextTrip().d))}</p>` : '') + `<div class="months">${Array.from({ length: 12 }, (_, m) => {
    const p = `2027-${String(m + 1).padStart(2, '0')}`, n = new Date(2027, m + 1, 0).getDate(), lead = (new Date(2027, m, 1).getDay() + 6) % 7;
    return `<section class="card month ${t.startsWith(p) ? 'cur' : ''}" id="mo-${m + 1}"><h2>${fmt(p + '-01', { month: 'long' })}</h2><div class="mgrid"><b aria-hidden="true">M</b><b aria-hidden="true">T</b><b aria-hidden="true">W</b><b aria-hidden="true">T</b><b aria-hidden="true">F</b><b aria-hidden="true">S</b><b aria-hidden="true">S</b>${Array.from({ length: n }, (_, i) => {
      const d = `${p}-${String(i + 1).padStart(2, '0')}`, l = by[d] || [], ev = l.filter(x => x.type === 'event').length, tk = l.length - ev, away = l.find(x => x.trip);
      const say = [away && 'trip to ' + esc(away.title), ev && `${ev} ${ev === 1 ? 'event' : 'events'}`, tk && `${tk} ${tk === 1 ? 'task' : 'tasks'}`].filter(Boolean).join(', ');
      return `<button id="y-${d}" data-act="day" data-d="${d}" ${i ? 'tabindex="-1"' : `style="grid-column:${lead + 1}"`} class="${(lead + i) % 7 > 4 ? 'we' : ''} ${l.length ? 'has' : ''} ${away ? 'away' : ''} ${d === t ? 'now' : ''}" aria-label="${long(d)}${say ? ', ' + say : ''}">${i + 1}<span>${ev ? '<i class="de"></i>' : ''}${tk ? '<i class="dt"></i>' : ''}</span></button>`;
    }).join('')}</div></section>`;
  }).join('')}</div>`;
};
document.addEventListener('keydown', e => {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], b = e.target.closest?.('.mgrid button');
  if (!step || !b) return; const n = document.getElementById('y-' + add(b.dataset.d, step)); if (n) { e.preventDefault(); n.focus(); }
});

/* ---------- money ---------- */
const KIND = {
  in: ['Income', '#2f7a4d', ['Salary', 'Side income', 'Refund', 'Gift', 'Other']],
  out: ['Spent', '#e5894f', ['Groceries', 'Rent and bills', 'Eating out', 'Transport', 'Health', 'Clothes', 'Phone and internet', 'Fun', 'Travel', 'Gifts', 'Other']],
  save: ['Saved', '#4a7fc4', ['Emergency fund', 'Travel', 'Big purchase', 'Investing', 'Other']]
};
let mMonth = today().slice(0, 7), mKind = 'out', allMoney = false;
const eur = c => (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const eur0 = c => (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const cash = () => clean('money').filter(x => KIND[x.kind] && x.d).map(x => ({ ...x, amt: num(x.amt) }));
const sums = l => { const s = { in: 0, out: 0, save: 0 }; for (const x of l) s[x.kind] += x.amt; s.left = s.in - s.out - s.save; return s; };
const catOpts = (k, cur) => [...new Set([...KIND[k][2], ...(cur ? [cur] : [])])].map(c => `<option ${c === cur ? 'selected' : ''}>${esc(c)}</option>`).join('');
const kindSeg = cur => `<div class="seg">${Object.entries(KIND).map(([k, v]) => `<label><input type="radio" name="kind" value="${k}" ${k === cur ? 'checked' : ''}><span>${v[0]}</span></label>`).join('')}</div>`;
const moneyFields = (x, id) => `${kindSeg(x.kind)}<div class="cols"><label>Amount in €<input id="${id}amt" name="amt" inputmode="decimal" required maxlength="14" autocomplete="off" placeholder="12,50" value="${x.amt ? (x.amt / 100).toFixed(2).replace('.', ',') : ''}"></label><label>Category<select name="cat">${catOpts(x.kind, x.cat)}</select></label><label>Date<input name="d" type="date" required value="${x.d}"></label><label>Note <span class="opt">optional</span><input name="note" maxlength="100" value="${esc(x.note)}"></label></div><p class="err" role="alert"></p>`;

VIEWS.money = () => {
  const all = cash(), y = mMonth.slice(0, 4), l = all.filter(x => x.d.startsWith(mMonth)).sort((a, b) => b.d.localeCompare(a.d) || num(b.o) - num(a.o)), s = sums(l), t = today();
  const name = fmt(mMonth + '-01', { month: 'long', year: 'numeric' });
  const cats = Object.entries(l.filter(x => x.kind === 'out').reduce((o, x) => (o[x.cat] = (o[x.cat] || 0) + x.amt, o), {})).sort((a, b) => b[1] - a[1]), top = cats[0]?.[1];
  const ym = Array.from({ length: 12 }, (_, i) => { const p = `${y}-${String(i + 1).padStart(2, '0')}`; return { p, n: fmt(p + '-01', { month: 'short' }), f: fmt(p + '-01', { month: 'long' }), ...sums(all.filter(x => x.d.startsWith(p))) }; }), ys = sums(all.filter(x => x.d.startsWith(y)));
  const peak = Math.max(...ym.flatMap(m => [m.in, m.out, m.save])), raw = Math.max(peak, 100), pw = 10 ** Math.floor(Math.log10(raw)), max = [1, 2, 4, 5, 10].map(k => k * pw).find(v => v >= raw);
  const defD = t.startsWith(mMonth) ? t : mMonth + '-01';
  return head('Money', 'Where it comes from and where it goes.') + `<div class="pager"><button id="mm-p" class="round" data-act="mmove" data-n="-1" aria-label="Previous month">${icon('chevron-left')}</button><b>${name}</b><button id="mm-n" class="round" data-act="mmove" data-n="1" aria-label="Next month">${icon('chevron-right')}</button>${t.startsWith(mMonth) ? '' : '<button class="link" data-act="mmove" data-n="0">This month</button>'}</div>
  <div class="tiles">${['in', 'out', 'save'].map(k => `<div class="card tile"><p><i style="background:${KIND[k][1]}"></i>${KIND[k][0]}</p><strong>${eur(s[k])}</strong></div>`).join('')}<div class="card tile"><p>${s.left < 0 ? 'Over by' : 'Left'}</p><strong>${eur(Math.abs(s.left))}</strong></div></div>
  <section class="card"><h2>Add an entry</h2><form class="fields" data-form="money">${moneyFields({ kind: mKind, d: defD }, 'm-')}<button class="btn">${icon('plus')} Add</button></form></section>
  <div class="two"><section class="card"><div class="ch"><h2>Spending by category</h2></div>${cats.length ? `<ul class="cats">${cats.map(([c, v]) => `<li title="${Math.round(v / s.out * 100)}% of spending"><span>${esc(c)}</span><b>${eur(v)}</b><i style="width:${v / top * 100}%"></i></li>`).join('')}</ul>` : `<p class="mut">No spending in ${name} yet.</p>`}</section>
  <section class="card"><div class="ch"><h2>Entries</h2><span class="mut">${l.length || ''}</span></div>${l.length ? `<ul class="items">${(allMoney ? l : l.slice(0, 8)).map(x => `<li class="item"><button class="ibody" data-act="money-edit" data-id="${x.id}"><span>${esc(x.note || x.cat)}</span><small>${fmt(x.d, { day: 'numeric', month: 'short' })} · ${x.note ? esc(x.cat) : KIND[x.kind][0]}</small></button><b class="amt">${x.kind === 'in' ? '+' : x.kind === 'out' ? '−' : ''}${eur(x.amt)}</b></li>`).join('')}</ul>${l.length > 8 ? `<button class="link" data-act="money-all">${allMoney ? 'Show fewer' : `Show all ${l.length}`}</button>` : ''}` : '<p class="mut">What you add shows here.</p>'}</section></div>
  <section class="card"><div class="ch"><h2>${y} by month</h2><div class="key">${Object.values(KIND).map(v => `<span><i style="background:${v[1]}"></i>${v[0]}</span>`).join('')}</div></div>
  ${peak ? `<div class="chart"><div class="axis" aria-hidden="true"><span>${eur0(max)}</span><span>${eur0(max / 2)}</span><span>0</span></div><div class="plotarea">${ym.map(m => `<button id="b-${m.p}" class="${m.p === mMonth ? 'cur' : ''}" data-act="mgo" data-p="${m.p}" aria-label="${m.f}: income ${eur(m.in)}, spent ${eur(m.out)}, saved ${eur(m.save)}"><span class="bars">${['in', 'out', 'save'].map(k => `<i style="height:${m[k] / max * 100}%;background:${KIND[k][1]}"></i>`).join('')}</span><small>${m.n}</small><span class="tip" aria-hidden="true"><b>${m.f}</b>${['in', 'out', 'save'].map(k => `<span><i style="background:${KIND[k][1]}"></i>${KIND[k][0]}<em>${eur(m[k])}</em></span>`).join('')}</span></button>`).join('')}</div></div>
  <div class="scroll" tabindex="0" role="region" aria-label="${y} by month, table"><table class="log ytab"><thead><tr><th scope="col">Month</th><th scope="col">Income</th><th scope="col">Spent</th><th scope="col">Saved</th><th scope="col">Left</th></tr></thead><tbody>${ym.filter(m => m.in || m.out || m.save).map(m => `<tr><th scope="row">${m.f}</th><td>${eur(m.in)}</td><td>${eur(m.out)}</td><td>${eur(m.save)}</td><td>${eur(m.left)}</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">${y}</th><td>${eur(ys.in)}</td><td>${eur(ys.out)}</td><td>${eur(ys.save)}</td><td>${eur(ys.left)}</td></tr></tfoot></table></div>` : `<p class="mut">Your months will be compared here once you add an entry.</p>`}</section>`;
};

/* ---------- actions ---------- */
Object.assign(ACT, {
  close() { finish(); },
  'day-close'() { $('#dlg').close(); },
  day(b) { dayDlg(b.dataset.d); },
  task(b) { const k = 'task:' + b.dataset.id, x = Store.get(k); if (!x) return; patch(k, { done: !x.done, doneAt: x.done ? 0 : Date.now() }); render(); if (!x.done && !$('#dlg').open) petals(b.isConnected ? b : document.getElementById(b.id), '#9cc98f'); },
  subs(b) { const id = b.dataset.id; openSubs.has(id) ? openSubs.delete(id) : openSubs.add(id); render(); },
  sub(b) { const k = 'task:' + b.dataset.id, x = Store.get(k); if (!x) return; patch(k, { subs: subsOf(x).map(s => s.id === b.dataset.s ? { ...s, done: !s.done } : s) }); render(); },
  'sub-row'() { const u = $('#dlg .subedit'); if (u.children.length >= MAX_SUBS) return toast(`A task can have up to ${MAX_SUBS} subtasks.`); u.insertAdjacentHTML('beforeend', subRow()); u.lastElementChild.querySelector('[data-sub]').focus(); },
  'sub-row-del'(b) { const li = b.closest('li'), to = (li.nextElementSibling || li.previousElementSibling)?.querySelector('[data-sub]') || $('#dlg [data-act=sub-row]'); li.remove(); to.focus(); },
  'goal-tasks'(b) { const id = b.dataset.id; openGoalTasks.has(id) ? openGoalTasks.delete(id) : openGoalTasks.add(id); render(); },
  'goal-done'(b) { const id = b.dataset.id; openGoalDone.has(id) ? openGoalDone.delete(id) : openGoalDone.add(id); render(); },
  'task-today'(b) { patch('task:' + b.dataset.id, { d: today() }); render(); },
  'all-today'() { const t = today(); for (const x of clean('task')) if (!x.done && x.d && x.d < t) patch(x.key, { d: t }); render(); },
  'done-show'() { showDone = !showDone; render(); },
  'item-edit'(b) { editItem(b.dataset.id); },
  'item-del'(b) {
    const k = b.dataset.id, ev = !k.startsWith('task:');
    if (ev && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really delete this event?'; return; }
    if (k.startsWith('g:')) { const g = googleEvents().find(e => e.key === k); if (g) Sync.op({ type: 'del', c: g.c, g: g.g, title: g.title }); $('#dlg').close(); render(); toast('Event deleted'); return; }
    remove(k, ev ? 'Event deleted' : 'Task deleted');
  },
  mmove(b) { const n = +b.dataset.n; if (!n) mMonth = today().slice(0, 7); else { const d = toD(mMonth + '-01'); d.setMonth(d.getMonth() + n); mMonth = iso(d).slice(0, 7); } allMoney = false; render(); },
  mgo(b) { mMonth = b.dataset.p; allMoney = false; render(); },
  'money-all'() { allMoney = !allMoney; render(); },
  'money-edit'(b) { const x = cash().find(y => y.id === b.dataset.id); if (x) openDlg('Edit entry', 'money', x.id, moneyFields(x, 'e-')); },
  'money-del'(b) { remove('money:' + b.dataset.id, 'Entry deleted'); }
});
Object.assign(FORMS, {
  quick(f, v) {
    if (!v.text.trim()) return; const p = quickRead(f), o = Date.now();
    if (p.kind === 'event') Store.set('event:' + uid(), { title: p.title, d: p.d, time: p.time, mins: p.mins || 60, ...(v.cal ? { cal: v.cal } : {}), o });
    else Store.set('task:' + uid(), { text: p.title, d: p.d, time: p.time, done: false, ...(v.goal ? { goal: v.goal } : {}), o });
    f.reset(); render(); $('#quick')?.focus();
    toast(`${p.kind === 'event' ? 'Event' : 'Task'} added${p.d ? ' for ' + near(p.d).replace(/^(Today|Tomorrow)/, x => x.toLowerCase()) : ''}`);
  },
  sub(f, v) {
    const k = 'task:' + f.dataset.id, x = Store.get(k), text = v.text.trim(); if (!x || !text) return;
    if (subsOf(x).length >= MAX_SUBS) return toast(`A task can have up to ${MAX_SUBS} subtasks.`);
    patch(k, { subs: [...subsOf(x), { id: uid(), text, done: false }] }); render();
  },
  goaltask(f, v) {
    if (!v.text.trim()) return; const p = parseQuick(v.text);
    Store.set('task:' + uid(), { text: p.title, d: p.d || '', time: p.time || '', done: false, goal: f.dataset.goal, o: Date.now() }); render();
    toast(`Task added${p.d ? ' for ' + near(p.d).replace(/^(Today|Tomorrow)/, x => x.toLowerCase()) : ''}`);
  },
  item(f, v) {
    const k = f.dataset.id, title = v.title.trim(); if (!title) return;
    if (k.startsWith('g:')) {
      const g = googleEvents().find(e => e.key === k);
      if (g) Sync.op({ type: 'upd', c: g.c, g: g.g, title, f: { title, d: v.d, time: v.time, mins: +v.mins, days: g.time || !g.until ? 1 : diff(g.d, g.until) + 1 } });
      finish(); render(); return;
    }
    patch(k, k.startsWith('event:') ? { title, d: v.d, time: v.time, mins: +v.mins } : { text: title, d: v.d, time: v.time, goal: v.goal || '', subs: [...f.querySelectorAll('.subedit li')].map(li => ({ id: li.dataset.sid, text: li.querySelector('[data-sub]').value.trim(), done: li.querySelector('[type=checkbox]').checked })).filter(s => s.text) }); finish(); render();
  },
  money(f, v) {
    const amt = parseEuro(v.amt), id = f.dataset.id;
    if (!amt) { f.querySelector('.err').textContent = 'Enter an amount like 12,50.'; f.elements.amt.focus(); return; }
    Store.set('money:' + (id || uid()), { kind: v.kind, amt, cat: v.cat, note: v.note.trim(), d: v.d, o: id ? num(Store.get('money:' + id)?.o) : Date.now() });
    mKind = v.kind; mMonth = v.d.slice(0, 7); if (id) $('#dlg').close(); render(); toast('Saved');
  }
});
document.addEventListener('input', e => {
  const f = e.target.form; if (!f) return;
  if (f.dataset.form === 'quick') { if (e.target.name === 'kind') f.dataset.touched = 1; quickShow(f); }
  if (f.dataset.form === 'money' && e.target.name === 'kind') f.elements.cat.innerHTML = catOpts(e.target.value);
});
// Enter in a subtask starts the next one instead of saving the whole window.
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || !e.target.matches?.('.subedit [data-sub]')) return;
  e.preventDefault(); const n = e.target.closest('li').nextElementSibling;
  if (n) n.querySelector('[data-sub]').focus(); else if (e.target.value.trim()) ACT['sub-row']();
});
$('#dlg').addEventListener('close', () => { dayOpen = null; });
