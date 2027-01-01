# Regression gate

Permanent anti-regression gate for Class Attendance. It exists
because install-over with real records (v3.0.2 over v2.9.9-beta,
data and PIN intact) is the promise every future release must keep,
and because phone-found defects kept returning in new clothes when
only the reported screen was patched.

Run it from `qa/`:

- `npm run gate` — fast gate: golden migration shapes, exact
  counts/Excel totals, backup hostile cases, PIN/recovery
  preservation, updater hostile-state contracts, permission/cert/
  version/hash, defect registry, screenshot-baseline manifest,
  frozen-surface and CI/release wiring checks.
- `npm run gate:all` — fast gate plus every existing suite
  (run-checks, final, viewer, updater, backfill, phone) and the
  native updater policy checks, each enforced green at or above
  its pass-count floor. CI runs this.
- `npm run gate:release` — `gate:all` plus release blockers:
  screenshot baseline complete and recorded, native checks
  actually run. A missing or red gate **blocks publish** (see
  `docs/RELEASE_PROCESS.md`).

The gate does not duplicate the big suites. It pins cross-cutting
contracts and invokes the suites by name with floors, so deleting
or renaming a regression turns the gate red. Synthetic data only:
golden datasets are generated in memory by
`qa/fixtures/golden-fixtures.js` and `qa/synthetic-fixtures.js`;
no record, backup or screenshot data files live in the repository.

## Golden shapes pinned

- v2.9.9-beta on-device state (schema v3 compact): counts, PIN,
  recovery question, `nextStudentN`/`seq`, timetable and teachers
  survive migration; migration is idempotent.
- Schema v2 backup (full-roster `records`/`roster`, L/V/M marks):
  L becomes present, V absent, M medical; compacted losslessly.
- Legacy pre-semester state: one semester created, `subject.slots`
  harvested into the timetable, archived becomes inactive, the PIN
  is kept as the edit PIN and every legacy `recovery*` field is
  dropped with the one-time notice pending.
- Legacy two-question recovery: a complete set is kept whole, a
  complete new one-question set wins, recovery data with no PIN
  is dropped.
- `.cabackup` wrapper: exact parse, PIN/recovery never in the
  file, and hostile refusals — tampered checksum, bare payload,
  wrong magic, future format, counts disagreeing with records,
  deep-nesting JSON, duplicate students, impossible dates.
- Restore: a hostile file can never replace this device's PIN or
  recovery question, and cannot reset or inflate the guessing
  throttle beyond its caps.
- Exact counts and Excel totals on the golden set and on the
  all-varieties fixture (Subject 01: 4366 held / 3553 present /
  813 absent / 25 below; Subject 03: 4720 / 4015 / 705 / 21),
  cancelled lectures excluded from denominators, medical leave
  spelled out in Excel, never a bare M cell.

## Updater, permission, cert, version, hash

- Manifest permissions are exactly the five updater permissions;
  the native policy allowlist matches; no storage/contacts/
  location/camera/SMS permission ever.
- The pinned signing-certificate SHA-256 in `UpdatePolicy` is the
  trust anchor and must not change silently; archive package,
  version, permissions and both certificates are verified.
- Manifest `versionName`/`versionCode`, asset `APP_VERSION`,
  `release/update.json` and the `build.sh` output name agree;
  version is stable (no beta suffix) and `versionCode` never goes
  below the shipped floor.
- Hostile updater states (beta/prerelease/draft, downgrade,
  off-repo or non-https URLs, evil redirects, bad SHA-256/size/
  minSdk, extra permissions, wrong cert, no backup folder,
  verification failure, crucial never blocks marking, first-start consent) are
  proven by `qa/updater-regressions.js` and
  `qa/native/UpdatePolicyCheck.java`; the gate checks their named
  cases still exist and enforces their floors.

## Screenshot and geometry baseline

`qa/fixtures/screenshot-baseline.json` lists the key screens
(Today, roster marking, Students, Attendance List, Attendance
Sheet, Subjects/Lectures, More, Updates) in empty, full, dark and
large-font variants. A baseline entry is recorded only from a
real phone capture with synthetic dummy data — its SHA-256 and
pixel dimensions are read from that file by the gate and must
match the manifest. Pending entries carry no hash or dimensions:
nothing is faked. Pending entries warn in the fast gate and fail
`gate:release`, so an incomplete baseline blocks publish.
Geometry contracts that are automatable without a phone (dark
scheme, design tokens, 44px targets, paired-button wrap) are
checked in source; real layout, swipe feel and font scaling stay
phone-only proof via the baseline captures and the phone drill —
the gate never claims them.

