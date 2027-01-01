# Changelog

All notable changes to Class Attendance. v2.9.9-beta was the
public beta; releases are stable-only from v3.0.1. versionCode
only ever increases.

## Unreleased

Nothing yet.

## 3.0.1 — 2026-12-27

First stable release. Install manually once over
v2.9.9-beta; that beta has no updater. Renamed from the
3.0.0 tester builds before public release (external QA
advice, approved by Spark) so bug reports name one build
unambiguously; no public 3.0.0 was ever released.

- Deleted lectures disappear from Attendance List, Calendar,
  Sheet, Past lectures, stats, warnings and Excel at once, and
  wait in More → Recently deleted (newest first) until restored
  exactly or deleted forever by hand. No automatic purge;
  restoring over a live lecture for the same slot is blocked.
  Toasts float above the bottom nav, never over the page title.
- Native-only GitHub stable updater: daily background check
  without opening the app, reboot reschedule, notification,
  Today banner, dots on More and More → Updates, and a full
  Updates screen with Check now, last checked, size and changes.
- Normal alerts on by default with an honestly labelled off
  switch; crucial safety updates still check in the background.
  Normal Later reminds in 3 days with no skip. Crucial updates
  cannot be skipped, remind daily and keep their banner until
  installed — but marking, viewing, backup and export are never
  blocked.
- Wi-Fi downloads automatically; mobile data asks unless allowed.
  Progress, cancel and resume are supported.
- Before install, a fresh backup is written to the chosen folder
  (or Downloads if none is chosen) and read back verified. A
  failed verified backup blocks install. Android still asks for final install confirmation.
- Exactly five Android permissions, all for the updater:
  INTERNET, ACCESS_NETWORK_STATE, RECEIVE_BOOT_COMPLETED,
  POST_NOTIFICATIONS and REQUEST_INSTALL_PACKAGES. No storage,
  contacts, location or other permissions.
- Downloads are verified for package, newer versionCode, exact
  size, SHA-256, pinned signing certificate, minSdk and that
  five-permission allowlist. Bad files are deleted.
- WebView hardening: CSP and request interception keep the page
  off the network even though the native updater holds INTERNET.
  File access stays enabled only so the bundled app page itself
  can load; content access, file access from file URLs and
  universal access from file URLs are all off, mixed content is
  blocked, SSL errors are cancelled, and the native bridge
  enforces file caps/allowlists. The page cannot network and
  cannot reach arbitrary files.
- First-start choices/agreement and What's new after update.
- Add students opens directly with Roll range /
  One by one: range, Extra rolls, Skip these rolls and one
  ordered names box, with a read-only roll–name preview.
- Core marking, viewing, warnings, backup and Excel work without
  internet. No student records are sent for update checks.

## 2.9.9-beta — 2026-12-26

Live phone defects 96–98 plus external-QA defect 99,
packaged on Spark's Build call. Supersedes v2.9.8-beta
before publish.

- Defects 96–98 (v2.9.8 phone video): Attendance toolbar +
  search + Filter are one opaque sticky stack under the
  compact bar; the view/group dropdowns paint above the list
  inside it and close on scroll, tap outside and view change
  (no Sheet-item fragment ghosting over the list); group
  heads are in-flow in the tab instead of sticking behind
  the stack.
- Defect 99 (external QA NO-GO on v2.9.7): Sheet totals, %,
  colour and Below/Warning use the full subject row counted
  by sheetData — the same oracle as Excel/Warnings — while
  visible columns stay latest 20 or one month. Scope bar
  labels “Totals: full subject”; with an explicit From–To
  range, totals/%/colour count the selected dates instead
  (“Totals: selected dates”); month pagination changes only
  visible columns, never that selected-dates total.
- Minors: a truncated backup now reads “damaged or
  incomplete”, not “too large or too complex”; Sheet topbar
  fits 320px (Export no longer cut); Help/README document
  Today ⋯ → Other date / backfill for a missed lecture.

## 2.9.8-beta — 2026-12-26

