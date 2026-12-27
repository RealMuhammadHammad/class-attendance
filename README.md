# Class Attendance

**Mark. Export. Defend the record.**

Offline Android attendance for university classes where the instructor
needs an Excel sheet and every subject has an eligibility line.
Everyone starts **Present**; tap the absentees. Records stay on the
phone — no account, no server, no ads, no subscription.

> **Status: public beta candidate, not yet published.**
> **v2.9.9-beta** (versionCode 80) is the current candidate. It
> adds the core View step — **Attendance** tab with List,
> Calendar and Sheet over the same records — and moves Subjects
> setup to More → Subjects · Lectures, because Attendance is
> revisited daily and setup is occasional. Tabs are Today,
> Students, Attendance and More. It supersedes v2.9.8-beta
> before publish after live defects 96–99 (sticky
> toolbar/search/Filter stack, dropdowns close on scroll,
> Sheet totals/% full subject, or selected dates for an explicit range) on top of defects 88–95 (Sheet pickers
> bottom-anchored, sticky tab search, nav roll-away, one
> header system everywhere) plus daily automatic backup
> (one verified copy a day in the chosen folder, latest 7
> automatic kept, manual never pruned), on top of the
> v2.9.5 Sheet defects 71–77
> (blank Name/date columns from WebView table-painting
> tricks; fixed layout, no containment/content-visibility,
> complete rows) on top of defects 55–70:
> Sheet rebuilt full-page for one mandatory subject with
> From–To dates, one native table (no cell recycling),
> date-only columns, one frozen Name+roll column, totals/%
> at the end only, opaque no-ghost transitions, no
> Attendance skeleton, responsive Sheet buttons/options,
> latest-20 Sheet scope with Show all, and Calendar
> content clear of the floating nav;
> v2.8.29-beta fixed the external-QA backfill edit-PIN gap. Release gate: only serious issues block
> (data loss/corruption, security/privacy, crash or dead core
> Mark/View/Export, backup/restore/PIN failure, wrong
> attendance/Excel counts); small cosmetic/minor UX issues ship
> to a post-release backlog instead of looping. See
> the addenda in
> [docs/QA_AUDIT-v2.8.24.md](docs/QA_AUDIT-v2.8.24.md). It is still
> beta: keep a `.cabackup` backup outside the phone.
> Android 8 or newer recommended; Android 5–7 best-effort.
>
> Class Attendance is an independent maker project. It is not a
> university product and carries no university name, logo or
> endorsement; "university" and "CR" (class representative) appear
> only as generic workflow words.

## Why it exists

Marking a register is easy. Defending the record later is the hard
part: a lecture was cancelled, a student was on medical leave, a lab
ran three hours as one block, someone disputes an absence before
exams. Class Attendance is built around that whole workflow, not
just the tap.

## Features

- **Attendance Viewer** — List | Calendar | Sheet from one
  header icon dropdown on the Attendance tab (entry lands on
  List; subject/student View attendance opens Sheet filtered). Calendar is month-only
  with recorded, cancelled and future scheduled lectures kept
  distinct, academic breaks/exams marked, and day → lecture
  roster. Sheet is a full-page in-app Excel matrix for one
  mandatory subject (List/Calendar may show All subjects):
  compact subject + From–To + Export + Back top bar, native
  table filling the viewport, one frozen Name column with roll
  subtitle, date-only column headers (time in roster/aria),
  cells `P`/`A`/**Medical leave**/Cancelled/blank, latest 20
  lectures by default with Show all expand (explicit From–To
  overrides), totals and % at the end only — always the full
  subject (selected dates when a From–To range is set), never
  just the visible latest-20 or month columns, sort roll/name/worst, Below/Warning filter,
  cell → roster, student → stats, Export prefilled in the
  canonical Export hub. Same counted-status eligibility as Excel.
- **Lectures view** (More → Subjects · Lectures) — the weekly
  timetable template only (scheduled slots By day / By subject /
  search, never dated occurrence history): today plain
  **Mark/Open**, past and future weekdays **View** (row tap opens
  the subject Overview), hold a slot for **Edit slot** / Edit
  subject / Export. Recorded lectures stay canonical in
  Attendance; a missed lecture is marked from Today ⋯ →
  Other date / backfill with an explicit date (edit PIN if set). Plain weekday strip, starting on today. **Today knows the lecture** — timetable-aware current/next/missed
  lecture, consecutive periods for the same subject and instructor
  merge into one lecture block with one marking, whether it lasts
  one hour or three.