## Frozen surface

Approved screens, flows, tokens and copy are **locked/read-only
unless planned**. A builder touches only the planned defect or
feature scope. Every frozen area touched must be listed with why
it had to change, and the change must be proven with regression
and screenshot diffs. Unplanned drive-by refactor or polish is
forbidden and **blocks release**: if it was not in the plan, it
does not ship, however small or well-meant.

- Approved screens: Today, roster marking, Students, Attendance
  (List/Calendar/Sheet), Subjects/Lectures, More, Updates, and
  every sheet/popup reached from them, in empty/full/dark/
  large-font form.
- Approved flows: marking, backfill PIN gate, backup save/share/
  restore, Excel export, updater check/download/install with the
  verified-backup gate, first-start choices.
- Approved tokens: the one design-token system (grouped
  background, inset lists/hairlines, squircle, monochrome with
  semantic green/red/amber only, bare icons, floating nav,
  `--btn-h:50px`, `--field-h:52px`, `--head-h:52px`).
- Approved copy: tagline, trust pages, update/backup/PIN wording
  and toast title/subtitle structure as shipped.

Touch declaration: before a release, the builder writes a JSON
file and validates it with
`node qa/regression-gate.js --release --touches <file.json>`:

```json
{
  "plannedScope": "the planned defect/feature, one line",
  "touches": [
    {"area": "frozen area touched",
     "why": "why the planned scope required touching it",
     "evidence": "regression names + screenshot diff entries"}
  ]
}
```

An empty `touches` list is valid only when no frozen area was
touched at all. Any touch without a planned-scope reason, or any
drive-by change found in review, blocks release until it is
reverted or formally planned and re-proven.

## Defect registry

Every phone defect and every cross-cutting contract is a named
regression requirement. Rows are enforced by the gate: ids are
sequential, items 27–36 are the named item-27-to-36 defect batch, and
each evidence substring must still exist in its file. Adding a
defect means adding a row (and a test); deleting a test without
deleting its row — or the reverse — turns the gate red.

