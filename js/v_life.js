// Holidays (with line items in any currency), freelance writing, backup / restore / sync / settings.
import * as L from './logic.js';
import { state, save, replaceData, validBackup, hasPrev, restorePrev, getSync, setSync } from './store.js';
import { syncNow } from './sync.js';
import { esc, D, base, money, forms, acts, lives, go, hooks, routes, ui, page, fab, card, chip, note, field, radio, seg, num, input, datalist, check, fieldsOf, today, allCurrencies, CURRENCIES } from './ui.js';
import { toast } from './v_money.js';

const findTrip = (id) => D().trips.find((t) => t.id === id);
const curList = (c) => Object.entries(c).map(([k, v]) => `${money(v, k)}`).join(' + ') || '0';

// ---------------------------------------------------------------- trips
routes.trips = () => {
  const d = D(); const t0 = today();
  const sorted = [...d.trips].sort((a, b) => ((a.from || `${a.year}-01-01`) < (b.from || `${b.year}-01-01`) ? -1 : 1));
  const upcoming = sorted.filter((t) => (t.to || t.from || `${t.year}-12-31`) >= t0), past = sorted.filter((t) => !upcoming.includes(t)).reverse();
  const tc = (t) => {
    const x = L.tripTotals(t, base()); const left = Object.fromEntries(Object.entries(x.left).filter(([, v]) => v > 0.004));
    const dates = t.from ? `${L.dayLabel(t.from)}${t.to ? ' to ' + L.dateLabel(t.to) : ''}` : t.year;
    return `<a class="card trip" href="#/trip/${t.id}"><div class="split"><b>${esc(t.name)}</b>${x.anyLeft ? `<span class="tag r">${curList(left)} left</span>` : '<span class="tag g">Paid</span>'}</div><p class="muted sm">${dates} · ${x.lines} line item${x.lines === 1 ? '' : 's'} · ${curList(Object.fromEntries(Object.entries(x.cur).map(([k, v]) => [k, v.total])))}</p></a>`;
  };
  const body = `${upcoming.length ? `<p class="lab">COMING UP</p>${upcoming.map(tc).join('')}` : ''}${past.length ? `<p class="lab">PAST</p>${past.map(tc).join('')}` : ''}${!d.trips.length ? note('No trips yet. Tap + Trip to add one.') : ''}`;
  return page({ title: 'Holidays', nav: 'trips', body, fab: fab('tripedit/new', '+ Trip') });
};

routes.trip = ([id]) => {
  const t = findTrip(id); if (!t) return page({ title: 'Trip', back: 'trips', body: note('Trip not found.') });
  const x = L.tripTotals(t, base());
  const tiles = Object.entries(x.cur).map(([c, v]) => `<div class="tile"><small>${c}</small><b>${money(v.total, c)}</b><small>paid ${money(v.paid, c)}</small>${v.total - v.paid > 0.004 ? `<small class="neg">left ${money(v.total - v.paid, c)}</small>` : '<small class="pos">all paid</small>'}</div>`).join('');
  const conv = x.allRated ? `<p class="muted sm">About ${money(x.convTotal)} in ${base()} in all (${money(x.convLeft)} still to pay), using the exchange rates on each line.</p>` : (t.lines.some((l) => l.currency !== base()) ? '<p class="muted sm">Add an exchange rate to each foreign line to also see one total in ' + base() + '.</p>' : '');
  const body = `<p class="muted">${t.from ? L.dateLabel(t.from) + (t.to ? ' to ' + L.dateLabel(t.to) : '') : t.year} · <a href="#/tripedit/${t.id}">edit trip</a></p><div class="tiles">${tiles || ''}</div>${conv}
    <p class="lab">LINE ITEMS · tap to edit</p>${card(t.lines.map((l) => `<a class="row" href="#/line/${t.id}/${l.id}"><span>${esc(l.activity)}<small class="${l.paid >= l.amount ? 'pos' : l.paid > 0 ? 'y' : 'neg'}">${l.organised ? 'Organised' : 'Not organised'} · ${l.paid >= l.amount ? 'paid' : l.paid > 0 ? 'part paid, ' + money(l.amount - l.paid, l.currency) + ' left' : 'unpaid'}</small></span><b>${money(l.amount, l.currency)}</b></a>`).join('') || '<p class="muted">No line items yet.</p>')}
    <a class="addline" href="#/line/${t.id}/new">+ Add line item</a>`;
  return page({ title: t.name, back: 'trips', body, nav: 'trips' });
};

