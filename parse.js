// Understands quick typing such as "dentist Friday 15:00" or "Zahnarzt morgen 9 Uhr". No internet needed.
function parseQuick(text, now = new Date()) {
  const DAYS = [['sunday', 'sonntag'], ['monday', 'montag'], ['tuesday', 'dienstag'], ['wednesday', 'mittwoch'], ['thursday', 'donnerstag'], ['friday', 'freitag'], ['saturday', 'samstag']];
  const SHORT = { sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6 };
  const MON = { jan: 0, feb: 1, mar: 2, 'mär': 2, apr: 3, may: 4, mai: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, dez: 11 };
  const MRE = '(jan(?:uary|uar)?|feb(?:ruary|ruar)?|mar(?:ch)?|märz?|apr(?:il)?|may|mai|june?|juni|july?|juli|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|dez(?:ember)?)';
  const p2 = n => String(n).padStart(2, '0'), out = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const plus = n => { const d = new Date(base); d.setDate(d.getDate() + n); return d; };
  let s = ' ' + text.trim().replace(/\s+/g, ' ') + ' ', d = '', time = '', mins = 0, m;
  const cut = (re, f) => { m = s.match(re); if (!m || f(m) === false) return false; s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); return true; };
  const setT = (h, mi, ap) => {
    h = +h; mi = +(mi || 0); ap = (ap || '').toLowerCase();
    if ((ap === 'am' || ap === 'pm') && (h < 1 || h > 12)) return false;
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    if (h > 23 || mi > 59) return false; time = `${p2(h)}:${p2(mi)}`;
  };
  const E = '(?=[\\s,!])', R = x => new RegExp('\\s' + x + E, 'i');

  cut(R('(?:from |von )?(\\d{1,2}):(\\d\\d) ?(?:-|–|to|bis) ?(\\d{1,2}):(\\d\\d)(?: uhr)?'), x => {
    if (+x[3] > 23 || +x[4] > 59 || setT(x[1], x[2]) === false) return false;
    mins = (+x[3] * 60 + +x[4]) - (+x[1] * 60 + +x[2]); if (mins <= 0) mins += 1440;
  }) || cut(R('(?:at |um )?(\\d{1,2})[:.](\\d\\d) ?(am|pm|uhr)'), x => setT(x[1], x[2], x[3]))
     || cut(R('(?:at |um )?(\\d{1,2}):(\\d\\d)'), x => setT(x[1], x[2]))
     || cut(R('(?:at |um )?(\\d{1,2}) ?(am|pm|uhr)'), x => setT(x[1], 0, x[2]))
     || cut(R('at noon'), () => setT(12))
     // "at 3" with nothing else after it means the afternoon
     || cut(/\s(?:at|um) (\d{1,2})(?=\s*$|,|\s(?:on|today|tomorrow|next|heute|morgen|mon|tue|wed|thu|fri|sat|sun))/i, x => setT(+x[1] >= 1 && +x[1] <= 7 ? +x[1] + 12 : x[1]));

  const ymd = (day, mo, y) => {
    let t = new Date(y || base.getFullYear(), mo, day, 12);
    if (t.getMonth() !== mo || t.getDate() !== +day) return false;
    if (!y && t < base) t = new Date(base.getFullYear() + 1, mo, day, 12);
    d = out(t);
  };
  const late = time && time <= `${p2(now.getHours())}:${p2(now.getMinutes())}`;
  const wday = (i, next) => {
    if (next) return void (d = out(plus(7 - (base.getDay() + 6) % 7 + (i + 6) % 7))); // that day in the coming Mon-Sun week
    let n = (i - base.getDay() + 7) % 7; if (!n && late) n = 7; d = out(plus(n));
  };
  cut(R('(?:on |am )?(\\d{4})-(\\d\\d)-(\\d\\d)'), x => ymd(+x[3], +x[2] - 1, +x[1]))
    || cut(R('(?:on |am )?(\\d{1,2})[./](\\d{1,2})[./](\\d{4})'), x => ymd(+x[1], +x[2] - 1, +x[3]))
    || cut(R('(?:on |am )?(\\d{1,2})\\.(\\d{1,2})\\.'), x => ymd(+x[1], +x[2] - 1))
    || cut(R('(?:on|am) (\\d{1,2})[./](\\d{1,2})'), x => ymd(+x[1], +x[2] - 1))
    || cut(R('(?:on |am )?(?:the )?(\\d{1,2})(?:st|nd|rd|th|\\.)? (?:of )?' + MRE + '(?: (\\d{4}))?'), x => ymd(+x[1], MON[x[2].slice(0, 3).toLowerCase()], +x[3] || 0))
    || cut(R('(?:on )?' + MRE + ' (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?'), x => ymd(+x[2], MON[x[1].slice(0, 3).toLowerCase()], +x[3] || 0))
    || cut(R('(?:day after tomorrow|übermorgen)'), () => { d = out(plus(2)); })
    || cut(R('(?:tomorrow|morgen)'), () => { d = out(plus(1)); })
    || cut(R('(?:today|tonight|heute)'), () => { d = out(base); })
    || cut(R('in (\\d{1,3}) (days?|weeks?|tagen?|wochen?)'), x => { d = out(plus(+x[1] * (/^w/i.test(x[2]) ? 7 : 1))); })
    || cut(R('(?:on |am |this |diesen )?(next |nächsten )?(' + DAYS.flat().join('|') + ')'), x => wday(DAYS.findIndex(y => y.includes(x[2].toLowerCase())), x[1]))
    // short names only where they are clearly a day, so "buy sun cream" stays whole
    || cut(R('(?:on |this )(' + Object.keys(SHORT).join('|') + ')'), x => wday(SHORT[x[1].toLowerCase()]))
    || cut(R('next (' + Object.keys(SHORT).join('|') + ')'), x => wday(SHORT[x[1].toLowerCase()], true))
    || cut(new RegExp('\\s(' + Object.keys(SHORT).join('|') + ')\\s*$', 'i'), x => wday(SHORT[x[1].toLowerCase()]));
  const guessed = !!time && !d; // no day was typed, so today or tomorrow is only a guess
  if (guessed) d = out(plus(late ? 1 : 0));
  const title = s.replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim().replace(/^[,\-–\s]+|[,\-–\s]+$/g, '').replace(/\s+(at|on|by|um|am)$/i, '').trim();
  return { title: title || text.trim(), d, guessed, time, mins, kind: time ? 'event' : 'task' };
}

// "12,50", "12.50", "1.234,56" and "1.200" all read the German way. Returns cents, or 0 if it is not an amount.
function parseEuro(t) {
  let s = String(t).replace(/[€\s]/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return 0;
  if (s.includes(',')) { if (s.split(',').length > 2) return 0; s = s.replace(/\./g, '').replace(',', '.'); }
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Math.round(Number(s) * 100);
  return n > 0 && n <= 1e9 ? n : 0;
}
if (typeof module !== 'undefined') module.exports = { parseQuick, parseEuro };