| ID | Named regression requirement | Evidence file | Evidence |
| --- | --- | --- | --- |
| RG-01 | Beta install-over counts preserved | qa/regression-gate.js | `golden beta v2.9.9 shape` |
| RG-02 | PIN and recovery survive install-over | qa/regression-gate.js | `edit PIN + recovery question survive` |
| RG-03 | Schema v2 L/V/M marks migrate exact | qa/regression-gate.js | `L->present V->absent M->medical` |
| RG-04 | Legacy slots harvested into timetable | qa/regression-gate.js | `subject.slots harvested` |
| RG-05 | Legacy recovery fields dropped, PIN kept | qa/regression-gate.js | `recovery* dropped` |
| RG-06 | Two-question recovery kept whole | qa/regression-gate.js | `two-question recovery: complete set kept` |
| RG-07 | Recovery without PIN dropped | qa/regression-gate.js | `recovery without PIN` |
| RG-08 | Future schema refused, never stamped down | qa/regression-gate.js | `future schema: load/restore refuse` |
| RG-09 | Golden cabackup parses with exact counts | qa/regression-gate.js | `golden .cabackup: parses` |
| RG-10 | PIN and recovery never in backup file | qa/regression-gate.js | `PIN/recovery never in file` |
| RG-11 | Tampered backup refused by checksum | qa/regression-gate.js | `tampered payload refused` |
| RG-12 | Bare payload without wrapper refused | qa/regression-gate.js | `bare payload without wrapper` |
| RG-13 | Counts disagreeing with records refused | qa/regression-gate.js | `counts disagreeing with records` |
| RG-14 | Hostile JSON caps refuse before parse | qa/regression-gate.js | `deep-nesting JSON caps` |
| RG-15 | Duplicate and impossible-date backups refused | qa/regression-gate.js | `impossible lecture date refused` |
| RG-16 | Hostile restore cannot replace device PIN | qa/regression-gate.js | `device PIN/recovery overwrite` |
| RG-17 | Restore cannot inflate guessing throttle | qa/regression-gate.js | `throttle capped` |
| RG-18 | Exact per-student counts on golden set | qa/regression-gate.js | `counts beta Subject 01 exact` |
| RG-19 | Cancelled excluded from denominator | qa/regression-gate.js | `cancelled excluded from denominator` |
| RG-20 | Excel exact P/A cells and dimension | qa/regression-gate.js | `9 P cells, 3 A cells` |
| RG-21 | Medical leave spelled out in Excel | qa/regression-gate.js | `never bare M cell` |
| RG-22 | All-varieties Subject 01 golden totals | qa/regression-gate.js | `Subject 01 golden totals` |
| RG-23 | All-varieties Subject 03 golden totals | qa/regression-gate.js | `Subject 03 golden totals` |
| RG-24 | Permission allowlist exact, five only | qa/regression-gate.js | `manifest allowlist exact` |
| RG-25 | Pinned signing certificate unchanged | qa/regression-gate.js | `pinned signing-cert SHA-256 unchanged` |
| RG-26 | Version and hash consistency everywhere | qa/regression-gate.js | `update.json apk name/size/sha256` |
| RG-27 | Item 27: first-start small card, never a page or trap | qa/updater-regressions.js | `item27 first-start small popup card` |
| RG-28 | Item 28: Updates one clean status, no kicker or footer | qa/updater-regressions.js | `item28 Updates: no STABLE UPDATES` |
| RG-29 | Item 29: student stats one calm empty state | qa/updater-regressions.js | `item29 one calm empty state` |
| RG-30 | Defect 100: crucial never blocks marking, banner/dots persist, no Later | qa/updater-regressions.js | `100 marking a lecture works under crucial` |
| RG-31 | Item 31: bridge failure rolls back Later, switches, first-start | qa/updater-regressions.js | `item31 Later rolls back on bridge failure` |
| RG-32 | Defect 100: crucial wording in download and ready states, no countdown | qa/updater-regressions.js | `100 crucial wording during download` |
| RG-33 | Item 33: download progress clamped in banner, bar, text | qa/updater-regressions.js | `item33 progress clamped` |
| RG-34 | Item 34: focus restored and trapped, never dropped | qa/updater-regressions.js | `item34 focus restored to switch` |
| RG-35 | Item 35: Install uses verified Downloads fallback without folder | qa/updater-regressions.js | `item35 Install uses verified Downloads fallback without folder` |
| RG-36 | Item 36: subtitle, nav clearance and focus outline | qa/updater-regressions.js | `item36 subtitle/nav clearance` |
| RG-37 | Updater hostile metadata rejected | qa/regression-gate.js | `updater hostile: beta/prerelease/draft rejected` |
| RG-38 | Updater verified-backup gate before installer | qa/regression-gate.js | `verified-backup gate before installer` |
| RG-39 | Screenshot baseline manifest complete, never faked | qa/regression-gate.js | `screenshots: manifest covers key screens` |
| RG-40 | Frozen surface locked unless planned | qa/regression-gate.js | `frozen surface: rule declared` |
| RG-41 | CI runs all suites plus gate with floors | qa/regression-gate.js | `CI runs gate:all` |
| RG-42 | Release checklist blocks publish on red gate | qa/regression-gate.js | `release checklist blocks publish` |
| RG-43 | Phone defect: route entry resets segment and weekday | qa/phone-defects-regressions.js | `route: deliberate Attendance tab entry resets List` |
| RG-44 | Phone defect: Lectures is template only, no history dump | qa/phone-defects-regressions.js | `lectures: template only` |
| RG-45 | Phone defect: paired buttons wrap, never clip | qa/phone-defects-regressions.js | `paired: final contract wraps` |
| RG-46 | Phone defect: compact squircle toast, no red sliver | qa/phone-defects-regressions.js | `toast: compact floating squircle` |
| RG-47 | Phone defect: future lecture primary states disabled | qa/phone-defects-regressions.js | `future backfill: Continue disabled` |
| RG-48 | Phone defect: roster chips content-sized, 44px target | qa/phone-defects-regressions.js | `roster chips: content-sized grow` |
| RG-49 | Phone defect 91: search and controls stick opaque | qa/phone-defects-regressions.js | `91 tab search sticks` |
| RG-50 | Phone defect 92/93: bottom clearance and nav roll | qa/phone-defects-regressions.js | `93 nav roll transform` |
| RG-51 | Phone defect 94: popup header grid, centred title | qa/phone-defects-regressions.js | `94 popup header grid` |
| RG-52 | Phone defect 95: PIN grouped inset rows, red remove | qa/phone-defects-regressions.js | `95 PIN grouped inset rows` |