Live phone defects 88–95 plus daily automatic backup,
packaged once on Spark's Build call for the Sunday-night
release target and Monday CR deployment. Supersedes
v2.9.7-beta before publish.

- Daily automatic backup: one readback-verified `.cabackup`
  per local calendar day, only into the folder the user
  chose (never Downloads/share), latest 7 automatic
  backups kept, pruning matches the automatic prefix only
  after verification so manual backups are never deleted.
  Failure retries after an hour and shows as a persistent
  status in More → Backup (Automatic daily row) plus a
  toast; Privacy/Help/What's new updated.
- Defect 95: Edit PIN is grouped inset rows (status
  On/On, Change PIN, Recovery question, Remove red row,
  hairlines/chevrons, no nested card or giant CTAs);
  Preferences Revert is a red grouped row. Single primary
  form CTAs stay filled.
- Defect 94: one header system everywhere — 52px bar,
  parent left in a fixed slot, title optically centred on
  the same baseline, actions right in fixed 44px slots
  (grid 1fr auto 1fr), subtitle under the title only
  without moving the baseline. Audited in real Chromium
  across tabs, student/roster, About, Utilities,
  Preferences, Export, Backup, Data, Subjects, Warnings.
- Defects 91–93 (v2.9.7 More screenshot): tab
  search fields (Students, Attendance controls, More, Subjects
  popup) stick directly under the compact bar on an opaque
  band instead of clipping half under it while scrolling;
  scroll-end clearance is explicit (measured nav height + float
  gap + safe-area + breathing room, scroll padding to match)
  so the last row rests fully above the floating nav; the nav
  rolls down and fades on 28px of accumulated downward scroll
  past the large-title zone on every main tab — short pages
  like More (~64px range) included — always shows at the top,
  and returns slowly (480ms transform/opacity) on a slight
  12px reverse scroll. Sheet immersive never rolls the nav.
- Defects 88–90 (v2.9.7 Sheet subject picker):
  subject picker no longer floats in the middle reserving
  floating-nav space while immersive Sheet hides the nav; it is
  a bottom-anchored safe-area sheet capped at 55dvh with compact
  48px rows, standard 50px Cancel, and a flexing scroll list
  clear of the footer so the last row is fully reachable.
  Filter and Options sheets use the same bottom anchoring in
  immersive Sheet mode: fixed inset-0 dim backdrop, zero sheet
  margin, no table strip visible below the sheet.

## 2.9.7-beta — 2026-12-26

Live phone defects 78–87, packaged once on Spark's Build
call for the Sunday-night release target and Monday CR
deployment. Supersedes v2.9.6-beta before publish.

- Defects 78–84 (v2.9.6 Sheet video): P/A/Cancelled cells stacked
  vertically in the first date column, names sparse in huge blank
  rows, totals under date headers, headers desynced on horizontal
  scroll, row alignment broken, movement stuttery. Root cause
  proven in headless Chromium with the app's own CSS:
  `.sheet-cell-btn` still carried `display:flex` from when cells
  were buttons, so plain `<td>` cells left the table grid and
  stacked at the first column with 880px rows. Fix: explicit
  `display:table/table-header-group/table-row-group/table-row/
  table-cell` for every table part, sticky header + Name only,
  no transform/will-change/animation on scroller or immersive
  ancestors, native momentum scroll. Subject picker is a compact
  bottom sheet (62dvh cap, search only over 16 subjects, never
  autofocused, so no keyboard/full-screen occupier); options
  sheet opaque and compact above the matrix.
- Defects 85–87 (student stats): Recent lectures rows lost the UA
  button outline/double hairlines (one grouped inset container,
  hairline dividers only), subject/date left-aligned with status
  right, Last absent stacked label over left-wrapping value.

## 2.9.6-beta — 2026-12-26

Live phone defects 71–77, packaged once on Spark's Build
call for the Sunday-night release target. Supersedes
v2.9.5-beta before publish.

