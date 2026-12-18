# Setting it up

## 1. Publish the app (once, from a computer)

1. In this repository on GitHub: **Settings > Pages**.
2. Under **Build and deployment**, set Source to **Deploy from a branch**, Branch **main**, folder **/ (root)**, then Save.
3. After a minute the page shows your address: `https://<your-username>.github.io/budget-app/`.

## 2. Install on your Samsung phone

1. Open that address in **Chrome** on the phone.
2. Chrome menu (three dots) > **Add to Home screen** > **Install**. (If you see "Install app" use that.)
3. Open it from the new icon. It runs full screen and works with no signal after the first visit.

## 3. Load your data

1. Get `budget-seed.json` (your data, sent to you separately) onto the phone: email it to yourself, or put it in Google Drive.
2. In the app: **Dashboard > Backup > Choose backup file**, pick the file, confirm.
3. Check the Dashboard for a year you know (2027 totals should match your sheet).

## 4. Turn on the Google Sheet sync (optional, 5 minutes)

1. Create a **new, blank** Google Sheet (not your old budget sheet).
2. **Extensions > Apps Script**. Delete what is there and paste the whole of `apps-script/Code.gs`.
3. Change `change-this-secret-word` near the top to a word of your own. Save.
4. **Deploy > New deployment**. Type: **Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy, and approve the permissions
   (Google will warn the script is unverified: **Advanced > Go to project**. It is your own script).
5. Copy the **Web app URL**.
6. In the app: **Dashboard > Backup > Google Sheet sync**. Paste the URL and your secret word, Save, then **Sync now**.

"Anyone" only means anyone who has both the long address and the secret word can read or write that sheet. Keep both private.

## Backups

Dashboard > Backup > **Save backup file** gives you one file with everything. To move to a new phone: install the app, then Restore from that file.
Clearing Chrome's site data for the app erases the phone copy, so keep the sync on or make a backup now and then.

## Updating the app

When the code changes, the phone picks it up the next time you open the app online (it may take two opens).
