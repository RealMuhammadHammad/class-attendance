# Strict QA audit — v2.8.24-beta

## Verdict: NO-GO

**Do not publish v2.8.24-beta unchanged.** Strict QA found eight
release blockers in record safety, backup privacy, restore
robustness and PIN integrity. None of them needs a redesign; all
of them must be fixed, regression-tested and re-audited before a
public pre-release. That fix milestone is **v2.8.25-beta**
(versionCode 66), described at the end of this document.

This audit uses synthetic dummy data only. Reproduction summaries
are deliberately high-level: no real student data, no secrets, and
no exploit payloads are recorded here.

## The eight blockers

1. **Automatic plaintext backup to Downloads, and pruning could
   touch manual backups.** An automatic backup could write a plain
   `.cabackup` (student names, rolls, marks — the format is not
   encryption) into shared Downloads storage without the user
   choosing that destination, and automatic pruning was not
   confined to automatic backups. Records must never reach shared
   storage on their own, and a backup the user saved by hand must
   never be deleted by housekeeping.
2. **Safety-snapshot failure was silent and the destructive action
   proceeded.** If writing the pre-action safety snapshot failed
   (for example, storage pressure), the app could continue with
   the destructive operation anyway, leaving no way back. A failed
   safety snapshot must stop the action, not be swallowed.
3. **Storage-full could overwrite the safety mirror with stale
   data.** Under storage failure, the on-device safety mirror
   could be replaced by an older copy of the records, silently
   rolling the record back. The mirror must never move backwards.
4. **Future-dated lectures counted as held.** A lecture dated in
   the future could count toward held totals, percentages,
   warnings and forecasts before it happened. Time travel must
   not inflate or deflate anyone's record: future lectures count
   only when their date arrives.
5. **Restore accepted hostile or oversized backups; quota checks
   diverged.** Restore validation did not bound backup size and
   record counts consistently, so a crafted or corrupted file
   could exhaust memory/storage or slip past one check while
   failing another, instead of being rejected cleanly with a
   specific reason and no change to existing records.
6. **PIN throttle could be reset by restore, and retroactive
   medical/status edits were ungated.** Restoring a backup could
   reset the edit-PIN attempt throttle, weakening brute-force
   resistance; and changes to medical-leave periods or student
   status that rewrite finished lectures did not require the edit
   PIN the way direct lecture edits do. Retroactive record
   changes are edits and must be gated like edits.
7. **Timetable rescue could resurrect removed data and lock
   integrity.** The timetable rescue/repair path could bring back
   entries the user had removed, and could leave the data in a
   state that integrity checks then refused — a self-inflicted
   lockout. Rescue must repair forward, never resurrect, never
   lock the user out of their own records.
8. **Legacy pre-update PIN/recovery hashes and broken rescue.**
   Installs upgraded from older betas could carry PIN/recovery
   hashes in a legacy form the current code mishandled, and the
   rescue path for that state was itself broken — risking a
   legitimate user being unable to edit or recover. Upgrades must
   migrate or safely re-establish PIN/recovery, never strand the
   user.

## Sensitive areas not proven (not blockers, not passes)

These could not be proven in headless QA and must not be claimed
as verified until checked on a real phone:

- **`crypto.subtle` fallback** — PIN/recovery hashing behaviour on
  WebViews or contexts where `crypto.subtle` is unavailable.
- **Device-to-device transfer exclusion** — that Android cloud
  backup and device transfer really exclude the records
  (`allowBackup="false"`, `fullBackupContent="false"`, and
  data-extraction rules), on real devices and OEM transfer tools.
- **Share metadata** — exactly what filenames/metadata a shared
  backup or Excel file exposes to the receiving app, beyond the
  file contents the user chose to share.
- **Mirror durability claim** — that the safety mirror survives
  process death, force-stop and storage-full on a real device,
  not just in the harness. Until the phone drill proves it, docs
  describe the mirror as an on-device safety copy, not a
  guarantee.

## Verified good

Strict QA also confirmed, on the v2.8.24-beta candidate:

- **Hash and signing** — the APK matched its published SHA-256 and
  the expected signing certificate; install-over identity intact.
- **Zero Android permissions** — no INTERNET, no storage, no
  notification permission; nothing leaves the phone automatically.
- **Restore totals** — restoring the all-varieties dummy backup
  reproduced the expected record totals exactly (2 / 160 / 13 /
  385 across its record types), with specific, leak-free rejection
  reasons for invalid files.
- **Warnings** — the Warnings list matched the expected dummy
  result exactly: 65 students (45 below + 20 warning).
- **Excel** — the instructor export matrix (120 × 45) matched the
  records cell-for-cell with zero mismatches; shared-strings
  output is standard and opens in mainstream spreadsheet apps.
  Instructor cells use `P`/`A`; medical leave is spelled
  "Medical leave" in full so it can never be misread as absence.
- **F-01 recheck** — the previously tracked F-01 finding was
  re-tested and is closed.
- **XSS** — user-entered names are escaped everywhere they render;
  no script injection through student/subject text was found.
- **Atelligance** — forecast maths (possible lectures till
  mid-term/full semester, must-attend/can-miss) matched hand
  counts. Atelligance is deterministic offline arithmetic, not AI,
  and is never marketed as AI.

## The 0.1% ring: definition mismatch, not a records bug

One display discrepancy was investigated to ground truth: a
progress ring and its numeric label disagreed by 0.1%. The
underlying fraction was 27297/33156 = 82.329…%, which rounds to
**82.3%**. The records and the percentage maths were correct; the
ring and the label were using different definitions (one truncating
or using a different denominator than the other). v2.8.25 unifies
them on a single definition so the ring and the label always
describe the same number. No record, percentage or Excel value was
wrong.

## External QA (partial)

An external headless review of v2.8.24-beta was **partial** — it
hit a usage limit before finishing, so it is evidence, not a pass:

- Upgrade install-over kept data, edit PIN and record totals.
- Warnings list matched exactly.
- Minor: the "Last backup" timestamp could display stale.
- Coverage incomplete where the review stopped; unreviewed areas
  remain unproven, and headless review never substitutes for the
  real-phone drill.

## v2.8.25-beta: fixes and regressions

v2.8.25-beta is the blocker-fix milestone. As implemented in this
milestone (the release coordinator verifies each item against the
packaged APK before anything is published):

1. Automatic backup writes **only** to a folder the user chose —
   never automatically to Downloads or any shared storage. Saving
   to Downloads happens only when the user explicitly taps it.
   Automatic pruning applies only to automatic backups in the
   chosen folder; manual backups are never pruned.
2. Safety-snapshot writes fail closed: if the snapshot cannot be
   written, the destructive action is stopped and the user is
   told, instead of proceeding silently.
