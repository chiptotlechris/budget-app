// Setting up a new year: copy options, review repeating bills, done.
import * as L from './logic.js';
import { save } from './store.js';
import { esc, D, money, forms, go, routes, ui, page, card, note, field, radio, seg, num, input, check, fieldsOf } from './ui.js';

const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10 < 4 ? n % 10 : 0]);
const nextYear = () => L.dataYears(D()).slice(-1)[0] + 1;

routes.newyear = ([y]) => {
  const d = D(); const year = +y || nextYear(); const years = L.dataYears(d);
  const exist = d.transactions.filter((t) => t.month.startsWith(String(year))).length;
  const src = years.filter((v) => v < year).slice(-1)[0] || years.slice(-1)[0];
  const body = `<form id="ny" data-form="newYear" class="stack"><input type="hidden" name="year" value="${year}">
    ${field('Copy from', `<select name="sourceYear">${years.map((v) => `<option ${v === src ? 'selected' : ''}>${v}</option>`).join('')}</select>`)}
    ${card(`${check('fixed', 'Fixed bills', 'Mortgage, council tax, car, phones and the rest, at the rate in force each month', true)}${check('income', 'Regular income', 'Pay, DLA and other income as placeholders at last year\'s amounts', true)}<div class="tick"><i class="static"></i><div><b>Variable spending</b><small>Nursery, petty cash, credit cards</small>${seg('variable', [['blank', 'Leave blank'], ['copy', 'Copy last year\'s amounts']], 'blank')}</div></div>`)}
    ${note(exist ? `${year} already has ${exist} entries. Only anything missing is added, and nothing existing is changed.` : `Creates the months of ${year} in date order, using your 24th to 23rd financial month. Nothing in other years changes.`)}</form>`;
  return page({ title: 'Set up ' + year, back: 'picker/' + (year - 1), body, foot: '<button class="btn dark" form="ny">Next: review bills</button>' });
};
forms.newYear = (fd) => {
  const f = fieldsOf(fd);
  ui.ny = { year: +f.year, sourceYear: +f.sourceYear, fixed: !!f.fixed, income: !!f.income, variable: f.variable };
  go('review');
};

routes.review = () => {
  if (!ui.ny) return page({ title: 'Review', back: 'newyear', body: note('Start from Set up year first.') });
  const { year } = ui.ny; const d = D(); const items = L.reviewItems(d, year);
  const active = items.filter((i) => i.status === 'active'), ended = items.filter((i) => i.status === 'ended');
  const card1 = (i) => {
    const sg = i.suggest;
    return `<div class="card ${sg ? 'yellow' : ''}"><div class="split"><b>${esc(i.name)}</b><span class="tag ${sg ? 'y' : ''}">${sg ? 'Changing' : 'No change'}</span></div>
      <p class="muted sm">${i.type === 'in' ? 'Income' : 'Out'} · the ${ordinal(i.day)} of each month · now ${money(i.amount)}${i.endsOn ? ` · <b class="neg">ends ${L.dateLabel(i.endsOn)}</b>` : ''}</p>
      ${sg ? `<p class="muted sm">It last changed on ${L.dateLabel(sg.lastChange)} (${sg.pct > 0 ? '+' : ''}${sg.pct}%). The same change again is suggested. Edit or set it back to ${money(i.amount)} to keep the current rate.</p>` : ''}
      <div class="two">${field('New amount', num('amt_' + i.recId, sg ? sg.amount : i.amount))}${field('From', input('date_' + i.recId, sg ? sg.date : `${year}-01-01`, 'type="date"'))}</div></div>`;
  };
  const body = `<p class="muted">Anything changing in ${year}? Set the new amount and when it starts. Old rates are kept for earlier months.</p>
    <form id="rv" data-form="createYear" class="stack">${active.map(card1).join('') || note('No fixed bills found to copy.')}
    ${ended.length ? card(`<p class="lab">ENDED BEFORE ${year}</p>${ended.map((i) => check('revive_' + i.recId, esc(i.name), `ended ${L.dateLabel(i.endedOn)}, last rate ${money(i.amount)}. Keep it going from January?`, false)).join('')}`) : ''}</form>`;
  return page({ title: 'Repeating bills', back: 'newyear/' + year, body, foot: `<button class="btn dark" form="rv">Create ${year}</button>` });
};
forms.createYear = (fd) => {
  const f = fieldsOf(fd); const { year, ...opts } = ui.ny; const d = D();
  const items = L.reviewItems(d, year); const changes = [], revive = [];
  for (const i of items) {
    if (i.status === 'ended') { if (f['revive_' + i.recId]) revive.push(i.recId); continue; }
    const a = L.parseAmount(f['amt_' + i.recId]); const date = f['date_' + i.recId];
    if (a != null && date && Math.abs(a - i.amount) > 0.004) changes.push({ recId: i.recId, amount: a, date });
  }
  const n = L.generateYear(d, year, { ...opts, changes, revive }); save(); ui.year = year; ui.month = L.keyOf(year, 1); ui.ny = null;
  go(`ready/${year}/${n}`);
};

routes.ready = ([y, n]) => page({ title: y + ' is ready', body: `<div class="center"><div class="bigcheck">✓</div><h2>${y} is ready</h2><p class="muted">${n} entries created</p></div>
  ${card(`<p>Fixed bills filled in at the right rate for each month.</p><p>Variable items are left for you to fill in as they arrive: they show "enter amount" on the month screen.</p>`)}
  <a class="btn dark" href="#/month/${y}-01">Open Jan-${y.slice(2)}</a><a class="btn" href="#/home/${y}">See dashboard</a>` });
