// Shared UI helpers: escaping, page shell, small components, handler registries.
import * as L from './logic.js';
import { state } from './store.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const D = () => state.data;
export const base = () => D().settings.baseCurrency || 'GBP';
export const money = (n, c) => L.fmt(n, c || base());
export const forms = {}; // submit handlers, keyed by data-form
export const acts = {};  // click handlers, keyed by data-act
export const lives = {}; // live-update handlers, keyed by data-live
export const hooks = { render() {} };
export const routes = {}; // screens, keyed by first part of the hash
export const go = (path) => { if (location.hash === '#/' + path) hooks.render(); else location.hash = '#/' + path; };
export const nowKey = () => L.finMonthOf(L.todayISO(), L.startDay(D()));

// remembered between screens (not saved)
export const ui = { year: null, month: null, filter: 'all', wtax: null, wstat: 'all', q: '', ny: null, msg: '', open: new Set() };
export const curMonth = () => ui.month || nowKey();
export const curYear = () => ui.year || +nowKey().slice(0, 4);

export function page({ title, back, right = '', body, nav = null, fab = '', foot = '' }) {
  const tabs = [['home', 'Home'], ['month/' + curMonth(), 'Month', 'month'], ['savings', 'Savings'], ['trips', 'Trips'], ['writing', 'Writing'], ['backup', 'Settings']];
  const navHtml = nav ? `<nav class="nav">${tabs.map((t) => `<a href="#/${t[0]}" class="${(t[2] || t[0]) === nav ? 'on' : ''}">${t[1]}</a>`).join('')}</nav>` : '';
  return `<div class="screen ${nav ? 'hasnav' : ''} ${foot ? 'hasfoot' : ''}">
    <header class="top">${back ? `<a class="back" href="#/${back}">‹ Back</a>` : '<span></span>'}<h1>${esc(title)}</h1><div class="topr">${right}</div></header>
    <main>${body}</main>${fab}${foot ? `<div class="foot">${foot}</div>` : ''}${navHtml}</div>`;
}
export const fab = (href, text = '+') => `<a class="fab ${text.length > 1 ? 'wide' : ''}" href="#/${href}">${text}</a>`;
export const card = (inner, cls = '') => `<section class="card ${cls}">${inner}</section>`;
export const chip = (text, href, on) => `<a class="chip ${on ? 'on' : ''}" href="#/${href}">${text}</a>`;
export const note = (text, cls = 'info') => `<p class="note ${cls}">${text}</p>`;
export const field = (label, input, cls = '') => `<label class="field ${cls}"><span>${label}</span>${input}</label>`;
export const radio = (name, value, text, checked) => `<label class="opt"><input type="radio" name="${name}" value="${esc(value)}" ${checked ? 'checked' : ''}><span>${text}</span></label>`;
export const seg = (name, opts, cur) => `<div class="seg">${opts.map(([v, t]) => radio(name, v, t, v === cur)).join('')}</div>`;
export const check = (name, text, sub, checked) => `<label class="tick"><input type="checkbox" name="${name}" ${checked ? 'checked' : ''}><i></i><div><b>${text}</b>${sub ? `<small>${sub}</small>` : ''}</div></label>`;
export const input = (name, value = '', attrs = '') => `<input name="${name}" value="${esc(value)}" ${attrs}>`;
export const num = (name, value = '', attrs = '') => input(name, value === null || value === undefined ? '' : value, `inputmode="decimal" autocomplete="off" ${attrs}`);
export const datalist = (id, items) => `<datalist id="${id}">${[...new Set(items)].filter(Boolean).sort().map((i) => `<option value="${esc(i)}">`).join('')}</datalist>`;
export const pos = (n) => (n >= 0 ? 'pos' : 'neg');
export const sign = (n, c) => (n >= 0 ? '+' : '-') + money(Math.abs(n), c);
export const CURRENCIES = ['GBP', 'EUR', 'USD', 'CAD', 'AUD', 'NZD', 'JPY', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'TRY', 'AED', 'THB', 'INR', 'MXN', 'ZAR', 'SGD', 'HKD', 'CNY', 'KRW', 'ISK'];
export const allCurrencies = () => [...new Set([...CURRENCIES, ...D().trips.flatMap((t) => t.lines.map((l) => l.currency))])];
export const bars = (rows, max, color = '#8f7fee', track = '#dedaff') => rows.map(([l, v]) => `<div class="bar"><div><span>${esc(l)}</span><b>${money(v)}</b></div><div class="track" style="background:${track}"><div style="width:${Math.max(1, (v / max) * 100)}%;background:${color}"></div></div></div>`).join('');
export const fieldsOf = (fd) => Object.fromEntries(fd.entries());
export const today = L.todayISO;
