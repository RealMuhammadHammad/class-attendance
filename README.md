<p align="center">
  <img src="assets/icon/class-attendance-icon.svg" alt="Class Attendance logo" width="120">
</p>

<h1 align="center">Class Attendance</h1>

<p align="center"><strong>Mark. See. Export. Defend the record.</strong></p>

Class Attendance is an Android app for a class representative who marks lecture attendance, needs to view the record later, and must produce instructor-ready Excel sheets.

Everyone starts **Present**. Tap only the absentees.

> **Status: v2.9.9-beta, first public beta.**  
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

## Privacy

- No account, ads, analytics or tracking
- Records stay on the phone
- Marking, viewing and Excel export work without internet
- v2.9.9-beta asks for **zero Android permissions**
- Android cloud backup and device-to-device transfer do not copy records off the phone
- Data leaves only when you export Excel or save/share a backup
- A `.cabackup` file contains names, rolls and marks in plain form. It is **not encryption**. Keep it private, and keep an off-phone copy.
- Lost phone with no off-phone backup means records are gone

See [Privacy](docs/PRIVACY.md) and [Terms](docs/TERMS.md). The same trust pages are inside the app under About.

## Install

Download `Class-Attendance-v2.9.9-beta.apk` from the [latest release](https://github.com/RealMuhammadHammad/class-attendance/releases), verify the SHA-256 published with the release, allow installs from your browser or Files app when Android asks, and install.

Updating: save a `.cabackup` first, then install the new APK **over** the old one. Never uninstall first, or records are deleted.

There is no in-app updater in this beta. One later manual update will unlock in-app updates.

See [Install guide](docs/INSTALL.md).

## How this was built

Honest framing: I did not write this app line by line. I directed AI-assisted development — specifying the workflow from real class use, hunting defects on a real phone, rejecting bloat, and making the product calls — with automated checks and external reviews testing the result.

The directing, testing and decisions are mine. Pretending otherwise would be false, and so would pretending the tooling did the judgment.

Atelligance is not AI and is never marketed as AI. It is deterministic logic: the kind software engineers wrote before AI, by mind.

## Build from source

No Gradle, no AndroidX: plain Java + WebView, built with `aapt2`, `javac`, `d8`, `zipalign` and `apksigner`.

Requirements: JDK 17, Android SDK platform 34, build-tools 34.0.0, Node.js 24 for QA.

```sh
cd qa && npm install && npm test && npm run final && cd ..
bash build.sh
```

This builds an unsigned APK in `dist/`. Signing is optional and local through environment variables. Never commit a keystore or passwords. An unsigned or differently signed APK cannot update an official install.

## Roadmap

Not in v2.9.9-beta:

- Opt-in in-app updater
- First-start agreement and choices screen
- Theme switcher
- Manual anonymous usage snapshot, only when the user chooses to send it
- Notifications controlled by type
- Student and teacher companion experiences, slowly and only if the core earns it

Core marking, viewing and export will keep working without internet. Internet will be used only for user-chosen updates or user-chosen anonymous usage reporting.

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