3. The safety mirror can no longer be overwritten by stale data
   under storage failure; a failed or older write leaves the
   newest mirror intact.
4. Future-dated lectures never count as held in totals,
   percentages, warnings or Atelligance forecasts until their
   date arrives.
5. Restore enforces consistent size and record-count caps before
   replacing anything; oversized or hostile files are rejected
   with a specific reason, leak no record values, and change
   nothing.
6. Restoring a backup cannot reset the PIN attempt throttle, and
   retroactive medical-leave/status changes affecting finished
   lectures require the edit PIN like any other finished-lecture
   edit (and are change-logged).
7. Timetable rescue repairs forward only: it does not resurrect
   removed entries and cannot leave records in an integrity-locked
   state.
8. Legacy PIN/recovery hashes from pre-update installs migrate or
   are safely re-established, and the rescue path for that state
   works instead of stranding the user.
9. Minor: the progress ring and its percentage label share one
   definition (see the 0.1% note above); "Last backup" display
   refreshes after a backup completes.

Each blocker gets a targeted regression test in the QA harness
that fails on v2.8.24 behaviour and passes on v2.8.25. A fix
without its regression is not done.

## Build cadence (how this milestone is packaged)

Packaging is decided by need, to avoid compute waste:

- **This milestone** (v2.8.25 release-gate blockers) gets the full
  treatment once: signed APK, staging tree, full QA, this audit
  updated, and the phone drill.
- **Future work** defaults to direct source fixes plus lightweight
  targeted tests only — no APK, no staging zip and no full QA run
  for every batch.
- Package an APK only when one of these is true: an explicit
  **Build** call, a 10-task milestone, a blocker / data-loss /
  security fix, external QA needs a build, a phone verdict is
  needed, or a release candidate is being cut.
- No preview cards or preview edits. The loop is direct:
  source → signed APK → phone screenshots/video verdict.

## Phone-only checks remaining

Automated QA cannot prove these; they gate the release:

- Install-over keeping data, PIN and recovery; first-run restore.
- Automatic backup landing only in the chosen folder; manual Save
  to Downloads only on explicit tap; pruning touching automatic
  backups only.
- Share chooser grants and shared-file metadata on a real device.
- Device-transfer / cloud-backup exclusion on a real device.
- Storage-full behaviour: marking survives, mirror never rolls
  back, snapshot failure stops destructive actions.
- `crypto.subtle` availability/fallback on the phone's WebView.
- Touch, haptics, back gesture, dark mode, large font, Excel
  opening in the apps instructors actually use.

## Release gate

v2.8.25-beta may be published as a GitHub pre-release only when
**all** of these hold:

1. All eight blockers fixed, each with a passing regression test.
2. Full QA on the extracted packaged APK asset passes; manifest
   still shows zero permissions.
3. The phone drill above passes on a real device.
4. Release notes and `update.json` carry the real packaged size
   and SHA-256 (no placeholders), and the exact staging tree is
   secret/data scanned and approved before push.
5. Docs claims match the packaged build — backup destinations,
   restore caps, PIN gating, future-lecture guard, Excel `P`/`A`
   plus "Medical leave" spelled in full, privacy exclusions.

Any reopened blocker returns the verdict to NO-GO. Usage claims
after release may cite only GitHub download counts, pilot
confirmations and classified feedback — never invented user
numbers.

---

## Addendum: strict re-audit of v2.8.25-beta → v2.8.26-beta

The v2.8.25 blocker-fix build was re-audited before publication.
Verdict on v2.8.25 as-is: **NO-GO** — three blockers. v2.8.26-beta
(versionCode 67) fixes all three plus the cheap sensitive minors in
the same paths, and takes no other scope. This addendum records the
findings honestly; nothing here is hidden because the fixes landed.

### Blocker 1 — Share app + backup fallback wrote plaintext to Downloads

If the two-file chooser could not launch, the fallback saved the
backup through an "auto" destination: chosen folder if present,
otherwise Downloads/shared storage on Android 10+ — silently, while
the web layer could still report "App + backup ready". The legacy
`saveFile` backup path shared the same "auto" destination.

Fix: the "auto" destination is deleted. The fallback writes only
into the explicitly chosen SAF folder (manual
`Class-Attendance-Backup-` prefix, readback-verified, never
pruned); with no folder — or a failed folder write — it writes
nothing and reports the backup unsaved. The web sheet then states
exactly what was shared/saved where and offers Share backup only,
explicit Save to Downloads (Android 10+ only; not offered on
API 21–28), or Cancel, using the exact prepared backup file.
Legacy `saveFile` backups are chosen-folder only. Regression:
native JVM decision-table check
(`qa/native/ShareFallbackCheck.java`, chooser-failure outcomes for
no-folder and chosen-folder) plus harness/final assertions that no
`"auto"` destination remains.

### Blocker 2 — Student-status PIN gate bypass

The gate keyed on the new date (or reactivation), so **Left
yesterday → Dropped tomorrow** rewrote a past-effective status with
no PIN prompt.

Fix: one `statusChangeNeedsPin(oldStatus, oldDate, newStatus,
newDate)` rule — gate whenever the old non-active effective date is
today/past or unknown, or the new non-active effective date is
today/past, for every status. Future-only old and new dates stay
ungated (counted past lectures alone do not gate a future-dated
change; past marks are preserved exactly). The duplicate-roll
reactivate path uses the same rule. Audit entries record old/new
status and effective dates, and the student-status/added/joined
audit kinds and vias now survive coercion/reload. Exact regression
in `qa/final-v2826.js`.

### Blocker 3 — Stored XSS via hostile student status

A restored student whose `status` was an HTML/event-handler payload
was interpolated unescaped into the Add-student duplicate-roll
preview (`STATUS_STUDENT_LABEL[dup.status] || dup.status`), giving
stored XSS in the WebView with AndroidBridge reachability.

Fix, defence in depth: backup validation refuses an unknown
present student status whole (including undo prior-student copies);
stored-state coercion normalises unknown status to Inactive (never
Active, never raw); one `studentStatusLabel()` helper never returns
a raw restored value and the duplicate preview escapes it anyway.
Enum re-audit: lecture status and undo kind/action are
enum-validated; timetable/slot days must be integers 0–6; hostile
history-field and change-log kind/via entries drop in coercion
(legacy `status` history and `medical` log kind are preserved/
mapped, so old backups still restore); change-log mark from/to and
via rendering are escaped/canonical. Raw-`innerHTML` interpolation
scan found no other restored-string sink. Exact probe: hostile
status restore rejected, coercion Inactive, duplicate preview
inert (final QA + jsdom).

### Same-path minors fixed with the blockers

- Snapshot restore runs the same hostile text/structure caps and
  full `validateBackupData` as a picked backup, before migration
  or counting; damaged snapshots refuse whole, records unchanged.
