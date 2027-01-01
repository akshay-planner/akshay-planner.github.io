/* Work: a timer that counts down the day's hours, and the hours worked per label.
   work:<id>  {label, text, task, start, end (0 = still running), ok (last time you said you are working), o}
   label:<id> {name, c (colour slot), goal, off, o}   set:wplan-<date> {x: 7 goals, hi: 7 upper goals}, from that day on   set:wday-<date> {x, hi} one day */
const HOUR = 36e5, ASK_AFTER = 3 * HOUR;
const WCOL = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'], WCN = ['Blue', 'Orange', 'Aqua', 'Yellow', 'Pink', 'Green', 'Violet', 'Red'];
const wcol = l => WCOL[l?.c] || '#8a938d'; // more labels than colours: grey
const WLABELS = [['job', 'Job search', 1], ['freelancing', 'Freelancing', 2], ['german', 'German', 3]]; // more labels are made in Settings
let wDayPick = today(), wTable = false, wAsked = '', wLast = null, wAudio = null, wTitled = false;

const labels = () => {
  const own = new Set(WLABELS.map(x => x[0])), saved = Store.list('label').filter(l => l.name && !own.has(l.id)), ids = new Set(saved.map(l => l.id));
  // A label that is used in saved hours but was never set up gets its name from its id.
  const loose = [...new Set(Store.list('work').map(w => w.label))].filter(id => /^[a-z]{2,11}$/.test(id) && !own.has(id) && !ids.has(id)).map((id, i) => ({ id, name: id.length < 5 ? id.toUpperCase() : id[0].toUpperCase() + id.slice(1), c: i ? -1 : 0 }));
  const first = saved.filter(l => +l.c === 0);
  return [...loose, ...first, ...WLABELS.map(([id, name, c]) => ({ name, c, ...(Store.get('label:' + id) || {}), id })), ...saved.filter(l => !first.includes(l))];
};
const labelOf = id => labels().find(l => l.id === id) || { id, name: 'Other', c: -1 };
// The label for a goal: chosen in the label itself, or the first word of its name is in the goal's title.
function labelFor(goal) {
  const g = goal && Store.get('goal:' + goal); if (!g) return null;
  const l = labels().filter(x => !x.off), words = g.title.toLowerCase().split(/[^\p{L}\p{N}]+/u);
  return l.find(x => x.goal === goal) || l.find(x => !x.goal && words.includes(x.name.toLowerCase().split(/\s+/)[0])) || null;
}
const sessions = () => Store.list('work').filter(s => num(s.start) > 0).sort((a, b) => a.start - b.start);
const running = () => sessions().filter(s => !num(s.end)).pop() || null;
const dayAt = d => new Date(d + 'T00:00:00').getTime();

// Hours of one day. Time that is in two sessions counts once, for the one that started last.
function dayWork(d, all = sessions(), now = Date.now()) {
  const a = dayAt(d), b = dayAt(add(d, 1)), l = all.map(s => ({ s, from: Math.max(a, s.start), to: Math.min(b, num(s.end) || Math.max(now, s.start)) })).filter(x => x.to > x.from);
  const cuts = [...new Set(l.flatMap(x => [x.from, x.to]))].sort((x, y) => x - y), by = {}; let total = 0;
  for (let i = 1; i < cuts.length; i++) { const w = l.filter(x => x.from <= cuts[i - 1] && x.to >= cuts[i]).pop(); if (w) { const n = cuts[i] - cuts[i - 1]; total += n; by[w.s.label] = (by[w.s.label] || 0) + n; } }
  return { total, by, list: l };
}
// The weekly plan for a day. Before the first saved plan every day is 8 hours.
function planOn(d) {
  const pre = 'set:wplan-', i = (toD(d).getDay() + 6) % 7; let p = null;
  for (const [k, r] of Store.mem) if (k.startsWith(pre) && r.v && k.slice(pre.length) <= d && (!p || k > p[0])) p = [k, r.v];
  return { lo: num(p?.[1].x?.[i], 8), hi: num(p?.[1].hi?.[i]) };
}
function wGoal(d) { const one = Store.get('set:wday-' + d), g = one ? { lo: num(one.x), hi: num(one.hi) } : planOn(d); return { ...g, hi: g.hi > g.lo ? g.hi : 0, one: !!one }; }
const hm = ms => { const m = Math.floor(Math.max(0, ms) / 6e4), h = Math.floor(m / 60); return h && m % 60 ? `${h} h ${m % 60} min` : h ? `${h} h` : `${m} min`; };
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const clk = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const wName = s => labelOf(s.label).name + (s.text ? ': ' + s.text : '');