- Defects 71–77 (v2.9.5 Sheet screenshots): blank Name column,
  only first date column painted, totals under date headers,
  tall blank columns. Root cause: `content-visibility:auto` +
  `contain-intrinsic-size` on table rows and `contain:layout
  paint` on scroller/table break WebView table painting, and
  incremental chunk rows left partial paint states. Fix: fixed
  table layout with explicit colgroup widths (Name 112, dates/
  totals/% 52), no containment/content-visibility on the
  matrix, complete rows in one table insert (latest-20 scope +
  detached cache/prewarm keep the tap a node swap), subject
  picker short label with full name in title/aria (duplicate
  Dates icon hidden, Filter owns subject+dates), search-open
  single magnifier with close X, pickers/options opaque and
  instant with no ghost transition.

## 2.9.5-beta — 2026-12-26 (superseded before publish)

Live phone defects 55–70, packaged once on Spark's Build
call. Supersedes v2.9.4-beta before publish.

- Defect 69: Sheet tap freeze fixed. Default Sheet scope is the
  latest 20 lectures with Show all expand (explicit From–To
  overrides; >62 columns still paginate by month); totals/% then
  matched the visible columns (superseded by defect 99 above). The table DOM is cached detached per
  subject/date/sort/filter/search/%/scope (LRU 2), idle-prewarmed
  in chunks after Attendance entry, and cache misses paint
  topbar/header/first rows in the tap frame then append rows in
  time-sliced rAF/idle chunks — no synchronous 4,920-cell build.
  Cells remain plain td.
- Defect 70: Today top mystery calendar icon removed (duplicate
  of the Attendance tab Calendar route); ellipsis kept.

- Defects 63–68: Sheet Filter backdrop moved out of
  `.viewer-controls` (immersive Sheet hid that ancestor, so
  Filter/Dates appeared dead); hidden backdrops never intercept
  taps, Sheet excluded from tab-swipe, topbar above table, no
  backdrop animation over the matrix, cells are plain table
  cells instead of 4,920 buttons, Clear in Sheet resets dates
  only (subject mandatory), date changes rebuild off-tap.
  Calendar/List bottom clearance above floating nav, calendar
  subject titles wrap with Held state clear. Filter popup
  compact: subject value two-line clamp, paired Clear/Apply.
 
- Defect 55: Attendance skeleton removed entirely. The
  windowed List pane is cached as real DOM (filter, search,
  group, dates, visible limit and scroll preserved across
  swipe/tap out and back and Calendar/Sheet visits), warmed
  invisibly during idle time; entry is an instant opaque swap
  to real rows, and a stale cache re-renders synchronously
  before paint. Calendar/Sheet DOM is still destroyed when
  inactive.
- Defects 56–62: Sheet toolbar icon-only Filter/Options/
  Export/Dates/Search with a labelled compact subject picker
  (value always paints, nothing clipped; search owns the bar
  while open); Sheet density Name 112 / dates+totals+% 52 /
  rows+header 44; Sheet options labels never wrap and option
  taps schedule the table rebuild off the tap (coalesced,
  no backdrop animation freeze); student Recent lectures are
  a spaced grouped grid (date | subject | status | chevron);
  Attendance parent header is icon + List/Calendar/Sheet
  instead of "Attend…"; Sheet context row is zero-height
  screen-reader context.

## 2.9.4-beta — 2026-12-26

Live phone defects 45–54 + Sheet full-page redesign, packaged
once. Supersedes v2.9.3-beta before publish.

- Defects 45–54 + Sheet full-page: opaque instant tab/view
  transitions; Sheet rebuilt as one native subject-scoped table
  (no row/column recycling, native momentum scroll,
  content-visibility rows); mandatory one-subject picker +
  From–To dates (All subjects remains List/Calendar only);
  one frozen Name column with roll subtitle (~132px), 64px
  date-only headers, totals/% at the end only (never sticky);
  icon-expand student search; options/picker sheets above
  nav/keyboard; filter subtitle wraps. Sheet is immersive
  full-page: main nav/large title hidden, compact subject +
  dates + Export + Back top bar, table fills remaining
  viewport, landscape friendly, Back returns exact Attendance
  origin.

