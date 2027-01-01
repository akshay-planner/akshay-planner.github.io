/* The picture on Today: the round timer, a home that grows with work, and a garden that grows with habits.
   Nothing extra is saved: both are counted from work sessions, finished tasks and habit ticks. */
const HOME = [[0, 'Small house'], [25, 'Garden and fence'], [75, 'Bigger house with a porch'], [150, 'Second floor and balcony'], [300, 'Garage and car'], [500, 'Modern villa'], [800, 'Pool and palm trees'], [1200, 'Glass wing and fountain'], [1800, 'Large estate'], [2500, 'Luxury mansion by the lake']];
const GROW = [[0, 'bare soil'], [1, 'sprout'], [7, 'flower'], [21, 'bush'], [60, 'small tree'], [120, 'large tree']], GROWW = [60, 66, 72, 78, 88, 108];
// Where the plants stand: left in %, bottom in px, size. Front and back row, next to the path.
const GSPOTS = [[47, 6, 1], [84, 8, 1], [38, 8, 1], [93, 10, 1], [29, 6, 1], [42.5, 44, .8], [20, 8, 1], [33.5, 46, .8], [11, 6, 1], [24.5, 44, .8], [3.5, 8, 1], [15.5, 46, .8]];
const SPOTS_P = [[25, 4, .82], [87, 4, .82], [9, 6, .82], [95, 48, .68], [32, 50, .66], [17, 48, .68], [84, 52, .62], [3, 50, .68], [25, 84, .54], [10, 86, .54], [92, 90, .5], [37, 88, .5]];

// 1 hour of work is 1 point, a finished task is half a point, at most 5 tasks a day.
function homePoints(now = Date.now()) {
  let ms = 0, to = 0; for (const s of sessions()) { const a = Math.max(s.start, to), b = num(s.end) || Math.max(now, s.start); if (b > a) { ms += b - a; to = b; } }
  const days = {}; for (const x of Store.list('task')) if (x.done) { const d = num(x.doneAt) ? iso(new Date(num(x.doneAt))) : 'old'; days[d] = Math.min(5, (days[d] || 0) + 1); }
  return ms / HOUR + Object.values(days).reduce((a, b) => a + b, 0) / 2;
}
function homeNow() { const p = homePoints(); let l = 1; while (l < HOME.length && p >= HOME[l][0]) l++; return { p, l, next: HOME[l] || null }; }
const pts = n => `${Math.round(n * 10) / 10} ${Math.round(n * 10) === 10 ? 'point' : 'points'}`;
const homeImg = (l, ph, phone) => `home/h${l}-${ph}${phone ? '-p' : ''}.webp`;

function garden(ph, d) {
  const n = {}; for (const [k, r] of Store.mem) if (k.startsWith('check:') && r.v?.on) { const id = k.split(':')[1]; n[id] = (n[id] || 0) + 1; }
  const cols = Object.keys(COLORS);
  return Store.list('habit').slice(0, GSPOTS.length).map((h, i) => {
    const days = n[h.id] || 0; let s = 0; while (s < 5 && days >= GROW[s + 1][0]) s++;
    const c = s && checked(h.id, d) ? 1 + Math.max(0, cols.indexOf(h.color)) : 0, a = GSPOTS[i], p = SPOTS_P[i], nx = GROW[s + 1];
    return `<i class="gp" style="--x:${a[0]}%;--b:${a[1]}px;--w:${GROWW[s] * a[2]}px;--px:${p[0]}%;--pb:${p[1]}px;--pw:${GROWW[s] * p[2]}px;z-index:${100 - Math.round(a[1])};background-image:url(home/plants-${ph}.webp);background-position:${c / 6 * 100}% ${s * 20}%" data-tip="${esc(h.name)}: ${many(days, 'day')}${nx ? `, ${nx[1]} at ${nx[0]}` : ''}"></i>`;
  }).join('');
}
function ringSvg(c) {
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" class="rt"/><circle id="w-arc" cx="60" cy="60" r="54" class="ra" pathLength="100" stroke-dasharray="${c.pct} 100" transform="rotate(-90 60 60)"/>${c.hi ? `<path d="M60 2v9" class="rm" transform="rotate(${c.lo / c.hi * 360} 60 60)"/>` : ''}</svg>`;
}
function homeScene(ph, d) {
  const h = homeNow(), c = clock(), { nxt, keep } = wNext(), lab = c.run ? labelOf(c.run.label) : nxt;
  const go = c.run ? 'data-act="work-stop"' : nxt ? `data-act="work-start" data-id="${esc(nxt.id)}" ${keep ? `data-task="${esc(keep.task)}"` : ''}` : 'disabled';
  return { level: h, html: `<picture><source media="(max-width: 600px)" srcset="${homeImg(h.l, ph, true)}"><img class="scene" src="${homeImg(h.l, ph)}" alt="" decoding="sync"></picture><div class="gbed">${garden(ph, d)}</div>
  <div class="hring ${c.run ? 'run' : ''}"><button id="w-ring" ${go} aria-label="${c.run ? 'Pause' : 'Start'} work timer">${ringSvg(c)}<span><b id="w-rbig">${c.big}</b><small id="w-rcap">${c.cap}</small>${icon(c.run ? 'pause' : 'play')}</span></button>
  ${lab ? `<button id="w-rlab" class="hlab" data-act="work-pick" aria-label="Label: ${esc(lab.name)}. Change"><i style="background:${wcol(lab)}"></i>${esc(lab.name)}${icon('chevron-down')}</button>` : ''}</div>` };
}
const homeChip = h => `<button data-act="home-info">Home level ${h.l}${h.next ? ` · ${pts(Math.max(.1, h.next[0] - h.p))} to go` : ''}</button>`;

ACT['home-info'] = () => {
  const h = homeNow();
  openDlg('Your home', 'none', '', `<p>${pts(h.p)}. One hour of work is 1 point, a finished task is half a point (up to 5 tasks a day).</p><ol class="hlv">${HOME.map(([p, n], i) => `<li class="${i + 1 === h.l ? 'now' : i + 1 < h.l ? 'got' : ''}"><span>${i + 1}</span><b>${n}</b><small>${i + 1 <= h.l ? (i + 1 === h.l ? 'Now' : 'Done') : p + ' points'}</small></li>`).join('')}</ol><p class="mut">The garden in front grows with your habits: sprout after 1 day, flower 7, bush 21, small tree 60, large tree 120.</p>`);
  $('#dlg .end .btn:not(.white)').remove(); $('#dlg .end .white').textContent = 'Close';
};
// A new level: show the new picture and say so, once on each device.
function homeCheck() {
  const h = homeNow(), was = LS.get('p27h:level'); if (was === h.l) return; if (typing()) return;
  LS.set('p27h:level', h.l); if (was === null) return;
  if (page === 'today') { render(); if (h.l > was) $('.hero .scene')?.classList.add('fresh'); }
  if (h.l > was) toast(`Your home is now level ${h.l}: ${HOME[h.l - 1][1].toLowerCase()}`);
}
setInterval(homeCheck, 15000);
// Keep the other times of day on the device too, so the picture is there without internet.
let homeKept = '';
function homeKeep() { const l = homeNow().l, ph = innerWidth <= 600, k = l + '-' + ph; if (k === homeKept || !navigator.onLine) return; homeKept = k; for (const p of ['morning', 'day', 'evening', 'night']) { new Image().src = homeImg(l, p, ph); new Image().src = `home/plants-${p}.webp`; } }
setTimeout(homeKeep, 6000); setInterval(homeKeep, 600000);