- Pending automatic backup is generation-cancelled by
  clear-folder, clear-all and rechoose; stale picker results take
  no grant and write nothing; a successful rechoose releases the
  old folder grant, a failed/cancelled one leaves it intact.
- Save to Downloads is gated by a native `canSaveToDownloads()`
  (API 29+); API 21–28 copy offers folder/share instead.
- Delete-semester sealed copy is removed only after the delete
  commit succeeds.
- Support copy states opening the prefilled GitHub link sends the
  text to GitHub in the URL on page load, before submit; free
  text/other-label/summary scrub known student names, rolls,
  subjects, instructors, email/phone/roll shapes and PIN lines;
  prepared-copy warning no longer claims absolute cleanliness.
- README does not advertise a pre-release download before the
  release exists; INSTALL carries the packaged SHA-256.
- Excel sheet names sanitize reserved `History`, leading/trailing
  apostrophes, illegal characters, duplicates and the 31-char cap
  (internal apostrophes kept).
- Future-held lectures: Past tap does not navigate, export ranges
  holding only future-held lectures report no lectures, and
  Atelligance counts each future-held record once as remaining
  possible — never held early, never twice.

### Gate for v2.8.26-beta

Publication still requires: strict affected-path re-audit, full QA
on the extracted packaged asset (harness/final/jsdom/openpyxl/
unsigned staging build/native fallback check), zero permissions,
exact staging secret/data/brand scan with approved file list, and
Spark's phone drill (install-over keeping data/PIN/recovery,
share fallback outcomes, Left-yesterday → Dropped-tomorrow PIN
prompt, future-only status ungated, Save/Share backup destinations,
future time-travel, Samsung haptics/CamScanner Excel). Any reopened
blocker returns the verdict to NO-GO. No push, public visibility
change or release is part of this milestone.

## Second addendum: final strict re-audit of v2.8.26-beta → v2.8.27-beta

The v2.8.26 blocker-fix build was re-audited before publication.
Share-fallback and hostile-status XSS blockers were confirmed
closed; package, staging and core records paths passed. Verdict
on v2.8.26 as-is: still **NO-GO** — one narrow PIN-gate blocker
remained, plus a prototype-key enum flaw. v2.8.27-beta
(versionCode 68) fixes both; no other new scope.

### Blocker: future-only status change removed Warnings membership ungated

The exact v2.8.25 repro (Left yesterday → Dropped tomorrow) was
fixed, but the future-only exemption was not past-neutral: the
status label changes immediately, only the effective date is
future. Active → Left effective tomorrow, with an edit PIN set,
prompted for no PIN yet immediately removed the student from
`activeStudents()`, from Warnings (probe: warnings 1 → 0, active
1 → 0), and added them to the skip list for today's and
backfilled lecture creation. The reverse transition restored
Warnings membership ungated. Counted past marks were unchanged
and the change was audit-logged, but the retroactive-record
deterrent was bypassed.

Fix (the smaller, safer option): the edit PIN is required for
every active ↔ non-active transition regardless of effective
date — single status change, duplicate-roll reactivate, bulk
archive, bulk delete of an active student, undoing a bulk
archive/delete (restoring active membership; the 5-minute edit
session still covers the immediate toast Undo), and bulk-adding
students into a semester that already has counted past lectures
(mirroring the single-add past-joined gate, with audit entry).
Within non-active, the old/new past-date rule is retained. The
one ungated case is documented as truly inert: non-active →
non-active with both effective dates future (Left tomorrow →
Dropped next week) changes no membership, no warning, no skip
list and no counted past lecture, because both left dates sit
after today. Exact probe in final QA: a Below student, PIN set —
Active → Left tomorrow gates; PIN cancel leaves status,
Warnings and the active list untouched; correct PIN applies and
Warnings/active drop. Reverse and inert-relabel cases are
asserted in the same suite.

### Prototype-key enum values

Plain-object enum lookup accepted inherited `Object.prototype`
keys (`toString`, `constructor`, `__proto__`, `hasOwnProperty`,
`valueOf`) as student statuses: they survived restore
validation/coercion, rendered as escaped function/object labels
(not XSS), and made the student silently non-active, suppressing
Warnings from a crafted backup. Similar retained values existed
for undo kinds and change-log kind/via.

Fix: every restored enum map is null-prototype
(`Object.assign(Object.create(null), …)`) — student-status
validation set, coercion status map, undo-kind validation and
coercion sets, change-log kind/via sets, and the status/via
label maps. Prototype keys are now refused whole on restore
(including undo prior-student copies) or dropped/defaulted in
coercion (status → Inactive, unknown undo/log entries dropped,
unknown via → `edit`, labels → Inactive/Edited) exactly like any
other unknown value. Final QA asserts all five prototype keys
across restore, undo and coercion paths, plus label inertness.

### Same-path minors

- Support and diagnostics scrubbing also catches first names
  (name parts), short roll numbers (whole-word), semester names
  and "PIN is …" lines, without shredding ordinary prose;
  Privacy/diagnostics wording no longer overclaims scrubbing —
  known values scrubbed where recognised, check before sharing.
- Unset Screen/Workflow selectors prefill the valid `Other`
  dropdown option instead of an invalid `Not specified` value
  GitHub would drop.
- Stale v2.8.25 references corrected: TERMS, ARCHITECTURE,
  RELEASE_PROCESS (including the prerelease checklist item),
  CONTRIBUTING, issue-template examples, and the legacy
  `patch_html.py` expected version (now 2.8.27-beta).
- Repository data rule: no backup/record data files are staged;
  QA data is generated in memory with generic labels — stated in
  `qa/fixtures/README.md`.

### Gate for v2.8.27-beta

Publication still requires: strict affected-path re-audit
(status/PIN/restore-enum paths and documentation claims), full
QA on the extracted packaged asset (harness/final/jsdom/
openpyxl/unsigned staging build), zero permissions, exact
staging secret/data/brand scan with approved file list, and
Spark's phone drill (install-over keeping data/PIN/recovery;
Below student Active → Left tomorrow prompts PIN and cancel
changes nothing; reverse Left-future → Active prompts;
future-only Left → Dropped does not; undo bulk archive after
the edit session prompts; share fallback outcomes; Save/Share
backup destinations; future time-travel; Samsung
haptics/CamScanner Excel). Any reopened blocker returns the
verdict to NO-GO. No push, public visibility change or release
is part of this milestone.

## Third addendum: Spark phone drill → v2.8.28-beta

v2.8.27-beta passed the narrow strict re-audit (GO pending
phone drill). Spark's phone drill then found four defect
classes, counted individually, plus a template-scope
correction:

1. Subjects tab remembered the Lectures segment across app
   open / tab switch instead of landing on Subjects.