## 2.9.3-beta — 2026-12-26 (superseded before publish)

Live phone defects 31–44 + Calendar Month-only, packaged once
on Spark's call. Supersedes v2.9.2-beta before publish.

- Toolbar Group label never clips; tab/view transitions use
  opaque surfaces + cleanup, no ghost overlap; dropdown
  selected view/group shows check + semibold.
- Sheet: persistent DOM pool (scroll mutates nodes, no
  duplicate/ghost rows or columns), immersive full-height
  table, whole surface scrolls, one student search, compact
  top bar + Options (Sort/Filter/%), frozen Name 96 / Roll
  72, date columns 58, sticky Attendance % toggle.
- Filters ask Subject + Dates only; semester/instructor rows
  removed (current semester context, instructor derived from
  subject). Calendar Month only; Week mode removed.
- Transitions: smooth spring roll restored, transform/opacity
  only, rapid-switch cleanup, reduced-motion respected.
- Defect 44 Attendance swipe: entry paints lightweight shell/
  skeleton, heavy List/Calendar/Sheet render deferred until
  switch settles (215ms + rAF), rapid leave cancels, leaving
  destroys heavy pane DOM, List initial window 24, history
  computed cache, nav-pill geometry cache, passive touchmove
  + rAF transform-only drag. jsdom entry shell 2,563 nodes,
  settled List 24 rows / 2,906 nodes.
- Zero permissions, same signing, offline core unchanged.
  Gate: Spark phone retest, full Be Apple audit, internal
  strict QA, external QA; only serious issues block release.

## 2.9.2-beta — 2026-12-26 (superseded before publish)

Phone-polish + performance candidate from Spark's v2.9.1-beta
drill (defects 11–30 collected, one consolidated build).
Supersedes v2.9.1-beta before publish; no new scope beyond
viewer polish/performance.

- Viewer toolbar can never overlap/clip; Attendance filters
  redesigned: permanent search + compact Filter button +
  active-filter subtitle only, Subject/Semester/Instructor/
  Dates inside a filter sheet with Apply/Clear, defaults
  hidden. No giant full-width pill/card filters in List,
  Calendar or Sheet.
- Sheet serious scroll fix: nested pan-x/pan-y scroller,
  tab/segment swipe handlers always yield to it, persistent
  scroller node, bucketed window rendering, cached sheet
  data (dataVersion + filter key), full-height table,
  Excel density Name 112 / Roll 84 / dates 56 / rows 44,
  date+time headers (subject/instructor in title/aria),
  Sort/Filter defaults Roll / All students.
- Calendar compact: one-line month/week titles
  (28 Dec – 3 Jan 2027), Today separate, Month/Week own
  row, borderless dot day cells, grouped compact day rows,
  no duplicate Scheduled copy, compact empty row.
- Performance: List windowed to 60 rows with Show more /
  sentinel expansion, inactive viewer DOM destroyed,
  Attendance never idle pre-rendered, instructor options
  cached, one viewer-lectures pass per Calendar render.
  Dummy metrics (jsdom): boot DOM 7016 → 2551 nodes,
  Attendance entry List 317 → 60 rows, sheetData repeat
  17.5ms → ~0ms cached, scroller node survives scroll.
- Grammar: "No lectures on Sunday.", calendar/sheet empty
  states and snapshot plurals audited.
- Zero permissions, same signing, offline core unchanged.
  Gate: Spark polish retest, full Be Apple audit, internal
  strict QA, external QA; only serious issues block release.

## 2.9.1-beta — 2026-12-26 (superseded before publish)

Phone-polish candidate from Spark's v2.9.0-beta drill
(defects 1–10 collected, one consolidated build). Supersedes
v2.9.0-beta before publish; no new scope.

- Subjects header + is a bare icon (global header-action
  audit); Subjects | Lectures swipe both ways with edge,
  vertical-scroll and focused-search exclusions; popup header
  titles centred independent of parent/action widths.