// Everything on the timer card that changes each second.
function clock() {
  const d = today(), now = Date.now(), w = dayWork(d, sessions(), now).total, { lo, hi } = wGoal(d), run = running(), L = lo * HOUR, H = hi * HOUR, left = dayAt(add(d, 1)) - now;
  const reach = (n, g) => n > left ? `Until midnight you can still add ${hm(left)}.` : `If you don't stop, you reach ${g} h at ${clk(now + n)}.`;
  const big = w < L ? hms(Math.ceil((L - w) / 1000) * 1000) : lo ? '+' + hms(w - L) : hms(w);
  const cap = w < L ? `left of ${lo} h` : lo ? `extra. ${lo} h done` : 'worked today, no hours planned';
  const next = w < L ? [L - w, lo] : hi && w < H ? [H - w, hi] : null;
  const sub = `${hm(w)} worked today.` + (next && run ? ' ' + reach(...next) : next && w >= L ? ` ${hm(next[0])} to your upper goal of ${hi} h.` : '');
  return { w, lo, hi, run, big, cap, sub, pct: Math.min(100, w / ((hi || lo || 8) * HOUR) * 100) };
}
// What Start continues with: the last label, and its task if that is still open.
function wNext() {
  const last = sessions().pop(), ls = labels().filter(l => !l.off), lt = last?.task && Store.get('task:' + last.task), nxt = ls.find(l => l.id === last?.label) || ls[0];
  return { ls, nxt, keep: nxt && last?.label === nxt.id && lt && !lt.done ? last : null };
}
function timerCard() {
  const c = clock(), r = c.run, { ls, nxt, keep } = wNext();
  return `<section class="card wtimer ${r ? 'run' : ''}"><div class="ch"><h2>Work timer</h2><a href="${page === 'work' ? '#settings' : '#work'}">${page === 'work' ? 'Goals and labels' : 'All hours'} ${icon('chevron-right')}</a></div>
  <div class="wtop"><div><p class="wbig" id="w-big" role="timer">${c.big}</p><p class="mut" id="w-cap">${c.cap}</p></div>
  ${r ? `<button id="w-go" class="btn wgo" data-act="work-stop">${icon('pause')} Pause</button>` : nxt ? `<button id="w-go" class="btn wgo" data-act="work-start" data-id="${esc(nxt.id)}" ${keep ? `data-task="${esc(keep.task)}"` : ''}>${icon('play')} Start ${esc(nxt.name)}</button>` : ''}</div>
  <div class="wbar" aria-hidden="true"><i id="w-fill" style="width:${c.pct}%"></i>${c.hi ? `<u style="left:${c.lo / c.hi * 100}%"></u>` : ''}</div>
  <p id="w-sub">${c.sub}</p>
  ${r ? `<p class="wnow"><i style="background:${wcol(labelOf(r.label))}"></i><span>${esc(wName(r))}, since ${clk(r.start)}</span></p>` : keep ? `<p class="mut">Continues: ${esc(keep.text)}</p>` : ''}
  ${r && late(r) ? `<button class="link" data-act="work-ask">${icon('history')} No pause for ${hm(Date.now() - seen(r))}. Is that right?</button>` : ''}
  <div class="wchips" role="group" aria-label="${r ? 'Switch to' : 'Start with'}">${ls.map(l => `<button id="wl-${esc(l.id)}" class="${r?.label === l.id ? 'on' : ''}" aria-pressed="${r?.label === l.id}" data-act="work-start" data-id="${esc(l.id)}"><i style="background:${wcol(l)}"></i>${esc(l.name)}</button>`).join('')}</div></section>`;
}
// The small button on a task.
const workBtn = it => { const on = running()?.task === it.id; return `<button id="wt-${it.id}" class="wplay ${on ? 'on' : ''}" data-act="work-task" data-id="${it.id}" aria-label="${on ? 'Pause work on' : 'Start work on'} ${esc(it.text)}">${icon(on ? 'pause' : 'play')}</button>`; };

