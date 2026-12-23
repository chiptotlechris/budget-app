import * as L from './logic.js';
import { state, save, askPersist, onSave } from './store.js';
import { startAutoSync } from './sync.js';
import { forms, acts, lives, routes, hooks, go, ui, page, note, esc } from './ui.js';
import './v_money.js';
import './v_year.js';
import { restoreFile } from './v_life.js';
import { toast } from './v_money.js';

const app = document.getElementById('app');

function render() {
  const parts = (location.hash.replace(/^#\/?/, '') || 'home').split('/').map(decodeURIComponent);
  const name = parts[0], args = parts.slice(1);
  const scrollKeep = app.dataset.route === location.hash ? window.scrollY : 0;
  let out;
  try {
    const view = routes[name] || routes.home;
    out = view(args);
  } catch (e) {
    console.error(e);
    out = page({ title: 'Something went wrong', back: 'home', body: note(esc(e.message) + '<br>Your data is safe. Try Settings to export a copy.', 'warn') });
  }
  const html = typeof out === 'string' ? out : out.html;
  app.innerHTML = html; app.dataset.route = location.hash;
  if (out.after) out.after();
  window.scrollTo(0, scrollKeep);
}
hooks.render = render;

// ---- events
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const h = forms[f.dataset.form]; if (h) h(new FormData(f), f);
});
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const h = acts[el.dataset.act]; if (h) { e.preventDefault(); h(el, e); }
});
document.addEventListener('input', (e) => {
  const f = e.target.closest('form[data-live]'); if (f && lives[f.dataset.live]) lives[f.dataset.live](f);
  if (e.target.id === 'wq') lives.search(e.target);
});
document.addEventListener('change', (e) => {
  const f = e.target.closest('form[data-live]'); if (f && lives[f.dataset.live]) lives[f.dataset.live](f);
  if (e.target.matches('[data-restore]') && e.target.files[0]) restoreFile(e.target.files[0]);
  if (e.target.matches('[data-isa],[data-addx]')) {
    const st = state.data.settings; const isIsa = e.target.matches('[data-isa]'); const k = e.target.dataset.isa || e.target.dataset.addx;
    const m = isIsa ? (st.isaMoves ||= {}) : (st.addExtra ||= {}); const v = L.parseAmount(e.target.value);
    if (v) m[k] = v; else delete m[k];
    save(); render();
  }
  if (e.target.matches('[data-wd]')) {
    const w = state.data.settings.withdrawals ||= {}; const v = L.parseAmount(e.target.value);
    if (v) w[e.target.dataset.wd] = v; else delete w[e.target.dataset.wd];
    save(); render();
  }
});
window.addEventListener('hashchange', () => { window.scrollTo(0, 0); app.dataset.route = ''; render(); });

// ---- start
if (!location.hash) location.hash = '#/home';
render();
askPersist();
startAutoSync((m) => { if (/Loaded|Sent/.test(m)) { toast(m); if (/Loaded/.test(m)) render(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__budget = { state, L }; // handy for debugging in the browser console