- Shared select picker compact: internal scroll, search above
  eight options, active-selection subtitle, selected row is
  check + semibold with no edge-to-edge band, standard 50px
  Cancel. Viewer toolbar labelled (List/Calendar/Sheet and
  Group), no mystery icons.
- Sheet columns exact Excel layout: Name | Roll No. | lecture
  date columns | Present | Absent | Medical leave |
  Attendance %, frozen Name/Roll/header. XLSX export order
  unchanged (Roll No. | Name | dates | totals).
- Roster filter chips one line: label + count same baseline,
  equal height, sideways scroll at narrow width / large font
  instead of wrapping; shared chip/segmented counts audited,
  aria labels carry count + noun.
- Zero permissions, same signing, offline core unchanged.
  Gate: Spark polish retest, full Be Apple audit, internal
  strict QA, external QA; only serious issues block release.

## 2.9.0-beta — 2026-12-26 (superseded before publish)

Attendance Viewer candidate. Spark's call: View is core
(Mark → View → Export), Attendance is revisited daily and
Subjects setup is occasional, so the tabs change. Release gate:
only serious issues block; small cosmetic/minor UX ships to a
post-release backlog (updater first, then fixes).

- Tabs Today | Students | Attendance | More. Attendance entry
  (tap/swipe/retap) lands on List at the top; an explicit
  Calendar/Sheet choice holds for that visit and detail Back
  returns exact. Today calendar icon opens Attendance Calendar.
- Viewer List | Calendar | Sheet via one header icon dropdown,
  no stacked switchers. List keeps the former Past lectures
  grouping/search/deleted-undo behaviour. Calendar month/week,
  recorded/cancelled/future-scheduled distinct (future held
  never counted or markable), academic break/exam markers,
  subject/instructor/search/date filters, day list, lecture
  roster, Today jump, swipe months/weeks. Sheet frozen
  Name/Roll + header, windowed rows/columns, P/A/Medical
  leave/Cancelled/blank cells, totals/%, subject/instructor/
  date/student search, sort roll/name/worst, Below/Warning
  filter, cell → roster, student → stats, Export prefilled in
  the canonical Export hub (student-subset filter must be
  cleared before export, so Excel never silently differs).
- More → Subjects (Subjects · Lectures) opens the existing
  Subjects | Lectures page; entry lands Subjects segment,
  explicit Lectures starts today's weekday, Back returns More
  exact. Subject Overview and student stats gain View
  attendance (Sheet filtered, Back exact).
- Shared counted-status eligibility (join/left, medical
  excused, cancelled/future-held uncounted, archived read-only)
  across List/Calendar/Sheet/Excel; hostile names escaped.
- Zero permissions, same signing, offline core unchanged.
  v2.8.29-beta is superseded before publish; phone drill,
  strict re-audit and external QA gate publication.

## 2.8.29-beta — 2026-12-26 (superseded before publish)

External-QA integrity-fix candidate, scope-frozen. External QA
of v2.8.27-beta was GO except one decision point: recording a
missed past lecture (Mon 21 Dec 2026 in the test) through
backfill created the record with no edit-PIN prompt. Spark
treated that as a blocker, then froze scope to this fix only:
a 4-teaching-day correction-reason layer, a semester archive
prompt and the external-QA minors are deferred post-release.
No push/public/release in this milestone.

- Recording a missed past lecture needs the edit PIN when one
  is set — held or cancelled, every path (Other date /
  backfill, Lectures Mark extra, subject hold, Today missed
  yesterday, explicit second lecture). Moving a today/future
  lecture into the past in Edit lecture takes the same PIN.
- Today initial marking stays free. Future held lectures stay
  blocked ("We don't believe in time travel."). A future
  cancelled lecture is planning only: creating it is free;
  editing, converting or deleting it needs the edit PIN when
  one is set, and held conversion stays blocked.
- An exact duplicate occurrence still opens the one existing
  record with no PIN for merely opening it; editing its marks
  gates in the roster. No copy is created.
