const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const num = (v, d = 0) => Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- dates: plain YYYY-MM-DD strings, local time ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
const toD = s => new Date(s + 'T12:00:00');
const add = (s, n) => { const d = toD(s); d.setDate(d.getDate() + n); return iso(d); };
const monday = s => add(s, -((toD(s).getDay() + 6) % 7));
const week = s => Array.from({ length: 7 }, (_, i) => add(monday(s), i));
const diff = (a, b) => Math.round((toD(b) - toD(a)) / 864e5);
const fmt = (s, o) => toD(s).toLocaleDateString('en-GB', o);
const long = s => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
const nowQ = () => { const d = new Date(); return d.getFullYear() === 2027 ? Math.floor(d.getMonth() / 3) + 1 : 0; };

/* ---------- choices ---------- */
const COLORS = {
  green: { bg: '#dfeadd', ink: '#4c7a57', petal: '#9cc98f' }, purple: { bg: '#e9e4f5', ink: '#6f5fa8', petal: '#b7a4e3' },
  pink: { bg: '#f9e1e4', ink: '#b8536a', petal: '#f2a3b3' }, blue: { bg: '#dfe9f6', ink: '#3f72ab', petal: '#86b4e6' },
  orange: { bg: '#fce4d6', ink: '#b5622f', petal: '#f6a779' }, sand: { bg: '#f4ead5', ink: '#8a6a2c', petal: '#efcb7a' }
};
const col = c => COLORS[c] || COLORS.green;
const HICONS = ['footprints', 'dumbbell', 'book-open', 'languages', 'flower-2', 'brain', 'smartphone', 'moon', 'bed', 'utensils', 'droplet', 'pencil', 'music', 'briefcase', 'users', 'heart'];
const INAMES = { 'flower-2': 'Flower', 'book-open': 'Book' };
const AREAS = {
  Health: ['green', 'heart'], Growth: ['purple', 'sprout'], Work: ['blue', 'briefcase'], Money: ['sand', 'wallet'],
  Home: ['orange', 'house'], People: ['pink', 'users'], Fun: ['orange', 'sun']
};
const QN = ['Jan to Mar', 'Apr to Jun', 'Jul to Sep', 'Oct to Dec'];
const MOODS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
const NAV = [
  ['Every day', [['today', 'Today', 'sun'], ['habits', 'Habits', 'sprout'], ['health', 'Health', 'heart']]],
  ['Your year', [['lookback', 'Look back', 'history', 'What went well in 2026, and what you want to leave behind.'], ['wheel', 'Life wheel', 'flower-2', 'Score each part of your life and see where it needs care.'], ['goals', 'Goals', 'mountain'], ['vision', 'Vision board', 'image', 'Pictures and words for the year you want.'], ['todo', 'Things to do', 'star', 'Tasks with dates, including quick typing like “dentist Friday 15:00”.'], ['year', 'Year at a glance', 'calendar-days', 'All twelve months on one page.']]],
  ['Life', [['travel', 'Travel', 'plane', 'Trips, packing lists and places to see.'], ['money', 'Money', 'wallet', 'Income, spending and savings in euros.'], ['home', 'Home and meals', 'house', 'Meal plan, shopping list and chores.'], ['library', 'Library', 'book', 'Books, films and series.']]],
  ['Reflect', [['months', 'Months', 'calendar', 'A plan and a short review for every month.'], ['sunday', 'Sunday reset', 'leaf', 'Close one week and prepare the next.'], ['review', 'Year in review', 'sparkles', 'Your whole 2027 in one place.']]],
  ['', [['settings', 'Settings and backup', 'sliders-horizontal']]]
];
const PAGES = Object.fromEntries(NAV.flatMap(g => g[1]).map(p => [p[0], p]));