2. Edit PIN paired buttons clipped long labels ("Change
   recovery question" overflowed both sides) — a global
   paired-button fixed-height/nowrap/ellipsis contract.
3. The time-travel toast was a giant centred block with a red
   sliver overlapping the header — not Apple-style; and the
   future backfill sheet left Continue to marking enabled
   after blocking the future date.
4. Lectures By day remembered Friday while today was Saturday
   (dot on Sat, selection on Fri), past rows said Edit, and
   tapping it opened an occurrence sheet listing every
   previous Friday with counts and an Older lectures row
   clipped by a giant Close footer.

Spark's correction: Lectures is the weekly timetable template
only, not occurrence history. Fixes in v2.8.28-beta:
Subjects-tab entry lands Subjects/top; explicit Lectures
entry starts on today's weekday (explicit weekday survives
detail Back/process restore only); the past-occurrence
picker/list is removed entirely (today Mark/Open only,
past/future no action label, hold Edit slot/Edit subject/
Export/Mark extra where valid; Past lectures canonical,
missed dates via Other date/backfill); paired-button labels
wrap app-wide and Edit PIN actions stack; one compact
Apple-style toast component; future held primary disabled
with Record as cancelled enabled; list/info sheets close by
compact X instead of giant Close footers, with sticky-footer
scroll/focus room audited app-wide.

Regressions: `qa/phone-defects-regressions.js` covers the
route/weekday matrix, template-only Lectures (never lists
previous dated occurrences/counts/Older lectures), paired
buttons, toast, future primaries and sheet footers.

### Gate for v2.8.28-beta

Packaged direct-source, no preview: APK 468,687 bytes,
SHA-256 `8cc7da404381ee0f8058df0d88f465e1177afe4923282e89f05e0f18a89bc413`, versionCode 69, same signing certificate as
v2.8.27-beta, zero permissions, dummy seed stripped, extracted
asset byte-identical to staging. QA on the extracted asset:
phone-defect regressions 39/39, harness 380/380, final
225/225, jsdom 34/34 plus Lectures route probe 9/9, openpyxl
61/61 workbooks, unsigned staging build OK. Publication still
requires Spark's phone drill (Subjects/Lectures entry weekday,
template-only rows, Edit PIN buttons, toast, future primary,
sheet last-row/X, install-over data/PIN, share/backup, Excel,
haptics, dark/large font, Back/recents), exact staging
file-list approval, and the settings/keystore checklist. No
push, public visibility change or release is part of this
milestone.


## Fourth addendum: external QA → v2.8.29-beta (scope freeze)

External QA of v2.8.27-beta (Chromium desktop/phone-size with an
Android stand-in, dummy backup only, Pakistan time; no
Android/WebView/device proof) returned **GO for public beta
after a short phone check**, with no blockers found by that
tester. Passed there: same signing key and upgrade keeping
records/PIN; restore totals 2 semesters / 160 students /
13 subjects / 385 lectures; Warnings 65 = 45 Below + 20 Warning;
instructor Excel 154,880 cells and student Excel 120 files /
36,802 lecture rows with zero mismatches; backup round-trip
excluding PIN; PIN gates/throttle/one-question recovery;
support-link scrubbing; zero permissions; hostile names ran no
script or Excel formula.

One decision point: recording a missed past lecture
(Mon 21 Dec 2026) through Edit/backfill created the record
with **no PIN prompt**, while the checklist expected
backfill dated + PIN. Spark treated it as a blocker. A wider
4-teaching-day correction-reason layer, a semester archive
prompt and the external-QA minors (dirty-form guard on Add
students/subject, truncated-backup wording, support-title
scrub, 320px/large-font layout) were explored, then Spark
froze scope to avoid overdoing the app: **v2.8.29-beta ships
backfill/past-creation PIN only**; the rest is deferred
post-release and was reverted/disabled cleanly (no
correction-reason, archive-prompt or minor-expansion code in
this build).

Fix in v2.8.29-beta: recording a missed past lecture, held or
cancelled, needs the edit PIN when one is set on every path
(Other date/backfill, Lectures Mark extra, subject hold,
Today missed yesterday, explicit second lecture), as does
moving a today/future lecture into the past in Edit lecture.
Today initial marking is free; future held stays blocked;
future cancelled creation is planning-only and free, with
edit/convert/delete PIN-gated as a finished record. An exact
duplicate opens the existing record ungated (editing gates in
the roster). PIN cancel — including forgot-PIN/set-PIN
cancel — leaves no record and reopens the backfill draft; a
correct PIN creates exactly once. With no PIN set the gate is
off. Missed-past creation is change-logged
(`lecture-created`/`cancel` via `backfill`, enums preserved
through backup/restore coercion). Regressions:
`qa/backfill-pin-regressions.js` (exact Dec 21 probe).

### Gate for v2.8.29-beta

Packaged direct-source, no preview: APK 468,687 bytes,
SHA-256 `8cc7da404381ee0f8058df0d88f465e1177afe4923282e89f05e0f18a89bc413`, versionCode 70, same signing certificate as
v2.8.28-beta, zero permissions, dummy seed stripped, extracted
asset byte-identical to staging. QA on the extracted asset:
backfill-PIN regressions 18/18, phone-defect regressions
39/39, harness 380/380, final 225/225, jsdom 34/34, openpyxl
61/61 workbooks, unsigned staging build OK. Publication still
requires
Spark's phone drill (install-over data/PIN/recovery; Dec 21
style missed-past held + cancelled PIN cancel/correct; today
free; future cancelled free then edit/convert/delete gated;
duplicate opens; draft intact; share/backup; Excel; haptics;
dark/large font; Back/recents), exact staging file-list
approval, and the settings/keystore checklist. No push, public
visibility change or release is part of this milestone.

## Fifth addendum: Attendance Viewer → v2.9.0-beta

Spark moved the unified Attendance Viewer before public release:
View is core (Mark → View → Export), Attendance is revisited
daily, Subjects setup is occasional. Tabs become Today |
Students | Attendance | More; More → Subjects · Lectures.
Release gate: only serious issues block (data loss/corruption,
security/privacy, crash/dead core Mark/View/Export,
backup/restore/PIN failure, wrong attendance/Excel counts);
small cosmetic/minor UX ships to a post-release backlog.

Builder QA (unproven until strict re-audit + phone drill):
viewer jsdom regressions cover tab order/entry reset, Calendar
month/week/today/scheduled/break, Sheet windowed matrix oracle
vs countedStatus, sort/filter, Export prefill + Back, cell →
roster Back, student stats Back, Today shortcut, More →
Subjects segment/weekday/Back, subject/student shortcuts,
search aliases, archived read-only, hostile names, cold Today.
Known ship-with-minor candidates are classified in the builder
report; blockers, if any, stop the release.

