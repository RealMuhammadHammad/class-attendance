# Class Attendance v2.9.9-beta

**Mark. Export. Defend the record.**

Public beta candidate (versionCode 80), superseding v2.9.8-beta
before publish. Independent maker project; no university name,
logo or endorsement.

## What's new

- **Live defects 96–98** — Attendance toolbar, search and
  Filter are one opaque sticky stack under the compact
  header; view/sort dropdowns close on scroll, tap outside
  and view change; no menu fragment or title ghost over
  the list.
- **External-QA defect 99 (serious)** — Sheet visible
  columns may be latest 20 or one month, but totals, % and
  colour count the full subject and are labelled
  "Totals: full subject", matching Excel and Warnings.
  With an explicit From–To range, totals, % and colour count
  the selected dates instead ("Totals: selected dates");
  month pagination changes only the visible columns, never
  that selected-dates total.
- **Minors** — truncated backup says damaged or
  incomplete; 320px Sheet topbar keeps Export visible;
  Help/README name Today ⋯ → Other date / backfill.

- **Attendance tab** — List | Calendar | Sheet over the same
  records, so viewing attendance no longer means exporting
  Excel first. Entry lands on List;
  subject/student View attendance opens Sheet
  filtered, Back exact.
- **Calendar** — month-only, recorded/cancelled/future
  scheduled kept distinct, academic breaks/exams marked,
  filters, day list, lecture roster. Future held lectures are
  never counted or markable: "We don't believe in time travel."
- **Sheet** — full-page native table for one mandatory
  subject with From–To dates (All subjects stays List/Calendar
  only): one frozen Name column with roll subtitle, date-only
  52px columns, P/A/Medical leave/Cancelled/blank cells,
  totals and % at the end only, sort/filter/search, tap cell
  for the roster, tap student for stats, Export prefilled in
  the canonical Export hub. No cell recycling, so no ghost
  rows while scrolling.
- **Subjects setup moves to More → Subjects · Lectures.**
  Tabs: Today, Students, Attendance, More.
- **Phone polish (defects 1–10)** — bare Subjects +, Subjects |
  Lectures swipe, centred titles, compact searchable filter
  pickers with plain check selection and standard Cancel,
  labelled viewer toolbar, Sheet Name+roll frozen column,
  date columns and totals at the end, roster filter counts on
  one line.
- **Viewer polish + performance (defects 11–30)** — one compact
  Filter button with a filter sheet (defaults hidden, active
  filters as subtitle), Sheet scrolls both ways at Excel
  density with date-only headers, compact dot Calendar,
  windowed List, inactive viewer screens unloaded.
- **Live defects 31–44** — toolbar labels never clip, one
  contextual search, selected-view check, Subject + Dates
  filters only (no semester/instructor questions), Attendance
  entry uses the cached real List with no skeleton.
  Calendar is Month only.
- **Live defects 45–54 + Sheet full-page** — opaque instant
  tab/view transitions with no ghost overlap; Sheet rebuilt
  as one native subject-scoped table (no row/column
  recycling, native momentum scroll over the whole surface);
  mandatory one-subject picker + From–To dates; one frozen
  Name column with roll subtitle, date-only headers, totals/%
  at the end only (never sticky); icon-expand student search;
  options/picker sheets above nav/keyboard; main nav and
  large title hidden in Sheet, Back returns exact Attendance
  origin.

- **Live defects 55–70** — Attendance skeleton removed
  (cached real List, instant in/out, place kept); Sheet
  icon toolbar with labelled subject, denser columns
  (Name 112 / dates 52 / rows 44), options respond
  instantly; every Sheet button works (Filter backdrop
  root-cause fixed); Sheet tap freeze fixed with latest-20
  lectures default + Show all (explicit From–To overrides;
  totals/% count the full subject, or the selected dates for
  an explicit range, never only visible columns;
  cached/prewarmed complete table); Calendar day lectures scroll clear of floating
  nav; compact Filter popup with paired Clear/Apply;
  Recent lectures spaced grid; Attendance parent header
  List/Calendar/Sheet; duplicate Today calendar icon
  removed.

- **Live defects 71–77** — Sheet table painting fixed:
  blank Name column, only first date column painted and
  totals under date headers were caused by
  `content-visibility`/CSS containment breaking WebView
  table painting, compounded by incremental chunk rows.
  Sheet now uses plain fixed table layout with explicit
  column widths, no containment/content-visibility on the
  matrix, and complete rows in one insert (latest-20 scope
  plus detached cache/prewarm keep the tap fast). Subject
  picker shows a readable short label, student search has
  one magnifier with close, pickers/options are opaque and
  instant with no ghost overlap.

- **Live defects 78–87** — Sheet cells stacked vertically
  in the first date column on the phone (names sparse in
  huge blank rows, totals under date headers, brick
  movement): leftover button `display:flex` styling on
  plain table cells took them out of the table grid.
  Every table part now computes real table display,
  proven in headless Chromium with the app's own CSS
  (cells aligned under headers, 45px rows, totals/% at
  the end). Subject picker is a compact bottom sheet —
  no full-screen takeover, no auto keyboard. Student
  stats: Recent lectures one grouped inset list,
  left-aligned subjects, Last absent stacked and wrapping.

- **Live defects 88–95 + daily backup** — Sheet pickers,
  Filter and Options are bottom-anchored sheets (no floating
  middle sheet, no table strip); tab search sticks under the
  header instead of clipping; About/last rows clear the
  floating nav; the nav rolls away on scroll down and
  returns slowly on a slight reverse scroll (Sheet immersive
  excluded); one header system everywhere (parent left,
  title centred same baseline, fixed right action slots,
  subtitle under title only); Edit PIN is grouped Apple rows,
  not giant stacked buttons. Automatic backup is daily:
  one readback-verified `.cabackup` a day in your chosen
  folder only, latest 7 automatic kept, manual backups
  never deleted, failure status in More → Backup.

Everything from v2.8.29-beta remains: backfill edit-PIN gate,
zero Android permissions, offline records, `.cabackup` backup
(not encryption), one-tap instructor Excel (P/A cells, Medical
leave in full), per-subject warnings, Atelligance — "Knows what your
attendance means next" — deterministic, offline, explainable,
never AI, GPL-3.0-only.

## Install / update

Download `Class-Attendance-v2.9.9-beta.apk` (505,527 bytes),
verify SHA-256 `f908a6d321bf38bc0c7ee7b310dd3116d8b15a8a5e9daebbd9b42649766e44f3`, allow installs from your
browser/Files app, and install. Updating: save a `.cabackup`
first, install **over** the old version, never uninstall first.
No in-app updater in this build; manual install only.

## Honest beta notes

Keep an off-phone `.cabackup`. Only serious issues block this
release; small cosmetic/minor UX issues are backlogged for
post-release fixes after the updater. Report bugs via GitHub
issues (selectors in About → Support) — never send student
data, backups, real Excel files, PIN or security answer.