- Cancelling the PIN (including forgot-PIN / set-PIN cancel)
  leaves no record and reopens the backfill draft intact;
  a correct PIN creates exactly once. With no PIN set the
  gate is off, as Privacy/Help state.
- Missed-past-lecture creation is written to the change log
  (`lecture-created`/`cancel` via `backfill`) and survives
  backup/restore coercion.
- Zero permissions, same signing, offline core unchanged.
  v2.8.28-beta is superseded before publish; phone drill gates
  publication.

## 2.8.28-beta — 2026-12-26 (superseded before publish)

Phone-drill defect-fix candidate. Spark's v2.8.27 phone drill
found navigation/template/sheet defects; all are fixed here
with targeted regressions (`qa/phone-defects-regressions.js`).
No new scope, no push/public/release in this milestone.

- Subjects entry: entering/re-entering the Subjects tab (cold
  open, tap, swipe, active retap) lands on the Subjects segment
  at the top, never a remembered Lectures segment. Explicit
  Lectures entry (segment tap or deep link) always starts on
  today's weekday; a weekday picked during a visit survives
  detail Back in that visit and process restore, never tab
  re-entry. Midnight rollover follows the calendar unless a
  sheet/detail origin is open.
- Lectures is the weekly timetable template only: scheduled
  slots By day / By subject / search, today Mark/Open, past and
  future weekdays carry no action label (row tap = subject
  Overview), hold keeps Edit slot / Edit subject / Export and
  Mark extra where valid. The past-occurrence picker listing
  every previous Friday is removed entirely — recorded past
  lectures stay canonical in Past lectures / subject recent,
  and a missed date is marked via Other date / backfill with
  an explicit date.