Builder candidate: v2.9.0-beta, versionCode 71, 476,855 bytes,
SHA-256 `8cc7da404381ee0f8058df0d88f465e1177afe4923282e89f05e0f18a89bc413`, same signing certificate as v2.8.29-beta,
zero permissions, extracted asset byte-identical to staging.
Gate: strict re-audit + Spark phone drill + external QA;
only serious issues block, minors backlog post-release.

## Sixth addendum: phone polish defects 1–10 → v2.9.1-beta

Spark's v2.9.0-beta phone drill found ten polish defects,
collected and fixed in source, packaged on his explicit Build
call as v2.9.1-beta (versionCode 72), superseding v2.9.0-beta
before publish. No new scope.

1. Subjects header + sat in a grey box → bare icon, global
   header-action audit.
2. Subjects | Lectures could not swipe → segment swipe both
   ways (edge/vertical/focused-search exclusions; main-tab
   swipe stays suspended inside popups by design).
3. Subjects header title misaligned → shared centred header
   grid independent of parent/action widths.
4. Subject filter sheet giant/full-height → compact shared
   picker with internal scroll.
5. Selected row edge-to-edge grey band → check + semibold
   only, inset hairlines preserved.
6. Giant Cancel footer → standard 50px grouped action.
7. Viewer toolbar mystery icons → labelled List/Calendar/
   Sheet and Group buttons.
8. Long selector had no search/scroll affordance → search
   above eight options, active-selection subtitle, scrollbar.
9. Sheet column order → exact Excel layout Name | Roll No. |
   lecture dates | Present | Absent | Medical leave |
   Attendance %, frozen Name/Roll/header; XLSX export order
   unchanged (Roll No. | Name | dates | totals).
10. Roster filter label/count stacked inconsistently → one
    line, same baseline, equal height, sideways scroll at
    narrow width / large font; shared chips audited.

Builder QA: viewer 64/64 (source and extracted APK asset),
phone-defects 45/45, backfill PIN 18/18, harness 380/380,
final 225/225 on extracted asset, jsdom 34/34, openpyxl
61/61 generated workbooks, unsigned staging build OK.
One stale harness marker updated to the locked Atelligance
subtitle ("Knows what your attendance means next.") and the
What's new previous-entry assertion to 2.9.0-beta; intent
unchanged. Signed v1+v2+v3, zipalign OK, zero permissions,
minSdk 21/targetSdk 34, certificate identical to v2.9.0-beta,
extracted asset byte-identical to staging, dummy seed absent
(one comment mention only).

Builder candidate: v2.9.1-beta, versionCode 72, 480,951 bytes,
SHA-256 `2fcca6c6601ad84ef63a6753247a975bc5a4169ab75b370da60c525e73a19b39`.
Gate: Spark polish retest → full Be Apple audit → internal
strict QA → external QA → release; only serious issues block,
small issues ship to post-release backlog (updater, then
fixes; theme switcher with updater). No push, public
visibility change or release in this milestone.

## Seventh addendum: phone polish/performance defects 11–30 → v2.9.2-beta

Spark's v2.9.1-beta phone drill produced defects 11–30,
collected source-only, packaged once on his call as
v2.9.2-beta (versionCode 73), superseding v2.9.1-beta before
publish. Serious classification: Sheet scroll failure (14)
and Attendance/whole-app stutter (27–28) are core View
blockers until phone retest proves the fixes; the rest are
polish. No new scope beyond viewer polish/performance.

11. Viewer toolbar List/Group overlap+clip → toolbar wraps,
    Group label shortened, no overlap at narrow/large.
12–13. Stacked filter cards + long subject wrap → one compact
    grouped surface, then defect 29 redesign below.
14. Sheet very unresponsive/laggy/can't scroll → root causes:
    tab swipe handlers claimed horizontal drags over the
    Sheet, every scroll frame recomputed sheetData() and
    rebuilt the scroller via innerHTML (momentum/node lost
    29/30 steps in profile). Fixes: .sheet-scroll pan-x
    pan-y + swipe handlers always yield to it, persistent
    scroller/table, bucketed window updates via rAF passive
    listener, sheetData cached by dataVersion+filter key.
15. Sheet not full size → full-height table below compact
    toolbar, bottom-nav clearance.
16. Date header repeated full subject → date+time only,
    subject/instructor in title/aria/filter context.
17. Name/Roll too wide/tall → Excel density Name 112 /
    Roll 84 / dates 56 / totals 52 / % 64 / rows 44,
    two-line name clamp, P/A centred.
18. Sort/Filter "Choose" placeholder → picker pipe-options
    translated to option HTML; defaults Roll / All students.
19–23. Calendar header overlap, filters eating top, tall
    boxed day cells + scheduled word-break, giant empty
    card, crowded Month/Week hierarchy → one-line titles,
    Today separate, Month/Week own row, borderless dot day
    cells, grouped compact day rows, compact empty row.
24–26. Week range vertical wrap, duplicate Scheduled copy,
    giant day card → "28 Dec – 3 Jan 2027" one line,
    duplicate removed, grouped row.
27–28. Attendance lag + whole-app stutter → List windowed
    60 rows + Show more/sentinel, inactive viewer DOM
    destroyed, Attendance never idle pre-rendered,
    renderAll skips inactive Attendance, instructor options
    cached, one viewerLectures pass per Calendar render.
    Dummy jsdom metrics: boot DOM 7016 → 2551 nodes;
    Students 142.5 → 84.7ms, Attendance 324.9 → 103.8ms;
    List entry 317 → 60 rows; sheetData x20 350.7 → 0.5ms
    (160x385) cached; scroller node survives 30/30 scroll
    steps. Phone smoothness remains Spark's verdict.
29. Huge full-width pill/card filters → permanent search +
    compact Filter button + active-filter subtitle only;
    Subject/Semester/Instructor/Dates in a filter sheet
    with Apply/Clear, defaults hidden, same in Calendar
    and Sheet.
30. "No lectures Sunday" grammar → "No lectures on Sunday.";
    calendar/sheet empty states and snapshot plurals audited.

Builder QA: viewer 96/96 (source and extracted APK asset),
phone-defects 45/45, backfill PIN 18/18, harness 380/380,
final 225/225 on extracted asset, jsdom 34/34, openpyxl
61/61 generated workbooks, unsigned staging build OK.
Signed v1+v2+v3, zipalign OK, zero permissions,
minSdk 21/targetSdk 34, certificate identical to v2.9.1-beta
(65b5e5de…0f90fc), extracted asset byte-identical to
staging, dummy seed absent.

