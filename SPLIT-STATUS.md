# Split single file — status

Branch intended for GitHub: `refactor/split-single-file`
Local workspace only; nothing pushed, published or released.
Main/staging and the Android mirror are untouched.

## Phase 1 (done): mechanical extraction, zero behaviour change

`app/src/main/assets/index.html` (37,619 lines, 1,830,612 bytes,
SHA-256 `034851d624055e2e12463214cfd323bee83ef31f9de9bd7090e8b8c8633ca93a`)
was cut at existing block/section boundaries into 37 exact slices
under `web-src/` (`head/`, `css/`, `body/`, `js/`), listed in
`web-src/manifest.txt`. Joining the parts in manifest order
reproduces the asset byte for byte (`cmp` identical, same SHA).

No code was rewritten, reordered or deleted. Style cascade order,
script order, global names, CSP and native bridges are unchanged
because the packaged page is literally the same bytes. The stacked
design layers are still all present, in the same order — deleting
them is the Apple reset phase, under Spark's UI direction.

## Why assembly, not separate css/js files

The page CSP is `default-src 'none'; script-src 'unsafe-inline';
style-src 'unsafe-inline'`, so separate local script/style files
would be blocked. Native code also sets
`setAllowFileAccess(false)` and intercepts requests to the bundled
asset only. Loading separate files would need CSP and native
changes — exactly the risk this phase avoids. Instead
`tools/assemble-web.py` joins `web-src/` at build time:

- `python3 tools/assemble-web.py` — regenerate the committed asset
- `python3 tools/assemble-web.py --check` — fail if asset != parts
  (wired into `qa/regression-gate.js`)
- `build.sh` assembles into `build/assets/index.html` directly

Edit the part file, run the assembler, commit both. The gate
turns red if they drift.

## File map (lines)

head: 00-document-open 11, 01-boot-version 19, 02-boot-restore 95
css: 00-critical-first-frame 547, 01-base-legacy-tokens 1488,
02-apple-components 1513, 03-apple-layers-a 1483, 04-screens-a 1485,
05-screens-b 1523, 06-viewer-final-fields 767
body: 00-splash 104, 01-main-markup 606
js: 00-startup-guards 221, 01-pickers 738, 02-core-state-storage 1403,
03-eligibility-medical 1436, 04-recovery-storage-ui 1362,
05-trust-pages-helpers 1410, 06-snapshots-render 1397,
07-chrome-navigation 1385, 08-popups-sheets 1394,
09-backfill-marking 1623, 10-history-students-a 1393,
11-add-students-subjects 1245, 12-student-stats-subjects 1651,
13-recently-deleted-today 1408, 14-today-hero 1039,
15-atelligance 637, 16-xlsx 624, 17-semesters 1080,
18-summaries-warnings 488, 19-export 1413,
20-backup-share-restore 1383, 21-pin-preferences-updater-init 1062,
22-tooltips 68, 23-segmented-chrome 71,
24-attendance-viewer-end 2047

Names describe dominant content; some parts still span neighbours
because phase 1 only cut at safe existing boundaries.

## Remaining hotspots / next phase

- `js/24-attendance-viewer-end.html` (2,047 lines) and the css
  layer files are the largest; regroup by responsibility next.
- True modules (separate scope, imports) would change global-name
  behaviour; do only with full QA + phone verdict, or not at all
  if Flutter is chosen instead.
- Apple reset (deleting stacked design layers) is separate and
  waits for Spark's UI direction; nothing visual changed here.
- QA suites still read the assembled asset, which is honest:
  it is the exact packaged page, and the gate pins parts == asset.

## Verification

See branch report: assembler --check + cmp identical; full
regression gate (`npm run gate:all`) run in this workspace.

## Split-proof test APK (31 Dec 2026, Spark's request)

v3.0.2 versionCode 98 built signed from this branch only for
Spark's phone install-over test; unpublished, not pushed, main
untouched. Pre-bump assembled page byte-identical to code 97
packaged asset; packaged page differs only in three version
strings. APK 575,317 bytes, SHA-256
`16b79f86a69648368422ab21a66f947421c552b1c97d27aaaa788e38b5e44828`,
same package/stamp as beta/code 97, five permissions, gate
183 passed / 0 failed / 1 warning (phone baseline pending).
Delivered at `workspace/your_files/cr-attendance/Class-Attendance-v3.0.2.apk`.
Pending Spark's phone verdict; nothing phone-passed.