function stopWork(t = Date.now()) {
  for (const s of sessions()) if (!num(s.end)) { if (t - s.start < 10000) Store.del('work:' + s.id); else patch('work:' + s.id, { end: t }); } // under 10 seconds: a wrong tap
}
function startWork(label, task) {
  const r = running(), t = Date.now(); if (r && r.label === label && (r.task || '') === (task || '')) return;
  stopWork(t); Store.set('work:' + uid(), { label, text: (task && Store.get('task:' + task)?.text) || '', task: task || '', start: t, end: 0, ok: t, o: t });
  wLast = null; try { wAudio ||= new AudioContext(); wAudio.resume(); } catch {}
}
function ring2() {
  try { if (!wAudio) return; [660, 880].forEach((f, i) => { const o = wAudio.createOscillator(), g = wAudio.createGain(), t = wAudio.currentTime + i * .28; o.frequency.value = f; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .6); o.connect(g).connect(wAudio.destination); o.start(t); o.stop(t + .6); }); } catch {}
}

/* ---------- "Still working?" after 3 hours without a pause ---------- */
const seen = r => Math.max(r.start, num(r.ok)), late = r => Date.now() - seen(r) > ASK_AFTER;
function askWork(r) {
  wAsked = r.id;
  openDlg('Still working?', 'work-end', '', `<p>${esc(wName(r))} has been running since ${clk(r.start)}${iso(new Date(r.start)) === today() ? '' : ' on ' + fmt(iso(new Date(r.start)), { weekday: 'long' })}.</p><button type="button" class="btn" data-act="work-ok">Yes, keep counting</button><label>No, I stopped at<input name="t" type="time" required></label><p class="err" role="alert"></p>`);
  $('#dlg .end .btn:not(.white)').textContent = 'Save this end'; $('#dlg .end .white').textContent = 'Later';
}
function workTick() {
  const r = running();
  if (!r) { if (wTitled) { document.title = `${PAGES[page][1]} · 2027 Planner`; wTitled = false; } wLast = null; return; }
  const c = clock(), d = today();
  for (const [id, x] of [['w-big', c.big], ['w-cap', c.cap], ['w-sub', c.sub], ['w-rbig', c.big], ['w-rcap', c.cap]]) { const e = document.getElementById(id); if (e && e.textContent !== x) e.textContent = x; }
  const f = $('#w-fill'); if (f) f.style.width = c.pct + '%'; $('#w-arc')?.setAttribute('stroke-dasharray', `${c.pct} 100`);
  document.title = `${c.big} · ${labelOf(r.label).name}`; wTitled = true;
  if (wLast?.d === d) for (const g of [c.lo, c.hi]) if (g && wLast.w < g * HOUR && c.w >= g * HOUR) { ring2(); toast(`${g} hours done today`); }
  wLast = { d, w: c.w };
  if (late(r) && wAsked !== r.id && !document.hidden && !typing()) askWork(r);
}
setInterval(workTick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { wAsked = ''; workTick(); } });

