<p align="center">
  <img src="assets/icon/class-attendance-icon.svg" alt="Class Attendance logo" width="120">
</p>

<h1 align="center">Class Attendance</h1>

<p align="center"><strong>Mark. Export. Defend the record.</strong></p>

Class Attendance is an Android app for a class representative who marks lecture attendance, needs to view the record later, and must produce instructor-ready Excel sheets.

Everyone starts **Present**. Tap only the absentees.

> **Status: v3.0.1 — first stable release.**  
> Stable-only from here: no beta channel. v2.9.9-beta was the public beta.
> Android 8 or newer recommended. Android 5–7 is best-effort.

Class Attendance is an independent maker project. It is not an official university app and carries no university name, logo or endorsement.

## Why it exists

Marking a register is easy. Defending the record later is the hard part: a lecture was cancelled, a student was on medical leave, a lab ran three hours as one block, or someone disputes an absence before exams.

Class Attendance is built around that whole workflow, not just the tap.

## What it does

- **Fast marking** — timetable-aware Today screen, current/next/missed lecture, consecutive periods merged into one lecture block, autosave, search by name or roll.
- **Attendance viewer** — **List | Calendar | Sheet** over the same records, so viewing attendance does not mean exporting Excel first.
- **Sheet** — full-page attendance matrix for one subject, with frozen student names, date columns, totals and percentage at the end. Totals count the full subject, or the selected dates when a From–To range is set — never only the visible columns.
- **One-tap instructor Excel** — a real `.xlsx` per subject and instructor, with full official rolls, one column per lecture block, `P`/`A` cells and **Medical leave** spelled in full. Cancelled lectures are shown and excluded from percentages.
- **Per-subject warnings** — eligibility is per subject, so warnings are too. Defaults are 75% eligibility, warning at 80%, minimum 5 counted lectures; all configurable.
- **Honest corrections** — cancelled lecture, delete wrong marking, undo, whole-day off, missed-lecture backfill, substitute instructors and topics are kept distinct.
- **Edit PIN + change log** — finished-record changes and missed past lectures can be locked behind a PIN. Excel always matches the app records; there is no hidden override for anyone.
- **Backup and restore** — `.cabackup` files, share app + backup to another phone, and daily automatic backup to a folder you choose, keeping the latest 7 automatic backups. Manual backups are never deleted.
- **Multiple semesters** — archived semesters stay read-only and exportable; students carry forward with a checklist.
- **Atelligance** — *Knows what your attendance means next.* The app's deterministic smart logic for lecture blocks, duplicate protection, warnings, eligibility and calendar forecast. Explainable maths, never AI.
- **Stable updates** — daily background GitHub checks (including while the app is closed), notification + Today banner + More dot, Wi-Fi auto-download, mobile-data ask, verified backup before install, and Android's own install confirmation. Normal alerts can be turned off; crucial safety updates still check in the background.

## Privacy

- No account, ads, analytics or tracking
- Records stay on the phone
- Marking, viewing and Excel export work without internet
- Internet is used only by the native updater to check GitHub for stable releases and download the verified update file. The WebView itself cannot network, and no student names, rolls, subjects, teachers or records are sent for update checks
- Exactly five Android permissions, all for the updater: INTERNET, ACCESS_NETWORK_STATE, RECEIVE_BOOT_COMPLETED, POST_NOTIFICATIONS and REQUEST_INSTALL_PACKAGES. No storage, contacts, location or other permissions
- Android cloud backup and device-to-device transfer do not copy records off the phone
- Data leaves only when you export Excel or save/share a backup
- A `.cabackup` file contains names, rolls and marks in plain form. It is **not encryption**. Keep it private, and keep an off-phone copy.
- Lost phone with no off-phone backup means records are gone

See [Privacy](docs/PRIVACY.md) and [Terms](docs/TERMS.md). The same trust pages are inside the app under About.

## Install

Download `Class-Attendance-v3.0.1.apk` from the [latest release](https://github.com/RealMuhammadHammad/class-attendance/releases), verify the SHA-256 published with the release, allow installs from your browser or Files app when Android asks, and install.

Updating: save a `.cabackup` first, then install the new APK **over** the old one. Never uninstall first, or records are deleted.

v2.9.9-beta has no updater, so install v3.0.1 manually once over it. After that, stable updates arrive in More → Updates. Normal updates offer Later only (reminder in 3 days, no skip) and normal alerts can be turned off; crucial safety updates still check in the background, cannot be skipped, remind daily and keep their banner until installed — but marking, viewing, backup and export are never blocked. Before any update installs, a fresh backup is saved to your chosen folder (or Downloads if none is chosen) and read back verified — a failed verified backup blocks install.

See [Install guide](docs/INSTALL.md).

## How this was built

Honest framing: I did not write this app line by line. I directed AI-assisted development — specifying the workflow from real class use, hunting defects on a real phone, rejecting bloat, and making the product calls — with automated checks and external reviews testing the result.

The directing, testing and decisions are mine. Pretending otherwise would be false, and so would pretending the tooling did the judgment.

The journey in numbers: built 20–27 December 2026, 8 calendar days and 70+ hours of directing and phone testing, across 97 builds and 30+ major features. More than 270 defects were documented and hunted along the way, one full automatic check run now covers about 1,300 checks, and strict external QA rounds returned NO-GO verdicts whose findings were fixed and retested before stable. The public beta reached 50 downloads on its first day, 27 December 2026 — downloads, not active users. Six more features are planned after stable, only if the core earns them.

Atelligance is not AI and is never marketed as AI. It is deterministic logic: the kind software engineers wrote before AI, by mind.

## Build from source

No Gradle, no AndroidX: plain Java + WebView, built with `aapt2`, `javac`, `d8`, `zipalign` and `apksigner`.

Requirements: JDK 17, Android SDK platform 34, build-tools 34.0.0, Node.js 24 for QA.

```sh
cd qa && npm install && npm test && npm run final && npm run viewer && npm run updater && cd ..
bash build.sh
```

This builds an unsigned APK in `dist/`. Signing is optional and local through environment variables. Never commit a keystore or passwords. An unsigned or differently signed APK cannot update an official install.

## Roadmap

Not in v3.0.1:

- Theme switcher
- Anonymous usage counts (not built in this release)
- Notifications controlled by type, apart from update alerts
- Student and teacher companion experiences, slowly and only if the core earns it

Core marking, viewing and export keep working without internet. Internet is used only for stable update checks/downloads from GitHub.

## License

GPL-3.0-only. Copyright (C) 2026 Muhammad Hammad.

See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). Distributed modified versions must provide corresponding source under GPL-3.0-only.

As project policy — not a GPL requirement — forks are asked to rename, use their own application ID and signing key, and not imply official status, so users are never confused about which build they are trusting with records.

## Support

- Bugs and features: [GitHub Issues](https://github.com/RealMuhammadHammad/class-attendance/issues), or the classified selectors in About → Support
- Security or data-loss: private GitHub advisory, see [SECURITY.md](SECURITY.md)
- General contact: [LinkedIn](https://www.linkedin.com/in/mhammadpk)

Never send student data, backups, real Excel files, your PIN or your security answer.

Made by Muhammad Hammad.