- Edit PIN paired buttons no longer clip ("Change recovery
  question" overflowed): paired/equal action labels wrap with
  auto height app-wide; Edit PIN actions are stacked grouped
  rows (Change PIN / Recovery question / Remove separate).
- Toasts are one compact Apple-style floating banner (bare
  icon, left title/subtitle, hairline, subtle shadow, above
  sheet footer/nav, no red sliver/header overlap), including
  "We don't believe in time travel. Future lectures can't be
  marked yet."
- Future backfill/Edit: Continue/Open/Save for a future held
  lecture is disabled grey with the plain time-travel state;
  Record as cancelled / View cancelled stays enabled;
  today/past dates re-enable.
- Sheet footer audit: list/info sheets (subject action list,
  batch files, diagnostics, prepared report, student status)
  close by compact X + backdrop/Back instead of a giant Close
  footer clipping the last row; action sheets keep the separate
  Apple Cancel, form sheets keep paired Cancel/primary; sticky
  footers stay opaque to the sheet edge with scroll/focus room
  so the last row/field is fully reachable.
- Status counts calmer: number carries semantic colour, noun
  muted; dark chevron contrast raised.
- Zero permissions, same signing, offline core unchanged.
  v2.8.27-beta is superseded before publish; phone drill gates
  publication.

## 2.8.27-beta — 2026-12-25 (superseded before publish)

Final re-audit blocker-fix candidate. Strict re-audit of
v2.8.26-beta held it **NO-GO** for one remaining PIN-gate bypass
plus a prototype-key enum flaw; both are fixed here with exact
regressions (see the second addendum in
[docs/QA_AUDIT-v2.8.24.md](docs/QA_AUDIT-v2.8.24.md)). No other
new scope.

- Student-status PIN gate completed: membership changes
  immediately even with a future effective date (Active → Left
  tomorrow left Warnings/active/skip lists at once), so every
  active ↔ non-active transition requires the edit PIN when one
  is set, whatever the dates. The one ungated case is truly
  inert: non-active → non-active with both dates future (Left
  tomorrow → Dropped next week) changes no membership, warning
  or counted past lecture. Undoing a bulk archive/delete
  (restoring active membership), bulk-adding into a semester
  with counted past lectures, and bulk-deleting an active
  student gate the same way, with audit entries.
- Prototype-key enum hardening: restored enum maps (student
  status, undo kind, change-log kind/via, status/via labels)
  are null-prototype, so crafted values like `toString`,
  `constructor` or `__proto__` are refused on restore or
  dropped/defaulted in coercion like any other unknown value —
  never inherited from `Object.prototype`, never silently
  non-active, never rendered as a function/object label.
- Support/diagnostics scrubbing also catches first names,
  short roll numbers, semester names and "PIN is …" lines;
  unset Screen/Workflow selectors prefill the valid `Other`
  dropdown option; scrub wording no longer overclaims —
  check before sharing.
- Zero permissions, same signing, offline core unchanged. Still
  a candidate: strict affected re-audit and the phone drill gate
  publication.

## 2.8.26-beta — 2026-12-25 (superseded before publish)

Re-audit blocker-fix candidate. Strict re-audit of v2.8.25-beta
found three blockers; all three are fixed here with exact
regressions (see the addendum in
[docs/QA_AUDIT-v2.8.24.md](docs/QA_AUDIT-v2.8.24.md)). No other
new scope.

- Share app + backup chooser-failure fallback never silently
  writes the plaintext backup to Downloads/shared storage: it
  saves only into the explicitly chosen folder (manual prefix,
  never pruned) or reports the backup unsaved and asks Share
  backup only / explicit Save to Downloads (Android 10+) /
  Cancel. Outcomes report exactly what was shared/saved where.
- Student-status PIN gate: changing a status whose old effective
  date is today/past (or unknown) requires the edit PIN whatever
  the new status/date — including Left yesterday → Dropped
  tomorrow. (Superseded by 2.8.27: membership flips gate at any
  date.) Audit
  entries carry old/new status and effective dates and survive
  reload.
- Stored-XSS hardening: unknown student status in a backup is
  refused whole; stored unknown status coerces to Inactive;
  status labels never render a raw restored value. Lecture
  status and undo shapes are enum-validated; hostile history /
  change-log entries drop in coercion.
- Same-path minors: snapshot restore runs the full hostile caps
  and validation of a picked backup; pending automatic backup is
  generation-cancelled by clear-folder/clear-all/rechoose and a
  successful rechoose releases the old folder grant; Save to
  Downloads is not offered on Android 5–9; delete-semester sealed
  copy is removed only after the delete commits; support reports
  scrub known names/rolls/subjects/instructors and state that
  GitHub receives prefilled text when the page opens; Excel sheet
  names sanitize reserved `History`/apostrophes; future-held
  lectures do not open from Past, never export, and count once
  as remaining possible in Atelligance.
- Zero permissions, same signing, offline core unchanged. Still
  a candidate: strict affected re-audit and the phone drill gate
  publication.

## 2.8.25-beta — 2026-12-25 (superseded before publish)

Blocker-fix public beta candidate. Strict QA held v2.8.24-beta as
**NO-GO** (see [docs/QA_AUDIT-v2.8.24.md](docs/QA_AUDIT-v2.8.24.md));
this milestone fixes all eight blockers, each with a regression
test, and takes no other new scope.

- Automatic backup writes only to a folder the user chose — never
  automatically to Downloads/shared storage. Manual Save to
  Downloads only on explicit tap. Automatic pruning touches only
  automatic backups; manual backups are never pruned.
- Safety snapshots fail closed: a failed snapshot stops the
  destructive action instead of proceeding silently. The safety
  mirror is never overwritten by stale data under storage failure.
- Future-dated lectures never count as held in totals,
  percentages, warnings or Atelligance forecasts.
- Restore enforces consistent size/record-count caps; oversized
  or hostile backups are rejected with a specific reason and
  change nothing.
- Restoring a backup cannot reset the edit-PIN attempt throttle;
  retroactive medical-leave/status changes affecting finished
  lectures require the edit PIN and are change-logged.
- Timetable rescue repairs forward only — no resurrecting removed
  entries, no integrity lockout. Legacy pre-update PIN/recovery
  hashes migrate or are safely re-established, with a working
  rescue path.
- Progress ring and percentage label share one definition (the
  0.1% ring discrepancy was a definition mismatch, not a records
  bug); "Last backup" display refreshes after a backup.
- Android cloud backup and device-to-device transfer exclude
  records (`allowBackup="false"`, full-backup and data-extraction
  rules). No automatic upload or automatic shared-storage write.
- Instructor Excel cells are `P`/`A`; "Medical leave" is spelled
  in full. Atelligance remains deterministic maths, not AI.
- Zero permissions, no internet, no updater, no notifications in
  this build. Post-release roadmap items (opt-in updater,
  notifications, Calendar/Sheet view, manual anonymous usage
  snapshot, easter eggs) are not in this build.

## 2.8.24-beta — 2026-12-25 (NO-GO, superseded before publish)

Release-freeze candidate held by strict QA and **not published
unchanged**; superseded by 2.8.25-beta above. Kept here as
history.

- Lectures replaces Timetable: today plain Mark/Open, past weekday
  Edit opens dated occurrence sheet/backfill, future view-only,
  By subject parity. Straightforward edit path for past lectures.
- Global centred page titles; About redesigned as grouped rows.
- About trust pages: What's new (structured notes), Privacy
  Policy, Terms of Use, GPL-3.0-only License warning,
  Responsibility with data-loss ownership and redress (recovery
  help, priority fix, honest disclosure; no money, academic
  outcome or record-recreation promise).
- Support selectors: Report a bug / Suggest a feature classify by
  category, screen/severity or need/workflow and open a prefilled
  GitHub issue (`[Category][Severity]` / `[Feature][Need]` title,
  structured body), with copy-prepared-report fallback. Security
  issue goes to a private advisory. General contact is LinkedIn;
  GitHub contact only for support, no email. Diagnostics are
  counts/version/platform only, never student data.
- Retains guidance purge, Warnings declutter, Save direct/Share
  backup, `.cabackup`-only, native-prompt sheets, Excel
  shared-strings, Samsung haptics.
- Zero permissions, no internet, no updater in this build.

## 2.8.23-beta — 2026-12-25

Declutter public-beta candidate (superseded before release).

- Guidance purge: help cut from 89 rows/17 topics to 36/11, help
  icons removed from self-evident screens, no duplicate sheet
  titles or giant Close buttons. Warnings list decluttered:
  one-line summary, wider subject text, compact rows.
- Timetable: By day / By subject is an icon dropdown beside
  search, plain weekday strip, compact Mark/Open actions.
  Subjects | Timetable is the only primary segmented control.
- No native Android dialogs: prompts are in-app sheets; choosing
  a backup folder opens the system picker directly.
- Save backup writes `.cabackup` directly to the chosen folder or
  Downloads — no share popup. Share backup added beside Share app
  and Share app + backup. `.cabackup` is the only backup format.
- Excel uses standard shared strings for wider renderer
  compatibility; Samsung haptic mapping strengthened.
- Tagline: *Mark. Export. Defend the record.*
- Zero permissions, no internet, no updater in this build.

## Earlier beta builds (private)

2.8.x betas were private test builds. Milestones they established:

- Atelligance academic calendar and must-attend/can-miss forecast,
  plus a strict UX state contract (tab/back/scroll/draft restore).
- Lecture blocks: consecutive same-subject periods are one marking.
- One-name subjects displayed in full; Warnings filter/sort sheet.
- Storage-failure data-loss fix in the on-device safety mirror,
  verified by external headless QA.
- Apple HIG-style design reset: grouped lists, hairlines, large
  titles, squircle, monochrome with semantic colour only, bare
  SVG icons, no emojis, no pink.
- Medical leave excused and excluded from percentages, spelled
  in full in Excel; email warnings and app-open lock removed as
  over-engineering.
- Edit PIN with one chosen security question, change log, undo,
  cancel vs delete marking, whole-day off, batch student Excel,
  share app + backup.
