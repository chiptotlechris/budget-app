// Push/pull with the Google Sheet through a small Apps Script web app (see apps-script/Code.gs).
// The phone copy is the working copy. Sync is whole-file: whichever side changed since the last sync wins;
// if both changed you are asked.
import * as L from './logic.js';
import { state, save, replaceData, validBackup, getSync, setSync, onSave } from './store.js';

function derived(d) {
  const months = [];
  for (const y of L.dataYears(d)) for (const m of L.yearSummary(d, y).months) if (m.hasData) months.push([m.key, m.in, m.out, m.net, m.savings]);
  return { months, savings: L.savingsLedger(d).map((r) => [r.month, r.start, r.interest, r.withdrawals, r.net, r.end]) };
}
const q = (cfg, action) => `${cfg.url}${cfg.url.includes('?') ? '&' : '?'}action=${action}&token=${encodeURIComponent(cfg.token)}`;

const hint = ' Check the web app address (it should end in /exec), that "Who has access" is set to Anyone, and that you deployed a new version after pasting the code.';
async function getRemote(cfg) {
  let r, j;
  try { r = await fetch(q(cfg, 'get')); } catch { throw new Error('Could not reach the sheet.' + hint); }
  try { j = await r.json(); } catch { throw new Error('The address did not answer like the sync script (HTTP ' + r.status + ').' + hint); }
  if (!j.ok) throw new Error(j.error || 'The sheet said no');
  return j;
}
async function push(cfg) {
  const body = JSON.stringify({ token: cfg.token, action: 'put', data: state.data, derived: derived(state.data) });
  let r, j;
  try { r = await fetch(cfg.url, { method: 'POST', body }); } catch { throw new Error('Could not send to the sheet.' + hint); } // text/plain: avoids a CORS pre-flight
  try { j = await r.json(); } catch { throw new Error('The sheet did not answer properly (HTTP ' + r.status + ').' + hint); }
  if (!j.ok) throw new Error(j.error || 'The sheet said no');
  setSync({ base: state.data.updatedAt, lastSync: new Date().toISOString() });
}
export async function syncNow({ ask = true } = {}) {
  const cfg = getSync();
  if (!cfg.url || !cfg.token) throw new Error('Sync is not set up yet');
  if (!navigator.onLine) throw new Error('No connection right now');
  const remote = await getRemote(cfg);
  const localChanged = state.data.updatedAt !== cfg.base;
  const remoteChanged = remote.data && remote.updatedAt !== cfg.base;
  if (!remote.data) { await push(cfg); return 'Sent your data to the sheet'; }
  if (!localChanged && !remoteChanged) { setSync({ lastSync: new Date().toISOString() }); return 'Already up to date'; }
  if (localChanged && !remoteChanged) { await push(cfg); return 'Sent your changes to the sheet'; }
  const pull = () => {
    if (!validBackup(remote.data)) throw new Error('The sheet copy looks damaged, so nothing was changed');
    replaceData(remote.data); setSync({ base: remote.updatedAt, lastSync: new Date().toISOString() }); return 'Loaded the sheet version';
  };
  if (!localChanged && remoteChanged) return pull();
  if (!ask) return 'Both changed, open Settings to choose';
  const useSheet = confirm('Both this phone and the sheet have changes.\n\nOK = use the SHEET version (this phone\'s version is kept for one undo)\nCancel = use the PHONE version and overwrite the sheet');
  if (useSheet) return pull();
  await push(cfg); return 'Kept the phone version and updated the sheet';
}

// quiet automatic sync a few seconds after changes
let timer;
export function startAutoSync(onDone) {
  const run = () => { const c = getSync(); if (c.url && c.token && c.auto !== false && navigator.onLine) syncNow({ ask: false }).then((m) => onDone?.(m)).catch(() => {}); };
  onSave(() => { clearTimeout(timer); timer = setTimeout(run, 4000); });
  window.addEventListener('online', run);
  run();
}