Builder candidate: v2.9.2-beta, versionCode 73, 485,047 bytes,
SHA-256 `c4ded0e967f560ccf40c1dfe7e8c3efa86ca4f3f780b375e0f3122b00c90a4fb`.
Gate: Spark polish retest (Sheet scroll + tab swipe
smoothness are the serious checks) → full Be Apple audit →
internal strict QA → external QA → release; only serious
issues block, small issues ship to post-release backlog
(updater, then fixes; theme switcher with updater). No
push, public visibility change or release in this milestone.


## Eighth addendum: live defects 31–44 + Month-only → v2.9.3-beta

Spark's v2.9.2-beta video/screenshots produced defects 31–44,
collected source-only and packaged once on his call as
v2.9.3-beta (versionCode 74), superseding v2.9.2-beta before
publish. Calendar simplified to Month only by Spark's choice.

31–36. Toolbar clip, ghost tab/view overlap, Sheet ghost
rows/columns, All students wrap, duplicate Sheet search,
unclear selected view → wrapping toolbar, opaque surfaces +
transform cleanup, persistent Sheet DOM pool with stale-ID
clearing, one-line Options value, one contextual search,
visible check + semibold dropdown selection.
37–40. Sheet scroll area/goal visibility/filter redundancy/
clutter → immersive full-height Sheet, whole table surface
scrolls, frozen Name 96 / Roll 72, sticky Attendance %,
compact top bar + Options, permanent controls reduced.
41–43. Semester/instructor filter questions + pop transitions
→ Subject + Dates only, instructor derived from subject,
archived read-only banner, spring roll transform/opacity
with cleanup + reduced-motion.
44. Attendance swipe in/out stutter → entry shell/skeleton
first, heavy render deferred 215ms + rAF until settle,
rapid leave cancels pending render, leaving destroys heavy
pane DOM, List initial window 60 → 24 (Show more +48),
history computed cache, nav-pill geometry cache (no layout
reads on cache hit), passive touchmove + rAF transform-only.
jsdom metrics: entry shell 2,563 DOM nodes / 6 skeleton rows /
0 lecture rows; settled List 24 rows / 2,906 nodes; Sheet pool
30 window updates ~0.9–1.0s jsdom, 247 cells, 3,892 nodes.
Phone swipe smoothness remains Spark's verdict.

Builder QA: viewer 119/119 (source and extracted APK asset),
phone-defects 45/45, backfill PIN 18/18, harness 380/380,
final 225/225 on extracted asset, jsdom 34/34, openpyxl
61/61 generated workbooks, unsigned staging build OK.
Signed v1+v2+v3, zipalign OK, zero permissions,
minSdk 21/targetSdk 34, certificate identical to v2.9.2-beta
(65b5e5de…0f90fc), extracted asset byte-identical to
staging, dummy seed absent.

Builder candidate: v2.9.3-beta, versionCode 74, 493,239 bytes,
SHA-256 `cfcdcb5604cde159121a47119e07afe4b01de10ea084489918da42644c27f9f4`.
Gate: Spark phone retest (Attendance swipe in/out, Sheet
scroll/ghosting, Calendar Month-only) → full Be Apple audit →
internal strict QA → external QA → release; only serious
issues block, small issues ship to post-release backlog
(updater, then fixes; theme switcher with updater). No push,
public visibility change or release in this milestone.

## Ninth addendum: live defects 45–54 + Sheet full-page → v2.9.4-beta

Spark's v2.9.3-beta video produced defects 45–54, collected
source-only and packaged once as v2.9.4-beta (versionCode 75),
superseding v2.9.3-beta before publish. Sheet architecture
changed on Spark's direction: one subject at a time, full page.

45–50. Transition ghost overlap, Sheet recycling ghost/blank/
duplicate rows, clipped search, options/picker overlap with
nav/keyboard, totals/% header overlap, clipped filter subtitle
→ opaque instant tab/view swaps, native single table (no
row/column recycling), icon-expand student search, sheets above
nav/keyboard with safe-area, fixed-width opaque totals/%,
wrapping active-filter subtitle.
51–54. Sticky % leaving two thin date columns, time-labelled
columns, All Subjects Sheet config, poor goal visibility →
sticky % removed (% end column only), date-only headers (time
in roster/aria), All Subjects removed from Sheet (mandatory
one-subject picker + From–To dates; List/Calendar keep All
subjects), one frozen Name column with roll subtitle (~132px),
64px date columns, subject/instructor/students/lectures summary.
Sheet full-page: main nav, large title and viewer toolbar
hidden; compact Back + subject + Dates + search + Filter +
Options + Export top bar; table fills remaining viewport;
landscape rules; Back returns exact Attendance origin.
jsdom fixture metrics: Sheet first render ~572ms, 120x41 =
4,920 cells, 30 native scroll events ~1ms with no re-render,
Sheet-state DOM 14,301 nodes; student Sheet 1 row / 41 cells.
Phone momentum/ghosting remains Spark's verdict.

Builder QA: viewer 130/130 (source and extracted APK asset),
phone-defects 45/45, backfill PIN 18/18, harness 380/380,
final 225/225 on extracted asset, jsdom 34/34, openpyxl
61/61 generated workbooks, unsigned staging build OK.
Signed v1+v2+v3, zipalign OK, zero permissions,
minSdk 21/targetSdk 34, certificate identical to v2.9.3-beta
(65b5e5de…0f90fc), extracted asset byte-identical to
staging, dummy seed absent.

Builder candidate: v2.9.4-beta, versionCode 75, 493,239 bytes,
SHA-256 `429592df94d4ea8c214a6192fe10c50bb01fd79c74b6590e56f16f1819392f9c`.
Gate: Spark phone retest (Sheet full-page scroll/ghosting,
tab/view transitions, landscape/keyboard) → full Be Apple
audit → internal strict QA → external QA → release; only
serious issues block, small issues ship to post-release backlog
(updater, then fixes; theme switcher with updater). No push,
public visibility change or release in this milestone.

## Tenth addendum: live defects 55–70 → v2.9.5-beta

Spark's v2.9.4-beta phone drill produced defects 55–70,
collected source-only and packaged once as v2.9.5-beta
(versionCode 76) on his Build call, superseding v2.9.4-beta
before publish. No new scope; viewer regression repair only.

