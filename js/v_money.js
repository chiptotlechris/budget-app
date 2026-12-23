// Dashboard, months, adding / editing / ending items, bills, savings.
import * as L from './logic.js';
import { save, getSync } from './store.js';
import { esc, D, base, money, forms, acts, lives, go, hooks, routes, nowKey, ui, curMonth, curYear, page, fab, card, chip, note, field, radio, seg, num, input, datalist, pos, sign, bars, fieldsOf, today, check } from './ui.js';

const findTx = (id) => D().transactions.find((t) => t.id === id);
const recOf = (t) => D().recurring.find((r) => r.id === t.rid);
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10 < 4 ? n % 10 : 0]);

const syncText = () => {
  const c = getSync(); if (!c.url) return 'Sheet sync not set up';
  if (!c.lastSync) return 'Not synced yet';
  const t = new Date(c.lastSync); const same = t.toDateString() === new Date().toDateString();
  return 'Last synced ' + (same ? 'today ' : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ') + t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};
// ---------------------------------------------------------------- Home (dashboard)
routes.home = ([y]) => {
  const d = D();
  if (!d.transactions.length && !d.trips.length && !d.writing.length) {
    return page({ title: 'Budget', nav: 'home', body: card(`<h2>Welcome</h2><p class="muted">Nothing here yet. If you have a backup file (or the sheet sync is set up) restore it first.</p><a class="btn dark" href="#/backup">Restore or sync</a><p class="muted sm">Or start fresh: open the Month tab and tap + to add your first items.</p>`) + `<div class="spacer"></div>`});
  }
  if (y) ui.year = +y;
  const year = curYear(), years = L.dataYears(d), s = L.yearSummary(d, year);
  const nk = nowKey(), now = L.monthTotals(d, nk, L.todayISO());
  const cats = L.categoryTotals(d, year);
  const chips = years.map((yr) => chip(yr, 'home/' + yr, yr === year)).join('') + chip('+ ' + (years[years.length - 1] + 1), 'newyear', false);
  const body = `<div class="chips">${chips}</div>
    <a class="card hero" href="#/month/${nk}"><small class="lab">MONTH SO FAR · ${L.monthLabel(nk).toUpperCase()}</small>
      <div class="three"><div><small>SPENT</small><div class="mid">${money(now.gone)}</div></div><div><small>TO SPEND</small><div class="mid">${money(now.left)}</div></div><div><small>TO SAVINGS</small><div class="mid">${money(now.net)}</div></div></div></a>
    <div class="tiles"><div class="tile"><small>Income</small><b>${money(s.in)}</b></div><div class="tile"><small>Expenses</small><b>${money(s.out)}</b></div>
      <div class="tile ${s.net >= 0 ? 'green' : 'redt'}"><small>Net change</small><b>${sign(s.net)}</b></div>
      <a class="tile green" href="#/savings"><small>Year-end savings</small><b>${s.savingsEnd == null ? 'n/a' : money(s.savingsEnd)}</b></a></div>
    ${card(`<small class="lab">MONTH BY MONTH · tap to open</small>${s.months.map((m) => `<a class="mrow" href="#/month/${m.key}"><b>${L.MONTHS[+m.key.slice(5) - 1]}</b><span class="muted io">${m.hasData ? `<i>In ${money(m.in)}</i><i>Out ${money(m.out)}</i>` : 'not set up'}</span><b class="${pos(m.net)}">${m.hasData ? sign(m.net) : ''}</b></a>`).join('')}`)}
    ${cats.length ? card(`<small class="lab">WHERE IT WENT IN ${year}</small>${bars(cats.slice(0, 8), cats[0][1])}`) : ''}
    <a class="card flatlink" href="#/bills">Upcoming bills ›</a>
    <a class="syncline" href="#/backup">${syncText()}</a>`;
  return page({ title: 'Dashboard', nav: 'home', body });
};

// ---------------------------------------------------------------- Month
routes.month = ([key]) => {
  const d = D(); key = key || curMonth(); ui.month = key;
  const t = L.monthTotals(d, key), all = L.monthTx(d, key);
  const list = all.filter((x) => ui.filter === 'all' || x.type === ui.filter);
  let lastDate = '';
  const rows = list.map((x) => {
    const dt = x.date !== lastDate ? L.dayLabel(x.date) : ''; lastDate = x.date;
    const amt = x.amount == null ? '<span class="tag y">enter amount</span>' : `<b class="${x.type === 'in' ? 'pos' : 'neg'}">${x.type === 'in' ? '+' : '-'}${money(x.amount)}</b>`;
    const tag = x.rid ? (x.variable ? '<span class="tag y">varies</span>' : '<span class="tag b">repeats</span>') : '';
    return `<a class="trow" href="#/entry/${x.id}"><span class="dt">${dt}</span><span>${esc(x.payee)} ${tag}<small>${esc(x.category)}</small></span>${amt}</a>`;
  }).join('');
  const body = `<div class="mhead"><a class="arrow" href="#/month/${L.addMonths(key, -1)}">‹</a><a class="mpick" href="#/picker/${key.slice(0, 4)}"><b>${L.monthLabel(key)} ▾</b><small>${L.rangeLabel(key, L.startDay(d))} · tap to change</small></a><a class="arrow" href="#/month/${L.addMonths(key, 1)}">›</a></div>
    <div class="tiles3"><div class="tile green"><small>In</small><b>${money(t.in)}</b></div><div class="tile redt"><small>Out</small><b>${money(t.out)}</b></div><div class="tile"><small>Net</small><b class="${pos(t.net)}">${sign(t.net)}</b></div></div>
    <div class="chips">${[['all', 'All'], ['in', 'In'], ['out', 'Out']].map(([v, l]) => `<button class="chip ${ui.filter === v ? 'on' : ''}" data-act="filter" data-v="${v}">${l}</button>`).join('')}</div>
    ${list.length ? card(`<div class="thead"><span>DATE</span><span>TITLE</span><span>AMOUNT</span></div>` + rows, 'list') : card(`<p class="muted">${all.length ? 'Nothing matches this filter.' : 'Nothing in this month yet.'}</p>${all.length ? '' : `<a class="btn" href="#/newyear">Set up a whole year</a>`}`)}`;
  return page({ title: 'Month', nav: 'month', body, fab: fab('add') });
};
acts.filter = (el) => { ui.filter = el.dataset.v; hooks.render(); };

routes.picker = ([year]) => {
  const d = D(); const y = +year || curYear(); ui.year = y;
  const years = L.dataYears(d), next = years[years.length - 1] + 1;
  const sum = L.yearSummary(d, y);
  const body = `<div class="chips">${[...years, next].map((yr) => chip(yr + (yr === next ? ' · new' : ''), 'picker/' + yr, yr === y)).join('')}</div>
    <div class="grid3">${sum.months.map((m) => `<a class="tile big ${m.key === curMonth() ? 'dark' : ''}" href="#/month/${m.key}"><b>${L.MONTHS[+m.key.slice(5) - 1]}</b><small>${L.rangeLabel(m.key, L.startDay(d))}</small>${m.hasData ? `<small class="${m.net >= 0 ? 'pos' : 'neg'}">${sign(m.net)}</small>` : '<small>empty</small>'}</a>`).join('')}</div>
    ${!years.includes(y) || !sum.months.some((m) => m.hasData) ? `<a class="card yellow" href="#/newyear/${y}"><b>${y} has no months yet</b><p class="muted sm">Copy a previous year and adjust the repeating bills.</p><b>Set up ${y} ›</b></a>` : `<a class="card flatlink" href="#/newyear">Set up ${next} ›</a>`}`;
  return page({ title: 'Choose month', back: 'month/' + curMonth(), body });
};

// ---------------------------------------------------------------- add one-off
const payeeSuggestions = () => {
  const d = D(); const seen = new Map();
  for (const t of d.transactions) seen.set(t.payee + '|' + t.type, t);
  return [...seen.values()];
};
routes.add = () => {
  const d = D(); const key = curMonth();
  const date = key === nowKey() ? today() : L.dateForKey(key, 1, L.startDay(d));
  const quick = d.recurring.filter((r) => r.variable && r.type === 'out').slice(0, 6);
  const body = `<div class="seg two"><span class="on">One-off</span><a href="#/addrep">Repeats</a></div>
    <form id="addone" data-form="addOne" class="stack">
      <div class="amtbox"><small>Amount</small><input name="amount" inputmode="decimal" placeholder="0.00" autocomplete="off" required autofocus></div>
      ${seg('type', [['out', 'Out'], ['in', 'In']], 'out')}
      ${field('Payee', input('payee', '', 'list="payees" required autocomplete="off"'))}
      <div class="chips">${quick.map((r) => `<button type="button" class="chip y" data-act="fill" data-v="${esc(r.name)}">${esc(r.name)}</button>`).join('')}</div>
      <div class="two">${field('Category', input('category', '', 'list="cats" required autocomplete="off"'))}${field('Date', input('date', date, 'type="date" required'))}</div>
      ${field('Notes', input('notes', '', 'placeholder="optional"'))}
      ${note('Lands in the financial month that contains the date (24th to 23rd). Anything that comes round every month: use Repeats.')}
    </form>${datalist('payees', payeeSuggestions().map((t) => t.payee))}${datalist('cats', d.transactions.map((t) => t.category))}`;
  return page({ title: 'New item', back: 'month/' + key, body, foot: '<button class="btn dark" form="addone">Save</button>' });
};
acts.fill = (el) => {
  const f = document.getElementById('addone'); if (!f) return;
  f.elements.payee.value = el.dataset.v;
  const last = [...D().transactions].reverse().find((t) => t.payee === el.dataset.v);
  if (last) { f.elements.category.value = last.category; f.elements.type.value = last.type; }
  f.elements.amount.focus();
};
forms.addOne = (fd) => {
  const f = fieldsOf(fd); const amount = L.parseAmount(f.amount); if (amount == null) return alert('Please enter an amount');
  const d = D(); const month = L.finMonthOf(f.date, L.startDay(d));
  d.transactions.push({ id: L.uid(), date: f.date, month, payee: f.payee.trim(), amount, type: f.type, category: f.category.trim(), notes: f.notes, variable: false, rid: null });
  L.dataYears(d); if (!d.settings.years.includes(month.slice(0, 4))) d.settings.years.push(month.slice(0, 4));
  save(); ui.month = month; go('month/' + month);
};

// ---------------------------------------------------------------- add repeating
routes.addrep = () => {
  const d = D(); const key = curMonth();
  const body = `<div class="seg two"><a href="#/add">One-off</a><span class="on">Repeats</span></div>
    <form id="addrep" data-form="addRep" data-live="addrep" class="stack">
      <div class="two wide">${field('Name', input('name', '', 'required autocomplete="off" placeholder="e.g. Nursery"'))}${seg('type', [['out', 'Out'], ['in', 'In']], 'out')}</div>
      ${field('Category', input('category', '', 'list="cats" required autocomplete="off"'))}
      <p class="lab">AMOUNT</p>${seg('mode', [['same', 'Same every time'], ['varies', 'Varies, I will type it']], 'same')}
      ${field('Amount (or estimate if it varies)', num('amount', '', 'placeholder="0.00"'))}
      <p class="lab">WHEN</p>${seg('every', [['1', 'Every month'], ['2', 'Every 2 months'], ['3', 'Quarterly'], ['12', 'Yearly']], '1')}
      <p class="lab">MONTHS IT GOES OUT <small>Tap a month to switch it off, e.g. council tax skips two</small></p><div class="mgrid">${L.MONTHS.map((m, i) => `<label class="opt"><input type="checkbox" name="months" value="${i + 1}" checked><span>${m}</span></label>`).join('')}</div>
      <div class="two">${field('Day of month', input('day', '1', 'type="number" min="1" max="31" required'))}${field('Starts', input('startKey', key, 'type="month" required'))}</div>
      <p class="lab">STOPS</p>${seg('stop', [['never', 'Never'], ['date', 'On a date'], ['count', 'After N']], 'never')}
      <div class="two">${field('Last payment month', input('lastKey', L.addMonths(key, 11), 'type="month"'))}${field('Number of payments', input('count', '12', 'type="number" min="1"'))}</div>
      <div class="note info" id="repsum"></div>
    </form>${datalist('cats', d.transactions.map((t) => t.category))}`;
  return { html: page({ title: 'New repeating item', back: 'add', body, foot: '<button class="btn dark" form="addrep">Add to the months</button>' }), after: () => lives.addrep(document.getElementById('addrep')) };
};
const skipOf = (fd) => { const on = fd.getAll('months').map(Number); return [1,2,3,4,5,6,7,8,9,10,11,12].filter((m) => !on.includes(m)); };
const repFromForm = (f, fd) => {
  const mode = f.mode === 'varies'; const amount = L.parseAmount(f.amount);
  return { name: (f.name || '').trim(), type: f.type, category: (f.category || '').trim(), day: +f.day || 1, amount: amount || 0, variable: mode, every: +f.every, startKey: f.startKey, stop: f.stop, lastKey: f.lastKey, count: +f.count, skip: skipOf(fd) };
};
lives.addrep = (form) => {
  if (!form) return;
  const fdo = new FormData(form); const f = repFromForm(fieldsOf(fdo), fdo);
  const el = document.getElementById('repsum'); if (!f.name || !f.startKey) { el.textContent = 'Fill in the details above and you will see a summary here.'; return; }
  const sd = L.startDay(D());
  const last = f.stop === 'date' ? f.lastKey : f.stop === 'count' && f.count > 0 ? L.addMonths(f.startKey, (f.count - 1) * f.every) : null;
  let n = null; if (last) { n = 0; for (let k = f.startKey; k <= last; k = L.addMonths(k, f.every)) { if (!f.skip.includes(+L.dateForKey(k, f.day, sd).slice(5, 7))) n++; } if (L.monthsBetween(f.startKey, last) < 0) { el.textContent = 'The last payment is before the start.'; return; } }
  const freq = { 1: 'every month', 2: 'every 2 months', 3: 'every 3 months', 12: 'every year' }[f.every];
  el.innerHTML = `<b>${esc(f.name)} · ${ordinal(f.day)} ${freq}</b><br>${f.skip.length ? `Not in ${f.skip.map((m) => L.MONTHS[m - 1]).join(', ')} (${12 - f.skip.length} months a year).<br>` : ''}${L.monthLabel(f.startKey)} to ${last ? L.monthLabel(last) : 'no end date (added through ' + L.monthLabel(L.maxSetupKey(D())) + ', and to each new year you set up)'}.` +
    (n && f.amount ? `<br>${n} payments, ${f.variable ? 'about ' : ''}${money(n * f.amount)}.` : n ? `<br>${n} payments.` : '') + (f.variable ? '<br>Left blank for you to fill in as each one arrives.' : '');
  void sd;
};
forms.addRep = (fd) => {
  const f = repFromForm(fieldsOf(fd), fd);
  if (!f.name || !f.category) return alert('Please add a name and category');
  if (!f.variable && !f.amount) return alert('Please enter the amount, or choose "Varies"');
  if (f.stop === 'date' && f.lastKey < f.startKey) return alert('The last payment is before the start');
  const res = L.addRepeating(D(), f); save(); ui.month = f.startKey;
  go('month/' + f.startKey); setTimeout(() => toast(`Added ${res.count} payments`), 50);
};
export function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}

// ---------------------------------------------------------------- edit one entry
routes.entry = ([id]) => {
  const t = findTx(id); if (!t) return page({ title: 'Not found', back: 'month/' + curMonth(), body: note('That item no longer exists.') });
  const r = recOf(t); const d = D();
  const scopes = r ? `${card(`<p class="lab">APPLY AN AMOUNT CHANGE TO</p><div class="radios">${radio('scope', 'one', '<b>Just this month</b>', true)}${radio('scope', 'future', 'This and every month after', false)}${radio('scope', 'from', 'From a month I choose', false)}</div>${field('From month', input('fromKey', t.month, 'type="month"'))}${note(r.variable ? 'Amounts vary, so each month is its own entry. Past and other months never change unless you choose to.' : 'This is a fixed bill. Changing it from a month keeps the old rate for earlier months.', 'warn')}`)}
    <a class="card flatlink" href="#/rep/${t.id}">Repeating settings: ${r.every > 1 ? `every ${r.every} months` : 'monthly'} on the ${ordinal(r.day)}, ${L.monthLabel(L.finMonthOf(r.from, L.startDay(d)))} to ${r.to ? L.monthLabel(L.finMonthOf(r.to, L.startDay(d))) : 'no end'} ›</a>` : '';
  const body = `<form id="entry" data-form="saveEntry" class="stack"><input type="hidden" name="id" value="${t.id}">
    <div class="amtbox ${t.type === 'in' ? 'g' : ''}"><small>${t.type === 'in' ? 'Money in' : 'Money out'}${t.amount == null ? ' · not entered yet' : ''}</small><input name="amount" inputmode="decimal" value="${t.amount == null ? '' : t.amount}" placeholder="0.00" autocomplete="off"></div>
    ${field('Payee', input('payee', t.payee, 'required'))}
    <div class="two">${field('Category', input('category', t.category, 'list="cats" required'))}${field('Date', input('date', t.date, 'type="date" required'))}</div>
    ${field('Notes', input('notes', t.notes || ''))}${scopes}</form>${datalist('cats', d.transactions.map((x) => x.category))}
    <a class="danger" href="#/delete/${t.id}">${r ? 'Delete or stop this item...' : 'Delete this item'}</a>`;
  return page({ title: t.payee, back: 'month/' + t.month, body, foot: '<button class="btn dark" form="entry">Save</button>' });
};
forms.saveEntry = (fd) => {
  const f = fieldsOf(fd); const d = D(); const t = findTx(f.id); if (!t) return;
  const amount = f.amount.trim() === '' ? null : L.parseAmount(f.amount);
  const r = recOf(t);
  t.payee = f.payee.trim(); t.category = f.category.trim(); t.notes = f.notes;
  if (f.date !== t.date) { t.date = f.date; t.month = L.finMonthOf(f.date, L.startDay(d)); }
  const scope = r ? f.scope || 'one' : 'one';
  if (scope === 'one' || amount == null) t.amount = amount;
  else if (r && !r.variable) L.changeAmountFrom(d, r.id, scope === 'future' ? t.date : L.dateForKey(f.fromKey, r.day, L.startDay(d)), amount);
  else L.setAmount(d, t, amount, scope === 'future' ? 'future' : f.fromKey);
  save(); go('month/' + t.month);
};

// ---------------------------------------------------------------- repeating settings
routes.rep = ([id]) => {
  const t = findTx(id), r = t && recOf(t); const d = D(); const sd = L.startDay(d);
  if (!r) return page({ title: 'Not repeating', back: 'entry/' + id, body: note('This item does not repeat.') });
  const count = d.transactions.filter((x) => x.rid === r.id).length;
  const lastKey = r.to ? L.finMonthOf(r.to, sd) : '';
  const body = `${card(`<small class="lab">REPEATING ITEM</small><div class="mid">${esc(r.name)}</div><p class="muted">${r.variable ? 'Amount varies, typical ' + money(r.amount) : money(r.amount) + ' each time'} · ${r.every > 1 ? `every ${r.every} months` : 'every month'} on the ${ordinal(r.day)} · ${L.monthLabel(L.finMonthOf(r.from, sd))} to ${r.to ? L.monthLabel(lastKey) : 'no end'} · ${count} payments${r.skip && r.skip.length ? ' · not in ' + r.skip.map((m) => L.MONTHS[m - 1]).join(', ') : ''}</p>`)}
    <form data-form="saveLast" class="card stack"><input type="hidden" name="id" value="${t.id}"><p class="lab">WHEN DOES IT STOP?</p>
      ${field('Last payment month', input('lastKey', lastKey, 'type="month"'))}${check('never', 'Never stops', 'Adds months up to the end of the last year you have set up', !r.to)}
      ${note('Moving the last payment adds or removes future months automatically. Past months are never touched.')}<button class="btn dark">Save stop date</button></form>
    <form data-form="saveMonths" class="card stack"><input type="hidden" name="id" value="${t.id}"><p class="lab">MONTHS IT GOES OUT <small>From ${L.monthLabel(t.month)} onwards. Past months never change.</small></p><div class="mgrid">${L.MONTHS.map((m, i) => `<label class="opt"><input type="checkbox" name="months" value="${i + 1}" ${(r.skip || []).includes(i + 1) ? '' : 'checked'}><span>${m}</span></label>`).join('')}</div><button class="btn">Save months</button></form>
    ${!r.variable ? `<form data-form="changeFrom" class="card stack"><input type="hidden" name="id" value="${t.id}"><p class="lab">RATE CHANGE</p><div class="two">${field('New amount', num('amount', '', 'required'))}${field('From month', input('fromKey', t.month, 'type="month" required'))}</div><p class="muted sm">The old rate is kept for earlier months.</p><button class="btn">Change rate</button></form>` : ''}
    <a class="danger" href="#/delete/${t.id}">Delete this item...</a>`;
  return page({ title: r.name, back: 'entry/' + t.id, body });
};
forms.saveMonths = (fd) => {
  const f = fieldsOf(fd); const t = findTx(f.id), r = t && recOf(t); if (!r) return;
  L.setSkip(D(), r.id, skipOf(fd), t.month); save(); go('rep/' + t.id);
};
forms.saveLast = (fd) => {
  const f = fieldsOf(fd); const t = findTx(f.id), r = t && recOf(t); if (!r) return;
  L.setLastPayment(D(), r.id, f.never ? null : f.lastKey || null); save(); go('rep/' + t.id);
};
forms.changeFrom = (fd) => {
  const f = fieldsOf(fd); const t = findTx(f.id), r = t && recOf(t); const a = L.parseAmount(f.amount); if (!r || a == null) return;
  L.changeAmountFrom(D(), r.id, L.dateForKey(f.fromKey, r.day, L.startDay(D())), a); save(); go('month/' + f.fromKey);
};

// ---------------------------------------------------------------- delete
routes.delete = ([id]) => {
  const t = findTx(id); if (!t) return page({ title: 'Delete', back: 'month/' + curMonth(), body: note('Already gone.') });
  const d = D(); const r = recOf(t);
  const all = r ? d.transactions.filter((x) => x.rid === r.id) : [];
  const fut = all.filter((x) => x.month >= t.month);
  const last = fut.length ? L.monthLabel(fut[fut.length - 1].month) : '';
  const opts = r ? `${radio('scope', 'one', `<b>Only ${L.monthLabel(t.month)}</b><small>Every other month stays</small>`, false)}${radio('scope', 'future', `<b>This and all later months</b><small>Removes ${L.monthLabel(t.month)} to ${last}, ${fut.length} payment${fut.length === 1 ? '' : 's'}. Earlier months are kept.</small>`, true)}${radio('scope', 'all', `<b>Everything, including past months</b><small class="neg">${all.length} payments. Also changes your history and savings totals.</small>`, false)}` : radio('scope', 'one', `<b>Delete this entry</b><small>${esc(t.payee)} on ${L.dateLabel(t.date)}</small>`, true);
  const body = `<form id="del" data-form="del" class="stack"><input type="hidden" name="id" value="${t.id}"><div class="radios big">${opts}</div></form>${r ? note('If it simply ends on a date (like nursery), it is usually easier to move its last payment month instead.') : ''}<a class="plain" href="#/entry/${t.id}">Cancel</a>`;
  return page({ title: 'Remove ' + t.payee, back: 'entry/' + t.id, body, foot: '<button class="btn red" form="del">Remove</button>' });
};
forms.del = (fd) => {
  const f = fieldsOf(fd); const t = findTx(f.id); if (!t) return; const key = t.month;
  const n = L.countScope(D(), t, f.scope);
  if (!confirm(`Remove ${n} item${n === 1 ? '' : 's'}?`)) return;
  L.deleteItem(D(), t, f.scope); save(); go('month/' + key); setTimeout(() => toast(`Removed ${n}`), 50);
};

// ---------------------------------------------------------------- bills
routes.bills = () => {
  const d = D(); const nk = nowKey(), nx = L.addMonths(nk, 1), t = today();
  const left = L.monthTx(d, nk).filter((x) => x.type === 'out' && x.date > t && x.amount);
  const next = L.monthTx(d, nx).filter((x) => x.type === 'out' && x.amount);
  const row = (x) => `<a class="row" href="#/entry/${x.id}"><span>${esc(x.payee)}<small>${L.dayLabel(x.date)}</small></span><b>${money(x.amount)}</b></a>`;
  const sum = (a) => money(a.reduce((s, x) => s + x.amount, 0));
  const body = `${card(`<p class="lab neg">STILL TO COME THIS MONTH · ${sum(left)}</p>${left.length ? left.map(row).join('') : '<p class="muted">Nothing left this month.</p>'}`)}
    ${card(`<p class="lab blue">NEXT MONTH, ${L.rangeLabel(nx, L.startDay(d)).toUpperCase()} · ${sum(next)}</p>${next.length ? next.map(row).join('') : '<p class="muted">Nothing set up for next month yet.</p>'}`)}
    ${note('Rates come from your repeating items, so a price change shows here from the day it starts.')}`;
  return page({ title: 'Upcoming bills', back: 'home', body, nav: 'home' });
};

// ---------------------------------------------------------------- savings
routes.savings = ([y]) => {
  const d = D(); if (y) ui.year = +y; const year = curYear(); L.potSettings(d);
  const ledger = L.savingsLedger(d); const by = Object.fromEntries(ledger.map((r) => [r.month, r]));
  const now = by[nowKey()] || ledger[ledger.length - 1];
  const months = Array.from({ length: 12 }, (_, i) => by[L.keyOf(year, i + 1)] || null);
  const yEnd = months.filter(Boolean).pop();
  const vals = months.filter(Boolean).map((r) => r.end), max = Math.max(...vals, 1);
  const chart = `<div class="chart">${months.map((r, i) => `<div class="cbar"><i style="height:${r ? Math.max(3, (r.end / max) * 120) : 0}px" class="${r && r.net < 0 ? 'neg' : ''}"></i><small>${L.MONTHS[i][0]}</small></div>`).join('')}</div>`;
  const line = (a, b, cls = '') => `<div class="pl"><span>${a}</span><span class="${cls}">${b}</span></div>`;
  const inp = (attr, v, lab) => `<div class="pl"><span>${lab}</span><input class="wd" ${attr} inputmode="decimal" placeholder="0" value="${v || ''}"></div>`;
  const rows = months.map((r, i) => {
    if (!r) return '';
    const open = ui.open.has(r.month);
    const detail = open ? `<div class="pdet">
      <p class="pt c">CORE · ${money(r.core.end)}</p>${line('Net from budget', sign(r.core.net))}${line('Moved to ISA / Additional', r.core.moved ? '-' + money(r.core.moved) : money(0))}${line('Interest', '+' + money(r.core.interest))}${line('Interest earned on ISA', '+' + money(r.core.isaInterest))}
      <p class="pt i">ISA · ${money(r.isa.end)}</p>${inp(`data-isa="${r.month}"`, r.isa.move, 'Paid in (minus = taken out)')}${line('Interest (paid into Core)', money(r.isa.interest))}
      <p class="pt a">ADDITIONAL · ${money(r.add.end)}</p>${line('Scheduled payment', money(r.add.sched))}${inp(`data-addx="${r.month}"`, r.add.extra, 'Extra this month')}${line('Interest', '+' + money(r.add.interest))}</div>` : '';
    return `<div class="srow2 ${open ? 'open' : ''}"><button class="shead" data-act="sopen" data-k="${r.month}"><b>${L.MONTHS[i]}</b><span>${money(r.end)}</span><span class="${pos(r.net)}">${sign(r.net)}</span><i>${open ? '▾' : '▸'}</i></button>${detail}</div>`;
  }).join('');
  const body = `<div class="chips">${L.dataYears(d).map((yr) => chip(yr, 'savings/' + yr, yr === year)).join('')}</div>
    <section class="card hero"><small class="lab">CURRENT SAVINGS ${now ? '· ' + L.monthLabel(now.month).toUpperCase() : ''}</small><div class="big">${money(now ? now.end : 0)}</div>
      ${now ? `<div class="three pots"><div><small>CORE</small><b>${money(now.core.end)}</b></div><div><small>ISA</small><b>${money(now.isa.end)}</b></div><div><small>ADDITIONAL</small><b>${money(now.add.end)}</b></div></div>` : ''}
      <div class="yend"><small>YEAR END ${year}${yEnd && yEnd.month !== L.keyOf(year, 12) ? ' (to ' + L.monthLabel(yEnd.month) + ')' : ''}</small><b>${yEnd ? money(yEnd.end) : 'n/a'}</b></div>${chart}</section>
    <p class="lab">${year} · TAP A MONTH TO OPEN</p><div class="stack">${rows}</div>
    <a class="card flatlink" href="#/pots">Pots, interest rates and payment schedule ›</a>`;
  return page({ title: 'Savings', nav: 'savings', body });
};
acts.sopen = (el) => { const k = el.dataset.k; ui.open.has(k) ? ui.open.delete(k) : ui.open.add(k); hooks.render(); };

// ---------------------------------------------------------------- pots: opening balances, rates, payment schedule
routes.pots = ([editId]) => {
  const d = D();
  const ed = (D().settings.schedule || []).find((x) => x.id === editId); const p = L.potSettings(d), st = d.settings;
  const coreOpen = (st.openingBalance || 0) - p.isa.opening - p.add.opening;
  const sched = st.schedule.slice().sort((a, b) => (a.startKey < b.startKey ? -1 : 1)).map((x) => `<div class="row"><span>${money(x.amount)} ${x.every === 'w' ? 'every ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][x.weekday ?? 5] : x.every === 1 ? 'monthly' : x.every === 3 ? 'quarterly' : x.every === 12 ? 'yearly' : 'every ' + x.every + ' months'}<small>${L.monthLabel(x.startKey)} to ${x.stopKey ? L.monthLabel(x.stopKey) : 'no end'}</small></span><span class="acts2"><a class="chip" href="#/pots/${x.id}">Edit</a><button class="chip" data-act="delsched" data-id="${x.id}">Remove</button></span></div>`).join('');
  const names = { core: 'Core', isa: 'ISA', add: 'Additional' };
  const rateRows = Object.keys(names).flatMap((k) => ((st.rates || {})[k] || []).map((x) => ({ k, ...x }))).sort((a, b) => (a.from < b.from ? -1 : 1)).map((x) => `<div class="row"><span>${names[x.k]}: ${(x.rate * 100).toFixed(2)}%<small>from ${L.monthLabel(x.from)}</small></span><button class="chip" data-act="delrate" data-k="${x.k}" data-from="${x.from}">Remove</button></div>`).join('');
  const body = `${card(`<small class="lab">CORE</small><p class="muted sm">Gets the month's net from the budget automatically. Its opening balance is the total, less the other two pots.</p><div class="two"><div class="field"><span>Opening balance</span><b>${money(coreOpen)}</b></div><div class="field"><span>Interest now</span><b>${(L.rateAt(d, 'core', nowKey()) * 100).toFixed(2)}%</b></div></div>`)}
    <form data-form="savePots" class="card stack"><small class="lab">OPENING BALANCES AND STARTING RATES</small>
      <p class="muted sm">Total at the start (${L.monthLabel(st.openingMonth)}): ${money(st.openingBalance)}. The starting rate applies from the first month. To change a rate later without touching history, use Rate changes below.</p>
      <p class="pt i">ISA · balance changes only when you type it. Its interest is paid into Core.</p><div class="two">${field('Opening balance', num('isaOpen', p.isa.opening || ''))}${field('Starting interest %', num('isaRate', ((p.isa.rate || 0) * 100).toFixed(2)))}</div>
      <p class="pt a">ADDITIONAL · payment schedule</p><div class="two">${field('Opening balance', num('addOpen', p.add.opening || ''))}${field('Starting interest %', num('addRate', ((p.add.rate || 0) * 100).toFixed(2)))}</div>
      <button class="btn dark">Save</button></form>
    ${card(`<small class="lab">ADDITIONAL: SCHEDULED PAYMENTS</small>${sched || '<p class="muted sm">No payments scheduled yet.</p>'}`)}
    <form data-form="addSched" id="schedform" class="card stack"><input type="hidden" name="id" value="${ed ? ed.id : ''}"><small class="lab">${ed ? 'EDIT SCHEDULED PAYMENT' : 'ADD A SCHEDULED PAYMENT'}</small>
      <div class="two">${field('Amount', num('amount', ed ? ed.amount : '', 'required'))}${field('Starts', input('startKey', ed ? ed.startKey : nowKey(), 'type="month" required'))}</div>
      <p class="lab">HOW OFTEN</p>${seg('every', [['w', 'Weekly'], ['1', 'Monthly'], ['3', 'Quarterly'], ['12', 'Yearly']], ed ? String(ed.every) : 'w')}
      <div class="field"><span>Weekly: which day does it go in?</span><select name="weekday">${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((n, i) => `<option value="${i}" ${i === (ed && ed.weekday != null ? ed.weekday : 5) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      ${field('Last payment month (leave empty for no end)', input('stopKey', ed ? ed.stopKey || '' : '', 'type="month"'))}
      <button class="btn dark">${ed ? 'Save changes' : 'Add payment'}</button>${ed ? '<a class="plain" href="#/pots">Cancel</a>' : ''}</form>
    ${card(`<small class="lab">RATE CHANGES · history is never rewritten</small>${rateRows || '<p class="muted sm">No changes recorded. Each pot uses its starting rate throughout.</p>'}`)}
    <form data-form="addRate" class="card stack"><small class="lab">ADD A RATE CHANGE</small>
      <p class="lab">WHICH POT</p>${seg('pot', [['core', 'Core'], ['isa', 'ISA'], ['add', 'Additional']], 'core')}
      <div class="two">${field('New rate % a year', num('rate', '', 'required'))}${field('Applies from', input('from', nowKey(), 'type="month" required'))}</div>
      <p class="muted sm">Months before this keep their old rate. Months from here on use the new one.</p><button class="btn dark">Add rate change</button></form>
    ${note('Money moved into ISA or Additional comes out of Core, so the total is never counted twice. A minus amount moves it back to Core.')}`;
  return page({ title: 'Pots', back: 'savings', body });
};
forms.savePots = (fd) => {
  const f = fieldsOf(fd); const p = L.potSettings(D());
  p.isa.opening = L.parseAmount(f.isaOpen) || 0; p.isa.rate = (L.parseAmount(f.isaRate) || 0) / 100;
  p.add.opening = L.parseAmount(f.addOpen) || 0; p.add.rate = (L.parseAmount(f.addRate) || 0) / 100;
  save(); hooks.render(); toast('Saved');
};
forms.addSched = (fd) => {
  const f = fieldsOf(fd); const a = L.parseAmount(f.amount); if (!a || !f.startKey) return alert('Please enter an amount and a start month');
  if (f.stopKey && f.stopKey < f.startKey) return alert('The last payment is before the start');
  L.potSettings(D()); const item = { id: f.id || 's' + Math.random().toString(36).slice(2, 8), amount: a, startKey: f.startKey, every: f.every === 'w' ? 'w' : +f.every || 1, weekday: +f.weekday, stopKey: f.stopKey || null };
  const sch = D().settings.schedule; const i = sch.findIndex((x) => x.id === item.id); if (i >= 0) sch[i] = item; else sch.push(item);
  save(); if (f.id) { go('pots'); toast('Payment updated'); } else hooks.render();
};
forms.addRate = (fd) => {
  const f = fieldsOf(fd); const r = L.parseAmount(f.rate); if (r == null || !f.from) return alert('Please enter a rate and a month');
  const st = D().settings; (st.rates ||= {})[f.pot] ||= []; st.rates[f.pot] = st.rates[f.pot].filter((x) => x.from !== f.from).concat([{ from: f.from, rate: r / 100 }]);
  save(); hooks.render(); toast('Rate change added');
};
acts.delrate = (el) => { if (!confirm('Remove this rate change? Later months would go back to the previous rate.')) return; const st = D().settings; st.rates[el.dataset.k] = st.rates[el.dataset.k].filter((x) => x.from !== el.dataset.from); save(); hooks.render(); };
acts.delsched = (el) => { if (!confirm('Remove this scheduled payment?')) return; const st = D().settings; st.schedule = st.schedule.filter((x) => x.id !== el.dataset.id); save(); hooks.render(); };
