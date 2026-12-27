# Architecture

Plain Java + WebView. No Gradle, no AndroidX.

- `app/src/main/java/com/spark/crattendance/MainActivity.java` —
  activity, WebView host, native bridge (storage mirror, snapshots,
  chosen-folder automatic backup, explicit manual Downloads save,
  share intents with chosen-target grants, haptics, in-app prompt
  sheets), back handling. Automatic backup never targets Downloads
  or shared storage; pruning touches automatic backups only.
- `ShareProvider.java` / `ShareChosenReceiver.java` — read-only,
  non-exported content provider for shared files; grants go only
  to the package the user picks in the chooser and are revoked on
  cleanup.
- `app/src/main/assets/index.html` — the entire UI and domain
  logic as one self-contained asset (the exact shipped snapshot
  for v2.9.9-beta). `patch_html.py` adapts a fresh web export
  into this shape: native download routing, old-WebView polyfills,
  preview-seed stripping, version stamp, anchor verification.
- `build.sh` — `aapt2` compile/link, `javac`, `d8`, `zipalign`,
  optional `apksigner` when signing env vars are set. Unsigned by
  default; CI is unsigned-only and verifies zero permissions.
- `qa/` — Node harnesses that extract the real functions from the
  bundled asset and test rolls, eligibility, Excel generation,
  backup wrapper validation, forecast maths, Warnings, and static
  native/manifest contracts. Fixtures are synthetic dummy
  `.cabackup` files only.

Data model: students stored once with stable internal IDs;
lectures store absent/medical exceptions and Present is derived
from eligibility on the lecture date. Schema migrations are
validated and idempotent; future schemas are rejected untouched.

Atelligance — *Knows what your attendance means next* — is all
the app's smartness: hero, blocks, duplicates, warnings,
eligibility and calendar forecast/context. It is deterministic,
offline and explainable arithmetic over timetable blocks,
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
URLs client-side — opening a URL is user-initiated; the app itself
has no network permission and sends nothing.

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
lectures never count as held. The manifest requests zero
permissions and excludes records from Android cloud backup and
device-to-device transfer (`allowBackup="false"`, full-backup and
data-extraction rules). Post-release roadmap items (opt-in
updater with INTERNET + REQUEST_INSTALL_PACKAGES, opt-in
notifications, manual anonymous usage
snapshot, easter eggs) are not in this build and each needs its
own threat-model review.
