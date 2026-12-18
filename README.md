# Budget

A personal budget app for one person, installed on an Android phone from a web address (no app store).

- Dashboard by year, financial months (24th to 23rd), one-off and repeating items, savings, holidays (any currency), freelance writing.
- Works offline. Data lives on the phone first; optional two-way sync with a Google Sheet.
- Backup and restore from one file.

No financial data is stored in this repository. You load your own data from a backup file (or the sheet) on your own phone.

See **SETUP.md** for putting it on your phone, and `apps-script/Code.gs` for the Google Sheet bridge.

## Development

Plain HTML, CSS and JavaScript modules, no build step. To try it locally: `python3 -m http.server` in this folder, then open http://localhost:8000.
`js/logic.js` holds all the money logic and has no browser dependencies.
