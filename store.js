// Every item is its own record {v: value, t: time changed}, saved on this device.
// v = null means deleted. Keeping t lets the later Google sync merge devices item by item.
const PRE = 'p27:';
const KEY_OK = /^(set|habit|check|water|sleep|mood|cig|top|goal|ms|task|event|money|look|wheel|vis|month|reset|review|trip|pack|meal|shop|chore|lib|work|label)(:[A-Za-z0-9-]+){1,2}$/;
const Store = {
  mem: new Map(),
  load() {
    this.mem.clear();
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k.startsWith(PRE)) continue;
        try { this.mem.set(k.slice(PRE.length), JSON.parse(localStorage.getItem(k))); } catch {}
      }
    } catch {}
  },
  get(k) { const r = this.mem.get(k); return r ? r.v : null; },
  put(k, rec, fromSync) {
    this.mem.set(k, rec);
    try { localStorage.setItem(PRE + k, JSON.stringify(rec)); if (!fromSync) Sync.changed(k); return true; }
    catch { toast('Could not save on this device. Storage may be full or blocked.'); return false; }
  },
  set(k, v) { return this.put(k, { v, t: Math.max(Date.now(), (this.mem.get(k)?.t || 0) + 1) }); },
  del(k) { return this.set(k, null); },
  // All live records under a prefix, e.g. list('habit') -> [{id, ...value}]
  list(type) {
    const out = [];
    for (const [k, r] of this.mem) if (k.startsWith(type + ':') && r.v !== null) out.push({ ...r.v, id: k.slice(type.length + 1) });
    return out.sort((a, b) => (a.o || 0) - (b.o || 0));
  },
  backup() { return JSON.stringify({ app: 'planner-2027', saved: new Date().toISOString(), records: Object.fromEntries(this.mem) }, null, 1); },
  // Adds records from a backup; where both have an item, the newer one stays.
  restore(text) {
    const d = JSON.parse(text);
    if (d.app !== 'planner-2027' || !d.records || typeof d.records !== 'object') throw new Error('not a planner backup');
    let n = 0;
    for (const [k, r] of Object.entries(d.records)) {
      if (!KEY_OK.test(k) || !r || typeof r.t !== 'number' || !('v' in r)) continue;
      if (r.v !== null && (typeof r.v !== 'object' || Array.isArray(r.v))) continue;
      const old = this.mem.get(k);
      if (!old || r.t > old.t) { if (!this.put(k, { v: r.v, t: r.t })) break; n++; }
    }
    return n;
  }
};