/* ---------- state ---------- */
let page = 'today', hWeek = today(), hDay = today(), allCigs = false, lastDay = today(), lastPhase = '';
const setting = (k, d) => Store.get('set:' + k)?.x ?? d;
const checked = (id, d) => !!Store.get(`check:${id}:${d}`)?.on;
const water = d => num(Store.get('water:' + d)?.n);
const phase = () => { const h = new Date().getHours(); return h < 5 || h >= 21 ? 'night' : h < 11 ? 'morning' : h < 17 ? 'day' : 'evening'; };

function goalStats(g) {
  const ms = Store.list('ms').filter(m => m.goal === g.id);
  const parts = [];
  if (ms.length) parts.push(ms.filter(m => m.done).length / ms.length);
  if (num(g.target) > 0) parts.push(Math.min(1, num(g.count) / num(g.target)));
  const pct = parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length * 100) : 0;
  const qDone = [1, 2, 3, 4].map(q => { const l = ms.filter(m => m.q === q); return l.length > 0 && l.every(m => m.done); });
  return { ms, pct, qDone };
}

/* ---------- shared pieces ---------- */
const tick = (on, label, attrs, color = '#4c7a57') => `<button class="tick ${on ? 'on' : ''}" style="--c:${color}" aria-pressed="${on}" aria-label="${esc(label)}" ${attrs}>${on ? icon('check') : ''}</button>`;
const head = (title, sub, extra = '') => `<header class="head"><div><h1>${title}</h1><p>${sub}</p></div>${extra}</header>`;

function waterCard(d, link) {
  const n = water(d), goal = Math.max(1, num(setting('water', 8), 8));
  return `<section class="card water"><div class="ch"><h2>Drink water</h2>${link ? '<a href="#health">Health ' + icon('chevron-right') + '</a>' : ''}</div>
  <div class="wbody">${glass(n / goal)}<div><p class="big">${n} <small>of ${goal}</small></p><p class="mut">glasses${d === today() ? ' today' : ''}</p>
  <div class="row"><button id="pour" class="btn white" data-act="water" data-n="1" data-d="${d}">${icon('droplet')} Pour a glass</button><button id="unpour" class="round" data-act="water" data-n="-1" data-d="${d}" aria-label="Remove a glass" ${n ? '' : 'disabled'}>${icon('minus')}</button></div></div></div>
  <div class="segs" aria-hidden="true">${Array.from({ length: Math.min(goal, 20) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div></section>`;
}
function moodCard(d) {
  const m = Store.get('mood:' + d)?.m;
  return `<section class="card mood"><div class="ch"><h2>How do you feel?</h2></div><div class="faces">${MOODS.map((t, i) => `<button id="mood${i}" class="${m === i ? 'on' : ''}" aria-pressed="${m === i}" data-act="mood" data-m="${i}" data-d="${d}">${face(i)}<span>${t}</span></button>`).join('')}</div></section>`;
}