## Registered phone-defect test names

Every `t('...')` name in `qa/phone-defects-regressions.js` must
appear below; the gate fails on any unregistered name.

<!-- PHONE-NAMES:START -->
- `route: deliberate Attendance tab entry resets List; Subjects popup entry resets segment`
- `route: swipe commit uses showView deliberate switch`
- `route: active Attendance retap resets List + renders + tops`
- `route: cold open resets segment, weekday today, search/view kept`
- `route: process restore keeps exact segment (restore flag, no reset)`
- `route: detail Back returnToOrigin preserves Lectures origin`
- `route: explicit Lectures deep link lands Lectures today`
- `route: deliberate Attendance entry resets List, cached instant no skeleton`
- `route: explicit Lectures segment entry resets weekday today`
- `route: explicit weekday survives detail Back, not tab re-entry`
- `route: midnight rollover weekday today unless sheet/detail origin`
- `lectures: template only, no occurrence picker/history dump`
- `lectures: today Mark/Open only, past/future no action label`
- `lectures: no duplicate chevron beside today action`
- `lectures: hold Edit slot/subject/Export/Mark extra distinct`
- `sheets: list/info X header, no giant Close footer`
- `sheets: footer seal scroll/focus room, action Cancel kept`
- `status counts: number semantic, noun muted, chevron dark contrast`
- `siblings audited unchanged: Export prefill, Add draft, forecast lead scope`
- `paired: final contract wraps, min-width 0, no fixed height/ellipsis`
- `paired: segmented + sheet rows share no-clip rule`
- `paired: disabled grey state on every paired surface`
- `PIN: grouped inset rows, short labels, Remove red row (defect 95)`
- `toast: compact floating squircle, safe margins, hairline, subtle shadow`
- `toast: no red sliver / accent edge anywhere`
- `toast: above sheet footer, never header; picker above picker sheet`
- `toast: bare icon + title/subtitle structure, dark surface`
- `toast: all variants one component (success/error/undo/action)`
- `toast: exact time-travel title/subtitle/clock icon`
- `toast: generic two-part message title/subtitle split`
- `toast: single message title only, text wraps`
- `future backfill: Continue disabled grey, note shown, cancelled enabled`
- `today backfill: Continue re-enabled, note hidden`
- `past backfill: Continue enabled, note hidden`
- `future cancelled duplicate: View enabled, note hidden`
- `future held duplicate: Open disabled, note shown`
- `future inline exact copy in backfill + Edit lecture`
- `future Edit lecture: Save disabled held, cancelled allowed, re-enable listener`
- `future attempted paths still exact toast guard`
- `roster chips: content-sized grow, no equal-width squeeze wrap`
- `roster chips: equal height stretch, 44px target`
- `chips global: inline-flex label+count centred one baseline`
- `segmented count badge centred inline-flex`
- `roster chips: aria-label carries count + student noun`
- `roster row scrolls sideways instead of wrapping at large font`
- `91 tab search sticks under compact bar, opaque band`
- `91 Attendance controls stick, Sheet immersive untouched`
- `91 Subjects popup search sticks under popup head`
- `92 bottom clearance nav+float gap+safe+breathing, scroll padding`
- `93 nav roll transform/opacity, slow reveal, fast hide`
- `93 hysteresis: top always, hide 28 down past 56, reveal 12 up`
- `93 Sheet immersive never rolls nav`
- `94 popup header grid 1fr auto 1fr, 52px bar token`
- `94 parent left fixed, title centred same baseline, actions right 44 slots`
- `94 subtitle under title only, absolute, body reserves line`
- `94 roster + tab compact title same grid/centre/baseline`
- `daily policy: cadence daily, perDay 1, keepLatest 7, verify before prune`
- `daily copy: prompt, Help, Privacy, What\u2019s new`
- `daily status row + failure status renderer`
- `daily Java: keep 7 days, hash refresh gate, failure status`
- `daily Java: readback verify precedes prune, auto prefix only`
- `daily Java: status bridge, no weekly success toast`
- `95 PIN grouped inset rows status+actions, hairlines, chevrons, red remove`
- `95 no giant PIN buttons; Preferences revert red row`
- `37 logs: last200 fixed codes, copy/share/clear, tap Failed opens Logs`
- `37 logs privacy: allowlist actions/reasons, no record payload fields`
- `37 logs cover backup restore updater install export`
- `38 daily fallback payload+wrapper checksums canonical`
- `38 daily failure reason status, one transient retry, web result`
- `39 one shared backup-folder state native push + visibility/focus`
- `39 shared state renders Today Getting started Backup status`
- `40/104 toast above nav tap swipe dismiss never title`
- `01 roll format asked first setup before students`
- `02 roll range editable bulk add skip existing names in order`
- `03 superseded by 108 revert above save fills draft`
- `04 paste preview removed with paste list`
- `05 drafts persist page switch minimise kill no secrets`
- `06 open backup folder direct file manager plain failure`
- `07 text field focus soft no boxy outline selection grey`
- `08 selection first tap patches row only no rerender`
- `09 selection no stutter batch tick preserves scroll focus`
- `10 selection position held enter and select all`
- `11 selection and position survive tab switch`
- `12 slots inside new subject setup save once`
- `13 one shared subject menu list overview lectures`
- `19 superseded by 112 bulk subjects fully removed`
- `20 picker wheels endless loop recenter`
- `21 smart end time start plus hour flip ampm validate`
- `22 one sheet at a time picker replaces modal visually`
- `23 sheets flush bottom safe area inside`
- `24 no redundant toast result visible slot subject student`
- `25 toast tap swipe dismiss global`
- `26 none none today values one right column`
- `27 first start cute popup not full page`
- `28 updates screen clean no screaming duplicate footer`
- `34 student stats one calm empty state no empty bars`
- `36 student stats right text no clip partial names only`
- `42 superseded by 112 plus opens add subject directly`
- `43 ampm two state only hour minute endless flip at 12`
- `44 form labels outside focus control only grouped slot rows`
- `45 add students segmented two panes initial mode synced`
- `46 pane switch hides others blur focus no black outline`
- `47 range names box supersedes preview row editing blank ok`
- `48-55 apple audit forms grouped sentence labels one focus`
- `93 students plus opens add students directly no choice sheet`
- `65-70 picker hairlines toast chips squircle segmented 44`
- `86 segmented swipe two modes both directions no stuck draft tap`
- `87 open backup folder document uri itself name shown parent never`
- `88 daily failed plain reason tap sheet manual folder satisfies stale cleared`
- `89 logs plain sentences dedupe compact actions no false success`
- `90 superseded by 107 direct open accepted tradeoff`
- `91 logs in more not backup search finds failed route returns backup`
- `92/93 range layout order extra skip names preview read-only`
- `92 range plan excluded outsiders written order names pairing`
- `92 range plan blank middle fewer extra names existing alignment`
- `92 range plan validation errors plain by box line`
- `92 range draft persists and migrates old draft`
- `93 compact boxes helper attached footer clearance css`
- `93 no old wording anywhere in add flow`
- `94 snapshot refreshes on any data change hash keyed`
- `94 auto backup refresh debounce pause flush prune by day manual safe`
- `95 untouched roster draft only commit on first change`
- `95 draft never persisted in ui state or records`
- `97 landscape roster compact bars last row clear`
- `98 nav label wraps no clip large text`
- `99 recovery count grammar singular plural`
- `101 landscape counter bar single lift no double raise`
- `101 landscape no all-present button in counter bar`
- `102 nav label one word no mid-word break large text`
- `version agreement 3.0.12 code108 manifest asset update.json`
- `135 dark hierarchy hero nav toast no tertiary slabs`
- `136 apple search height fill no outline icon clear cancel`
- `136 loupe hold typed only empty drag no preview`
- `137 soft header edge seamless rest compact transition`
- `137 frozen search unchanged by header edge`
- `138 segmented slim soft track no outline weights`
- `138 subjects large title once back more quiet help rows`
- `139 form picker date label primary disabled anatomy`
- `139 export download disabled no lectures logic intact`
- `139 student export grouped form switch capsule`
- `138/139 no outline controls writing box exception`
- `140 backup destructive clear footer no debug storage`
- `141 share backup grouped rows no text wall capsule pair`
- `142 pin grouped rows calm focus disabled set`
- `142 picker gap checkmark press inset no square band`
- `143 pin page no duplicate status meaning footer`
- `144 semester grouped checkmark actions no exposed trash`
- `145 new semester grouped sections no outline capsule pair`
- `146 data status grouped no tooltip one feedback`
- `147 export stable rows aligned full dates picker sheet`
- `103 deleted hidden list calendar sheet past search counts`
- `103 recently deleted in more search newest first empty state`
- `103 no automatic purge journal cap exempts deleted`
- `103 restore conflict blocks duplicate live slot`
- `103 delete forever pin confirm audit backup daily refresh`
- `103 undo toast restores exact and cancelled stays visible`
- `104 toast geometry counter modal landscape large font`
- `104 toast dismiss tap swipe undo tappable no autosave toast`
- `105 updates status row professional no hero no duplicates`
- `106 about source code row once exact url after support`
- `107 direct open chosen folder no sheet failure honesty`
- `108 stepper geometry compact identical right column`
- `108 no summary paragraph save last below revert dirty obvious`
- `108 revert fills draft save persists back guarded`
- `108 switch token 51x31 thumb27 preferences updates header clearance`
- `109 audit radius toast chip search squircle gates`
- `109 audit forms focus textarea segmented target gates`
- `109 audit copy plain no scolding no cryptic`
- `110 superseded by 112 bulk subjects removal`
- `111 input writing starts left urdu plaintext normal height`
- `112 subjects plus direct no choice students range stays`
- `113 one radius scale cards fields buttons sheets`
- `114 roll range pairs compact names height helpers one line`
- `115 archive delete separate pin snapshot audit undo`
- `116 no visible all-present button cannot erase absentees`
- `116 menu record all confirm counts undo never silent`
- `117 preferences subtitle wraps no run into preview`
- `118 roll placeholders obey format helpers wrap`
- `119 paste list removed range single swipe defaults`
- `120 record all present menu only untouched records nothing`
- `94 restore overlap 0930 blocks deleted 0900`
- `121 add students opts not concatenated into html`
- `122 paired extra skip helpers equal height`
- `123 all sheets flush sealed dimmed first-start centred`
- `124 untouched trimmed draft records all present`
- `124 absentee trimmed clears and Undo restores exact`
- `124 present-only trimmed lecture no crash`
- `124 medical kept while absentee cleared`
- `124 save failure rolls draft back plain error`
- `94 first-start not now normal off crucial always`
- `94 restore overlap clash not exact slot`
- `94 backup validator orphan duplicate held slot`
- `94 excel per-subject no overall`
- `110 paste fill appends no overwrite plain line error`
- `110 footer clearance grouped rows normal save`
- `125 field token distinct both schemes every field type`
- `125 group segmented stepper cancel visible surfaces`
- `125 reopened final layer wins cascade solid field edge contrast`
- `126 export preview per-subject no combined pct`
- `127 updates apple inset grouped list`
- `128 one squircle radius scale switch standard`
- `129 selection controls tick haptic every surface`
- `130 popup subtitle in header never floats over rows`
- `121 no object object leak stays fixed`
- `134 file access off bundled asset native paths intact`
- `133 name limit plain error existing unchanged saves`
- `131 render process gone recovers no crash loop`
<!-- PHONE-NAMES:END -->

## Bug directory — read before building, update after

`BUG-DIRECTORY.md` (maintained with the release files, mirrored
in the maker's workspace) is the persistent post-release bug
directory: items 1–102 with status, evidence, build and named
regression test. **Every builder must read it before starting a
build and update it after** — new phone defect gets a numbered
row and a named regression before its fix closes; a fix is
`fixed-pending-phone` until Spark's phone verdict, never
`phone-passed` on automated tests alone. Spark never maintains
this directory; Muse does. Approved OK surfaces stay frozen /
read-only unless a planned item in the directory touches them.

- `48-55 apple audit forms grouped sentence labels one focus`

- `63 students plus asks one range paste choice sheet`

- `65-70 picker hairlines toast chips squircle segmented 44`
- `148 original taller logo glyph restored everywhere`
- `149 header material sealed soft below`
- `150 pin sheets grouped visible disabled picker padding`
- `151 squircle buttons new semester alignment footer`
- `152 search scrolls over pins only while searching`
- `153 grouped form label column value column`
- `154 editable placeholder caret left value column`
- `155 roll range grouped card no outlines one label weight`
- `156 bulk undo toast only no persistent banner`