routes.tripedit = ([id]) => {
  const t = id === 'new' ? { id: 'new', name: '', year: new Date().getFullYear(), from: '', to: '' } : findTrip(id);
  const body = `<form id="te" data-form="saveTrip" class="stack"><input type="hidden" name="id" value="${t.id}">${field('Trip name', input('name', t.name, 'required placeholder="e.g. Japan"'))}
    <div class="two">${field('From', input('from', t.from || '', 'type="date"'))}${field('To', input('to', t.to || '', 'type="date"'))}</div></form>
    ${t.id !== 'new' ? '<button class="danger" data-act="delTrip" data-id="' + t.id + '">Delete this trip and its line items</button>' : ''}`;
  return page({ title: id === 'new' ? 'New trip' : 'Edit trip', back: id === 'new' ? 'trips' : 'trip/' + id, body, foot: '<button class="btn dark" form="te">Save</button>' });
};
forms.saveTrip = (fd) => {
  const f = fieldsOf(fd); const d = D(); let t = findTrip(f.id);
  if (!t) { t = { id: L.uid(), lines: [] }; d.trips.push(t); }
  t.name = f.name.trim(); t.from = f.from || null; t.to = f.to || null; t.year = +(f.from || today()).slice(0, 4);
  save(); go('trip/' + t.id);
};
acts.delTrip = (el) => { if (!confirm('Delete this trip and all its line items?')) return; const d = D(); d.trips = d.trips.filter((t) => t.id !== el.dataset.id); save(); go('trips'); };

routes.line = ([tid, lid]) => {
  const t = findTrip(tid); if (!t) return page({ title: 'Line', back: 'trips', body: note('Trip not found.') });
  const l = lid === 'new' ? { id: 'new', activity: '', amount: '', currency: t.lines.slice(-1)[0]?.currency || base(), paid: 0, organised: false, rate: '', notes: '' } : t.lines.find((x) => x.id === lid);
  const body = `<form id="ln" data-form="saveLine" data-live="line" class="stack"><input type="hidden" name="tid" value="${t.id}"><input type="hidden" name="lid" value="${l.id}">
    ${field('Activity', input('activity', l.activity, 'required placeholder="Flights, hotel, parking..." list="acts"'))}
    <div class="two">${field('Amount', num('amount', l.amount, 'required'))}${field('Currency (any code)', input('currency', l.currency, 'list="curs" maxlength="3" required style="text-transform:uppercase"'))}</div>
    <div class="two">${field('Paid so far', num('paid', l.paid || 0))}<div class="tile redt" id="leftbox"><small>Left to pay</small><b>-</b></div></div>
    ${check('organised', 'Organised', 'Booked or sorted', l.organised)}
    ${field(`Exchange rate to ${base()} (optional)`, num('rate', l.rate || '', 'placeholder="e.g. 0.85"'))}<p class="muted sm" id="ratehelp"></p>
    ${field('Link or notes', input('notes', l.notes || '', 'placeholder="booking page, confirmation number"'))}</form>
    ${lid !== 'new' ? `<button class="btn green" data-act="payLine" data-t="${t.id}" data-l="${l.id}">Mark paid in full</button><button class="danger" data-act="delLine" data-t="${t.id}" data-l="${l.id}">Delete this line item</button>` : ''}
    ${datalist('curs', allCurrencies())}${datalist('acts', t.lines.map((x) => x.activity).concat(['Flights', 'Hotel', 'House', 'Parking', 'Car Hire', 'Train', 'Spending Money']))}`;
  return { html: page({ title: lid === 'new' ? 'Add line item' : 'Edit line item', back: 'trip/' + t.id, body, foot: '<button class="btn dark" form="ln">Save</button>' }), after: () => lives.line(document.getElementById('ln')) };
};
lives.line = (form) => {
  if (!form) return; const a = L.parseAmount(form.amount.value) || 0, p = L.parseAmount(form.paid.value) || 0, c = form.currency.value.toUpperCase();
  document.getElementById('leftbox').innerHTML = `<small>Left to pay</small><b>${money(Math.max(0, a - p), c.length === 3 ? c : base())}</b>`;
  document.getElementById('ratehelp').textContent = c && c !== base() ? `1 ${c} = ? ${base()}` : '';
};
forms.saveLine = (fd) => {
  const f = fieldsOf(fd); const t = findTrip(f.tid); if (!t) return;
  let l = t.lines.find((x) => x.id === f.lid); if (!l) { l = { id: L.uid() }; t.lines.push(l); }
  Object.assign(l, { activity: f.activity.trim(), amount: L.parseAmount(f.amount) || 0, currency: f.currency.trim().toUpperCase() || base(), paid: L.parseAmount(f.paid) || 0, organised: !!f.organised, rate: L.parseAmount(f.rate), notes: f.notes });
  save(); go('trip/' + t.id);
};
acts.payLine = (el) => { const l = findTrip(el.dataset.t)?.lines.find((x) => x.id === el.dataset.l); if (l) { l.paid = l.amount; save(); go('trip/' + el.dataset.t); } };
acts.delLine = (el) => { if (!confirm('Delete this line item?')) return; const t = findTrip(el.dataset.t); t.lines = t.lines.filter((x) => x.id !== el.dataset.l); save(); go('trip/' + t.id); };

