/**
 * 2027 Planner: private storage and calendar bridge.
 * Runs in your own Google account. Every request needs the private key made by setup().
 * It uses one spreadsheet that it creates itself ("2027 Planner data") and your calendars.
 */
var DEPLOYMENT_ID = '';           // filled in after the first deployment, only used by setup()
var TZ = 'Europe/Berlin';
var CAL_FROM = '2026-12-01T00:00:00Z', CAL_TO = '2028-01-15T00:00:00Z';
var KEY_OK = /^(set|habit|check|water|sleep|mood|cig|top|goal|ms|task|event|money|look|wheel|vis|month|reset|review|trip|pack|meal|shop|chore|lib|work|label)(:[A-Za-z0-9-]+){1,2}$/;

/** Run once in the editor: asks for permission, makes the sheet and prints the connection code. */
function setup() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KEY')) newKey_();
  sheet_();
  var n = calendars_().length;
  Logger.log('Ready. Calendars found: ' + n);
  Logger.log('Your connection code (keep it private):\n\nP27.' + (DEPLOYMENT_ID || 'DEPLOYMENT') + '.' + p.getProperty('KEY') + '\n');
}
/** Run this if the code was ever seen by someone else. Old codes stop working at once. */
function replaceCode() { newKey_(); setup(); }
function newKey_() {
  PropertiesService.getScriptProperties().setProperty('KEY', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
}

function doGet() { return ContentService.createTextOutput('The planner connection is running.'); }

function doPost(e) {
  var out;
  try {
    var q = JSON.parse(e.postData.contents), key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || typeof q.key !== 'string' || q.key !== key) out = { ok: false, error: 'key' };
    else {
      var lock = LockService.getScriptLock();
      if (!lock.tryLock(20000)) out = { ok: false, error: 'busy' };
      else try { out = sync_(q); } finally { lock.releaseLock(); }
    }
  } catch (err) { console.error(err); out = { ok: false, error: 'server' }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- planner items: one row each: key, value, time changed, revision, calendar ---------- */
function sheet_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('SHEET');
  if (id) return SpreadsheetApp.openById(id).getSheets()[0]; // an error here must stop the sync, never start an empty sheet
  var ss = SpreadsheetApp.create('2027 Planner data'), sh = ss.getSheets()[0];
  sh.getRange(1, 1, sh.getMaxRows(), 5).setNumberFormat('@');
  sh.getRange(1, 1, 1, 5).setValues([['key', 'value', 'changed', 'rev', 'calendar']]);
  p.setProperties({ SHEET: ss.getId(), REV: '0' });
  return sh;
}

function sync_(q) {
  var p = PropertiesService.getScriptProperties(), sh = sheet_(), store = p.getProperty('SHEET').slice(0, 12);
  var rev = Number(p.getProperty('REV')) || 0, now = Date.now(), last = sh.getLastRow();
  var rows = {}, order = last;
  if (last > 1) sh.getRange(2, 1, last - 1, 5).getValues().forEach(function (r, i) {
    rows[r[0]] = { row: i + 2, v: String(r[1]), t: Number(r[2]), rev: Number(r[3]), cal: String(r[4] || '') };
  });
  var since = q.store === store && Number(q.since) <= rev ? Number(q.since) || 0 : 0;
  var next = rev + 1, touched = {}, tell = {}, errors = [];
  function write(k, v, t, cal) {
    var r = rows[k] || (rows[k] = { row: ++order, cal: '' });
    r.v = v; r.t = t; r.rev = next; if (cal !== undefined) r.cal = cal; touched[k] = true;
  }

  (Array.isArray(q.changes) ? q.changes : []).slice(0, 1000).forEach(function (c) {
    var k = c[0], rec = c[1];
    if (typeof k !== 'string' || !KEY_OK.test(k) || !rec || typeof rec.t !== 'number') return;
    if (rec.v !== null && (typeof rec.v !== 'object' || Array.isArray(rec.v))) return;
    var v = JSON.stringify(rec.v), t = Math.min(rec.t, now + 300000), old = rows[k];
    if (v.length > 45000) { errors.push('One item is too long to sync.'); return; }
    if (old && old.t >= t) { tell[k] = true; return; } // the saved one is newer (or the same)
    // deleted on a device before it heard that Google already had the event
    if (k.indexOf('event:') === 0 && rec.v === null && old && old.cal) dropEvent_(old.cal, gid_(k), errors);
    write(k, v, t);
  });

  // New planner events move into Google Calendar; the planner copy is then cleared.
  Object.keys(rows).forEach(function (k) {
    if (k.indexOf('event:') !== 0 || rows[k].v === 'null') return;
    var ev = JSON.parse(rows[k].v), cal = ev.cal || 'primary';
    try { putEvent_(cal, gid_(k), ev); write(k, 'null', rows[k].t + 1, cal); }
    catch (err) { console.error(err); errors.push('“' + String(ev.title).slice(0, 40) + '” could not be added to Google Calendar yet.'); }
  });

  var opsDone = [];
  (Array.isArray(q.ops) ? q.ops : []).slice(0, 100).forEach(function (o) {
    try {
      if (o.type === 'del') dropEvent_(o.c, o.g, null);
      else if (o.type === 'upd') Calendar.Events.patch(body_(o.f, true), o.c, o.g, { sendUpdates: 'none' });
      opsDone.push(o.id);
    } catch (err) {
      console.error(err);
      if (code_(err) === 429 || code_(err) >= 500 || /rate limit|quota/i.test(String(err))) return; // try again next time
      opsDone.push(o.id); errors.push('Google Calendar did not accept a change to “' + String(o.title || 'an event').slice(0, 40) + '”.');
    }
  });

  var ks = Object.keys(touched);
  if (ks.length) {
    p.setProperty('REV', String(next));
    if (order > sh.getMaxRows()) { var from = sh.getMaxRows(); sh.insertRowsAfter(from, order - from + 500); sh.getRange(from + 1, 1, sh.getMaxRows() - from, 5).setNumberFormat('@'); }
    var fresh = [];
    ks.forEach(function (k) {
      var r = rows[k], line = [k, r.v, String(r.t), String(r.rev), r.cal];
      if (r.row > last) fresh[r.row - Math.max(last, 1) - 1] = line; else sh.getRange(r.row, 1, 1, 5).setValues([line]);
    });
    if (fresh.length) sh.getRange(Math.max(last, 1) + 1, 1, fresh.length, 5).setValues(fresh);
    SpreadsheetApp.flush(); rev = next;
  }
  var changes = Object.keys(rows).filter(function (k) { return rows[k].rev > since || tell[k]; })
    .map(function (k) { return [k, { v: JSON.parse(rows[k].v), t: rows[k].t }]; });
  var out = { ok: true, store: store, rev: rev, changes: changes, opsDone: opsDone, errors: errors, types: String(KEY_OK).match(/\(([a-z|]+)\)/)[1] };
  if (q.cal) out.cal = listEvents_();
  return out;
}

/* ---------- Google Calendar ---------- */
function code_(err) { return Number(err && err.details && err.details.code) || 0; }
function gone_(err) { return code_(err) === 404 || code_(err) === 410 || /not found|has been deleted/i.test(String(err)); }
/** The same planner event always gets the same Google id, so a repeated send can never add it twice. */
function gid_(k) { return 'p27' + k.slice(6).split('').map(function (c) { return c.charCodeAt(0).toString(16); }).join(''); }
function two_(n) { return ('0' + n).slice(-2); }
function plus_(d, time, mins) { // plain calendar arithmetic, no time zones
  var a = d.split('-').map(Number), b = (time || '00:00').split(':').map(Number), x = new Date(Date.UTC(a[0], a[1] - 1, a[2], b[0], b[1] + mins));
  return { d: x.getUTCFullYear() + '-' + two_(x.getUTCMonth() + 1) + '-' + two_(x.getUTCDate()), time: two_(x.getUTCHours()) + ':' + two_(x.getUTCMinutes()) };
}
function body_(ev, patch) {
  if (!/^\d{4}-\d\d-\d\d$/.test(ev.d) || (ev.time && !/^\d\d:\d\d$/.test(ev.time))) throw new Error('bad date');
  var b = { summary: String(ev.title).slice(0, 300) }, end;
  if (ev.time) {
    end = plus_(ev.d, ev.time, Math.max(1, Number(ev.mins) || 60));
    b.start = { dateTime: ev.d + 'T' + ev.time + ':00', timeZone: TZ }; b.end = { dateTime: end.d + 'T' + end.time + ':00', timeZone: TZ };
    if (patch) b.start.date = b.end.date = null;
  } else {
    b.start = { date: ev.d }; b.end = { date: plus_(ev.d, '', 1440 * Math.max(1, Number(ev.days) || 1)).d };
    if (patch) b.start.dateTime = b.end.dateTime = b.start.timeZone = b.end.timeZone = null;
  }
  return b;
}
function putEvent_(cal, id, ev) {
  var b = body_(ev); b.id = id;
  try { Calendar.Events.insert(b, cal, { sendUpdates: 'none' }); }
  catch (err) {
    if (code_(err) !== 409 && !/already exists/i.test(String(err))) throw err;
    var again = body_(ev, true); again.status = 'confirmed'; Calendar.Events.patch(again, cal, id, { sendUpdates: 'none' });
  }
}
function dropEvent_(cal, id, errors) {
  try { Calendar.Events.remove(cal, id, { sendUpdates: 'none' }); }
  catch (err) { if (gone_(err)) return; if (!errors) throw err; console.error(err); errors.push('An event could not be deleted from Google Calendar.'); }
}
function calendars_() {
  var out = [], page;
  do {
    var r = Calendar.CalendarList.list({ maxResults: 250, pageToken: page });
    (r.items || []).forEach(function (c) {
      if (c.deleted || /#weeknum@/.test(c.id)) return;
      out.push({ id: c.id, name: c.summaryOverride || c.summary || '', main: !!c.primary, rw: c.accessRole === 'owner' || c.accessRole === 'writer' });
    });
    page = r.nextPageToken;
  } while (page);
  return out;
}
/** Only title and times are read: no notes, places or guest names leave Google. */
function listEvents_() {
  var cals = calendars_(), events = [], failed = [];
  cals.forEach(function (c) {
    var mine = [], page;
    try {
      do {
        var r = Calendar.Events.list(c.id, { timeMin: CAL_FROM, timeMax: CAL_TO, singleEvents: true, maxResults: 2500, pageToken: page, timeZone: TZ,
          fields: 'nextPageToken,items(id,status,summary,start,end,recurringEventId,eventType,attendees/self)' });
        (r.items || []).forEach(function (x) { var e = event_(x, c); if (e) mine.push(e); });
        page = r.nextPageToken;
      } while (page);
      events = events.concat(mine);
    } catch (err) { console.error(err); failed.push(c.id); }
  });
  return { calendars: cals, events: events, failed: failed };
}
function event_(x, c) {
  if (x.status === 'cancelled' || !x.start || !x.end || x.eventType === 'workingLocation') return null;
  var guests = (x.attendees || []).some(function (a) { return !a.self; });
  var e = { g: x.id, c: c.id, title: x.summary || '(No title)', rw: c.rw && !x.recurringEventId && !guests && (!x.eventType || x.eventType === 'default'), d: '', time: '', until: '' };
  if (x.recurringEventId) e.rep = true;
  if (x.start.date) { e.d = x.start.date; e.until = plus_(x.end.date, '', -1440).d; }
  else {
    var a = new Date(x.start.dateTime), b = new Date(x.end.dateTime), z = new Date(Math.max(a.getTime(), b.getTime() - 60000));
    e.d = Utilities.formatDate(a, TZ, 'yyyy-MM-dd'); e.time = Utilities.formatDate(a, TZ, 'HH:mm');
    e.mins = Math.round((b - a) / 60000); e.until = Utilities.formatDate(z, TZ, 'yyyy-MM-dd');
  }
  if (e.until <= e.d) delete e.until;
  return e;
}
