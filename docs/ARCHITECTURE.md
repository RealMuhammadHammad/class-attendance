# Architecture

Plain Java + WebView. No Gradle, no AndroidX.

- `app/src/main/java/com/spark/crattendance/MainActivity.java` —
  activity, WebView host, native bridge (storage mirror, snapshots,
  chosen-folder automatic backup, explicit manual Downloads save,
  share intents with chosen-target grants, haptics, in-app prompt
  sheets), back handling. Automatic backup never targets Downloads
  or shared storage; pruning touches automatic backups only.
- `UpdateManager.java` / `UpdatePolicy.java` /
  `UpdateJobService.java` / `UpdateBootReceiver.java` /
  `UpdateActionReceiver.java` / `UpdateProvider.java` —
  native-only GitHub stable updater. Daily persisted JobScheduler
  check, boot/package-replaced reschedule, notification actions,
  Wi-Fi/mobile policy, resume, verification (package, versionCode,
  size, SHA-256, pinned cert, minSdk, permission allowlist),
  verified-backup gate, and installer handoff. The page receives
  state only; it cannot supply a URL or file.
- `ShareProvider.java` / `ShareChosenReceiver.java` — read-only,
  non-exported content provider for shared files; grants go only
  to the package the user picks in the chooser and are revoked on
  cleanup.
- `web-src/` — UI and domain logic split into ordered part files
  (`head/`, `css/`, `body/`, `js/`, see `SPLIT-STATUS.md`).
  `tools/assemble-web.py` joins them in `web-src/manifest.txt`
  order into the single packaged asset; separate local css/js
  files are blocked by the page CSP and native file-access-off,
  so assembly keeps the shipped page byte-identical.
- `app/src/main/assets/index.html` — the assembled asset (exact
  shipped snapshot for v3.0.1); gate checks parts == asset.
  `patch_html.py` adapts a fresh web export
  into this shape: native download routing, old-WebView polyfills,
  preview-seed stripping, version stamp, anchor verification.
- `build.sh` — `aapt2` compile/link, `javac`, `d8`, `zipalign`,
  optional `apksigner` when signing env vars are set. Unsigned by
  default; CI is unsigned-only and verifies the exact updater
  permission allowlist.
- `qa/` — Node harnesses that extract the real functions from the
  bundled asset and test rolls, eligibility, Excel generation,
  backup wrapper validation, forecast maths, Warnings, and static
  native/manifest contracts. Fixtures are deterministic
  synthetic data generated in memory; no backup or record data
  files are kept in the repository.

Data model: students stored once with stable internal IDs;
lectures store absent/medical exceptions and Present is derived
from eligibility on the lecture date. Schema migrations are
validated and idempotent; future schemas are rejected untouched.

Atelligance — *Knows what your attendance means next* — is all
the app's smartness: hero, blocks, duplicates, warnings,
eligibility and calendar forecast/context. It is deterministic,
on-device and explainable arithmetic over timetable blocks,
academic-calendar dates and recorded lectures; never AI, no
network, results labelled *scheduled possible*.

UI surfaces: tabs Today | Students | Attendance | More.
Attendance Viewer (List | Calendar | Sheet, one root moved
between the Attendance tab and the Attendance popup for
subject/student shortcuts so Back stays exact; full-page native subject-scoped Sheet
matrix (one mandatory subject, From–To dates, no cell
recycling); shared counted-status eligibility with Excel).
More → Subjects page with Subjects | Lectures segments
(weekly timetable template only — scheduled slots, today
Mark/Open, past/future weekday View via subject Overview, hold
Edit slot/Edit subject/Export; no dated occurrence history,
Attendance canonical, missed dates via Other date/backfill),
centred
header grid rule, About trust pages (What's new structured
RELEASE_NOTES, Privacy, Terms, License, Responsibility) and
Support selectors that build classified prefilled GitHub issue
URLs client-side — opening a URL is user-initiated. The WebView
cannot network (CSP + request interception); only native updater
code talks to GitHub, and it sends no student records.

Trust boundaries: the WebView loads only the bundled asset;
user-entered names are escaped everywhere they render; Excel
output is formula-injection safe (instructor cells `P`/`A`,
"Medical leave" spelled in full); backup restore validates magic,
format version, checksums, counts, dates and duplicates, and
enforces size/record-count caps before replacing anything,
rejecting with a specific reason that leaks no record values and
changing nothing. Restoring cannot reset the edit-PIN attempt
throttle; retroactive medical/status edits to finished lectures
are PIN-gated and change-logged. Safety snapshots fail closed and
the mirror is never overwritten by stale data. Future-dated
lectures never count as held. The manifest requests exactly
five updater permissions (INTERNET, ACCESS_NETWORK_STATE, RECEIVE_BOOT_COMPLETED, POST_NOTIFICATIONS and REQUEST_INSTALL_PACKAGES) and excludes records from Android
cloud backup and device-to-device transfer
(`allowBackup="false"`, full-backup and data-extraction rules).
Anonymous usage counts are not in v3.0.1 and need their own
threat-model review plus explicit opt-in.
