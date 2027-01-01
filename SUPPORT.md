# Support

Class Attendance is maintained by one student.
Support is best-effort; clear, classified reports get fixed
fastest. **GitHub is the support channel — there is no support
email.** General contact is
[LinkedIn](https://www.linkedin.com/in/mhammadpk).

## Fastest: in-app selectors

About → **Report a bug** or **Suggest a feature**. Pick category,
screen and severity (or need and workflow), add a short optional
note, and the app opens a **classified, prefilled GitHub issue**
(`[Category][Severity] …` / `[Feature][Need] …` title, structured
body) for you to review and submit. Opening that link sends the
prefilled text to GitHub in the URL when the page loads, before
you submit — review it there. Known names, rolls, subjects and
instructors in your note are scrubbed first, but scrubbing cannot
catch everything. No GitHub account or offline? **Copy prepared
report** gives the same classified text without opening the link.

Diagnostics included by default are counts, app version and
Android/WebView only — no student names, rolls or marks. The
toggle can exclude them.

## Manual bug reports

Open a GitHub issue with:

- App version (About screen, e.g. `3.0.1`) and Android
  version / phone model.
- Category, screen, severity; what you did, what happened, what
  you expected.
- Dummy data only. **Never** attach a real `.cabackup`, roster,
  Excel export, PIN/security answer, or screenshot containing
  student names/rolls (redact first).
- For Excel problems: which app opened the file (Microsoft Excel,
  Google Sheets, WPS, a scanner/PDF converter). Scanner converters
  may render blank; open in Excel/Sheets/WPS first.

## Security and data loss

Security or data-loss problems go privately via a GitHub security
advisory (Security tab), not a public issue — see
[SECURITY.md](SECURITY.md). App-caused data loss is the maker's
bug to own: recovery help, priority fix, honest disclosure. No
money, academic outcome or record recreation is promised; see
Responsibility in the app (About) and [docs/TERMS.md](docs/TERMS.md).

If records look wrong or missing: stop editing, use
More → Backup → Save backup to save a `.cabackup` immediately, and
report with dummy-data steps. Do not uninstall the app; uninstall
deletes on-device records. Updating by installing over the old
version keeps data.

## Feature requests

Explain the classroom problem and workflow, not just the feature.
Narrow wins, and the core keeps working without internet:
internet is used only by the native updater (GitHub stable
checks/downloads, no student records sent; exactly five
updater permissions: INTERNET, ACCESS_NETWORK_STATE,
RECEIVE_BOOT_COMPLETED, POST_NOTIFICATIONS and
REQUEST_INSTALL_PACKAGES — see [SECURITY.md](SECURITY.md)).
Accounts, sync, grades and messaging are out of scope. The in-app selectors classify need
and workflow so repeated needs become roadmap evidence. Usage
claims are made only from GitHub download counts, pilot
confirmations and this classified feedback — never from invented
user numbers. Stable updates are in More → Updates from v3.0.1;
v2.9.9-beta users install v3.0.1 manually once over the beta.
For update problems, include what More → Updates shows (last
checked, available version, download/backup/install step that
failed) — never your records. A failed verified backup blocks
install by design; check the chosen backup folder first.