## Defect 135 dark hierarchy test APK (31 Dec 2026)

v3.0.3 versionCode 99 built signed from this branch only;
unpublished, not pushed, main/staging/mirror untouched.
Colour-only Apple dark hierarchy fix: Today hero #1C1C1E,
floating nav rgba(28,28,30,.98) with small #2C2C2E selected
pill, toast rgba(44,44,46,.96). Fields unchanged visible;
light mode rendered pixel-identical on compared states.
APK 579,413 bytes, SHA-256
`16d418f5dce52a3660c665f59c937708a0203cfa96d40d37b3a35ecb7d40a4cd`,
same package/stamp as beta/code 98, five permissions,
minSdk 21/target 34, packaged asset equals assembled asset.
Rendered synthetic checks: 390x844 + 1280x900, dark + light,
22 screens/states each, contact sheets inspected, no
horizontal offenders. Full gate 183 passed / 0 failed /
1 warning (32/32 phone screenshot baseline pending); suites
run-checks 380, final 233, viewer 179, updater 66,
backfill 18, phone 186, native policy 164.
Delivered at
`workspace/your_files/cr-attendance/Class-Attendance-v3.0.3.apk`.
Pending Spark's phone verdict; nothing phone-passed.

## Defect 136 search and loupe test APK (31 Dec 2026)

v3.0.4 versionCode 100 built signed from this branch only;
unpublished, not pushed, main/staging/mirror untouched.
One 38px search component on all ten search inputs, original
magnifier icon, clear with text, Cancel while searching
(picker sheet keeps its own single Cancel). Custom text loupe
for touch-and-hold on typed text; empty-search drag shows no
preview. Apple-inspired functional behaviour only; original
icons/code, system font, no copied assets or branding.
APK 583,509 bytes, SHA-256
`99605e5e91b51d683b325246a9bd03438abe41b2c8134e935a88893c40d7288b`,
same package/stamp as code 99, five permissions,
minSdk 21/target 34, packaged asset equals assembled asset.
Delivered at
`workspace/your_files/cr-attendance/Class-Attendance-v3.0.4.apk`.
Pending Spark's phone verdict; nothing phone-passed.

## Batch 10/10 test APK (31 Dec 2026)

v3.0.5 versionCode 101 built signed from this branch only;
unpublished, not pushed, main/staging/mirror untouched.
Defects 137-146 collected fixes: header soft edge, segmented/
Subjects, Export/forms/no-outline, Backup, share sheet, PIN
fields/pickers, PIN page clarity, Semester page, New semester
sheet, Data status. APK 587,605 bytes, SHA-256
`af69133162442e8abb23539d5c396b1f471db979469405c5091376fe53cb2899`,
same package/stamp as code 100, five permissions,
minSdk 21/target 34, packaged asset equals assembled asset.
Rendered captures could not run (Chromium startup policy;
no alternative renderer); gate/jsdom proof only.
Pending Spark's phone verdict; nothing phone-passed/frozen.

## Batch 5/10 test APK (31 Dec 2026, Spark Build)
v3.0.6 versionCode 102 built signed from this branch only;
unpublished, not pushed, main/staging/mirror untouched.
Defects 147-151: Export stable rows/full dates, wider logo,
header material sealed, PIN sheets grouped/visible, squircle
buttons + New semester alignment. Defects 137-146 remain
phone-pending, not passed. APK 591,701 bytes, SHA-256
`11a0d84d6e6f573ff3d3f66d96320e95a2205e0980c620cea31b5275c3e30e38`,
same package/stamp as code 101, five permissions,
minSdk 21/target 34, packaged asset equals assembled asset.
Gate 183 passed / 0 failed / 1 warning (32/32 phone baseline
pending); phone 209, native policy 164. No renderer in this
environment; rendered captures still owed. Batch counter reset.
Pending Spark phone verdict; nothing phone-passed/frozen.

## Logo undo (31 Dec 2026, Spark order, batch 1/10)
Defect 148 wider/shorter logo reverted in source only to the
original taller clipboard-check exactly as code 101 (splash,
About, first-start, unsupported, icon SVG, adaptive foreground,
legacy PNG geometry). No build; delivered code 102 still carries
the wider logo until the next build. Other 147,149-151 fixes kept.