/* ---------- the Work page ---------- */
function weekChart(wk, ds, ls) {
  const top = Math.max(4, ...ds.map(x => Math.max(x.g.lo, x.g.hi, x.total / HOUR))), max = [4, 8, 12, 16, 24].find(n => n >= top) || 24, px = 170 / max;
  return `<div class="chart wchart"><div class="axis" aria-hidden="true"><span>${max} h</span><span>${max / 2} h</span><span>0</span></div><div class="plotarea">${wk.map((d, i) => { const x = ds[i], seg = ls.filter(l => x.by[l.id] >= 6e4);
    return `<button id="wd-${d}" class="${d === wDayPick ? 'cur' : ''}" aria-pressed="${d === wDayPick}" data-act="work-day" data-d="${d}" aria-label="${long(d)}: ${hm(x.total)} of ${x.g.lo} h"><span class="wcol">${x.g.lo ? `<u style="bottom:${x.g.lo * px}px" data-tip="Goal: ${x.g.lo} h"></u>` : ''}${x.total >= 6e4 ? `<b>${(x.total / HOUR).toFixed(1)}</b>` : ''}${[...seg].reverse().map(l => `<i style="height:${Math.max(2, x.by[l.id] / HOUR * px - 2)}px;background:${wcol(l)}" data-tip="${esc(l.name)}: ${hm(x.by[l.id])}"></i>`).join('')}</span><small>${fmt(d, { weekday: 'short' })}<br>${+d.slice(8)}</small></button>`; }).join('')}</div></div>`;
}
VIEWS.work = () => {
  const all = sessions(), wk = week(wDayPick), t = today(), ds = wk.map(d => ({ ...dayWork(d, all), g: wGoal(d) })), cur = monday(t) === wk[0];
  const by = {}; for (const x of ds) for (const k in x.by) by[k] = (by[k] || 0) + x.by[k];
  const ids = new Set(Object.keys(by)), known = labels(), ls = [...known, ...[...ids].filter(k => !known.some(l => l.id === k)).map(labelOf)].filter(l => ids.has(l.id));
  const sum = ds.reduce((n, x) => n + x.total, 0), lo = ds.reduce((n, x) => n + x.g.lo, 0), hi = ds.some(x => x.g.hi) ? ds.reduce((n, x) => n + Math.max(x.g.lo, x.g.hi), 0) : 0;
  const x = ds[wk.indexOf(wDayPick)], past = ds.filter((_, i) => wk[i] <= t).length, most = Math.max(...Object.values(by), 1);
  const list = x.list.sort((a, b) => b.s.start - a.s.start);
  return head('Work', 'Your hours, and what they went into.', `<button class="btn" data-act="work-edit">${icon('plus')} Add time</button>`) + timerCard() +
  `<div class="pager"><button id="ww-p" class="round" data-act="work-week" data-n="-7" aria-label="Previous week">${icon('chevron-left')}</button><b>${fmt(wk[0], { day: 'numeric', month: 'short' })} to ${fmt(wk[6], { day: 'numeric', month: 'short' })}</b><button id="ww-n" class="round" data-act="work-week" data-n="7" aria-label="Next week" ${cur ? 'disabled' : ''}>${icon('chevron-right')}</button>${cur ? '' : '<button class="link" data-act="work-week" data-n="0">This week</button>'}</div>
  <div class="two wide"><section class="card"><div class="ch"><h2>${cur ? 'This week' : 'That week'}</h2><span class="mut">hours per day</span></div><div class="hnums"><p><strong>${hm(sum)}</strong>of ${lo} h${hi ? `, upper goal ${hi} h` : ''}</p><p><strong>${hm(past ? sum / past : 0)}</strong>a day on average</p></div>
  ${weekChart(wk, ds, ls)}<button id="w-table" class="link" data-act="work-table" aria-expanded="${wTable}">${wTable ? 'Hide table' : 'Show as a table'}</button>
  ${wTable ? `<div class="scroll" tabindex="0" role="region" aria-label="Hours per day and label"><table class="log ytab"><thead><tr><th scope="col">Day</th>${ls.map(l => `<th scope="col">${esc(l.name)}</th>`).join('')}<th scope="col">Total</th><th scope="col">Goal</th></tr></thead><tbody>${wk.map((d, i) => `<tr><th scope="row">${fmt(d, { weekday: 'short', day: 'numeric' })}</th>${ls.map(l => `<td>${ds[i].by[l.id] ? hm(ds[i].by[l.id]) : ''}</td>`).join('')}<td>${hm(ds[i].total)}</td><td>${ds[i].g.lo} h</td></tr>`).join('')}</tbody></table></div>` : ''}</section>
  <section class="card"><div class="ch"><h2>By label</h2><a href="#settings">Edit labels ${icon('chevron-right')}</a></div>${ls.length ? `<ul class="cats">${ls.map(l => `<li><span>${esc(l.name)}</span><b>${hm(by[l.id])}</b><i style="width:${by[l.id] / most * 100}%;background:${wcol(l)}"></i></li>`).join('')}</ul>` : '<p class="mut">No work saved in this week yet.</p>'}</section></div>
  <section class="card"><div class="ch"><h2>${wDayPick === t ? 'Today' : long(wDayPick)}</h2><span class="mut">${hm(x.total)} of ${x.g.lo} h</span><button class="link" data-act="work-goal" data-d="${wDayPick}">${icon('pencil')} Goal for this day</button></div>
  ${list.length ? `<ul class="items">${list.map(({ s, from, to }) => `<li class="item"><i class="wdot" style="background:${wcol(labelOf(s.label))}"></i><button class="ibody" data-act="work-edit" data-id="${s.id}"><span>${esc(wName(s))}</span><small>${clk(s.start)} to ${num(s.end) ? clk(s.end) : 'now'}${s.start < dayAt(wDayPick) || num(s.end) > dayAt(add(wDayPick, 1)) ? ', over midnight' : ''}</small></button><b class="amt">${hm(to - from)}</b></li>`).join('')}</ul>` : '<p class="mut">No work saved on this day.</p>'}</section>`;
};

