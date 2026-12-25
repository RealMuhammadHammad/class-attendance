# Class Attendance

Offline Android app for marking class attendance lecture by lecture and
producing instructor-ready Excel sheets. Everyone starts **Present**;
tap the absentees. Records stay on the phone.

> **Status: private staging, beta.** This repository holds the
> **v2.8.16-beta** snapshot (versionCode 57) — the last packaged build.
> It is not a stable release. Preview fixes made after that build
> (batch 9/10) are not included yet. No public download is offered
> from this repository, and **no license is granted yet**: the code is
> private staging until a license is chosen for a public release.

## Features

- **Today follows the timetable** — current/next lecture, missed
  lectures, and context-aware marking suggestions. Consecutive
  periods for the same subject merge into one lecture block with one
  attendance marking, whether the block lasts one hour or three.
- **Fast marking** — whole-row tap targets, autosave, search by name
  or roll, mark-all-present, medical leave per period or per lecture.
- **Cancelled lectures and whole-day off** with reasons, undo, and
  convert-back. Wrong marking can be deleted distinctly from
  cancelling a lecture that never happened.
- **One-tap instructor Excel** (`.xlsx`) per subject/instructor and
  date range, plus per-student and batch student Excel files.
  Cancelled lectures and excused medical leave are shown honestly
  and excluded from percentages.
- **Per-subject eligibility** — defaults 75% eligibility / 80%
  warning / minimum 5 held lectures, all configurable. Warnings are
  per subject, because eligibility is per subject.
- **Student and subject stats** with readable trend/distribution
  graphs, legends, and scales.
- **Multiple semesters**, archived semesters read-only, custom
  roll-number format, duplicate-roll protection, bulk student import.
- **Edit PIN** for finished lectures, change log, one chosen
  security question for PIN recovery, undo for destructive actions.
- **Manual JSON backup/restore**, chosen backup folder, and
  Share app / Share app + backup for moving to another phone.

## Privacy and offline model

- **Zero Android permissions.** No INTERNET, no account, no
  analytics, no ads, no sync, no server.
- `android:allowBackup="false"` — Android Auto Backup does not copy
  records off the phone.
- Records live in app-private storage with an on-device safety
  mirror and rotating snapshots.
- Nothing leaves the phone automatically. Data leaves only when the
  user explicitly exports Excel, saves/shares a backup, or shares
  the app — and the chosen share target then controls that copy.
- Backups are plaintext JSON. Treat them like the records they
  contain. See [docs/PRIVACY.md](docs/PRIVACY.md).

## Architecture

Plain Java + WebView, no Gradle and no AndroidX. The Android shell
(`app/src/main/java/com/spark/crattendance/`) provides the WebView,
a JavaScript bridge for storage mirroring, file picking, sharing and
haptics. The app UI and logic ship as one bundled HTML asset
(`app/src/main/assets/index.html`); `patch_html.py` adapts a fresh
web export for native use and fails loudly if its anchors change.
Launcher icons are vector drawables, so the repository is text-only.
Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

Honest framing: this app was built by directing AI-assisted
development — specifying behaviour, hunting defects on a real phone,
making product/design calls, and running adversarial QA — not by
writing every line by hand.

## Build from source

Requirements: JDK 17, Android SDK platform 34 + build-tools 34.0.0,
Python 3.

```sh
export JAVA_HOME=/path/to/jdk17
export ANDROID_SDK_ROOT=/path/to/android-sdk
bash build.sh            # unsigned APK in dist/
```

`bash build.sh` is used instead of `./build.sh` because file-mode
bits may not survive every transfer path.

Signing is optional for a local unsigned build and required for an
installable update. Supply the keystore and passwords only through
environment variables (`KEYSTORE_PATH`, `KEY_ALIAS`,
`KEYSTORE_PASSWORD`, `KEY_PASSWORD`); never commit them. An unsigned
APK cannot update an existing signed install.

## QA

```sh
cd qa
npm install
npm test
npm run final
```

Checks run headlessly against the bundled asset using synthetic
fixtures only — never real student data. Two checks use larger
synthetic dummy backups that are not stored in this repository; they
skip unless `DUMMY_TIMETABLE_BACKUP` / `DUMMY_ALL_VARIETIES_BACKUP`
point at such files. Automated QA does not replace the real-phone
drill: touch, share intents, backup folders, process death and
large-font behaviour must be verified on device before a release is
called stable.

## Install and update safety

Read [docs/INSTALL.md](docs/INSTALL.md) first. Short version: back
up, install the new APK **over** the old app (never uninstall
first — uninstalling deletes the records), confirm records/PIN/
totals survived. Updates must be signed with the same key.
Android 8 or newer is recommended; Android 5–7 is best-effort.

## Roadmap

- Finish and package the current preview defect batch, then pass
  the real-phone drill (install-over, long subject names at large
  font, Excel share/open, edit PIN, Android Back).
- Declare a stable release only after that drill passes; choose a
  license before any public/OSS release.
- Keep the core deterministic and offline: no account, no sync, no
  AI deciding attendance truth.

## Contributing and security

This is a private staging repository; external contributions are not
being accepted yet. Maintainers and invited collaborators should
read [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues
privately per [SECURITY.md](SECURITY.md) — never attach real student
records, backups, or signing material to an issue. General help:
[SUPPORT.md](SUPPORT.md). Release procedure:
[docs/RELEASE_PROCESS.md](docs/RELEASE_PROCESS.md). History:
[CHANGELOG.md](CHANGELOG.md).

## License

No license is granted yet. All rights reserved while this repository
is private staging. A license will be chosen and added before any
public/open-source release; until then, do not redistribute.