/* ---------- pages ---------- */
const VIEWS = {
  today() {
    const d = today(), ph = phase(), hs = Store.list('habit'), done = hs.filter(h => checked(h.id, d));
    lastPhase = ph;
    const y = d.slice(0, 4), left = diff(d, '2027-01-01');
    const chip = y === '2027' ? `Day ${diff('2027-01-01', d) + 1} of 365` : left > 0 ? `${left} ${left === 1 ? 'day' : 'days'} until 2027` : '2027 is complete';
    const word = setting('word', ''), wk = week(d), q = nowQ() || 1;
    const goals = Store.list('goal'), inQ = Store.list('ms').filter(m => m.q === q && goals.some(g => g.id === m.goal)), next = inQ.filter(m => !m.done).slice(0, 5);
    const near7 = soonItems(d), hi = { morning: 'Good morning', day: 'Good afternoon', evening: 'Good evening', night: 'Good night' }[ph];
    return `<section class="hero ${ph}">${hero(ph)}<div class="htext"><p>${long(d)}</p><h1>${hi}, ${esc(setting('name', 'Akshay'))}</h1><div class="chips"><span>${chip}</span>${word ? `<span>Your word: ${esc(word)}</span>` : `<a href="#settings">Choose your word</a>`}</div></div>
    <div class="bed" aria-hidden="true">${hs.slice(0, 12).map(h => flower(col(h.color).petal, checked(h.id, d), 'sway')).join('')}</div></section>
    ${sundayCard()}
    <section class="card"><div class="ch"><h2>Habit garden</h2><span class="mut">${hs.length ? `${done.length} of ${hs.length} flowers planted today` : ''}</span><a href="#habits">All habits ${icon('chevron-right')}</a></div>
    ${hs.length ? `<div class="garden">${hs.map(h => {
      const c = col(h.color), on = checked(h.id, d), t = num(h.times, 7), n = wk.filter(x => checked(h.id, x)).length;
      return `<button id="h-${h.id}" class="plot" style="--bg:${c.bg};--c:${c.ink}" aria-pressed="${on}" data-act="check" data-id="${h.id}" data-d="${d}"><span class="pic">${icon(h.icon)}</span><span class="tick ${on ? 'on' : ''}">${on ? icon('check') : ''}</span><b>${esc(h.name)}</b><small>${t < 7 ? `${n} of ${t} this week` : on ? 'Done today' : 'Tap when done'}</small>${flower(c.petal, on)}</button>`;
    }).join('')}</div>` : `<div class="empty">${flower('#f2a3b3')}<p>Each habit you do plants a flower for the day.</p><button class="btn" data-act="habit-edit">${icon('plus')} Add your first habit</button></div>`}</section>
    ${todayPlan(d)}
    <div class="two"><section class="card"><div class="ch"><h2>Top three for today</h2></div><ul class="top3">${[1, 2, 3].map(i => {
      const t = Store.get(`top:${d}:${i}`) || {};
      return `<li>${tick(!!t.done, 'Mark number ' + i + ' done', `id="tt${i}" data-act="top" data-i="${i}" data-d="${d}"`)}<input id="top${i}" class="${t.done ? 'done' : ''}" data-top="${i}" data-d="${d}" maxlength="140" value="${esc(t.text)}" placeholder="${['The most important thing', 'Then this', 'And this'][i - 1]}" aria-label="Top three, number ${i}"></li>`;
    }).join('')}</ul>${weekBig()}</section>
    ${waterCard(d, true)}
    <section class="card sand"><div class="ch"><h2>Coming up</h2><a href="#goals">Goals ${icon('chevron-right')}</a></div>${near7.length ? `<ul class="items">${near7.map(x => itemRow(x)).join('')}</ul>` : ''}${next.length ? `<p class="mut">Open milestones for Q${q}</p><ul class="next">${next.map(m => { const g = goals.find(x => x.id === m.goal); return `<li>${blossom(col(AREAS[g.area]?.[0]).petal)}<span>${esc(m.text)}<small>${esc(g.title)}</small></span></li>`; }).join('')}</ul>` : `<p class="mut">${inQ.length ? `Every Q${q} milestone is done.` : `Milestones for Q${q} will show here once you add them to a goal.`}</p>`}</section>
    ${moodCard(d)}</div>`;
  },

  habits() {
    const hs = Store.list('habit'), wk = week(hWeek), t = today(), cur = monday(t) === wk[0], mon = t.slice(0, 7);
    return head('Habits', 'Small things, done often.', `<button class="btn" data-act="habit-edit">${icon('plus')} New habit</button>`) +
    (hs.length ? `<div class="pager"><button id="hw-p" class="round" data-act="hweek" data-n="-7" aria-label="Previous week">${icon('chevron-left')}</button><b>${fmt(wk[0], { day: 'numeric', month: 'short' })} to ${fmt(wk[6], { day: 'numeric', month: 'short', year: 'numeric' })}</b><button id="hw-n" class="round" data-act="hweek" data-n="7" aria-label="Next week" ${cur ? 'disabled' : ''}>${icon('chevron-right')}</button>${cur ? '' : '<button class="link" data-act="hweek" data-n="0">This week</button>'}</div>
    <div class="hlist">${hs.map(h => {
      const c = col(h.color), n = wk.filter(d => checked(h.id, d)).length, times = num(h.times, 7);
      const m = [...Store.mem].filter(([k, r]) => k.startsWith(`check:${h.id}:${mon}`) && r.v?.on).length;
      return `<section class="card habit" style="--bg:${c.bg};--c:${c.ink}"><span class="pic">${icon(h.icon)}</span><div class="hn"><h2>${esc(h.name)}</h2><p class="mut">${n} of ${times} this week · ${m} in ${fmt(t, { month: 'long' })}</p></div><button class="link" data-act="habit-edit" data-id="${h.id}" aria-label="Edit ${esc(h.name)}">${icon('pencil')} Edit</button>
      <div class="days">${wk.map(d => { const on = checked(h.id, d); return `<button id="c-${h.id}-${d}" class="${on ? 'on' : ''} ${d === t ? 'now' : ''}" aria-pressed="${on}" aria-label="${esc(h.name)}, ${long(d)}" data-act="check" data-id="${h.id}" data-d="${d}" ${d > t ? 'disabled' : ''}><small>${fmt(d, { weekday: 'short' })}</small>${on ? blossom(c.petal) : `<span>${+d.slice(8)}</span>`}</button>`; }).join('')}</div></section>`;
    }).join('')}</div>` : `<section class="card empty">${flower('#b7a4e3')}<p>Start with one or two habits. You can make them daily or a few times a week.</p><button class="btn" data-act="habit-edit">${icon('plus')} Add your first habit</button></section>`);
  },

  health() {
    const d = hDay, t = today(), s = Store.get('sleep:' + d)?.h, c = Store.get('cig:' + d)?.n;
    const log = [...Store.mem].filter(([k, r]) => k.startsWith('cig:') && r.v).map(([k, r]) => [k.slice(4), num(r.v.n)]).sort((a, b) => a[0] < b[0] ? 1 : -1);
    return head('Health', 'A quick check-in, once a day.') + `<div class="pager"><button id="hd-p" class="round" data-act="hday" data-n="-1" aria-label="Previous day">${icon('chevron-left')}</button><b>${d === t ? 'Today, ' : d === add(t, -1) ? 'Yesterday, ' : ''}${fmt(d, { weekday: 'short', day: 'numeric', month: 'long' })}</b><button id="hd-n" class="round" data-act="hday" data-n="1" aria-label="Next day" ${d >= t ? 'disabled' : ''}>${icon('chevron-right')}</button>${d === t ? '' : '<button class="link" data-act="hday" data-n="0">Today</button>'}</div>
    <div class="two">${waterCard(d, false)}
    <section class="card"><div class="ch"><h2>Cigarettes</h2></div><form class="cig" data-form="cig" data-d="${d}"><label for="cig">How many ${d === t ? 'today' : 'on this day'}?</label><div class="row"><input id="cig" name="n" type="number" inputmode="numeric" min="0" max="200" step="1" required value="${c ?? ''}"><button class="btn">Save</button></div></form>
    ${log.length ? `<table class="log"><thead><tr><th scope="col">Day</th><th scope="col">Cigarettes</th></tr></thead><tbody>${(allCigs ? log : log.slice(0, 7)).map(([k, n]) => `<tr><td>${fmt(k, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${n}</td></tr>`).join('')}</tbody></table>${log.length > 7 ? `<button class="link" data-act="cigs">${allCigs ? 'Show fewer' : `Show all ${log.length} days`}</button>` : ''}` : '<p class="mut">Your days will be listed here.</p>'}</section>
    ${moodCard(d)}
    <section class="card sleep"><div class="ch"><h2>Sleep</h2></div><div class="sbody">${icon('moon', 'xl')}<div><p class="big">${s == null ? 'Not logged' : `${s} <small>hours</small>`}</p><p class="mut">the night before</p><div class="row"><button id="sl-m" class="round" data-act="sleep" data-n="-0.5" data-d="${d}" aria-label="Half an hour less">${icon('minus')}</button><button id="sl-p" class="round" data-act="sleep" data-n="0.5" data-d="${d}" aria-label="Half an hour more">${icon('plus')}</button></div></div></div></section></div>`;
  },

  goals() {
    const gs = Store.list('goal'), q = nowQ();
    return head('Goals', 'What you want from 2027, one quarter at a time.', `<button class="btn" data-act="goal-edit">${icon('plus')} New goal</button>`) +
    (gs.length ? gs.map(g => {
      const [cn, ic] = AREAS[g.area] || AREAS.Growth, c = col(cn), { ms, pct, qDone } = goalStats(g), tgt = num(g.target);
      return `<article class="card goal" style="--bg:${c.bg};--c:${c.ink}"><div class="gtop">${ring(pct, c.ink)}<div class="gt"><span class="area">${icon(ic)} ${esc(g.area)}</span><h2>${esc(g.title)}</h2>${g.why ? `<p><em>${esc(g.why)}</em></p>` : ''}</div>
      <div class="gx">${tgt > 0 ? `<div class="count"><button id="gm-${g.id}" data-act="count" data-n="-1" data-id="${g.id}" aria-label="One less" ${num(g.count) ? '' : 'disabled'}>${icon('minus')}</button><span><b>${num(g.count)}</b> of ${tgt} ${esc(g.unit)}</span><button id="gp-${g.id}" data-act="count" data-n="1" data-id="${g.id}" aria-label="One more">${icon('plus')}</button></div>` : ''}<button class="link" data-act="goal-edit" data-id="${g.id}" aria-label="Edit ${esc(g.title)}">${icon('pencil')} Edit</button></div></div>
      ${road(pct, c.ink, qDone, g.id)}
      <div class="quarters">${QN.map((n, i) => `<section class="q ${qDone[i] ? 'full' : ''} ${q === i + 1 ? 'cur' : ''}"><h3>Q${i + 1} <small>${n}</small><span>${q === i + 1 ? 'Now' : ''}${qDone[i] ? blossom(c.ink) : ''}</span></h3><ul>${ms.filter(m => m.q === i + 1).map(m => `<li>${tick(!!m.done, m.text, `id="m-${m.id}" data-act="ms" data-id="${m.id}"`, c.ink)}<span class="${m.done ? 'done' : ''}">${esc(m.text)}</span><button class="del" data-act="ms-del" data-id="${m.id}" aria-label="Remove ${esc(m.text)}">${icon('x')}</button></li>`).join('')}</ul><form data-form="ms" data-goal="${g.id}" data-q="${i + 1}">${icon('plus')}<input id="add-${g.id}-${i + 1}" name="text" maxlength="140" placeholder="Add a milestone" aria-label="Add a milestone to Q${i + 1}" enterkeyhint="done" autocomplete="off"></form></section>`).join('')}</div>
      ${g.first ? `<div class="first">${tick(!!g.firstDone, 'First step', `id="f-${g.id}" data-act="first" data-id="${g.id}"`, c.ink)}<p><b>First step${g.firstDone ? ', done' : ''}:</b> ${esc(g.first)}</p></div>` : ''}</article>`;
    }).join('') : `<section class="card empty">${road(0, '#4c7a57', [], 'none')}<p>Each goal gets its own path through the seasons, with milestones for every quarter.</p><button class="btn" data-act="goal-edit">${icon('plus')} Add your first goal</button></section>`);
  },

  settings() {
    return head('Settings and backup', 'Your details, your data and your Google connection.') + `<section class="card"><h2>About you</h2><form class="fields" data-form="settings"><label>Your name<input id="s-name" name="name" maxlength="40" required value="${esc(setting('name', 'Akshay'))}"></label><label>Your word for 2027<input id="s-word" name="word" maxlength="30" value="${esc(setting('word', ''))}" placeholder="For example: steady"></label><label>Glasses of water a day<input id="s-water" name="water" type="number" min="1" max="20" required value="${num(setting('water', 8), 8)}"></label><button class="btn">Save</button></form></section>
    <section class="card"><h2>Backup</h2><p class="mut">Download everything as one file. Restoring adds the items from the file, and if an item is in both places, the newer one is kept.</p><div class="row"><button class="btn" data-act="backup">Download backup</button><button class="btn white" data-act="restore">Restore from a file</button></div><input id="file" type="file" accept=".json,application/json" hidden></section>
    ${syncCard()}`;
  }
};
const soon = p => head(p[1], p[3]) + `<section class="card empty"><span class="pic">${icon(p[2])}</span><p>This page is coming in step 2.</p></section>`;