- **Fast marking** — whole-row tap targets, autosave, search by name
  or roll, type a roll and press Enter to mark absent, medical
  leave per period or per lecture.
- **One-tap instructor Excel** — a real `.xlsx` per subject and
  instructor for a date range: full official rolls, one column per
  lecture block, instructor cells `P`/`A` with **Medical leave
  spelled in full** (never `M`, so it cannot be misread as
  absence), cancelled lectures shown and excluded from
  percentages. Future-dated lectures never count as held.
  Per-student and batch student Excel too.
- **Warnings per subject** — eligibility is per subject, so warnings
  are too. Defaults: 75% eligibility, warn at 80%, minimum 5 counted
  lectures; all configurable. Worst subject first, with how many
  more lectures a student can miss or must attend.
- **Atelligance** — *Knows what your attendance means next.*
  All the app's smartness under one name: Today hero, lecture
  blocks, duplicate protection, warnings, eligibility and
  calendar forecast/context. Deterministic, offline and
  explainable — never AI. From the timetable and an optional
  academic calendar it calculates scheduled possible lectures
  till mid-term and full semester, and each student's
  must-attend / can-miss per subject, labelled *scheduled
  possible*, never a guarantee.
- **Honest corrections** — Cancel lecture (it never happened) is
  distinct from Delete marking (the marking was wrong). Undo,
  whole-day off, backfill, substitute instructors, topics.
- **Edit PIN + change log** — finished lectures and recording a
  missed past lecture are locked behind a PIN if you set one;
  edits and missed-past-lecture creation are logged, including
  retroactive medical-leave/status changes that rewrite finished
  lectures. Today initial marking stays free; a future cancelled
  lecture is planning only (creating it is free, editing /
  converting / deleting it is PIN-gated).
  Restoring a backup cannot reset the PIN attempt throttle. Excel
  always matches the app records; there is no hidden override for
  anyone.
- **`.cabackup` backup** — automatic backup writes one
  readback-verified copy a day **only** to a folder you chose,
  never automatically to Downloads or other shared storage,
  keeping the latest 7 automatic backups; pruning after
  verification touches only those automatic backups, and a
  failure shows in More → Backup. Saving to Downloads happens only when you explicitly
  tap it (Android 10+), manual backups are never pruned, and if
  Share app + backup cannot attach both files the backup is saved
  only in your chosen folder or you are asked — never silently
  written to Downloads. Share backup,
  Share app, and Share app + backup move records to another phone;
  the recipient restores and sets their own PIN. Restore enforces
  size/record-count caps and rejects oversized or hostile files
  without changing existing records. A `.cabackup` is the app's
  backup format, **not encryption** — keep it private.
- **Multiple semesters** — archived semesters stay read-only and
  exportable; students carry forward with a checklist.
- **Custom roll format and thresholds**, duplicate-roll protection,
  bulk student import, Urdu/Unicode names, dark mode, haptics.

## Privacy model

- **Zero Android permissions** in v2.9.9-beta: no INTERNET, no
  account, no analytics, no sync, no server.
- `android:allowBackup="false"` with full-backup and
  data-extraction rules excluding records — Android cloud backup
  and device-to-device transfer do not copy records off the phone.
- Records live in app-private storage with an on-device safety
  mirror and rotating snapshots. Snapshot writes fail closed: if
  a safety snapshot cannot be written, the destructive action
  stops instead of proceeding; the mirror is never overwritten by
  stale data under storage failure.
- Nothing leaves the phone automatically — no automatic upload and
  no automatic write to shared storage. Automatic backup goes
  only to a folder you chose, once a day, latest 7 automatic
  kept, manual backups never pruned. Data otherwise leaves
  only when you
  explicitly export Excel or save/share a backup.
- Backups contain student names, rolls and marks in plain form;
  the edit PIN and recovery answer are never included.
