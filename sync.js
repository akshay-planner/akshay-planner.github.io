/* Sync with your own Google script. Everything is saved on the device first; this only passes changes on. */
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch {} },
  keys(p) { const o = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(p)) o.push(k); } } catch {} return o.sort(); } };
const CODE = /^P27\.([\w-]{20,200})\.([A-Za-z0-9]{40,100})$/;
let conn = LS.get('p27s:conn'), gcal = LS.get('p27c:cal'), state = '', busy = false, again = false, timer, lastCal = 0, stale = false, fails = 0;
// Items the Google script does not know yet stay waiting on the device until the script is updated.
const FIRST = 'set|habit|check|water|sleep|mood|cig|top|goal|ms|task|event|money';
const sendable = () => { const ok = (LS.get('p27s:rev')?.types || FIRST).split('|'); return LS.keys('p27q:').filter(q => ok.includes(q.slice(5).split(':')[0])); };
const Sync = {
  waiting: () => sendable().length + LS.keys('p27o:').length,
  changed(k) { if (!conn) return; LS.set('p27q:' + k, 1); this.soon(); },
  soon(ms = 1500) { clearTimeout(timer); timer = setTimeout(() => this.run(), ms); },
  op(o) { LS.set(`p27o:${Date.now()}-${uid()}`, o); this.soon(300); },
  label() {
    if (!conn) return 'Saved on this device only';
    const n = this.waiting(), w = n ? `, ${n} ${n === 1 ? 'change' : 'changes'} waiting` : '';
    if (state === 'key') return 'Connection code not accepted';
    if (!navigator.onLine) return 'Offline' + w;
    if (state === 'error') return 'Google did not answer' + w;
    if (busy || n) return 'Syncing…';
    const t = LS.get('p27s:last'); return t ? 'Synced ' + new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : 'Connected';
  },
  show() { document.querySelectorAll('.syncline').forEach(e => { e.textContent = this.label(); }); },
  connect(code) {
    const m = code.replace(/\s/g, '').match(CODE); if (!m) return false;
    conn = { id: m[1], key: m[2] }; LS.set('p27s:conn', conn); LS.del('p27s:rev'); state = ''; lastCal = 0; fails = 0;
    for (const k of Store.mem.keys()) LS.set('p27q:' + k, 1);
    this.run(); return true;
  },
  disconnect() { conn = null; gcal = null; state = ''; for (const k of ['p27s:conn', 'p27s:rev', 'p27s:last', 'p27c:cal', ...LS.keys('p27q:'), ...LS.keys('p27o:')]) LS.del(k); this.show(); },
  async run() {
    if (!conn || state === 'key') return this.show();
    if (!navigator.onLine) return this.show();
    if (busy) { again = true; return; }
    busy = true; this.show();
    try { navigator.locks ? await navigator.locks.request('p27-sync', () => this.once()) : await this.once(); state = ''; fails = 0; }
    catch (e) { state = e.message === 'key' ? 'key' : 'error'; fails++; again = false; if (state === 'error') this.soon(Math.min(300000, 5000 * 2 ** fails)); }
    busy = false; this.show();
    if (again) { again = false; this.soon(200); }
  },
  async once() {
    // After an update that knows new kinds of items, ask for everything once: the old version skipped those.
    const me = conn, cur = LS.get('p27s:rev') || {}, ops = LS.keys('p27o:').slice(0, 100), sent = [];
    for (const q of sendable().slice(0, 500)) { const k = q.slice(5), r = Store.mem.get(k); if (r) sent.push([k, r]); else LS.del(q); }
    const cal = !!ops.length || sent.some(([k]) => k.startsWith('event:')) || Date.now() - lastCal > 300000;
    const stop = new AbortController(), to = setTimeout(() => stop.abort(), 90000);
    let a;
    try {
      // text/plain keeps this a simple request, which is what Google scripts accept
      const r = await fetch(`https://script.google.com/macros/s/${me.id}/exec`, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', signal: stop.signal,
        body: JSON.stringify({ key: me.key, store: cur.store, since: cur.knew === String(KEY_OK) ? cur.rev || 0 : 0, changes: sent, ops: ops.map(k => ({ ...LS.get(k), id: k })), cal }) });
      a = await r.json();
    } finally { clearTimeout(to); }
    if (conn !== me) return;
    if (!a.ok) throw new Error(a.error);
    // If an item was not touched here since it was sent, Google's answer counts, even when this device's clock is wrong.
    let ch = false; const was = new Map(sent.map(([k, r]) => [k, r.t]));
    for (const [k, r] of a.changes) {
      if (!KEY_OK.test(k) || !r || typeof r.t !== 'number' || (r.v !== null && typeof r.v !== 'object')) continue;
      const old = Store.mem.get(k); if (!old || r.t > old.t || (was.get(k) === old.t && (r.t !== old.t || JSON.stringify(r.v) !== JSON.stringify(old.v)))) { Store.put(k, { v: r.v, t: r.t }, true); ch = true; LS.del('p27q:' + k); }
    }
    for (const [k, r] of sent) if (Store.mem.get(k)?.t === r.t) LS.del('p27q:' + k);
    for (const id of a.opsDone) if (ops.includes(id)) LS.del(id);
    // a different or new Google sheet: send everything this device has
    if (cur.store && cur.store !== a.store) { for (const k of Store.mem.keys()) LS.set('p27q:' + k, 1); again = true; }
    LS.set('p27s:rev', { store: a.store, rev: a.rev, types: a.types, knew: String(KEY_OK) }); LS.set('p27s:last', Date.now());
    if (a.cal) {
      const kept = (gcal?.events || []).filter(e => a.cal.failed.includes(e.c)), n = { calendars: a.cal.calendars, events: [...a.cal.events, ...kept] };
      if (JSON.stringify(n) !== JSON.stringify(gcal)) { gcal = n; LS.set('p27c:cal', n); ch = true; }
      lastCal = Date.now();
    }
    if (ops.length) ch = true;
    if (sendable().length) again = true;
    if (ch) { if (typing()) stale = true; else render(); }
    if (a.errors.length) toast(a.errors[0]);
  }
};