/* ---------- drawing ---------- */
function render(top) {
  const a = document.activeElement, fid = a && a !== document.body && a.id && $('#main').contains(a) ? a.id : null;
  $('#main').innerHTML = `<div class="wrap ${top ? 'enter' : ''}">${(VIEWS[page] || (() => soon(PAGES[page])))()}</div>`;
  if (top) { $('#main').scrollTop = 0; scrollTo(0, 0); }
  if (fid) document.getElementById(fid)?.focus({ preventScroll: true });
  if ($('#dlg').open && $('#dlg .dayview')) dayDlg(dayOpen);
}
function nav() {
  const link = p => `<a href="#${p[0]}" ${p[0] === page ? 'aria-current="page"' : ''}>${icon(p[2])}<span>${p[1]}</span></a>`;
  $('#side').innerHTML = `<div class="brand"><strong>2027</strong><span>Your Year Planner</span></div>` + NAV.map(([t, ps]) => `<div class="grp">${t ? `<p>${t}</p>` : ''}${ps.map(link).join('')}</div>`).join('') + `<p class="syncline">${Sync.label()}</p>`;
  $('#tabs').innerHTML = ['today', 'habits', 'goals', 'health'].map(k => link(PAGES[k])).join('') + `<button data-act="menu">${icon('menu')}<span>More</span></button>`;
}
function go() {
  const p = location.hash.slice(1);
  page = Object.hasOwn(PAGES, p) ? p : 'today';
  hWeek = hDay = today();
  document.body.classList.remove('open');
  document.title = `${PAGES[page][1]} · 2027 Planner`;
  nav(); render(true);
  if (page === 'year' && innerWidth <= 600) $('.month.cur:not(#mo-1)')?.scrollIntoView();
}
let tt;
function toast(msg, undo) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`;
  if (undo) el.querySelector('button').onclick = () => { undo(); el.className = ''; render(); };
  el.className = 'show'; clearTimeout(tt); tt = setTimeout(() => el.className = '', 5000);
}
function petals(el, color) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 10; i++) {
    const p = document.createElement('i'), an = Math.PI * 2 * i / 10;
    p.className = 'petal'; p.style.cssText = `left:${r.x + r.width / 2}px;top:${r.y + r.height / 2}px;background:${i % 3 ? color : '#f7cf62'}`;
    document.body.append(p);
    p.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(an) * 46}px,${Math.sin(an) * 40 + 18}px) rotate(200deg)`, opacity: 0 }], { duration: 750, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => p.remove();
  }
}