- Lost phone with no off-phone backup means records are gone.
  Save a `.cabackup` somewhere else.

See [docs/PRIVACY.md](docs/PRIVACY.md) and
[docs/TERMS.md](docs/TERMS.md). The same trust pages live in the
app under About: What's new, Privacy Policy, Terms of Use, License
(GPL-3.0-only), Responsibility, and Support.

## Install

No pre-release is published yet — this tree is the release
candidate under final QA and phone drill. Once the GitHub
pre-release exists, download `Class-Attendance-v2.9.9-beta.apk`
from it, verify the SHA-256 published with the release, allow
installs from your browser or Files app when Android asks, and
install. Updating: install the new APK **over** the old one —
never uninstall first, or records are deleted. Save a
`.cabackup` before updating. Until then, build from source
below. See [docs/INSTALL.md](docs/INSTALL.md).

## Build from source

No Gradle, no AndroidX: plain Java + WebView, built with
`aapt2`/`javac`/`d8`/`zipalign`/`apksigner`.

Requirements: JDK 17, Android SDK platform 34, build-tools 34.0.0,
Node.js 20 for QA.

```sh
cd qa && npm install && npm test && npm run final && cd ..
./build.sh            # unsigned APK in dist/
```

Signing is optional and local: set `KEYSTORE_PATH`, `KEY_ALIAS`,
`KEYSTORE_PASSWORD`, `KEY_PASSWORD` in your environment to sign.
Never commit a keystore or passwords. An unsigned or differently
signed APK cannot update an official install. CI builds unsigned
only and verifies zero permissions.

The shipped UI is the bundled `app/src/main/assets/index.html`.
`patch_html.py` adapts a fresh web export into that asset shape and
strips any preview seed data; `./build.sh path/to/export.html`
packages a patched copy without overwriting the repo asset.

## How this was built

Honest framing: I did not write this app line by line. I directed
AI-assisted development — specifying the workflow from real class
use, hunting defects on a real phone, rejecting bloat, and making
the product calls — with automated QA harnesses and external
headless reviews checking the result. The directing, testing and
decisions are mine; pretending otherwise would be false, and so
would pretending the tooling did the judgment.

Atelligance is not AI and is never marketed as AI. It is the kind
of deterministic logic software engineers wrote before AI: by mind.

## Roadmap (post-release — not in v2.9.9-beta)

None of this exists in the current build; it is listed so nobody
mistakes it for shipped behaviour. Each item needs its own
threat-model review before it lands:

- **Opt-in in-app updater** — would add INTERNET and
  REQUEST_INSTALL_PACKAGES, off by default, never required for
  attendance. v2.9.9-beta has zero permissions and updates by
  manual APK install only.
- **Opt-in notifications** — types controlled by the class
  representative (for example a lecture starting or a marking
  reminder), off by default.
- **Manual anonymous usage snapshot** — only if the user chooses
  to send it: coarse buckets with a preview before sending, no
  IDs, and no student/subject/teacher/university data. Until then,
  usage claims cite only GitHub download counts, pilot
  confirmations and classified feedback.
- **Easter eggs** — small, harmless, offline.

Atelligance stays deterministic maths through all of it: not AI,
never marketed as AI.

## License

GPL-3.0-only. Copyright (C) 2026 Muhammad Hammad.
See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). Distributed
modified versions must provide corresponding source under
GPL-3.0-only. Separately, as **project policy — not a GPL
requirement** — forks are asked to rename, use their own
application ID and signing key, and not imply official status or
any university endorsement, so users are never confused about
which build they are trusting with records.

## Contributing and support

- [CONTRIBUTING.md](CONTRIBUTING.md) — scope, QA bar, no student
  data in issues or pull requests.
- [SUPPORT.md](SUPPORT.md) — in-app Report a bug / Suggest a
  feature selectors open a classified, prefilled GitHub issue;
  security/data-loss goes to a private advisory; general contact is
  [LinkedIn](https://www.linkedin.com/in/mhammadpk). There is no
  support email.
- [SECURITY.md](SECURITY.md) — private reporting for security or
  data-loss issues.
- [CHANGELOG.md](CHANGELOG.md) — release history.