/* ---------- settings ---------- */
function workSettings() {
  const g = Array.from({ length: 7 }, (_, i) => planOn(add(today(), (i - (toD(today()).getDay() + 6) % 7 + 7) % 7)));
  return `<section class="card"><h2>Work hours</h2><p class="mut">Counts from today on. Earlier days keep their old goal. The upper goal is optional.</p><form class="fields" data-form="wplan"><div class="wplan"><span></span><b>Goal</b><b>Upper goal</b>${week(today()).map((d, i) => { const n = fmt(d, { weekday: 'long' }); return `<span>${n}</span><input id="wp-${i}" name="lo${i}" type="number" min="0" max="24" step="0.5" required aria-label="${n}, goal in hours" value="${g[i].lo}"><input id="wh-${i}" name="hi${i}" type="number" min="0" max="24" step="0.5" aria-label="${n}, upper goal in hours" value="${g[i].hi || ''}">`; }).join('')}</div><p class="err" role="alert"></p><button class="btn">Save</button></form></section>
  <section class="card"><div class="ch"><h2>Work labels</h2><button class="link" data-act="label-edit">${icon('plus')} New label</button></div><ul class="items">${labels().map(l => `<li class="item"><i class="wdot" style="background:${wcol(l)}"></i><button class="ibody" data-act="label-edit" data-id="${esc(l.id)}"><span>${esc(l.name)}</span>${l.off ? '<small>Hidden</small>' : ''}</button></li>`).join('')}</ul></section>`;
}
function pickLabel(text, task) {
  openDlg('Which label?', 'none', '', `<p>${esc(text)}</p><div class="wchips">${labels().filter(y => !y.off).map(y => `<button type="button" data-act="work-start" data-id="${esc(y.id)}" data-task="${esc(task)}"><i style="background:${wcol(y)}"></i>${esc(y.name)}</button>`).join('')}</div>`); $('#dlg .end .btn:not(.white)').remove();
}
const labelOpts = cur => { const l = labels().filter(x => !x.off || x.id === cur); if (cur && !l.some(x => x.id === cur)) l.push(labelOf(cur)); return l.map(x => `<option value="${esc(x.id)}" ${x.id === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join(''); };
Object.assign(ACT, {
  'work-start'(b) { startWork(b.dataset.id, b.dataset.task); if ($('#dlg').open) finish(); render(); },
  'work-stop'() { stopWork(); render(); workTick(); },
  'work-task'(b) {
    const id = b.dataset.id, x = Store.get('task:' + id); if (!x) return;
    if (running()?.task === id) { stopWork(); render(); workTick(); return; }
    const l = labelFor(x.goal); if (l) { startWork(l.id, id); render(); return; }
    pickLabel(x.text, id);
  },
  'work-pick'() { pickLabel(running() ? 'Switch to another label. The timer keeps running.' : 'Starts the timer with this label.', ''); },
  'work-ask'() { const r = running(); if (r) askWork(r); },
  'work-ok'() { const r = running(); if (r) patch('work:' + r.id, { ok: Date.now() }); wAsked = ''; finish(); render(); },
  'work-day'(b) { wDayPick = b.dataset.d; render(); },
  'work-week'(b) { const n = +b.dataset.n; wDayPick = n ? add(wDayPick, n) : today(); if (wDayPick > today()) wDayPick = today(); render(); },
  'work-table'() { wTable = !wTable; render(); },
  'work-edit'(b) {
    const id = b.dataset.id, s = id && Store.get('work:' + id), d = s ? iso(new Date(s.start)) : page === 'work' ? wDayPick : today();
    openDlg(s ? 'Edit work time' : 'Add work time', 'work', id, `<label>Label<select name="label">${labelOpts(s ? s.label : sessions().pop()?.label)}</select></label><label>What <span class="opt">optional</span><input name="text" maxlength="200" value="${esc(s?.text)}"></label><label>Date<input name="d" type="date" required max="${today()}" value="${d}"></label>
    <div class="cols"><label>Start<input name="a" type="time" required value="${s ? clk(s.start) : ''}"></label><label>End${s && !num(s.end) ? ' <span class="opt">empty = still running</span>' : ''}<input name="b" type="time" ${s && !num(s.end) ? '' : 'required'} value="${s && num(s.end) ? clk(s.end) : ''}"></label></div><p class="mut">An end before the start means the next day.</p><p class="err" role="alert"></p>`);
  },
  'work-del'(b) { remove('work:' + b.dataset.id, 'Work time deleted'); },
  'work-goal'(b) { const d = b.dataset.d, g = wGoal(d); openDlg(`Goal for ${long(d)}`, 'wdgoal', g.one ? d : '', `<input type="hidden" name="d" value="${d}"><div class="cols"><label>Goal in hours<input name="lo" type="number" min="0" max="24" step="0.5" required value="${g.lo}"></label><label>Upper goal <span class="opt">optional</span><input name="hi" type="number" min="0" max="24" step="0.5" value="${g.hi || ''}"></label></div><p class="err" role="alert"></p>`); if (g.one) $('#dlg .danger').textContent = 'Use the weekly goal'; },
  'wdgoal-del'(b) { Store.del('set:wday-' + b.dataset.id); $('#dlg').close(); render(); },
  'label-edit'(b) {
    const id = b.dataset.id, used = new Set(labels().map(l => +l.c)), l = id ? labelOf(id) : { name: '', c: WCOL.findIndex((_, i) => !used.has(i)) };
    openDlg(id ? 'Edit label' : 'New label', 'label', '', `<input type="hidden" name="id" value="${esc(id)}"><label>Name<input name="name" required maxlength="40" value="${esc(l.name)}" autofocus></label>
    <label>Goal <span class="opt">its tasks start with this label</span><select name="goal"><option value="">Find it by name</option>${Store.list('goal').map(g => `<option value="${g.id}" ${g.id === l.goal ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</select></label>
    <fieldset><legend>Colour</legend>${radios('c', WCOL.map((_, i) => String(i)), String(l.c), i => `<i title="${WCN[i]}" style="background:${WCOL[i]}"></i>`).replace(/aria-label="(\d)"/g, (_, i) => `aria-label="${WCN[i]}"`).replace(/<label title="(\d)"/g, (_, i) => `<label title="${WCN[i]}"`)}</fieldset>
    ${id ? `<label class="wcheck"><input type="checkbox" name="off" ${l.off ? 'checked' : ''}> Hide this label. Its hours stay.</label>` : ''}`);
  }
});
const badGoal = (f, lo, hi) => { const bad = hi && hi < lo; f.querySelector('.err').textContent = bad ? 'The upper goal must be higher than the goal.' : ''; return bad; };
Object.assign(FORMS, {
  none() {},
  work(f, v) {
    const id = f.dataset.id, s = id ? Store.get('work:' + id) : null, err = m => { f.querySelector('.err').textContent = m; };
    if (id && !s) return $('#dlg').close();
    // A time that was not changed keeps its seconds.
    const same = s && v.d === iso(new Date(s.start)), start = same && v.a === clk(s.start) ? s.start : new Date(`${v.d}T${v.a}:00`).getTime();
    let end = 0;
    if (v.b) { end = s && num(s.end) && same && v.a === clk(s.start) && v.b === clk(s.end) ? s.end : new Date(`${v.d}T${v.b}:00`).getTime(); if (end <= start) end = new Date(`${add(v.d, 1)}T${v.b}:00`).getTime(); }
    if (start > Date.now()) return err('The start is in the future.');
    if (end > Date.now()) return err('The end is in the future.');
    Store.set('work:' + (id || uid()), { ...(s || { task: '', ok: 0, o: Date.now() }), label: v.label, text: v.text.trim(), start, end });
    $('#dlg').close(); wDayPick = v.d; wLast = null; render(); toast('Saved');
  },
  'work-end'(f, v) {
    const r = running(); if (!r) return $('#dlg').close();
    const d = iso(new Date(r.start)); let end = new Date(`${d}T${v.t}:00`).getTime(); if (end <= r.start) end = new Date(`${add(d, 1)}T${v.t}:00`).getTime();
    if (end > Date.now()) { f.querySelector('.err').textContent = `Choose a time between ${clk(r.start)} and now.`; return; }
    stopWork(end); $('#dlg').close(); render(); workTick(); toast('Saved');
  },
  wplan(f, v) {
    const x = [], hi = []; for (let i = 0; i < 7; i++) { x.push(num(v['lo' + i])); hi.push(num(v['hi' + i])); if (badGoal(f, x[i], hi[i])) return; }
    Store.set('set:wplan-' + today(), { x, hi }); wLast = null; toast('Saved');
  },
  wdgoal(f, v) { const x = num(v.lo), hi = num(v.hi); if (badGoal(f, x, hi)) return; Store.set('set:wday-' + v.d, { x, hi }); wLast = null; $('#dlg').close(); render(); },
  label(f, v) { const name = v.name.trim(); if (!name) return; const old = v.id && Store.get('label:' + v.id); Store.set('label:' + (v.id || uid()), { ...(old || {}), name, c: num(v.c, -1), goal: v.goal || '', off: !!v.off, o: old?.o || Date.now() }); $('#dlg').close(); render(); }
});
