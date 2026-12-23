// Pure budget logic: no DOM, no storage. Works in the browser and in node (for tests).
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const p2 = (n) => String(n).padStart(2, '0');

// ---------- financial months. Key 'YYYY-MM' is the month NAMED; it runs 24th of the month before to 23rd.
export const keyOf = (y, m) => `${y}-${p2(m)}`;
export const splitKey = (k) => [+k.slice(0, 4), +k.slice(5, 7)];
export function addMonths(k, n) {
  const [y, m] = splitKey(k);
  const t = y * 12 + (m - 1) + n;
  return keyOf(Math.floor(t / 12), (t % 12) + 1);
}
export const monthsBetween = (a, b) => {
  const [ya, ma] = splitKey(a), [yb, mb] = splitKey(b);
  return (yb - ya) * 12 + (mb - ma);
};
export const monthLabel = (k) => { const [y, m] = splitKey(k); return `${MONTHS[m - 1]}-${String(y).slice(2)}`; };
export const daysIn = (y, m) => new Date(y, m, 0).getDate();
export function dateForKey(key, day, startDay = 24) {
  let [y, m] = splitKey(key);
  if (day >= startDay) { m -= 1; if (m === 0) { m = 12; y -= 1; } }
  return `${y}-${p2(m)}-${p2(Math.min(Math.max(day, 1), daysIn(y, m)))}`;
}
export function finMonthOf(date, startDay = 24) {
  let y = +date.slice(0, 4), m = +date.slice(5, 7); const d = +date.slice(8, 10);
  if (d >= startDay) { m += 1; if (m === 13) { m = 1; y += 1; } }
  return keyOf(y, m);
}
export function monthRange(key, startDay = 24) {
  const [py, pm] = splitKey(addMonths(key, -1)); const [y, m] = splitKey(key);
  return { from: `${py}-${p2(pm)}-${p2(startDay)}`, to: `${y}-${p2(m)}-${p2(startDay - 1)}` };
}
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export function dayLabel(iso) { return `${+iso.slice(8)} ${MONTHS[+iso.slice(5, 7) - 1]}`; }
export function dateLabel(iso) { return iso ? `${+iso.slice(8)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : ''; }
export function rangeLabel(key, startDay = 24) { const r = monthRange(key, startDay); return `${dayLabel(r.from)} to ${dayLabel(r.to)}`; }

// ---------- money
export const fmt = (n, cur = 'GBP', dp) => {
  const v = n || 0;
  try {
    const whole = Math.abs(v - Math.round(v)) < 0.005;
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: cur, minimumFractionDigits: dp ?? (whole ? 0 : 2), maximumFractionDigits: dp ?? (whole ? 0 : 2) }).format(v);
  } catch { return `${cur} ${v.toFixed(2)}`; }
};
export const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const parseAmount = (s) => { const v = parseFloat(String(s ?? '').replace(/[^0-9.\-]/g, '')); return Number.isFinite(v) ? v : null; };

// ---------- empty data
export function emptyData() {
  return {
    app: 'budget-app', version: 1, updatedAt: new Date().toISOString(),
    settings: { baseCurrency: 'GBP', monthStartDay: 24, openingMonth: keyOf(new Date().getFullYear(), 1), openingBalance: 0, interestRate: 0.03, withdrawals: {}, years: [], currencies: [] },
    recurring: [], transactions: [], trips: [], writing: [],
  };
}

// ---------- queries
export const startDay = (d) => d.settings.monthStartDay || 24;
export const monthTx = (d, key) => d.transactions.filter((t) => t.month === key).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.payee.localeCompare(b.payee)));
export function monthTotals(d, key, asOf) {
  let inn = 0, out = 0, gone = 0, left = 0;
  for (const t of d.transactions) {
    if (t.month !== key) continue;
    const a = t.amount || 0;
    if (t.type === 'in') inn += a;
    else { out += a; if (asOf && t.date > asOf) left += a; else gone += a; }
  }
  return { in: r2(inn), out: r2(out), net: r2(inn - out), gone: r2(gone), left: r2(left) };
}
export function yearSummary(d, year) {
  const ledger = savingsLedger(d); const byMonth = Object.fromEntries(ledger.map((l) => [l.month, l]));
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const key = keyOf(year, m); const t = monthTotals(d, key);
    months.push({ key, ...t, savings: byMonth[key]?.end ?? null, hasData: d.transactions.some((x) => x.month === key) });
  }
  const sum = (f) => r2(months.reduce((a, x) => a + f(x), 0));
  const lastSav = [...months].reverse().find((x) => x.savings != null);
  return { months, in: sum((x) => x.in), out: sum((x) => x.out), net: sum((x) => x.net), savingsEnd: lastSav ? lastSav.savings : null };
}
export function categoryTotals(d, year) {
  const m = {};
  for (const t of d.transactions) if (t.type === 'out' && t.month.startsWith(String(year))) m[t.category] = (m[t.category] || 0) + (t.amount || 0);
  return Object.entries(m).map(([cat, v]) => [cat, r2(v)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
}
export function dataYears(d) {
  const s = new Set(d.transactions.map((t) => +t.month.slice(0, 4)));
  (d.settings.years || []).forEach((y) => s.add(+y));
  return [...s].sort();
}
// Three pots add up to the total: Core (gets the month's net automatically), ISA (typed by hand each month),
// Additional (payment schedule plus optional extras). Money moved into ISA / Additional comes out of Core.
// Old "withdrawals" stay applied to Core in the background so past balances never change.
export const potSettings = (d) => { const st = d.settings; const p = st.pots ||= {}; p.isa ||= { opening: 0, rate: 0 }; p.add ||= { opening: 0, rate: 0 }; st.isaMoves ||= {}; st.addExtra ||= {}; st.schedule ||= []; return p; };
const weekdaysIn = (from, to, wd) => { let n = 0; for (let t = Date.parse(from + 'T00:00:00Z'); t <= Date.parse(to + 'T00:00:00Z'); t += 864e5) if (new Date(t).getUTCDay() === wd) n++; return n; };
export function scheduledFor(d, key) {
  const sd = startDay(d); const rg = monthRange(key, sd);
  return (d.settings.schedule || []).reduce((sum, x) => {
    if (x.startKey > key || (x.stopKey && key > x.stopKey)) return sum;
    if (x.every === 'w') return sum + (x.amount || 0) * weekdaysIn(rg.from, rg.to, x.weekday ?? 5); // weekly: one payment on each chosen weekday inside the financial month
    return monthsBetween(x.startKey, key) % (x.every || 1) === 0 ? sum + (x.amount || 0) : sum;
  }, 0);
}
// Interest rates can change over time without touching history: a change applies from its month onwards.
export function rateAt(d, pot, key) {
  const st = d.settings; const list = ((st.rates || {})[pot] || []).filter((x) => x.from <= key).sort((a, b) => (a.from < b.from ? -1 : 1));
  if (list.length) return list[list.length - 1].rate;
  return pot === 'core' ? st.interestRate || 0 : (st.pots?.[pot]?.rate) || 0;
}
export function savingsLedger(d) {
  if (!d.transactions.length) return [];
  const pots = potSettings(d), st = d.settings;
  const last = d.transactions.reduce((a, t) => (t.month > a ? t.month : a), '0000-00');
  const rows = []; let key = st.openingMonth;
  let core = (st.openingBalance || 0) - (pots.isa.opening || 0) - (pots.add.opening || 0), isa = pots.isa.opening || 0, add = pots.add.opening || 0;
  const rate = (r) => (r || 0) / 12;
  while (key <= last && rows.length < 600) {
    const t = monthTotals(d, key);
    const wd = (st.withdrawals || {})[key] || 0;
    const isaMove = st.isaMoves[key] || 0, addSched = scheduledFor(d, key), addExtra = st.addExtra[key] || 0, addMove = addSched + addExtra;
    const cInt = core * rate(rateAt(d, 'core', key)), iInt = isa * rate(rateAt(d, 'isa', key)) /* earned on the ISA, but paid into Core: the ISA balance only changes when typed */, aInt = add * rate(rateAt(d, 'add', key)); // carried unrounded, like the sheet
    const start = core + isa + add;
    const cEnd = core + cInt + iInt - wd + t.net - isaMove - addMove, iEnd = isa + isaMove, aEnd = add + aInt + addMove;
    rows.push({ month: key, start: r2(start), interest: r2(cInt + iInt + aInt), withdrawals: wd, net: t.net, end: r2(cEnd + iEnd + aEnd),
      core: { start: r2(core), net: t.net, moved: r2(isaMove + addMove), interest: r2(cInt), isaInterest: r2(iInt), end: r2(cEnd) },
      isa: { start: r2(isa), move: isaMove, interest: r2(iInt), end: r2(iEnd) },
      add: { start: r2(add), sched: addSched, extra: addExtra, interest: r2(aInt), end: r2(aEnd) } });
    core = cEnd; isa = iEnd; add = aEnd; key = addMonths(key, 1);
  }
  return rows;
}

// ---------- recurring items -> transactions
const activeOn = (r, date) => r.from <= date && (!r.to || date <= r.to);
const hasTx = (d, rid, key) => d.transactions.some((t) => t.rid === rid && t.month === key);
export const maxSetupKey = (d) => `${Math.max(...dataYears(d), new Date().getFullYear())}-12`;

export function materialize(d, r, fromKey, toKey, amountFor) {
  let n = 0; const sd = startDay(d);
  const every = r.every || 1; const startKey = r.startKey || finMonthOf(r.from, sd);
  for (let key = fromKey; key <= toKey; key = addMonths(key, 1)) {
    const date = dateForKey(key, r.day, sd);
    if (!activeOn(r, date) || hasTx(d, r.id, key)) continue;
    if (monthsBetween(startKey, key) % every !== 0) continue;
    if (r.skip && r.skip.includes(+date.slice(5, 7))) continue; // months this bill does not go out (e.g. council tax)
    const amount = amountFor ? amountFor(r, key) : (r.variable ? null : r.amount);
    d.transactions.push({ id: uid(), date, month: key, payee: r.name, amount: amount ?? null, type: r.type, category: r.category, notes: '', variable: !!r.variable, rid: r.id });
    n++;
  }
  return n;
}
const upsertYear = (d, y) => { d.settings.years = [...new Set([...(d.settings.years || []), String(y)])].sort(); };

// Items to show on the "review repeating bills" screen for a new year.
export function reviewItems(d, year) {
  const yStart = `${year}-01-01`, yEnd = `${year}-12-31`; const out = [];
  const byName = {};
  for (const r of d.recurring) if (!r.variable) (byName[r.type + '|' + r.name] ||= []).push(r);
  for (const recs of Object.values(byName)) {
    recs.sort((a, b) => (a.from < b.from ? -1 : 1));
    const last = recs[recs.length - 1];
    const cur = recs.find((r) => activeOn(r, yStart)) || null;
    const item = { name: last.name, type: last.type, category: last.category, recId: (cur || last).id, amount: (cur || last).amount, day: last.day };
    if (!cur) {
      if (last.to && last.to < yStart) { item.status = 'ended'; item.endedOn = last.to; out.push(item); }
      continue;
    }
    item.status = 'active';
    if (cur.to && cur.to <= yEnd && !recs.some((r) => r.from > cur.to)) item.endsOn = cur.to;
    // look for the most recent rate change on record and suggest the same again
    for (let i = recs.length - 1; i > 0; i--) {
      const r = recs[i], prev = recs[i - 1];
      if (r.from.slice(0, 4) >= String(year - 3) && r.from < yStart && prev.amount > 0 && r.amount / prev.amount > 1 && r.amount / prev.amount <= 1.15) { // only modest rises, like council tax; contract steps are set by hand
        const ratio = r.amount / prev.amount;
        item.suggest = { amount: r2(cur.amount * ratio), date: `${year}${r.from.slice(4)}`, pct: Math.round((ratio - 1) * 1000) / 10, lastChange: r.from };
        break;
      }
    }
    out.push(item);
  }
  return out.sort((a, b) => (b.suggest ? 1 : 0) - (a.suggest ? 1 : 0) || a.name.localeCompare(b.name));
}

export function changeAmountFrom(d, recId, date, amount) {
  const r = d.recurring.find((x) => x.id === recId); if (!r) return;
  const prevDay = new Date(date + 'T00:00:00'); prevDay.setDate(prevDay.getDate() - 1);
  const pd = `${prevDay.getFullYear()}-${p2(prevDay.getMonth() + 1)}-${p2(prevDay.getDate())}`;
  const nr = { ...r, id: uid(), amount, from: date };
  r.to = pd; d.recurring.push(nr);
  for (const t of d.transactions) if (t.rid === r.id && t.date >= date) { t.rid = nr.id; if (!t.variable) t.amount = amount; }
  return nr;
}

// opts: { sourceYear, fixed, income, variable: 'blank'|'copy', changes: [{recId,date,amount}], revive: [recId] }
export function generateYear(d, year, opts = {}) {
  const sd = startDay(d);
  for (const id of opts.revive || []) { const r = d.recurring.find((x) => x.id === id); if (r) { const nr = { ...r, id: uid(), from: `${year}-01-01`, to: null }; d.recurring.push(nr); } }
  for (const c of opts.changes || []) if (c.amount != null && c.date) changeAmountFrom(d, c.recId, c.date, c.amount);
  let n = 0;
  const copyAmount = (r, key) => {
    const srcKey = keyOf(opts.sourceYear, +key.slice(5));
    const prev = d.transactions.find((t) => t.month === srcKey && (t.rid === r.id || (t.payee === r.name && t.type === r.type)));
    return prev ? prev.amount : null;
  };
  for (const r of d.recurring) {
    if (r.variable) {
      if (r.type === 'in' && !opts.income) continue;
      if (r.type === 'out' && !opts.variable) continue;
      const mode = r.type === 'in' ? 'copy' : opts.variable;
      n += materialize(d, r, keyOf(year, 1), keyOf(year, 12), mode === 'copy' ? copyAmount : () => null);
    } else {
      if (r.type === 'in' && !opts.income) continue;
      if (r.type === 'out' && !opts.fixed) continue;
      n += materialize(d, r, keyOf(year, 1), keyOf(year, 12));
    }
  }
  upsertYear(d, year);
  return n;
}

// one item that repeats. f: {name,type,category,day,amount,variable,every,startKey,stop:'never'|'date'|'count',lastKey,count}
export function addRepeating(d, f) {
  const sd = startDay(d); const every = f.every || 1;
  let to = null;
  if (f.stop === 'date' && f.lastKey) to = dateForKey(f.lastKey, f.day, sd);
  if (f.stop === 'count' && f.count > 0) to = dateForKey(addMonths(f.startKey, (f.count - 1) * every), f.day, sd);
  const r = { id: uid(), name: f.name, type: f.type, category: f.category, amount: f.amount || 0, day: f.day, from: dateForKey(f.startKey, f.day, sd), to, variable: !!f.variable, every, startKey: f.startKey, notes: '', skip: (f.skip || []).slice() };
  d.recurring.push(r);
  const end = to ? finMonthOf(to, sd) : maxSetupKey(d);
  const n = materialize(d, r, f.startKey, end);
  [...new Set(d.transactions.filter((t) => t.rid === r.id).map((t) => t.month.slice(0, 4)))].forEach((y) => upsertYear(d, y));
  return { rec: r, count: n };
}

export function setLastPayment(d, recId, lastKey) { // lastKey null = never stops
  const r = d.recurring.find((x) => x.id === recId); if (!r) return;
  const sd = startDay(d);
  r.to = lastKey ? dateForKey(lastKey, r.day, sd) : null;
  d.transactions = d.transactions.filter((t) => !(t.rid === recId && lastKey && t.month > lastKey));
  materialize(d, r, finMonthOf(r.from, sd), lastKey || maxSetupKey(d));
}

// scope: 'one' | 'future' | 'all'
export function deleteItem(d, t, scope) {
  const rid = t.rid;
  if (!rid || scope === 'one') { d.transactions = d.transactions.filter((x) => x.id !== t.id); return 1; }
  const before = d.transactions.length;
  if (scope === 'future') {
    d.transactions = d.transactions.filter((x) => !(x.rid === rid && x.month >= t.month));
    const r = d.recurring.find((x) => x.id === rid);
    if (r) { r.to = dateForKey(addMonths(t.month, -1), r.day, startDay(d)); if (r.to < r.from) d.recurring = d.recurring.filter((x) => x.id !== rid); }
  } else {
    d.transactions = d.transactions.filter((x) => x.rid !== rid);
    d.recurring = d.recurring.filter((x) => x.id !== rid);
  }
  return before - d.transactions.length;
}
export const countScope = (d, t, scope) => (!t.rid || scope === 'one' ? 1 : d.transactions.filter((x) => x.rid === t.rid && (scope === 'all' || x.month >= t.month)).length);

// scope for an amount edit: 'one' | 'future' | month key
export function setAmount(d, t, amount, scope) {
  if (scope === 'one' || !t.rid) { t.amount = amount; return; }
  const from = scope === 'future' ? t.month : scope;
  for (const x of d.transactions) if (x.rid === t.rid && x.month >= from) x.amount = amount;
}

// ---------- trips
export function tripTotals(trip, base = 'GBP') {
  const cur = {}; let conv = 0, convPaid = 0, allRated = true;
  for (const l of trip.lines) {
    const c = (cur[l.currency] ||= { total: 0, paid: 0 });
    c.total += l.amount || 0; c.paid += l.paid || 0;
    const rate = l.currency === base ? 1 : l.rate;
    if (rate) { conv += (l.amount || 0) * rate; convPaid += (l.paid || 0) * rate; } else allRated = false;
  }
  const left = Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, r2(v.total - v.paid)]));
  const anyLeft = Object.values(left).some((v) => v > 0.004);
  return { cur, left, anyLeft, allRated, convTotal: r2(conv), convPaid: r2(convPaid), convLeft: r2(conv - convPaid), lines: trip.lines.length };
}

// ---------- writing
export function ukTaxYear(iso = todayISO()) {
  const y = +iso.slice(0, 4), m = +iso.slice(5, 7), d = +iso.slice(8, 10);
  const start = m > 4 || (m === 4 && d >= 6) ? y : y - 1;
  return `${String(start).slice(2)}-${String(start + 1).slice(2)}`;
}
export function projectTotal(p) { return p.payType === 'word' ? r2((p.words || 0) * (p.rate || 0)) : p.total || 0; }
export const projectDue = (p) => r2(Math.max(0, projectTotal(p) - (p.received || 0)));
export function writingTotals(list) {
  const billed = r2(list.reduce((a, p) => a + projectTotal(p), 0)), received = r2(list.reduce((a, p) => a + (p.received || 0), 0));
  return { billed, received, owed: r2(list.reduce((a, p) => a + projectDue(p), 0)), gbp: r2(list.reduce((a, p) => a + (p.gbp || 0), 0)) };
}

// change which calendar months an item goes out in. Only this month onward is touched; the past never changes.
export function setSkip(d, recId, skip, fromKey) {
  const r = d.recurring.find((x) => x.id === recId); if (!r) return 0;
  r.skip = skip.slice();
  d.transactions = d.transactions.filter((t) => !(t.rid === recId && t.month >= fromKey && skip.includes(+t.date.slice(5, 7))));
  return materialize(d, r, fromKey, maxSetupKey(d));
}
