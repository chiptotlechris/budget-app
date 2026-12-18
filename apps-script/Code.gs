/**
 * Budget app <-> Google Sheet bridge.
 * Paste this whole file into Extensions > Apps Script on a NEW, blank Google Sheet, change SECRET, then
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone). Copy the web app address into the app.
 *
 * The full data is kept as JSON in the hidden-ish "_snapshot" tab (that is what the app syncs with).
 * The other tabs (Months, Transactions, Repeating, Savings, Trips, Writing) are plain readable copies that are
 * rewritten on every sync. Editing them by hand does NOT change the app: use the app for that.
 */
const SECRET = 'change-this-secret-word';
const CHUNK = 40000; // a sheet cell holds at most 50,000 characters

function doGet(e) {
  if (!e.parameter || e.parameter.token !== SECRET) return out_({ ok: false, error: 'Wrong secret word' });
  const sh = SpreadsheetApp.getActive().getSheetByName('_snapshot');
  if (!sh || sh.getLastRow() < 2) return out_({ ok: true, data: null, updatedAt: null });
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => r[0]);
  const updatedAt = sh.getRange(1, 2).getValue();
  return out_({ ok: true, updatedAt: String(updatedAt), data: JSON.parse(rows.join('')) });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Bad request' }); }
  if (body.token !== SECRET) return out_({ ok: false, error: 'Wrong secret word' });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive(), d = body.data, dv = body.derived || {};
    const json = JSON.stringify(d), parts = [];
    for (let i = 0; i < json.length; i += CHUNK) parts.push([json.slice(i, i + CHUNK)]);
    const snap = tab_(ss, '_snapshot'); snap.clear();
    snap.getRange(1, 1, 1, 2).setValues([['updatedAt', d.updatedAt]]);
    snap.getRange(2, 1, parts.length, 1).setNumberFormat('@').setValues(parts); // text format: a chunk must never be read as a formula

    table_(ss, 'Months', ['Month', 'Income', 'Expenses', 'Net', 'Savings at end'], dv.months || []);
    table_(ss, 'Savings', ['Month', 'Start balance', 'Interest', 'Withdrawals', 'Net change', 'End balance'], dv.savings || []);
    table_(ss, 'Transactions', ['Month', 'Date', 'Payee', 'Amount', 'In/Out', 'Category', 'Notes', 'Repeats'],
      d.transactions.slice().sort((a, b) => (a.month + a.date).localeCompare(b.month + b.date))
        .map(t => [t.month, t.date, t.payee, t.amount == null ? '' : t.amount, t.type === 'in' ? 'In' : 'Out', t.category, t.notes || '', t.rid ? 'yes' : '']));
    table_(ss, 'Repeating', ['Name', 'In/Out', 'Category', 'Amount', 'Day', 'From', 'To', 'Varies', 'Every n months'],
      d.recurring.map(r => [r.name, r.type === 'in' ? 'In' : 'Out', r.category, r.amount, r.day, r.from, r.to || '', r.variable ? 'yes' : '', r.every || 1]));
    const tl = []; d.trips.forEach(t => t.lines.forEach(l => tl.push([t.name, t.from || '', t.to || '', l.activity, l.amount, l.currency, l.paid, l.amount - l.paid, l.organised ? 'yes' : '', l.rate || '', l.notes || ''])));
    table_(ss, 'Trips', ['Trip', 'From', 'To', 'Line item', 'Amount', 'Currency', 'Paid', 'Left', 'Organised', 'Rate to main currency', 'Notes'], tl);
    table_(ss, 'Writing', ['Project', 'Publisher', 'Pay type', 'Words', 'Rate $', 'Total $', 'Received $', 'Date received', 'Actual GBP', 'Due', 'Tax year', 'Notes'],
      d.writing.map(p => [p.name, p.publisher, p.payType, p.words || '', p.rate || '', p.payType === 'word' ? Math.round((p.words || 0) * (p.rate || 0) * 100) / 100 : p.total, p.received || 0, p.receivedDate || '', p.gbp == null ? '' : p.gbp, p.dueDate || '', p.taxYear || '', p.notes || '']));
    return out_({ ok: true, updatedAt: d.updatedAt });
  } finally { lock.releaseLock(); }
}

function tab_(ss, name) { return ss.getSheetByName(name) || ss.insertSheet(name); }
function table_(ss, name, head, rows) {
  const sh = tab_(ss, name); sh.clear();
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  if (rows.length) sh.getRange(2, 1, rows.length, head.length).setValues(rows);
  sh.setFrozenRows(1);
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