55. Attendance skeleton flash in/out → skeleton removed,
windowed List cached as real DOM (filter/search/group/dates/
limit/scroll preserved), idle-warmed, instant opaque entry.
56–62. Sheet toolbar blank subject pill/Export clipped,
huge Name/cells (3 dates visible), Attendance % wrap,
options freeze, Recent lectures grey-bar overlap, header
"Attend…" ellipsis, context height → icon-only toolbar with
labelled subject picker, density Name 112 / dates 52 /
rows 44, nowrap options with off-tap coalesced rebuild,
spaced Recent grid, icon + List/Calendar/Sheet parent,
zero-height context.
63–64. Sheet Filter/all buttons dead → root cause Filter
backdrop inside `.viewer-controls`, hidden by immersive
Sheet; backdrop moved out, hidden backdrops never intercept,
Sheet excluded from tab-swipe, topbar above table, cells
plain td with delegated tap. All buttons tap-tested.
65. Calendar day card hidden behind floating nav, unreachable
→ bottom clearance, subject wrap, Held clear.
66–68. Filter popup subject clipped, tall sheet, giant Apply
→ compact popup, two-line clamp, paired Clear/Apply.
69. Sheet tap freeze ~1s (4,920 synchronous cells) →
latest-20 lectures default + Show all (From–To overrides,
totals match visible columns), detached table cache LRU 2,
idle prewarm, incremental rAF/idle row chunks. jsdom:
tap-to-first-rows 16–22ms, max chunk ~14–18ms.
70. Today mystery calendar icon removed (duplicate route).

Builder QA: viewer 159/159 (source and extracted APK asset),
phone-defects 45/45, backfill PIN 18/18, harness 380/380,
final 225/225 on extracted asset, jsdom 34/34, openpyxl
61/61 generated workbooks, unsigned staging build OK.
Signed v1+v2+v3, zipalign OK, zero permissions,
minSdk 21/targetSdk 34, certificate identical to v2.9.4-beta
(65b5e5de…0f90fc), extracted asset byte-identical to
staging, dummy seed absent.

Builder candidate: v2.9.5-beta, versionCode 76, 501,431 bytes,
SHA-256 `c314f515082a9f9937bfce1b6ec7dd702de80b0ca3f0ed5dc0b6597822a40c36`.
Gate: Spark phone retest (Attendance swipe no skeleton,
Sheet buttons/options/filter, Sheet tap no freeze, Calendar
scroll clear of nav) → full Be Apple audit → internal strict
QA → external QA → release; only serious issues block, small
issues ship to post-release backlog (updater, then fixes;
theme switcher with updater). No push, public visibility
change or release in this milestone.

## Eleventh addendum: live defects 71–77 → v2.9.6-beta

Spark's v2.9.5-beta Sheet screenshots produced defects 71–77,
collected source-only and packaged once as v2.9.6-beta
(versionCode 77) on his Build call for the Sunday-night
(27 Dec 2026) release target, superseding v2.9.5-beta before
publish. No new scope; viewer regression repair only.