// ---------------------------------------------------------------- writing
const projStatus = (p) => (L.projectDue(p) <= 0.004 && L.projectTotal(p) > 0 ? 'paid' : 'unpaid');
function writingList() {
  const d = D(); const q = ui.q.toLowerCase();
  const ty = ui.wtax || L.ukTaxYear();
  const base_ = d.writing.filter((p) => ty === 'all' || p.taxYear === ty);
  const list = base_.filter((p) => (ui.wstat === 'all' || projStatus(p) === ui.wstat) && (!q || (p.name + ' ' + p.publisher).toLowerCase().includes(q)));
  list.sort((a, b) => (projStatus(a) === projStatus(b) ? 0 : projStatus(a) === 'unpaid' ? -1 : 1));
  return list.map((p) => {
    const s = projStatus(p), detail = p.payType === 'word' ? `${(p.words || 0).toLocaleString('en-GB')} words at $${p.rate}` : 'flat fee';
    const tag = s === 'unpaid' ? `<span class="neg">${p.received ? 'OWED $' + L.projectDue(p).toLocaleString('en-GB') : 'UNPAID'}</span>` : `<span class="pos">PAID${p.gbp ? ' · ' + money(p.gbp, 'GBP') : ''}</span>`;
    return `<a class="row ${s === 'paid' && !p.gbp ? 'warnrow' : ''}" href="#/project/${p.id}"><span>${esc(p.name)}<small>${esc(p.publisher)} · ${detail}${p.dueDate ? ' · due ' + esc(p.dueDate) : ''}</small></span><span class="r"><b>$${L.projectTotal(p).toLocaleString('en-GB')}</b><small class="tag2">${tag}${s === 'paid' && !p.gbp ? ' · needs £' : ''}</small></span></a>`;
  }).join('') || '<p class="muted">No projects match.</p>';
}
routes.writing = () => {
  const d = D(); const ty = ui.wtax || L.ukTaxYear();
  const years = [...new Set(d.writing.map((p) => p.taxYear).filter(Boolean))].sort().reverse();
  const tot = L.writingTotals(d.writing.filter((p) => ty === 'all' || p.taxYear === ty));
  const body = `<div class="chips">${[...new Set([L.ukTaxYear(), ...years])].sort().reverse().map((y) => `<button class="chip ${ty === y ? 'on' : ''}" data-act="wtax" data-v="${y}">${y}</button>`).join('')}<button class="chip ${ty === 'all' ? 'on' : ''}" data-act="wtax" data-v="all">All</button></div>
    <input class="search" id="wq" placeholder="Search projects or publishers" value="${esc(ui.q)}">
    <div class="chips">${[['all', 'All'], ['unpaid', 'Unpaid'], ['paid', 'Paid']].map(([v, t]) => `<button class="chip ${ui.wstat === v ? 'on' : ''}" data-act="wstat" data-v="${v}">${t}</button>`).join('')}</div>
    <div class="tiles3"><div class="tile"><small>Billed</small><b>$${tot.billed.toLocaleString('en-GB')}</b></div><div class="tile green"><small>Received</small><b>$${tot.received.toLocaleString('en-GB')}</b></div><div class="tile redt"><small>Owed</small><b>$${tot.owed.toLocaleString('en-GB')}</b></div></div>
    <div class="card list" id="wlist">${writingList()}</div>`;
  return page({ title: 'Freelance writing', nav: 'writing', body, fab: fab('project/new', '+ Project') });
};
acts.wtax = (el) => { ui.wtax = el.dataset.v; hooks.render(); };
acts.wstat = (el) => { ui.wstat = el.dataset.v; hooks.render(); };
lives.search = (el) => { ui.q = el.value; const l = document.getElementById('wlist'); if (l) l.innerHTML = writingList(); };