/* ---------- edit windows ---------- */
const radios = (name, opts, cur, draw) => `<div class="pick">${opts.map(o => `<label title="${esc(INAMES[o] || o)}"><input type="radio" name="${name}" value="${o}" aria-label="${esc(INAMES[o] || o)}" ${o === cur ? 'checked' : ''}>${draw(o)}</label>`).join('')}</div>`;
function openDlg(title, form, id, body) {
  $('#dlg').innerHTML = `<form class="fields" data-form="${form}" data-id="${id || ''}"><h2 id="dlg-title">${title}</h2>${body}<div class="row end">${id ? `<button type="button" class="link danger" data-act="${form}-del" data-id="${id}">Delete</button>` : ''}<button type="button" class="btn white" data-act="close">Cancel</button><button class="btn">Save</button></div></form>`;
  if (!$('#dlg').open) $('#dlg').showModal(); else $('#dlg [autofocus]')?.focus();
}
function editHabit(id) {
  const h = (id && Store.get('habit:' + id)) || { name: '', icon: 'footprints', color: Object.keys(COLORS)[Store.list('habit').length % 6], times: 7 };
  openDlg(id ? 'Edit habit' : 'New habit', 'habit', id, `<label>Habit<input name="name" required maxlength="40" value="${esc(h.name)}" autofocus></label>
  <label>How often<select name="times">${[7, 6, 5, 4, 3, 2, 1].map(n => `<option value="${n}" ${num(h.times, 7) === n ? 'selected' : ''}>${n === 7 ? 'Every day' : n === 1 ? 'Once a week' : n + ' times a week'}</option>`).join('')}</select></label>
  <fieldset><legend>Colour</legend>${radios('color', Object.keys(COLORS), h.color, c => `<i style="background:${COLORS[c].petal}"></i>`)}</fieldset><fieldset><legend>Picture</legend>${radios('icon', HICONS, h.icon, n => `<i>${icon(n)}</i>`)}</fieldset>`);
}
function editGoal(id) {
  const g = (id && Store.get('goal:' + id)) || { title: '', area: 'Health' };
  openDlg(id ? 'Edit goal' : 'New goal', 'goal', id, `<label>Goal<input name="title" required maxlength="80" value="${esc(g.title)}" autofocus></label>
  <label>Part of life<select name="area">${Object.keys(AREAS).map(a => `<option ${a === g.area ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
  <label>Why it matters <span class="opt">optional</span><input name="why" maxlength="160" value="${esc(g.why)}"></label>
  <label>First small step <span class="opt">optional</span><input name="first" maxlength="200" value="${esc(g.first)}"></label>
  <fieldset><legend>Count something <span class="opt">optional, like 12 books</span></legend><div class="row"><input name="target" type="number" min="1" max="100000" step="1" aria-label="Target number" placeholder="12" value="${num(g.target) || ''}"><input name="unit" maxlength="20" aria-label="What you count" placeholder="books" value="${esc(g.unit)}"></div></fieldset>`);
}

/* ---------- actions ---------- */
const patch = (k, o) => Store.set(k, { ...(Store.get(k) || {}), ...o });
const ACT = {
  menu() { document.body.classList.add('open'); $('#side a')?.focus(); },
  'menu-close'() { document.body.classList.remove('open'); },
  close() { $('#dlg').close(); },
  check(b) {
    const { id, d } = b.dataset, on = !checked(id, d);
    Store.set(`check:${id}:${d}`, { on }); render();
    if (on) petals(document.getElementById(b.id), col(Store.get('habit:' + id)?.color).petal);
  },
  water(b) { const d = b.dataset.d; Store.set('water:' + d, { n: Math.max(0, Math.min(40, water(d) + +b.dataset.n)) }); render(); },
  mood(b) { const k = 'mood:' + b.dataset.d, m = +b.dataset.m; Store.get(k)?.m === m ? Store.del(k) : Store.set(k, { m }); render(); },
  sleep(b) { const k = 'sleep:' + b.dataset.d, h = Store.get(k)?.h; Store.set(k, { h: h == null ? 7 : Math.max(0, Math.min(24, num(h) + +b.dataset.n)) }); render(); },
  top(b) {
    const k = `top:${b.dataset.d}:${b.dataset.i}`, t = Store.get(k);
    if (!t?.text) return $('#top' + b.dataset.i).focus();
    patch(k, { done: !t.done }); render(); if (!t.done) petals(document.getElementById(b.id), '#9cc98f');
  },
  hweek(b) { const n = +b.dataset.n; hWeek = n ? add(hWeek, n) : today(); render(); },
  hday(b) { const n = +b.dataset.n; hDay = n ? add(hDay, n) : today(); render(); },
  cigs() { allCigs = !allCigs; render(); },
  'habit-edit'(b) { editHabit(b.dataset.id); },
  'goal-edit'(b) { editGoal(b.dataset.id); },
  'habit-del'(b) { remove('habit:' + b.dataset.id, 'Habit deleted'); },
  'goal-del'(b) { remove('goal:' + b.dataset.id, 'Goal deleted'); },
  'ms-del'(b) { remove('ms:' + b.dataset.id, 'Milestone removed'); },
  ms(b) {
    const k = 'ms:' + b.dataset.id, m = Store.get(k); if (!m) return;
    patch(k, { done: !m.done }); render();
    if (!m.done) petals(document.getElementById(b.id), col(AREAS[Store.get('goal:' + m.goal)?.area]?.[0]).petal);
  },
  first(b) { const k = 'goal:' + b.dataset.id; patch(k, { firstDone: !Store.get(k).firstDone }); render(); },
  count(b) { const k = 'goal:' + b.dataset.id; patch(k, { count: Math.max(0, num(Store.get(k).count) + +b.dataset.n) }); render(); },
  backup() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Store.backup()], { type: 'application/json' }));
    a.download = `planner-2027-backup-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
  restore() { $('#file').click(); }
};
function remove(k, msg) {
  const old = Store.get(k); if ($('#dlg').open) $('#dlg').close();
  Store.del(k); render(); toast(msg, () => Store.set(k, old));
}
const FORMS = {
  ms(f, v) {
    const text = v.text.trim(); if (!text) return;
    Store.set('ms:' + uid(), { goal: f.dataset.goal, q: +f.dataset.q, text, done: false, o: Date.now() }); render();
  },
  cig(f, v) { Store.set('cig:' + f.dataset.d, { n: Math.round(num(v.n)) }); render(); toast('Saved'); },
  habit(f, v) {
    const id = f.dataset.id || uid(), name = v.name.trim(); if (!name) return;
    patch('habit:' + id, { name, times: +v.times, color: v.color, icon: v.icon, ...(f.dataset.id ? {} : { o: Date.now() }) }); $('#dlg').close(); render();
  },
  goal(f, v) {
    const id = f.dataset.id || uid(), title = v.title.trim(); if (!title) return;
    patch('goal:' + id, { title, area: v.area, why: v.why.trim(), first: v.first.trim(), target: num(v.target), unit: v.unit.trim(), ...(f.dataset.id ? {} : { o: Date.now() }) }); $('#dlg').close(); render();
  },
  settings(f, v) { Store.set('set:name', { x: v.name.trim() || 'Akshay' }); Store.set('set:word', { x: v.word.trim() }); Store.set('set:water', { x: num(v.water, 8) }); toast('Saved'); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act]?.(b); });
document.addEventListener('submit', e => { const f = e.target; if (!f.dataset.form) return; e.preventDefault(); FORMS[f.dataset.form](f, Object.fromEntries(new FormData(f))); });
document.addEventListener('input', e => { const t = e.target; if (t.dataset.top) patch(`top:${t.dataset.d}:${t.dataset.top}`, { text: t.value }); });
document.addEventListener('change', async e => {
  if (e.target.id !== 'file' || !e.target.files[0]) return;
  try { const n = Store.restore(await e.target.files[0].text()); render(); toast(`Backup restored: ${n} ${n === 1 ? 'item' : 'items'} added or updated`); }
  catch { toast('That file is not a planner backup. Choose a file named planner-2027-backup.'); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.remove('open'); });
addEventListener('hashchange', go);

// Another tab changed something, a new day began, or the time of day moved on.
const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) || $('#dlg').open;
addEventListener('storage', () => { Store.load(); if (!typing()) render(); });
function fresh() {
  const d = today();
  if (typing()) return;
  if (d !== lastDay) { if (hDay === lastDay) hDay = d; if (hWeek === lastDay) hWeek = d; lastDay = d; render(); }
  else if (page === 'today' && phase() !== lastPhase) render();
}
setInterval(fresh, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh(); });