/* ---------- Google events, with changes that are still waiting already shown ---------- */
const calName = id => gcal?.calendars.find(c => c.id === id);
function googleEvents() {
  if (!gcal) return [];
  const ops = LS.keys('p27o:').map(k => LS.get(k)).filter(Boolean), m = new Map(gcal.events.map(e => [e.c + '|' + e.g, e]));
  for (const o of ops) { const k = o.c + '|' + o.g, e = m.get(k); if (!e) continue; if (o.type === 'del') m.delete(k); else m.set(k, { ...e, ...o.f, until: !o.f.time && o.f.days > 1 ? add(o.f.d, o.f.days - 1) : '' }); }
  return [...m].map(([k, e]) => { const c = calName(e.c); return { ...e, type: 'event', id: k, key: 'g:' + k, until: isD(e.until) ? e.until : '', d: isD(e.d) ? e.d : '', time: isT(e.time) ? e.time : '', cname: c && !c.main ? c.name : '' }; });
}
const writable = () => (gcal?.calendars || []).filter(c => c.rw);

/* ---------- settings ---------- */
const syncCard = () => conn ? `<section class="card"><h2>Google sync</h2><p class="mut syncline" role="status">${Sync.label()}</p>${gcal ? `<p class="mut">Calendars: ${gcal.calendars.map(c => esc(c.name) + (c.rw ? '' : ' (view only)')).join(', ')}</p>` : ''}<div class="row"><button class="btn" data-act="sync-now">Sync now</button><button class="btn white" data-act="sync-off">Disconnect this device</button></div></section>`
  : `<section class="card"><h2>Google sync</h2><p class="mut">Paste your connection code once on each device. Your planner and Google Calendar then stay the same everywhere.</p><form class="fields" data-form="connect"><label>Connection code<input id="s-code" name="code" type="password" required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="P27…"></label><p class="err" role="alert"></p><button class="btn">Connect</button></form></section>`;
ACT['sync-now'] = () => { state = ''; fails = 0; lastCal = 0; Sync.run(); };
ACT['sync-off'] = b => { if (!b.dataset.sure) { const n = Sync.waiting(); b.dataset.sure = 1; b.textContent = n ? `${n} not synced yet. Disconnect anyway?` : 'Really disconnect?'; return; } Sync.disconnect(); render(); toast('Disconnected. Your planner items are still on this device.'); };
FORMS.connect = (f, v) => { if (Sync.connect(v.code)) { render(); toast('Connecting to Google…'); } else f.querySelector('.err').textContent = 'That code is not complete. It starts with P27 and has two dots.'; };

addEventListener('online', () => { fails = 0; Sync.soon(300); }); addEventListener('offline', () => Sync.show());
document.addEventListener('visibilitychange', () => { if (!document.hidden) Sync.soon(300); else if (Sync.waiting()) Sync.run(); });
document.addEventListener('focusout', () => setTimeout(() => { if (stale && !typing()) { stale = false; render(); } }, 250));
$('#dlg').addEventListener('close', () => { if (stale) { stale = false; render(); } });
addEventListener('storage', e => { if (e.key === 'p27s:conn') conn = LS.get('p27s:conn'); if (e.key === 'p27c:cal') gcal = LS.get('p27c:cal'); Sync.show(); });
setInterval(() => { if (!document.hidden) Sync.run(); }, 60000);
