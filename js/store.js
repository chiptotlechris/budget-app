// Local storage of the whole data set, plus sync settings. Everything lives on the phone first.
import { emptyData } from './logic.js';

const KEY = 'budget-app-data-v1', PREV = 'budget-app-prev-v1', SYNC = 'budget-app-sync-v1';

function load() {
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch { /* fall through */ }
  return emptyData();
}
export const state = { data: load() };
const listeners = new Set();
export const onSave = (f) => listeners.add(f);

export function save() {
  state.data.updatedAt = new Date().toISOString();
  try { localStorage.setItem(KEY, JSON.stringify(state.data)); }
  catch { alert('Could not save: the phone storage is full or blocked. Export a backup now.'); }
  listeners.forEach((f) => f());
}
export function validBackup(o) {
  return o && o.app === 'budget-app' && Array.isArray(o.transactions) && Array.isArray(o.recurring) && o.settings;
}
// Replace everything (restore / pull). Keeps the previous copy so it can be undone once.
export function replaceData(obj) {
  try { localStorage.setItem(PREV, localStorage.getItem(KEY) || ''); } catch { /* ignore */ }
  obj.trips ||= []; obj.writing ||= []; obj.settings.withdrawals ||= {}; obj.settings.years ||= [];
  state.data = obj;
  try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch { alert('Could not save the restored data.'); }
}
export const hasPrev = () => { try { return !!localStorage.getItem(PREV); } catch { return false; } };
export function restorePrev() {
  const p = localStorage.getItem(PREV); if (!p) return false;
  localStorage.setItem(PREV, localStorage.getItem(KEY) || '');
  state.data = JSON.parse(p); localStorage.setItem(KEY, p); return true;
}
export const getSync = () => { try { return JSON.parse(localStorage.getItem(SYNC)) || {}; } catch { return {}; } };
export const setSync = (o) => localStorage.setItem(SYNC, JSON.stringify({ ...getSync(), ...o }));
export const isEmpty = () => !state.data.transactions.length && !state.data.trips.length && !state.data.writing.length;
export async function askPersist() { try { await navigator.storage?.persist?.(); } catch { /* ignore */ } }