v3.0.7 versionCode 103 built signed, logo undo alone
(one fix, one build per Spark cadence change); unpublished.
APK 591701 bytes, SHA-256 `5ff5e72ee6439b29d62a6696111f67665261a0d5994e698eb233383d80ea9689`,
same package/stamp as code 102, five permissions,
minSdk 21/target 34, packaged asset equals assembled asset.
Pending Spark phone verdict; nothing phone-passed/frozen.

## Search scroll-over + alignment (1 Jan 2027, Spark override)
Defects 152+153 built together in v3.0.8 versionCode 104 per
Spark "Build. Two fixes in 1"; unpublished, not pushed.
152: list searches in-flow scroll over under compact header,
pin only while focused/holding query; Sheet topbar exception.
153: grouped label/value one right edge (Add/Edit student,
Add subject audit). APK 591701 bytes, SHA-256
`5eb7d02b5ba4858964db73b0874ff379170cead6598d65db77fa1d169a539715`,
same package/stamp as code 103, five permissions,
minSdk 21/target 34, packaged asset equals assembled asset.
Pending Spark phone verdict; nothing phone-passed/frozen.

## Editable value column (1 Jan 2027, one fix one build)
Defect 154 built alone in v3.0.9 versionCode 105; unpublished,
not pushed. Root: 153 right-aligned editable inputs/
placeholders, 111 kept caret/typed text left. Fix: editable
placeholder/typed/caret left at one value-column start
(Add/Edit student, roll format, semester name, PIN/recovery,
Preferences prefix); Joined-date picker value starts same
column, icon right. APK 591701 bytes, SHA-256
`c913cc0f26048cdd49132bb176eb51796ab5791e0f1063556efd758d6329fd37`,
same package/stamp as code 104, five permissions,
minSdk 21/target 34, packaged asset equals assembled asset.
Pending Spark phone verdict; nothing phone-passed/frozen.

## Defect 154 reopened (1 Jan 2027, one fix one build)
Spark phone verdict on code105: placeholder still far right,
caret at value column — code105 did NOT fix 154. Root:
defect153 placeholder rule's attribute selector outranked
the later left rule; gate had only grepped for the left
rule. v3.0.10 versionCode 106 deletes the obsolete
right-align rules (153 editable/placeholder/picker,
body-prefixed grouped picker, PIN right declarations,
Preferences prefix right); gate 154 test is now
cascade-aware (fails on code105 asset, passes code106),
jsdom computed style placeholder right->left, frozen
search unchanged. APK 591701 bytes, SHA-256
`c1658ed7578da7e8cb4ffba84f08b640bdd15394dcc0ea3ab8a7a4817af8a7ff`,
same package/stamp as code105, five permissions,
minSdk 21/target 34, packaged asset equals assembled
asset, gate 183 passed / 0 failed / 1 warning (phone
baseline pending). Rendered screenshots unavailable
(Chromium startup policy). Unpublished; source pushed to
public next-stable (commit 37d99f8). Pending Spark phone
verdict; nothing phone-passed/frozen.

## Defect 155 Roll range grouped (1 Jan 2027, one fix one build)
Spark code106 screenshot: Roll range five separate grey
outlined boxes escaping the grouped form. v3.0.11
versionCode 107: one grouped card, hairline columns,
Names inside card, no outlines, one label weight, helpers
one quiet line; function unchanged, One by one/search
untouched, defect154 still pending phone. Cascade check
155 fails code106 asset, passes code107. APK 591701 bytes,
SHA-256
`c2583a3cc9d54ce4cabeff30e01236d34e4b9088f8b9bf72e57bc192937d73a3`,
same stamp/permissions, asset equals assembled source.
Unpublished; source pushed to public next-stable as one
saved step. Pending Spark phone verdict.

## Defect 156 bulk undo toast only (1 Jan 2027, one fix one build)
Spark code107 screenshot: persistent "deleted in bulk / Undo"
card on Students never goes; he chose Undo toast only, no
banner. v3.0.12 versionCode 108 removes banner markup/render/
dead CSS; brief 8s Undo toast at bulk archive/delete remains
(tap/swipe dismiss), stored bulk undo ops render nothing,
records/journal not purged, function unchanged. Day-off
persistent Undo on Today untouched (settled). DOM check 156
fails code107 asset, passes code108. APK 591701 bytes, SHA-256
`ed733c7a724cd560bbca00953474ab81373fc58b7e4a23f8a3d909f836763e46`, same stamp/permissions, asset equals assembled source. Unpublished; source pushed to public next-stable as one
saved step. Pending Spark phone verdict.
