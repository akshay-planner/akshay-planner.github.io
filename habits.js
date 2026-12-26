/* Habits: today's ticks, the week, and the graphs */
const MAP0 = '2026-12-21', MAPW = 27; // the year map starts on this Monday: two halves of 27 weeks
let hPick = null, hNums = false; const hOpen = new Set(), hMore = new Set(); // habits with their steps shown; on the phone, habits with their week open
const stepsOf = h => String(h.steps || '').split('\n').map(x => x.trim()).filter(Boolean);

// A habit counts from the day after it was made, or from its first tick if that is earlier. Today only counts once it is ticked.
function habitStats(h) {
  const t = today(), times = num(h.times, 7), pre = `check:${h.id}:`, on = new Set();
  for (const [k, r] of Store.mem) if (k.startsWith(pre) && r.v?.on) on.add(k.slice(pre.length));
  const first = [...on].sort()[0], made = h.o ? add(iso(new Date(num(h.o))), 1) : first || t, start = first && first < made ? first : made;
  const live = d => d >= start && d <= t && (d < t || on.has(d));
  const span = (from, n) => { let days = 0, done = 0; for (let i = 0; i < n; i++) { const d = add(from, i); if (live(d)) { days++; if (on.has(d)) done++; } } return { days, done, want: days * times / 7 }; };
  let run = 0, best = 0;
  if (times >= 7) for (let d = start; d <= t; d = add(d, 1)) { if (on.has(d)) best = Math.max(best, ++run); else if (d < t) run = 0; }
  else for (let w = monday(start); w <= t; w = add(w, 7)) { if (week(w).filter(d => on.has(d)).length >= times) best = Math.max(best, ++run); else if (w !== monday(t)) run = 0; }
  const m = span(add(t, -29), 30);
  return { on, start, live, span, run, best, unit: times >= 7 ? 'day' : 'week', pct: m.want ? Math.round(Math.min(1, m.done / m.want) * 100) : null };
}
// Text with its web links made tappable; everything is escaped first or on its own.
const linked = s => s.split(/(https?:\/\/[^\s<>"']+)/).map((x, i) => i % 2 ? `<a href="${esc(x)}" target="_blank" rel="noopener noreferrer">${esc(x.replace(/^https?:\/\/(www\.)?/, ''))}</a>` : esc(x)).join('');
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function yearMap(h, s) {
  const t = today(), c = col(h.color), half = a => {
    const from = add(MAP0, a * MAPW * 7); let names = '', cells = '';
    for (let i = 0; i < MAPW * 7; i++) {
      const d = add(from, i), on = s.on.has(d), open = s.live(d);
      if (d.endsWith('-01') && d.startsWith('2027')) names += `<small style="grid-column:${Math.floor(i / 7) + 1} / span 3">${fmt(d, { month: 'short' })}</small>`;
      cells += `<i class="${on ? 'on' : open ? 'off' : ''}${d === t ? ' now' : ''}" ${on || open || d === t ? `data-tip="${fmt(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}: ${on ? 'done' : d === t ? 'not ticked yet' : 'not done'}"` : ''}></i>`;
    }
    return `<div><div class="mnames" aria-hidden="true">${names}</div><div class="cells">${cells}</div></div>`;
  };
  return `<div class="ymap" style="--c:${c.ink}" role="img" aria-label="${esc(h.name)}: done on ${many(s.on.size, 'day')}">${half(0)}${half(1)}</div>
  <div class="key ykey" style="--c:${c.ink}"><span><i class="on"></i>Done</span><span><i class="off"></i>Not done</span><span><i></i>Not counted</span></div>`;
}
function monthTable(s) {
  const rows = [];
  for (let m = MAP0.slice(0, 7) + '-01'; m <= today(); m = add(m, 32).slice(0, 7) + '-01') { const x = s.span(m, diff(m, add(m, 32).slice(0, 7) + '-01')); if (x.days) rows.push([m, x]); }
  return rows.length ? `<table class="log"><thead><tr><th scope="col">Month</th><th scope="col">Days done</th></tr></thead><tbody>${rows.map(([m, x]) => `<tr><td>${fmt(m, { month: 'long', year: 'numeric' })}</td><td>${x.done} of ${x.days}</td></tr>`).join('')}</tbody></table>` : '<p class="mut small">The first month shows once a day is counted.</p>';
}
// Columns from 0 to 100%. n = null means there was nothing to count.
const pctCols = (l, cls) => `<ol class="pcols ${cls}">${l.map(x => `<li ${x.n == null ? '' : `data-tip="${esc(x.tip)}"`}><b>${x.n ?? ''}</b><i style="height:${x.n == null ? 0 : Math.max(2, x.n * 1.1)}px"></i><small>${x.label}</small><span class="sr">${x.n == null ? 'nothing to count' : esc(x.tip)}</span></li>`).join('')}</ol>`;

function habitGraphs(hs) {
  const t = today(), st = hs.map(h => [h, habitStats(h)]), [h, s] = st.find(([x]) => x.id === hPick) || st[0];
  let lastM = '';
  const weeks = Array.from({ length: 12 }, (_, i) => add(monday(t), (i - 11) * 7)).map(w => {
    let want = 0, got = 0; for (const [, x] of st) { const p = x.span(w, 7); want += p.want; got += Math.min(p.done, p.want); }
    const n = want ? Math.round(got / want * 100) : null, mo = fmt(w, { month: 'short' }), label = `${+w.slice(8)}<br>${mo === lastM ? '&nbsp;' : mo}`; lastM = mo;
    return { n, label, tip: `Week of ${fmt(w, { day: 'numeric', month: 'short' })}: ${n}% of your plan${w === monday(t) ? ' so far' : ''}` };
  });
  const daily = st.filter(x => num(x[0].times, 7) >= 7), wd = daily.length ? daily : st; // habits for some days a week would pull every weekday down
  const from = add(t, -83), days = week(t).map((d, i) => {
    let all = 0, got = 0; for (const [, x] of wd) for (let k = 0; k < 84; k++) { const e = add(from, k); if ((toD(e).getDay() + 6) % 7 === i && x.live(e)) { all++; if (x.on.has(e)) got++; } }
    const n = all ? Math.round(got / all * 100) : null, name = fmt(d, { weekday: 'long' });
    return { n, name, label: fmt(d, { weekday: 'short' }), tip: `${name}: ${got} of ${all} ticked (${n}%)` };
  });
  const seen = diff(wd.map(x => x[1].start).sort()[0], t) >= 14, ns = days.map(x => x.n ?? 0), top = Math.max(...ns), low = Math.min(...ns), only = v => ns.filter(n => n === v).length === 1 && days[ns.indexOf(v)].name;
  const say = top === low ? '' : [only(top) && `${only(top)} is your best day.`, only(low) && `${only(low)} is the hardest.`].filter(Boolean).join(' ');
  return `<section class="card"><div class="ch"><h2>Year map</h2><span class="mut">One square is one day</span></div>
    ${hs.length > 1 ? `<div class="hpick" role="group" aria-label="Choose a habit">${hs.map(x => `<button id="hp-${x.id}" class="${x.id === h.id ? 'on' : ''}" aria-pressed="${x.id === h.id}" data-act="hpick" data-id="${x.id}"><i style="background:${col(x.color).ink}"></i>${esc(x.name)}</button>`).join('')}</div>` : `<p class="hone">${esc(h.name)}</p>`}
    <div class="hnums"><p><strong>${many(s.run, s.unit)}</strong>in a row now</p><p><strong>${many(s.best, s.unit)}</strong>longest run</p><p><strong>${s.pct == null ? 'Not yet' : s.pct + '%'}</strong>last 30 days</p></div>
    ${yearMap(h, s)}
    <button id="hnums" class="link" data-act="hnums" aria-expanded="${hNums}">${hNums ? 'Hide months' : 'Show months as a table'}</button>${hNums ? monthTable(s) : ''}</section>
  <div class="two"><section class="card"><h2>Last 12 weeks</h2><p class="mut">All habits together, % of your plan done</p>${weeks.some(x => x.n != null) ? pctCols(weeks, 'w12') : '<p class="mut hwait">Your first bar shows after the first counted day.</p>'}</section>
  <section class="card"><h2>Days of the week</h2><p class="mut">${daily.length ? 'Every-day habits' : 'All habits'}, % ticked in the last 12 weeks</p>${seen ? pctCols(days, 'w7') + (say ? `<p class="hsay">${say}</p>` : '') : '<p class="mut hwait">This shows after two weeks, when there is enough to compare.</p>'}</section></div>`;
}

VIEWS.habits = () => {
  const hs = Store.list('habit'), wk = week(hWeek), t = today(), cur = monday(t) === wk[0], done = hs.filter(h => checked(h.id, t)).length;
  return head('Habits', hs.length ? `${done} of ${hs.length} done today` : 'Small things, done often.', `<button class="btn" data-act="habit-edit">${icon('plus')} New habit</button>`) +
  (hs.length ? `<div class="hlist">${hs.map(h => {
    const c = col(h.color), s = habitStats(h), n = wk.filter(d => s.on.has(d)).length, on = s.on.has(t), sp = stepsOf(h), o = sp.length && hOpen.has(h.id), more = hMore.has(h.id);
    return `<section class="card habit ${more ? 'more' : ''}" style="--bg:${c.bg};--c:${c.ink}"><span class="pic">${icon(h.icon)}</span><button id="hm-${h.id}" class="hmore" data-act="hmore" data-id="${h.id}" aria-expanded="${more}" aria-label="${esc(h.name)}, week and steps">${icon('chevron-right')}</button>
    <div class="hn"><h2>${esc(h.name)}</h2><p class="mut">${n} of ${num(h.times, 7)} ${cur ? 'this week' : 'that week'}${s.run > 1 ? ` · ${many(s.run, s.unit)} in a row` : ''}</p>${sp.length ? `<button id="hs-${h.id}" class="hsteps" data-act="hsteps" data-id="${h.id}" aria-expanded="${!!o}" aria-label="${many(sp.length, 'step')}, ${esc(h.name)}">${many(sp.length, 'step')} ${icon('chevron-right')}</button>` : ''}</div>
    <div class="days">${wk.map(d => { const x = s.on.has(d); return `<button id="c-${h.id}-${d}" class="${x ? 'on' : ''} ${d === t ? 'now' : ''}" aria-pressed="${x}" aria-label="${esc(h.name)}, ${long(d)}" data-act="check" data-id="${h.id}" data-d="${d}" ${d > t ? 'disabled' : ''}><small>${fmt(d, { weekday: 'short' }).slice(0, 2)}</small><span>${x ? icon('check') : +d.slice(8)}</span></button>`; }).join('')}</div>
    <button class="hedit" data-act="habit-edit" data-id="${h.id}" aria-label="Edit ${esc(h.name)}">${icon('pencil')}</button>
    <button id="hb-${h.id}" class="hbig ${on ? 'on' : ''}" aria-pressed="${on}" aria-label="${esc(h.name)}, today" data-act="check" data-id="${h.id}" data-d="${t}">${on ? blossom(c.petal) : icon('check')}<small>${on ? 'Done' : 'Today'}</small></button>${o || (more && sp.length) ? `<ol class="slist ${o ? '' : 'phone'}">${sp.map(x => `<li>${linked(x)}</li>`).join('')}</ol>` : ''}</section>`;
  }).join('')}</div>
  <div class="pager hpager ${hs.some(h => hMore.has(h.id)) ? '' : 'idle'}"><button id="hw-p" class="round" data-act="hweek" data-n="-7" aria-label="Previous week">${icon('chevron-left')}</button><b>${fmt(wk[0], { day: 'numeric', month: 'short' })} to ${fmt(wk[6], { day: 'numeric', month: 'short' })}</b><button id="hw-n" class="round" data-act="hweek" data-n="7" aria-label="Next week" ${cur ? 'disabled' : ''}>${icon('chevron-right')}</button>${cur ? '' : '<button class="link" data-act="hweek" data-n="0">This week</button>'}</div>
  ${habitGraphs(hs)}` : `<section class="card empty">${flower('#b7a4e3')}<p>Start with one or two habits. You can make them daily or a few times a week.</p><button class="btn" data-act="habit-edit">${icon('plus')} Add your first habit</button></section>`);
};
Object.assign(ACT, {
  hpick(b) { hPick = b.dataset.id; render(); },
  hsteps(b) { const id = b.dataset.id; hOpen.has(id) ? hOpen.delete(id) : hOpen.add(id); render(); },
  hmore(b) { const id = b.dataset.id; hMore.has(id) ? hMore.delete(id) : hMore.add(id); render(); },
  hnums() { hNums = !hNums; render(); }
});

// One small label for all graphs: on hover, or on tap.
const ctip = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'ctip', hidden: true }));
document.addEventListener('pointerover', e => {
  const b = e.target.closest?.('[data-tip]'); ctip.hidden = !b; if (!b) return;
  ctip.textContent = b.dataset.tip; const r = b.getBoundingClientRect(), w = ctip.offsetWidth;
  ctip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.x + r.width / 2 - w / 2)) + 'px'; ctip.style.top = Math.max(8, r.y - ctip.offsetHeight - 6) + 'px';
});
addEventListener('scroll', () => ctip.hidden = true, { passive: true });
addEventListener('hashchange', () => ctip.hidden = true);