routes.project = ([id]) => {
  const d = D();
  const p = id === 'new' ? { id: 'new', name: '', publisher: '', payType: 'word', words: '', rate: 0.055, total: '', received: 0, receivedDate: '', gbp: '', dueDate: '', taxYear: L.ukTaxYear(), notes: '' } : d.writing.find((x) => x.id === id);
  if (!p) return page({ title: 'Project', back: 'writing', body: note('Project not found.') });
  const pubs = [...new Set(d.writing.map((x) => x.publisher).filter(Boolean))];
  const rates = [...new Set(d.writing.filter((x) => x.rate).map((x) => x.rate))].sort((a, b) => b - a).slice(0, 4);
  const s = id === 'new' ? '' : projStatus(p);
  const body = `<form id="pj" data-form="saveProject" data-live="project" class="stack"><input type="hidden" name="id" value="${p.id}">
    ${field('Project name', input('name', p.name, 'required placeholder="e.g. Hunter: Night Shift"'))}
    ${field('Publisher', input('publisher', p.publisher, 'list="pubs" required'))}<div class="chips">${pubs.map((x) => `<button type="button" class="chip" data-act="setv" data-n="publisher" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    ${seg('payType', [['word', 'Per word'], ['flat', 'Flat fee']], p.payType)}
    <div class="two word">${field('Wordcount', num('words', p.words))}${field('Rate per word ($)', num('rate', p.rate))}</div>
    <div class="chips word">${rates.map((r) => `<button type="button" class="chip y" data-act="setv" data-n="rate" data-v="${r}">$${r}</button>`).join('')}</div>
    <div class="flat">${field('Flat fee ($)', num('total', p.payType === 'flat' ? p.total : ''))}</div>
    <div class="note info" id="ptotal"></div>
    <p class="lab">PAYMENT ${s === 'paid' ? '<span class="pos">· PAID</span>' : ''}</p>
    <div class="two">${field('Received ($)', num('received', p.received || ''))}${field('Date received', input('receivedDate', p.receivedDate || '', 'type="date"'))}</div>
    <div class="two">${field('Actual received in £', num('gbp', p.gbp ?? ''))}${field('Due date', input('dueDate', p.dueDate || '', 'placeholder="e.g. June 26"'))}</div>
    ${field('Tax year', input('taxYear', p.taxYear, 'placeholder="26-27"'))}${field('Notes', input('notes', p.notes || ''))}</form>
    ${id !== 'new' ? `<button class="btn green" data-act="payProject" data-id="${p.id}">Mark as paid in full</button><button class="danger" data-act="delProject" data-id="${p.id}">Delete project</button>` : ''}${datalist('pubs', pubs)}`;
  return { html: page({ title: id === 'new' ? 'New project' : 'Edit project', back: 'writing', body, foot: '<button class="btn dark" form="pj">Save</button>' }), after: () => lives.project(document.getElementById('pj')) };
};
lives.project = (form) => {
  if (!form) return; const flat = form.payType.value === 'flat';
  form.querySelectorAll('.word').forEach((e) => { e.hidden = flat; }); form.querySelectorAll('.flat').forEach((e) => { e.hidden = !flat; });
  const total = flat ? L.parseAmount(form.total.value) || 0 : L.r2((L.parseAmount(form.words.value) || 0) * (L.parseAmount(form.rate.value) || 0));
  const rec = L.parseAmount(form.received.value) || 0;
  document.getElementById('ptotal').innerHTML = `<b>Total $${total.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</b> (worked out for you) · ${rec >= total && total > 0 ? 'paid in full' : `$${Math.max(0, total - rec).toLocaleString('en-GB', { minimumFractionDigits: 2 })} still owed`}`;
};
acts.setv = (el) => { const f = el.closest('form'); f.elements[el.dataset.n].value = el.dataset.v; lives.project(f); };
forms.saveProject = (fd) => {
  const f = fieldsOf(fd); const d = D(); let p = d.writing.find((x) => x.id === f.id);
  if (!p) { p = { id: L.uid() }; d.writing.push(p); }
  const flat = f.payType === 'flat';
  Object.assign(p, { name: f.name.trim(), publisher: f.publisher.trim(), payType: f.payType, words: flat ? 0 : L.parseAmount(f.words) || 0, rate: flat ? 0 : L.parseAmount(f.rate) || 0, total: flat ? L.parseAmount(f.total) || 0 : L.r2((L.parseAmount(f.words) || 0) * (L.parseAmount(f.rate) || 0)), received: L.parseAmount(f.received) || 0, receivedDate: f.receivedDate, gbp: L.parseAmount(f.gbp), dueDate: f.dueDate, taxYear: f.taxYear.trim(), notes: f.notes });
  save(); go('writing');
};
acts.payProject = (el) => { const p = D().writing.find((x) => x.id === el.dataset.id); if (!p) return; p.received = L.projectTotal(p); p.receivedDate ||= today(); save(); go('project/' + p.id); toast('Marked paid. Add the £ amount when it lands.'); };
acts.delProject = (el) => { if (!confirm('Delete this project?')) return; const d = D(); d.writing = d.writing.filter((x) => x.id !== el.dataset.id); save(); go('writing'); };

// ---------------------------------------------------------------- backup, restore, sync, settings
const stamp = () => new Date().toISOString().slice(0, 10);
routes.backup = () => {
  const d = D(); const sc = getSync();
  const body = `${card(`<h2>Export everything</h2><p class="muted sm">One file with every year, repeating item, trip and writing project. Keep a copy somewhere safe (Drive, email to yourself).</p><button class="btn dark" data-act="export">Save backup file</button><p class="muted sm">${d.transactions.length} entries · ${d.recurring.length} repeating items · ${d.trips.length} trips · ${d.writing.length} projects</p>`)}
    ${card(`<h2>New phone? Restore</h2><p class="muted sm">Install the app, choose a backup file and everything comes back as it was. A copy of the current data is kept first so you can undo once.</p><label class="btn">Choose backup file<input type="file" accept=".json,application/json" data-restore hidden></label>${hasPrev() ? '<button class="btn" data-act="undoRestore">Undo the last restore</button>' : ''}`)}
    <form data-form="saveSync" class="card stack"><h2>Google Sheet sync</h2><p class="muted sm">${sc.lastSync ? 'Last synced ' + new Date(sc.lastSync).toLocaleString('en-GB') : 'Not set up yet. See SETUP.md for the five minute steps.'}</p>
      ${field('Web app address', input('url', sc.url || '', 'placeholder="https://script.google.com/macros/s/.../exec" inputmode="url" autocomplete="off"'))}
      ${field('Secret word', input('token', sc.token || '', 'type="password" autocomplete="new-password"'))}${check('auto', 'Sync automatically', 'A few seconds after changes, when online', sc.auto !== false)}
      <button class="btn">Save sync settings</button><button type="button" class="btn dark" data-act="syncNow">Sync now</button><p class="muted sm" id="syncmsg"></p></form>
    <form data-form="saveSettings" class="card stack"><h2>Settings</h2><div class="two">${field('Main currency', input('baseCurrency', d.settings.baseCurrency, 'list="curs" maxlength="3" required style="text-transform:uppercase"'))}${field('Savings interest % a year', num('interest', ((d.settings.interestRate || 0) * 100).toFixed(2)))}</div>
      <div class="two">${field('Savings start month', input('openingMonth', d.settings.openingMonth, 'type="month" required'))}${field('Balance at the start of it', num('openingBalance', d.settings.openingBalance || 0))}</div><button class="btn">Save settings</button></form>${datalist('curs', CURRENCIES)}
    <button class="danger" data-act="wipe">Erase all data in this app...</button>`;
  return page({ title: 'Settings', nav: 'backup', body });
};
acts.export = () => {
  const blob = new Blob([JSON.stringify(D(), null, 1)], { type: 'application/json' }); const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `budget-backup-${stamp()}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast('Backup saved to your Downloads');
};
export function restoreFile(file) {
  const r = new FileReader();
  r.onload = () => {
    let o; try { o = JSON.parse(r.result); } catch { return alert('That file could not be read.'); }
    if (!validBackup(o)) return alert('That does not look like a backup from this app.');
    if (!confirm(`Replace everything on this phone with this backup?\n${o.transactions.length} entries, ${o.trips.length} trips, ${o.writing.length} projects.\nYour current data is kept for one undo.`)) return;
    replaceData(o); go('home'); toast('Backup restored');
  };
  r.readAsText(file);
}
acts.undoRestore = () => { if (restorePrev()) { go('home'); toast('Went back to the previous data'); } };
acts.wipe = () => {
  if (!confirm('Erase everything in this Budget app on this phone?\n\nThis only affects this app. Other apps and files are untouched, and so is your Google Sheet. Export a backup first.')) return;
  if (!confirm('Really erase? The app keeps one undo copy (Settings > Undo the last restore).')) return;
  setSync({ auto: false }); // so the emptied app can never overwrite the sheet by itself
  replaceData(JSON.parse(JSON.stringify({ ...L.emptyData() }))); go('home'); setTimeout(() => alert('Erased. Automatic sync has been switched off so your sheet keeps its copy. Turn it back on in Settings when you are ready.'), 50);
};
forms.saveSync = (fd) => { const f = fieldsOf(fd); setSync({ url: f.url.trim(), token: f.token.trim(), auto: !!f.auto }); toast('Sync settings saved'); };
acts.syncNow = async () => {
  const m = document.getElementById('syncmsg'); const f = document.querySelector('[data-form=saveSync]'); const fd = fieldsOf(new FormData(f));
  setSync({ url: fd.url.trim(), token: fd.token.trim(), auto: !!fd.auto }); m.textContent = 'Syncing...';
  try { m.textContent = await syncNow(); setTimeout(() => hooks.render(), 1200); } catch (e) { m.textContent = 'Could not sync: ' + e.message; }
};
forms.saveSettings = (fd) => {
  const f = fieldsOf(fd); const s = D().settings;
  s.baseCurrency = f.baseCurrency.trim().toUpperCase(); s.interestRate = (L.parseAmount(f.interest) || 0) / 100; s.openingMonth = f.openingMonth; s.openingBalance = L.parseAmount(f.openingBalance) || 0;
  save(); toast('Settings saved');
};