71–73/77. Sheet Name column blank/huge, only first date
column painted, totals/% under date headers, tall blank
columns → root cause `content-visibility:auto` +
`contain-intrinsic-size` on table rows and `contain:layout
paint`/`contain:layout style` on scroller/table breaking
WebView table painting, compounded by incremental
chunk-appended rows leaving partial paint states. Fix:
plain fixed table layout with explicit colgroup widths
(Name 112, dates/totals/% 52, table width = sum), no
containment/content-visibility on the matrix, 44px rows,
opaque sticky Name column, complete rows in one table
insert; latest-20 scope plus detached cache/prewarm keep
the normal Sheet tap a node swap (jsdom tap cache swap
~14ms, 120 rows, 2,400 cells; Show-all/cache-miss complete
synchronous render, phone feel still Spark's verdict).
74. Subject picker "C…" → readable short label (first word
when long, initials fallback), full name in title/aria;
duplicate Dates icon hidden, Filter owns subject+dates.
75. Duplicate search magnifier → one magnifier, search-open
swaps toggle to close X.
76. Picker/options ghost overlap → opaque, instant, no
animation/transition/transform over the matrix.

Builder QA: viewer 165/165 (source and extracted APK
asset), phone-defects 45/45, backfill PIN 18/18, harness
380/380, final 225/225 on extracted asset, jsdom 34/34,
openpyxl 61/61 generated workbooks, unsigned staging build
OK. Signed v1+v2+v3, zipalign OK, zero permissions,
minSdk 21/targetSdk 34, certificate identical to v2.9.5-beta
(65b5e5de…0f90fc), extracted asset byte-identical to
staging, dummy seed absent.

Builder candidate: v2.9.6-beta, versionCode 77, 501,431 bytes,
SHA-256 `6339a86803497d8a92aaa6f52cb6277d278945f7459ff4572dc16e31615c2287`.
Gate: Spark phone retest (Sheet names/dates/totals paint,
horizontal scroll sticky alignment, Show-all tap feel,
subject label, search close, picker ghosting, Attendance
swipe) → full Be Apple audit → internal strict QA →
external QA → release Sunday night 27 Dec 2026; only
serious issues block, small issues ship to post-release
backlog (updater, then fixes; theme switcher with
updater). No push, public visibility change or release in
this milestone.

## Twelfth addendum: live defects 78–87 → v2.9.7-beta

Spark's v2.9.6-beta phone video showed the Sheet still
catastrophic: all P/A/Cancelled cells stacked vertically in
the first date column, names sparse in huge blank rows,
totals under date headers, headers desynced on horizontal
scroll, subject picker a full-screen occupier with keyboard,
movement stuttery/brick; student stats Recent lectures had
white outline/double hairlines, centred subjects and Last
absent clipped. Defects 78–87 were collected source-only and
packaged once as v2.9.7-beta (versionCode 78) on Spark's
Build call for the Sunday-night 27 Dec 2026 release target
and Monday CR deployment, superseding v2.9.6-beta before
publish. No new scope; viewer regression repair only.

78–82/84. Root cause proven in headless Chromium with the
app's own CSS: `.sheet-cell-btn` still carried
`display:flex` from when cells were buttons, so plain `<td>`
cells left the table grid and stacked at the first date
column with 880px rows. Fix: explicit
`display:table/table-header-group/table-row-group/table-row/
table-cell` for every table part, sticky header + Name only,
no transform/will-change/animation on scroller or immersive
ancestors, native momentum scroll. Packaging re-verified in
real Chromium (390×844, synthetic fixture): all parts
compute real table display, 25 columns cell x = header x
exactly, 45px rows, totals/% aligned at the end, names and
rolls visible, screenshot eyeballed; scrolled screenshot
sticky Name/header hold with no desync.
83. Subject picker full-screen + auto keyboard → compact
bottom sheet (62dvh cap, search only over 16 subjects,
never autofocused); options opaque/compact above matrix.
85–87. Recent lectures UA button outline removed (one
grouped inset container, hairline dividers), subject/date
left with status right, Last absent stacked label over
left-wrapping value.

Builder QA: viewer 172/172 (source and extracted APK
asset), phone-defects 45/45, backfill PIN 18/18, harness
380/380, final 225/225 on extracted asset, jsdom 34/34,
openpyxl 61/61 generated workbooks, unsigned staging build
OK, real Chromium Sheet geometry/screenshot OK. Signed
v1+v2+v3, zipalign OK, zero permissions, minSdk 21/
targetSdk 34, certificate identical to v2.9.6-beta
(65b5e5de…0f90fc), extracted asset byte-identical to
staging/Android canonical, dummy seed absent.

Builder candidate: v2.9.7-beta, versionCode 78, 501,431 bytes,
SHA-256 `ef2821e2766e1a050508b03be19887ed05e269755374e83d567ae527afbd8cc0`.
Gate: Spark phone verdict Sunday morning (Sheet alignment/
scroll feel and Show-all, subject picker height/no keyboard,
options overlap, Recent lectures hairlines/alignment, Last
absent wrap, Attendance swipe) → full Be Apple audit →
internal strict QA → external QA → serious blockers only →
exact-file approval → push → public prerelease Sunday night
27 Dec 2026 → CR deployment Monday 28 Dec 2026. Small
issues ship to post-release backlog (updater, then fixes;
theme switcher with updater). No push, public visibility
change or release in this milestone.


## Thirteenth addendum — v2.9.8-beta (defects 88–95 + daily backup)

88–90. Sheet subject picker / Filter / Options bottom-anchored
safe-area sheets (55dvh cap, 50px Cancel, flexing list clear
of footer); no floating middle sheet or table strip.
91. Tab search (Students, Attendance controls, More,
Subjects popup) sticks under the 52px compact bar on an
opaque band; never half-clipped.
92. Scroll-end clearance explicit (nav + float gap + safe-area
+ breathing room, scroll padding); About/last rows clear nav.
93. Floating nav rolls down on 28px accumulated scroll past
56px (More short range included), always shows at top,
returns slowly (480ms) on 12px reverse; Sheet immersive
excluded; transform/opacity only.
94. One header system: 52px bar, parent left fixed slot,
title optically centred same baseline, actions right fixed
44px slots (grid 1fr auto 1fr), subtitle under title only.
Real Chromium 390x844 dark synthetic fixture: tabs scrolled
and popups Subjects/Warnings/Export/Backup/Data/
Preferences/Utilities/About/student stats all title centre
offset 0, title top 15, bar 52, parent left 8, actions
right 382; screenshots eyeballed; no page errors.
95. Edit PIN grouped inset rows (Edit PIN On, Recovery
question On / Change PIN / Recovery question / Remove red
row, hairlines, chevrons, no nested card/giant CTAs);
Preferences Revert red grouped row; single primary form
CTAs retained. Chromium screenshot eyeballed.
Daily automatic backup: one readback-verified .cabackup per
local calendar day into the chosen folder only (never
Downloads/share), latest 7 automatic kept, prune after
verifyWrittenBackup (length/SHA-256/wrapper/counts) matching
the automatic prefix only so manual backups are never
deleted; failure retries after 1h, persistent status in
More -> Backup plus toast; Privacy/Help/What's new updated.

Builder QA: viewer 175/175, phone-defects 64/64, backfill
PIN 18/18, harness 380/380, final 225/225, jsdom 34/34 on
extracted asset, Samsung-compat source checks pass (Excel
generator untouched this build), real Chromium headers/
Sheet/More/nav/PIN screenshots OK, no page errors. Signed
v1+v2+v3, zipalign OK, zero permissions, minSdk 21/
targetSdk 34, certificate identical to v2.9.7-beta
(65b5e5de...0f90fc), extracted asset byte-identical to
staging/Android canonical, dummy seed absent (comment
example only).

Builder candidate: v2.9.8-beta, versionCode 79, 505,527 bytes,
SHA-256 `e85909a033f9e8f6e10abe2ace20581b2bd9e76e28a52978940caa82b8025377`.
Gate: Spark phone verdict Sunday morning (Sheet scroll,
pickers bottom, search sticky, nav roll/reveal, headers,
Edit PIN rows, daily backup status/folder) -> full Be
Apple audit -> internal strict QA -> external QA ->
serious blockers only -> exact-file approval -> push ->
public prerelease Sunday night 27 Dec 2026 -> CR
deployment Monday 28 Dec 2026. No push/release here.


## Fourteenth addendum — v2.9.9-beta (defects 96–99)

96–98. v2.9.8 phone video: Attendance List scroll ghost
overlap of large title/search/filter/toolbar, Sheet
dropdown fragment stuck over the list, sticky layering
broken. Root cause: toolbar stuck top:0 under the 52px
compact bar while search/Filter stuck top:52px painted
over its dropdown. Fix: toolbar + search + Filter in one
opaque .viewer-sticky-stack (sticky top:52px, z55 below
topbar z60), menus inside the stack, group heads in-flow
in the tab, dropdowns close on scroll (capture listener,
nested Sheet/menu scroll excluded), tap outside and view
change. Tabs audited: Students/More search already sticky
opaque; one sort menu exists.
99. External QA v2.9.7 NO-GO, serious: Sheet latest-20
totals/%/colour recounted visible columns only. Fix:
sheetRowHtml uses full sheetData row counts (same
countedStatus oracle as Excel/Warnings); visible columns
stay latest 20; scope bar and total headers label
"Totals: full subject" (selected dates for explicit
range). Oracle test proves visible recount differs while
DOM totals equal full row.
Minors: truncated backup wording "damaged or
incomplete" (reason-coded caps validator); 320px Sheet
topbar Export visible (40px icon buttons, subject min
64px); Help/README missed lecture Today menu named.

Builder QA: viewer 179/179 (source + extracted asset,
incl. defect 99 oracle and 96–98 sticky/menu tests),
phone-defects 64/64, backfill PIN 18/18, harness
380/380, final-v299 225/225 extracted, openpyxl
instructor workbook recount 119 rows 0 mismatches,
Samsung-compat ALL PASS, unsigned staging build OK,
secret/brand scan clean.
Real Chromium 390x844 synthetic fixture: view menu full
over search/Filter; scrolled stack top 52 height 154
opaque rgb(242,242,247), compact title, menu closed, no
ghost/fragment; Sheet latest 20 of 21, scope "Totals:
full subject", DOM totals equal oracle; 320px Export
rect right 308 of 320 fully visible. Signed v1+v2+v3,
zipalign OK, zero permissions, minSdk 21/targetSdk 34,
certificate identical (65b5e5de...0f90fc), extracted
asset byte-identical, dummy seed absent.

Builder candidate: v2.9.9-beta, versionCode 80,
505,527 bytes, SHA-256 `27a9f17ac8ce55501e365d335a6f04ec13e88031e3ead3cba7f773f96cc67988`.
Gate: Spark phone verdict -> full Be Apple audit ->
internal strict QA -> external QA -> serious blockers
only -> exact-file approval -> push -> public prerelease
Sunday night 27 Dec 2026 -> CR deployment Monday
28 Dec 2026. No push/release here.
