#!/usr/bin/env python3
"""LEGACY OPTIONAL IMPORT PATH ONLY — not required for releases.

Canonical release builds package app/src/main/assets/index.html
AS-IS via ./build.sh with no argument; that asset is the single
source of truth. This script exists only to adapt a fresh web
export into the build directory. It refuses any export whose
APP_VERSION is not exactly EXPECTED_VERSION below, so a stale
export can never silently become a release asset. If you bump the
release version, bump EXPECTED_VERSION here, the manifest
versionName/versionCode, and the canonical asset APP_VERSION
together.

Patch the exported Class Attendance HTML copy for native Android use.

Usage: patch_html.py <source.html> <dest.html>

The v1.2.0 web build already speaks the native contracts itself
(mirrorState/getMirror, saveSnapshot/saveSealedSnapshot/listSnapshots/
getSnapshot, chooseBackupFolder/hasBackupFolder/clearBackupFolder,
window.__backupConfirmed, window.__flushMirror) — this script verifies
those anchors exist and fails loudly if a future export drops them.

Patches applied:
1. downloadBlob(): route Excel/backup files through the native share
   sheet / verified-write path (blob downloads do not work in WebView).
2. Credit links: drop target="_blank" so WebViewClient can intercept
   and open LinkedIn/GitHub externally via ACTION_VIEW.
3. Extra polyfills (Object.assign, Array.from, minimal Promise) for
   Android 5/6 WebViews that were never updated.
4. Strip the preview-only dummy seed IIFE entirely: the bundled APK
   asset must contain no dummy students and can never seed over
   existing records on fresh install or upgrade.
5. Version stamp bump to the shipped version.
"""
import re
import sys

# Stale-export guard: only an export already stamped with the
# current release version may be imported. Anything else fails
# loudly instead of being silently restamped (see header).
EXPECTED_VERSION = "2.9.9-beta"

REQUIRED_ANCHORS = [
    "mirrorState", "getMirror", "saveSnapshot", "saveSealedSnapshot",
    "listSnapshots", "getSnapshot", "deleteSealedSnapshot", "deleteSnapshot", "chooseBackupFolder",
    "hasBackupFolder", "clearBackupFolder", "__backupConfirmed",
    "__flushMirror", "Class Attendance", "One by one", "Paste list",
    "addModeSingle", "addModeBulk", "addPaneSingle", "addPaneBulk",
    "Warnings", "Medical leave", "__getBackupJson",
    "toastUndo", "performUndo", "undoOps", "Undo day off", "hapticsToggle", "haptic",
    "handleAndroidBack", "openPopup", "data-popup", "chrome-hidden", "quickSubjectSelect", "date-sticker", "markDateManual",
    "teacherSuggestions", "learnTeacher", "seedTeachers", "cleanName",
    "changeLog", "auditMarkDiff", "editUnlocked", "counter-bar",
    "Made by Muhammad Hammad", "Long-press a row", "Apple HIG redesign",
    "data-history-group=\"instructor\"", "CONTEXT_HELP", "id=\"splash\"", ">Today<", "data-popup=\"warnings\"", "warnings-sort-btn", "id=\"warningsSortBtn\"",
    "popupOriginView", "feedAppScroll", "chrome-hidden",
    "-webkit-tap-highlight-color:transparent",
    "the designed splash shows in the APK", "function heroSlot()",
    "window.APP_VERSION='",
    "function syncRosterFilterChips(lec,rows)", "wrap.dataset.context=review?'review':'live'",
    "function openSubjectPicker(opts)", "function subjectDayStateHTML(subjectId,date,extraClass)",
    "pick-state", 'placeholder="Search students"', "Roll-call by number: type 445, Enter = absent",
    "cancelled-state", 'id="convertHeldBtn"', "<span>Convert back to held</span>",
    "No status word beside the roll",
    "html.apk{--material:#f9f9f9}",
    ".topbar{background:var(--bg)}", "Opaque on touch",
    "Launch rule + restore-before-paint", "cr-attendance-ui-v1", "function persistUiState()",
    "function restoreUiState()", "restoreUiState();",
    "splash-bar", "splashBarFill", "MIN_MS=1150",
    "width:160px;height:6px", ".splash-icon svg{width:104px;height:104px;display:block}", "z-index:300;background:#f2f2f7",
    ".topbar{background:transparent;border-bottom:0;box-shadow:none;",
    "Floating tab bar", "left:16px;right:16px;max-width:600px",
    "function openPicker(el)", ".picker-sheet{", ".cal-grid{", "wheelHour", "wheelMinute", "wheelAmpm",
    "CompressionStream('deflate-raw')", "function diagnosticsText(estimate)", "Copy diagnostics",
    "function cssVariablesWork()", "Your records have not been touched.",
    "Lost phone = records gone.", "Choose backup folder",
    "function subjectRecordedToday", "otherContext&&eligible.length>0", "function subjectsAreFamily",
    "hero-family dedupe", "quickPickExplicitHeroKey", "'Choose subject'",
    "a future class is never a Mark",
    "Long-press medical, smooth hold", "@keyframes holdFill",
    "#rosterList .student-row.pressing .status-btn{transform:none}",
    "Medical stat is always in", "function patchRosterRow(lec,studentId,opts)",
    "{quiet:true,noTick:true}",
    "data-export-mode=\"instructor\"", "data-export-mode=\"student\"",
    "data-preset=\"semester\"", "Full semester", "function presetRange(name)",
    "function setExportMode(mode)", "Export segment swipe",
    "#popup-export .preset-row{display:grid;", "grid-template-columns:repeat(3,minmax(0,1fr))",
    "#popup-export .card .btn.primary.block{display:flex",
    "No P/A/M counts here.",
    "calc(94px + env(safe-area-inset-top,0px))",
    ".notice .btn,.card .notice .btn{display:inline-flex", 'id="aboutVersion"', "Works offline",
    "var COMMIT_PX=18", "var FLICK_PX=12", "WebView smoothness pass",
    "https://www.linkedin.com/in/mhammadpk",
    "https://github.com/RealMuhammadHammad",
    # v2.7.1 bug-fix batch
    "--bg:#000000; --surface:#1c1c1e; --surface2:#2c2c2e",
    "--present:#30d158", "--absent:#ff453a",
    "--muted:rgba(235,235,245,.60)", "--line:rgba(84,84,88,.60)",
    "rgba(28,28,30,.98)",
    "background:#f9f9f9;", "min-height:48px;height:48px;max-height:48px",
    "Obvious actions", 'id="stSave">Save status</button>',
    'aria-label="Search students"',
    "boot-hold", "boot-restoring", "AndroidBridge.isRestoreLaunch",
    "window.__bootRestoring=restoring",
    "html.boot-restoring #splash{display:none!important}",
    "html{background:#f2f2f7}", "html.boot-hold body{background:#000000}",
    "estimateMeaningful", "WebView/Chrome ",
    # v2.7.2 perf only: static splash icon, scaleX bar, chunked boot,
    # pre-rendered neighbours, rAF translate3d swipe, paint effects off.
    ".splash-icon{animation:none!important;transform:none;opacity:1}",
    ".splash-bar-fill{width:100%;transform:scaleX(0)",
    "@keyframes splashBarFill{from{transform:scaleX(0)}to{transform:scaleX(1)}}",
    "Chunk the rest into one render per frame",
    "opts.boot&&!window.__bootRestoring",
    "function warmAdjacentTabs()",
    "requestIdleCallback(warmAdjacentTabs,{timeout:1200})",
    "function paintDrag(s)",
    "rAF-coalesced, transform-only",
    "body.swipe-active .bottomnav,body.swipe-active .counter-bar{",
    "-webkit-backdrop-filter:none;backdrop-filter:none}",
    # v2.8.0 global pack + opaque pager + cold Today + squircle audit
    "PREF_DEFAULTS={rollPrefix:'2026-SE-',rollDigits:3,",
    "eligibilityPct:75,warningPct:80,minLectures:5}",
    "function attendanceRules()", "function prefSettings()",
    "Single source for every threshold decision",
    "New students only — existing rolls stay",
    "Fresh cold/launcher open lands on Today",
    'hero-cta">Mark attendance',
    "function subjectStatsData(subject,atRiskCount)",
    "Export this subject",
    ".chip.slot-chip{display:inline-flex",
    "white-space:nowrap;border-radius:var(--r-2)}",
    "border:0;border-radius:18px;font-size:10px",
    # v2.8.1 context-aware hero + occurrence identity + slot survival
    "The hero is actionable ONLY for today's timetable",
    "function suggestedTodaySlot()", "current.kind='now'",
    "missed[0].kind='missed'", "next.kind='next'",
    "All done today", "No classes today", "function nextScheduledClass()",
    "function resolveSlotsForDate(date,weekday)",
    "open that one lecture. Never a copy.",
    "The ONLY duplicate path", "Open marked lecture",
    "Mark another lecture", ".pick-state.spb-state{",
    "Other subject never",
    "No header bar, no capsule, no pill, no box",
    "no filled box ever appears",
    ".menu-ic.warn{color:var(--absent)}",
    "function subjectSlotsHTML(subject)", "data-sub-slot=",
    "repairTimetable", "Harvest legacy subject slots",
    "reattach", "Empty-slots guard", "mergeTimetableFromOtherCopy",
    "function deleteArchivedSubject(s)",
    "Archived subject deleted permanently",
    "Before deleting ",
    # v2.8.2 Apple HIG design reset (approved in preview)
    "paired actions: side by side, equal, centred, sticky bar", # v2.8.16 paired Cancel+primary
    "Every action group is ONE grouped list of plain rows with",
    ".modal .actions{display:block;background:var(--surface);",
    "border-radius:12px;overflow:hidden;margin-top:16px}",
    ".big-mark.hero{border-radius:16px;padding:16px}",
    "floating nav: squircle rectangle, not a capsule",
    ".bottomnav{height:60px;border-radius:20px}",
    "border-radius:14px;font-size:10px;padding:3px 2px}",
    "Bare icons, reaffirmed over every rule above",
    ".modal .sheet-cancel{position:sticky;",
    # v2.8.3 defect batch
    ".segmented{height:44px;padding:2px;gap:0;align-items:stretch;",
    "height:40px;min-height:40px;max-height:40px;padding:0 8px;",
    ".modal.add-students-sheet,.modal.add-students-sheet *{touch-action:pan-y}",
    "Add students: Apple grouped form, no clutter",
    "Haptic feedback", "Haptics are fire-and-forget",
    "Whole day off: one comprehensive hero, no cancelled list",
    ".hero-dayoff-undo{width:calc(100% - 32px);margin:0 16px 16px;",
    "More actions (nav ellipsis on Today) is state-aware",
    "icon('ban')+' Cancel '+esc(subjectNameText(hero.sub))",
    "Backfill / Mark another is a sheet that asks which lecture",
    ":'Continue to marking';",
    'id="markTime" data-picker="time"',
    "No permanent \"Mark another lecture\" row",
    "Apple large-title header: the large title lives in normal flow",
    "Selection picker system: 56px grouped rows, status under the",
    ".pick-row{min-height:56px;padding:10px 0;gap:8px}",
    "lectures cancelled",
    "Students carrying forward", "Remove students",
    "Students carry forward; subjects/slots start fresh.",
    "function openRosterActions()",
    # v2.8.4 header/ellipsis/hairlines/pager/splash batch
    "Rolling single title (device v2.8.3 top defect)",
    "There is no compact-title",
    "SOLID opaque var(--bg) strip",
    'id="largeTitle"',
    "header-add", 'id="addStudentBtn"', 'id="addSubjectBtn"',
    "Grouped-list hairlines, audited app-wide",
    ".menu-row::after{left:56px}",
    ".menu-row:last-child::after,.list-item:last-child::after,",
    "showOther=otherContext&&eligible.length>0",
    "View cancelled lecture",
    'id="markMoreBtn" type="button" aria-haspopup="dialog" aria-label="More actions"',
    "function openRosterActions(){",
    "critical paint: the full icon+bar layout lives here",
    "Reveal content in the same frame the fade starts",
    # v2.8.5 one-page simplification (v2.8.4 dual-layer pager retired:
    # fixed header overlapped sliding pages, nav pill stretched/merged)
    "resistance, max 72px. No incoming page exists during the",
    "var MAX_SHIFT=72;", "var SPRING_MS=180;",
    "sign*MAX_SHIFT*(1-Math.exp(-Math.abs(raw)/MAX_SHIFT))",
    "@keyframes pageEnterNext{",
    "from{transform:translate3d(24px,0,0);opacity:.96}",
    "animation:pageEnterNext 160ms cubic-bezier(.32,.72,0,1)}",
    "animation:pageEnterPrev 160ms cubic-bezier(.32,.72,0,1)}",
    ".view:not(.active){display:none!important}",
    "main.swipe-dragging .view.active{will-change:transform;opacity:1;",
    ".view>.topbar{position:sticky;top:0;",
    "background:var(--bg);border:0;box-shadow:none;overflow:visible;",
    "no blur/gradient/fade/grain. The large title shrinks in",
    "font-size:calc(34px - 17px*var(--collapse,0))",
    "clip-path:inset(0 0 min(28px,calc(var(--collapse,0)*67px)) 0)",
    "transition:transform 180ms cubic-bezier(.32,.72,0,1)}",
    "function mountHeaderIn(view){",
    "There is exactly one title node",
    "if(pill._slotW!==w||pill._slotH!==h){",
    # v2.8.6 Apple switch + batch student export separate files
    "ON is Apple green #34C759 in both schemes",
    "OFF is the iOS grey track",
    "(#E9E9EA light, #39393D dark)",
    "51x31 track, 27 white thumb",
    "Select multiple", "function deliverBatchFiles(files,btn)",
    "shareFiles(json)/shareFile(filename,base64,mime)",
    "ACTION_SEND_MULTIPLE with ClipData",
    "one per student, never a zip to unzip",
    "Student-Attendance_<Roll>_<Name>_<From>-to-<To>.xlsx",
    "Instructor-Attendance_<Subject>_<Instructor>_",
    "Attendance-Everything_<Semester>_",
    "function studentExcelName(", "function uniqueExcelName(",
    "function batchSelectedStudents(",
    # v2.8.7 recovery questions + eye toggle + bulk delete +
    # clear all data + share app utilities
    "RECOVERY_QUESTIONS", "chooseLegacyRecoveryModal",
    "What was your first school name?",
    "function normalizeRecoveryAnswer(value)",
    "function hashRecoveryAnswer(normalized,salt)",
    "function recordRecoveryFailure()",
    "pinRecoveryFails", "pinRecoveryUntil",
    "function forgotPinModal(onDone)",
    "function hasPinRecovery()",
    "Write your own", "What was your childhood nickname?",
    "generic refusal",
    "SECRET_EYE_SVG", "SECRET_EYE_SLASH_SVG", "secret-eye",
    "function hideSecret(input)", "function showSecret(input)",
    "aria-pressed", "},10000)",
    "Archive selected", "student-select-bar", "ssb-delete",
    "function executeBulkDelete(ids)",
    "function captureBulkBefore(", "function recordBulkUndo(",
    "studentInArchivedSemester",
    "Select all shown",
    "Danger zone", "Clear all data", "CLEAR ALL",
    "function doClearAllData()", "function clearAllDataModal()",
    "clearAllData() -> boolean",
    "must NOT clear WebView localStorage",
    "Utilities", "Share app + backup",
    "function shareAppNative(includeBackup)",
    "function shareAppBackupModal()",
    "shareAppAsync(includeBackup boolean, backupText string",
    "shareAppWithTextAsync", "CLASS-ATTENDANCE-BACKUP", ".cabackup",
    "__shareAppResult",
    "application/vnd.android.package-archive",
    "'Class-Attendance-Backup-'+todayISO()+'.cabackup'",
    "Share app + backup",
    # v2.8.8 long-press select + revert bottom + general share +
    # simplified Excel (held + excused kept)
    # v2.8.9 defect batch: Other never marked/cancelled, medical
    # empty grouped row, cursive removed, bare splash glyph,
    # monochrome+semantic palette, student stats page.
    "Export this student", "function openStudentStats",
    "Palette preview \u2014 monochrome",
    # v2.8.10 lecture blocks + back-selection + Students search-only
    # + Stats button + student/subject insight graphs
    "function scheduledBlocksFor", "function timetableBlocksForWeekday",
    "function statsTrendSVG", "function studentTrendPoints",
    "function insightRow", "Select all shown",
    "function ssBarHTML", "function subjectDistributionHTML", "ss-dist-grid",
    "View stats for", "Not enough lectures",
    "Convert back to held", "Restore backup",
    "Choose a .cabackup file", "restore-guidance",
    "No medical leave recorded",
    "Apple rolling header, roll-to-fade",
    "linear-gradient(180deg,var(--bg) 0,",
    "opacity:var(--compact-o,0);visibility:hidden;",
    "function paintTitleCollapse(y)",
    "enterStudentSelect",
    "Medical leave = excused, excluded from %",
    "Made by Class Attendance app",
    "'Present','Absent','Medical leave','Attendance %'",
    # v2.8.12 batch: semester subtitle-only, spaced Students/
    # Subjects + header +, hold cancel, short/full subjects,
    # one security question, clean stats, subject Overview|
    # Students, canonical shortcuts, cancelled rows no pill,
    # More settings search, Delete marking, selection redesign
    "semester-subtitle", "Archived \u00b7 Read-only",
    "Return to current semester", "Medical/cancelled excluded.",
    "Tap for subject stats. Hold for actions.", "Search subjects", "Search settings",
    "MORE_SEARCH_INDEX", "moreSearchResults", "Delete marking",
    "function deleteLectureWithUndo", "Needs attention",
    "function subjectNameText(sub)",
    "function ssBarClass", "function statsTrendSVG",
    "Overview", "Export Excel",
    # v2.8.13 global UI/UX audit: shared scroll restoration,
    # short-name helper, subject Overview-only, plain status text
    "function restoreMainScroll(state)", "function subjectNameText(sub)",
    "Overview only", "Needs attention", "No lectures yet",
    "Status words are plain text, never pills/tags/badges",
    "var recent=stats.heldRows.slice(0,3);",
    "Filtered action list, opened only from the Below/Warning rows",
    # v2.8.14 preview batch: transition ghosting, Delete marking
    # placement, Edit lecture ownership, semester Today-only
    "Root cause: the incoming popup page animated opacity .4 -> 1",
    "@keyframes popupUp{from{transform:none;opacity:1}to{transform:none;opacity:1}}",
    ".ss-bar{height:6px}",
    "Subject identity is directed by Subjects/timetable and shown",
    "subjectOwnerRowHTML(sub,lec.subjectName)",
    "Instructor for this lecture", "Reset to subject instructor",
    "Substitute — this lecture only",
    "The subtitle slot: semester on Today only",
    "function paintHeaderSubtitle()",
]


def main():
    src, dest = sys.argv[1], sys.argv[2]
    html = open(src, encoding="utf-8").read()
    original = html

    # Stale-export guard FIRST: refuse anything not already stamped
    # with the current release version, before any patching.
    _m = re.search(r"window\.APP_VERSION='([^']*)'", html)
    assert _m is not None and _m.group(1) == EXPECTED_VERSION, (
        f"stale export refused: APP_VERSION="
        f"{_m.group(1) if _m else None!r}, expected {EXPECTED_VERSION!r}. "
        f"Canonical builds package app/src/main/assets/index.html as-is "
        f"via ./build.sh with no argument.")

    for anchor in REQUIRED_ANCHORS:
        assert anchor in html, f"required anchor missing: {anchor!r}"

    # 0. Mark-another now routes through the backfill sheet whose
    # Time field is the custom wheel picker (data-picker="time");
    # orphan slots reattach by globally unique subject name.
    assert 'type="time"' not in html
    assert 'id="markTime" data-picker="time"' in html
    # v2.8.5: dual-layer page-surface pager must stay retired
    for gone in ("function mountOutgoing", "function mountIncoming",
                 "function makeSurface", "function restoreWarm",
                 "Page-surface pager"):
        assert gone not in html, f"retired pager remains: {gone!r}"

    # 0b. Strip preview dummy seed: source gates it behind
    # AndroidBridge absence + http(s), but the APK asset must not
    # carry it at all. Verify the gate, remove comment+IIFE, then
    # prove no dummy data remains in the bundled copy.
    assert "if(window.AndroidBridge) return;" in html
    assert "if(!/^https?:$/.test(location.protocol)) return;" in html
    seed_re = re.compile(
        r"/\* Preview seed \(web preview only.*?\n\}\)\(\);\n",
        re.S)
    html, n_seed = seed_re.subn("", html)
    assert n_seed == 1, f"preview seed strip count={n_seed}"
    # ("Dummy Student 429" in a parser comment is fine; seed code is not)
    for gone in ("previewSeed",
                 "name:'Dummy Student '+n", "for(var n=401;n<=460;n++)"):
        assert gone not in html, f"dummy seed remains: {gone!r}"

    # v2.2.0: email feature and app-open lock are removed; a stale
    # export carrying them must fail loudly, not ship.
    for anchor in ("openEmail", "Email all", "warnedDaysAgo",
                   "lockScreen", "Lock now",
                   'data-view="records"', "html.apk #splash{display:none}",
                   'data-popup="student"', "Half semester",
                   "about-avatar", "hammad.jpg",
                   "data:image/jpeg", "data:image/png", "data:image/webp",
                   "<select ", "<select>", 'type="date"', 'type="time"',
                   "splash-tip", "splash-title",
                   "M \u00b7 Medical leave", "cell(2+i,r,'M',",
                   "Vibration on marking", "Not marked",
                   "trackingFrom", "noClassPeriods",
                   "expectedExceptions", "No-class periods",
                   "Timetable wrong", "new CR", "old CR",
                   "Snell Roundhand", "Brush Script MT",
                   "splash-name", "cursive",
                   'id="studentSelectBtn"',
                   "Instructor: ", "Subject: ", "Semester: ",
                   "Delete all shown", "Delete selected",
                   "Worst students", "worstStudentsHTML",
                   "stats-histogram", "stats-bar-threshold",
                   "DEFAULT_RECOVERY_QUESTIONS",
                   "Add recovery questions"):
        assert anchor not in html, f"removed-feature anchor present: {anchor!r}"

    # 1. Native share sheet / verified write for downloads
    old = """function downloadBlob(blob,filename,quiet,noToast){
  var url=URL.createObjectURL(blob);"""
    new = """function downloadBlob(blob,filename,quiet,noToast){
  if(window.AndroidBridge&&AndroidBridge.saveFile){
    var reader=new FileReader();
    reader.onload=function(){
      var b64=String(reader.result).split(',')[1]||'';
      AndroidBridge.saveFile(b64,filename,blob.type||'application/octet-stream');
    };
    reader.onerror=function(){ toast('Could not prepare file. Try again.'); };
    reader.readAsDataURL(blob);
    return;
  }
  var url=URL.createObjectURL(blob);"""
    assert html.count(old) == 1, f"download patch anchor count={html.count(old)}"
    html = html.replace(old, new)

    # 2. Credit links: let WebViewClient intercept (no _blank window)
    for url in ("https://www.linkedin.com/in/mhammadpk",
                "https://github.com/RealMuhammadHammad"):
        old = f'href="{url}" target="_blank"'
        assert html.count(old) == 1, f"credit link anchor count={html.count(old)} {url}"
        html = html.replace(old, f'href="{url}"')

    # 3. Extra old-WebView polyfills (Android 5/6, never-updated WebView)
    anchor = "if(typeof TextEncoder==='undefined')"
    assert html.count(anchor) == 1, f"polyfill anchor count={html.count(anchor)}"
    polyfills = (
        "if(!Object.assign){Object.assign=function(t){for(var i=1;i<arguments.length;i++){var s=arguments[i];"
        "if(s)for(var k in s)if(Object.prototype.hasOwnProperty.call(s,k))t[k]=s[k];}return t;};}\n"
        "if(!Array.from){Array.from=function(a){var r=[];for(var i=0;i<a.length;i++)r.push(a[i]);return r;};}\n"
        "if(typeof Promise==='undefined'){window.Promise=function(){};"
        "Promise.resolve=function(v){return{then:function(f){var r=f(v);"
        "return(r&&typeof r.then==='function')?r:Promise.resolve(r);}};};}\n"
    )
    html = html.replace(anchor, polyfills + anchor)

    # 5. Version guard (legacy import path): the export must already
    # carry the current release version. A stale export is refused,
    # never silently restamped to look current.
    assert html.count("window.APP_VERSION='") == 1
    m = re.search(r"window\.APP_VERSION='([^']*)'", html)
    assert m is not None and m.group(1) == EXPECTED_VERSION, (
        f"stale export refused: APP_VERSION="
        f"{m.group(1) if m else None!r}, expected {EXPECTED_VERSION!r}. "
        f"Canonical builds package app/src/main/assets/index.html as-is "
        f"via ./build.sh with no argument.")
    assert html.count(f"window.APP_VERSION='{EXPECTED_VERSION}'") == 1

    # 6. Support statement in About: Android 8+ recommended,
    # 5-7 best-effort (minSdk stays 21; old WebViews vary).
    # v2.8.24 About redesign carries both rows in source; assert
    # instead of injecting (old poster About is gone).
    for marker in ('<span class="ar-title">Works offline</span>',
                   '<span class="ar-title">Android support</span>',
                   'Android 8 or newer recommended · Android 5–7 best-effort'):
        assert html.count(marker) == 1, f"About support row {marker!r} count={html.count(marker)}"

    # 7. Storage breakdown (v2.8.7 audit): Data status Storage row
    # shows records size, not only a quota percent; diagnostics add
    # safety-snapshot count/bytes. No new rows, no clutter.
    old_storage = """'<span class="dr-value">'+pct+'%'+(bytes>STORAGE_QUOTA_CHARS*0.8?' · nearly full':'')+'</span></div>'+"""
    assert html.count(old_storage) == 1, f"storage row anchor={html.count(old_storage)}"
    html = html.replace(old_storage,
        """'<span class="dr-value">'+fmtBytes(bytes)+' records'+(bytes>STORAGE_QUOTA_CHARS*0.8?' · nearly full':'')+'</span></div>'+""")
    old_diag = """    'Last backup: '+(state.settings.lastBackupAt"""
    assert html.count(old_diag) == 1, f"diag anchor={html.count(old_diag)}"
    html = html.replace(old_diag,
        """    'Safety snapshots: '+(function(){try{var sn=readSnapshots();"""
        """var sb=sn.reduce(function(a,x){return a+(x.bytes||(x.json?x.json.length:0));},0);"""
        """return sn.length+' ('+fmtBytes(sb)+')';}catch(e){return 'unknown';}})(),\n"""
        """    'Last backup: '+(state.settings.lastBackupAt""")
    assert "Safety snapshots: '+(function()" in html
    assert "fmtBytes(bytes)+' records'" in html


    # 8. v2.8.9 header mask: device screenshot showed a scrolled
    # row half-readable through the 28px gradient fade zone under
    # the compact bar. Solid grouped background through the whole
    # title/safe area plus a short steep 10px fade edge below it;
    # mask reaches full opacity within 16px of scroll, long
    # before content can reach the bar. No strip/hairline/shadow.
    # Popup heads get the same short edge (was 28px).
    for old_h, new_h in (
        ("height:calc(80px + env(safe-area-inset-top,0px));",
         "height:calc(62px + env(safe-area-inset-top,0px));"),
        ("var(--bg) calc(52px + env(safe-area-inset-top,0px)),",
         "var(--bg) calc(56px + env(safe-area-inset-top,0px)),"),
        ("fadeO=Math.min(1,Math.max(0,(y-6)/30));",
         "fadeO=Math.min(1,Math.max(0,(y-2)/14));"),
        ("margin-bottom:-28px", "margin-bottom:-12px"),
        ("height:calc(100% + 28px)", "height:calc(100% + 12px)"),
        ("var(--bg) calc(100% - 28px),transparent 100%)",
         "var(--bg) calc(100% - 12px),transparent 100%)"),
    ):
        assert html.count(old_h) == 1, f"header mask anchor {old_h!r} count={html.count(old_h)}"
        html = html.replace(old_h, new_h)
    assert "height:calc(62px + env(safe-area-inset-top,0px));" in html
    assert "calc(80px + env(safe-area-inset-top" not in html


    # 9/10. v2.8.15: source design supersedes the old patch CSS.
    # Solid single-layer headers, in-flow (static) section labels,
    # no floating nav badge, Past full-width rows, Today subject
    # names wrap in full. Appending the v2.8.9/11 override CSS
    # here would reintroduce the gradient fade, sticky date head,
    # Past header grid squeezing the parent back label, and
    # Today-row ellipsis. Assert the source rules instead.
    for marker in ("Solid single-layer headers",
                   ".popup-head::before{display:none!important",
                   ".nav-badge,.menu-count{display:none!important}",
                   "position:static!important;top:auto!important",
                   "One subject name, displayed in full",
                   "Past lectures: compact search + picker rows",
                   "Warnings inbox, compact slot clash, Past lectures rows"):
        assert marker in html, f"v2.8.15 source design marker missing: {marker!r}"
    fin_old = "'<span class=\"pill\">Finished</span>'"
    assert html.count(fin_old) == 0, f"Finished pill returned count={html.count(fin_old)}"

    # 11. v2.8.13 Overview-only subject page; v2.8.23 guidance
    # purge shortened Subjects help to short rows, so the old
    # tap-teaching copy is gone entirely. Assert the removed
    # Students-segment wording never returns and the purged
    # Subjects rows are what ships.
    assert "or Students (search, Below/Warning filters)" not in html
    assert "Tap a subject for its Overview" not in html
    for marker in ("['calendar','Lecture blocks','Back-to-back slots merge into one block.']",
                   "['edit','Hold a subject','Edit, slots, export, archive.']"):
        assert marker in html, f"purged Subjects help row missing: {marker!r}"


    # 12. v2.8.14 BLOCKER: storage-failure mirror must never be
    # overwritten by stale localStorage on pause. Native onPause
    # now calls window.__flushMirror(); make that flush send the
    # latest verified/failed-save payload immediately (native
    # mirrorStateImmediate), retaining it in mirrorLastJson even
    # after mirrorNow() already handed it to the debounced native
    # queue. Recovery placeholders are never serialized here:
    # mirrorLastJson is only set by scheduleMirror (verified save)
    # or mirrorNow (failed-save safety copy / clear-all fresh
    # state), and clear-all nulls it after the native wipe.
    old_decl = "var mirrorTimer = null, mirrorPendingJson = null, mirrorSavedOnFailure = false;"
    assert html.count(old_decl) == 1, f"mirror decl anchor={html.count(old_decl)}"
    html = html.replace(old_decl,
        "var mirrorTimer = null, mirrorPendingJson = null, mirrorLastJson = null, mirrorSavedOnFailure = false;")
    old_mirror_now = """function mirrorNow(json){
  var name=bridgeFn('mirrorState')?'mirrorState'
    :bridgeFn('setMirror')?'setMirror'
    :bridgeFn('saveMirror')?'saveMirror':null;
  if(!name) return false;
  try{
    callBridge(name,json);
    if(mirrorPendingJson===json) mirrorPendingJson=null;
    return true;
  }catch(e){ return false; }
}"""
    new_mirror_now = """function mirrorNow(json,immediate){
  var name=(immediate&&bridgeFn('mirrorStateImmediate'))?'mirrorStateImmediate'
    :bridgeFn('mirrorState')?'mirrorState'
    :bridgeFn('setMirror')?'setMirror'
    :bridgeFn('saveMirror')?'saveMirror':null;
  if(!name) return false;
  try{
    mirrorLastJson=json;
    callBridge(name,json);
    if(mirrorPendingJson===json) mirrorPendingJson=null;
    return true;
  }catch(e){ return false; }
}"""
    assert html.count(old_mirror_now) == 1, f"mirrorNow anchor={html.count(old_mirror_now)}"
    html = html.replace(old_mirror_now, new_mirror_now)
    old_schedule = """  mirrorPendingJson=json;
  if(mirrorTimer) clearTimeout(mirrorTimer);
  mirrorTimer=setTimeout(flushMirror,1200);"""
    assert html.count(old_schedule) == 1, f"scheduleMirror anchor={html.count(old_schedule)}"
    html = html.replace(old_schedule,
        """  mirrorPendingJson=json; mirrorLastJson=json;
  if(mirrorTimer) clearTimeout(mirrorTimer);
  mirrorTimer=setTimeout(flushMirror,1200);""")
    old_flush = """function flushMirror(){
  if(mirrorTimer){ clearTimeout(mirrorTimer); mirrorTimer=null; }
  if(mirrorPendingJson) mirrorNow(mirrorPendingJson);
}"""
    new_flush = """function flushMirror(){
  if(mirrorTimer){ clearTimeout(mirrorTimer); mirrorTimer=null; }
  /* Latest verified/failed-save payload wins. Never read
     localStorage here: after a failed browser-store save it is
     stale while this payload already holds the new mark. */
  var json=mirrorPendingJson||mirrorLastJson;
  if(json) mirrorNow(json,true);
}"""
    assert html.count(old_flush) == 1, f"flushMirror anchor={html.count(old_flush)}"
    html = html.replace(old_flush, new_flush)
    # Clear-all: no flush of pre-wipe or fresh payload after wipe.
    assert html.count("  mirrorPendingJson=null;\n") >= 2
    html = html.replace("  mirrorPendingJson=null;\n",
                        "  mirrorPendingJson=null; mirrorLastJson=null;\n")
    for marker in ("mirrorLastJson", "mirrorStateImmediate",
                   "Never read\n     localStorage here"):
        assert marker in html, f"v2.8.14 mirror marker missing: {marker!r}"

    # 13. v2.8.15: backup validator now lives in source,
    # path-scoped (task 7): changeLog from/to are mark statuses
    # (P -> A), never dates; real calendar dates only on known
    # date fields; duplicate ids/rolls/n rejected. The v2.8.14
    # patch-injected generic DATE_KEYS validator must NOT return:
    # it rejected genuine corrected-mark backups. Assert source
    # validator present exactly once and generic walker absent.
    assert html.count("function validateBackupData(data,meta)") == 1
    assert html.count("function isRealDateStr(s)") == 1
    assert "DATE_KEYS" not in html, "generic date-key validator returned"
    assert "function validateBackupData(data){" not in html
    for marker in ("Path-scoped validation (see validateBackupData)",
                   "var verdict=validateBackupData(data,parsed);",
                   "never dates, and are validated as that enum only",
                   "Key on the FULL normalised roll"):
        assert marker in html, f"v2.8.15 validator marker missing: {marker!r}"

    # 14. v2.8.15 batch 10/10 markers + retired-pattern guards.
    for marker in ("Delete this marking?",
                   "Lecture becomes unmarked. Undo available.",
                   "Marking deleted",
                   "Search subject, teacher or topic",
                   "More \u203a Utilities",
                   "function subjectNameText(sub)"):
        assert marker in html, f"v2.8.15 batch marker missing: {marker!r}"
    for gone in ("moreWarningsBadge", "function subjectShortName",
                 "Saved \u00b7 Missed", "Filter / search lectures",
                 ".history-group-head{position:sticky;top:0;z-index:2"):
        assert gone not in html, f"retired v2.8.15 pattern present: {gone!r}"

    # 15. v2.8.17-beta preview batch 9/10 (Build override):
    # insight count grammar, Warnings sort/filter sheet + one
    # summary line, roll-nowrap, Worst/+N more at-risk, one
    # parent header label + compact title, hero % left stack,
    # tab-switch tops destination while Back origins stay exact,
    # structured backup-rejection reasons. Retired full-width
    # Warnings switcher must not return.
    for marker in ("insight-risk-count", "Worst subject ",
                   "function openWarningsSortSheet(opener)",
                   "One compact summary line",
                   ".roll-nowrap{white-space:nowrap",
                   "more at-risk subject",
                   "Exactly one parent label",
                   ".stats-compact-title{opacity:0",
                   ".ss-hero-pct{flex:none;margin-left:0;text-align:left}",
                   "function clearTabScrollMemory()",
                   "deliberateSwitch",
                   "function backupRejectionTitle(code,category)",
                   "Nothing was restored. Choose another backup.",
                   "Backup has a duplicate roll number."):
        assert marker in html, f"v2.8.17 batch marker missing: {marker!r}"
    for gone in ("warnings-segmented", 'data-warning-filter="below"',
                 "Not a Class Attendance backup. Nothing was restored"):
        assert gone not in html, f"retired v2.8.17 pattern present: {gone!r}"


    # 16. v2.8.18-beta milestone: Atelligance academic-calendar
    # forecast (optional/partial/add-later, deterministic smart
    # logic, no AI claim) + UX state contract audit fixes
    # (back hierarchy, dirty-form guard/drafts, focus trap,
    # clean-context reset, list topping vs detail-Back exact,
    # batch ticks persisted, toast clearance).
    for marker in ("Atelligance",
                   "Must-attend/can-miss uses calendar + timetable.",
                   "Academic calendar",
                   "Skip for now",
                   "function validateAcademicCalendar",
                   "function academicPhase",
                   "function forecastMath",
                   "window.__academicCalendarQA=function",
                   "window.__uxStateQA=function",
                   "function guardModalForm",
                   "function modalFormDirty",
                   "Keep editing",
                   "formDrafts",
                   "batchSelected"):
        assert marker in html, f"v2.8.18 marker missing: {marker!r}"
    import re as _re
    assert not _re.search(r"\bAI\b", html), "standalone AI claim present"


    # 17. v2.8.19-beta public-beta candidate: timetable
    # organization (Subjects|Timetable By day/By subject),
    # Invert selection on every multi-select surface, global
    # sheet-footer sliver fix + scheduled-possible caption.
    # F-01 share-grant fix is native (MainActivity), asserted
    # by qa/final-v2819.js static checks on the Java source.
    for marker in ("By day", "By subject", "No slots",
                   "Invert selection", "--sheet-bottom",
                   "Scheduled possible. "):
        assert marker in html, f"v2.8.19 marker missing: {marker!r}"

    # 18. v2.8.20-beta base: first-run Restore i guidance +
    # .cabackup wrapper (not encryption), Samsung haptics
    # distinct kinds/diagnostics,
    # Excel shared-strings compatibility (no inlineStr cells in
    # generated workbooks; generator transform asserted here,
    # workbook bytes asserted in final QA).
    for marker in ("restoreGuidanceBtn", "Restore guidance",
                   "openRestoreGuidance", "CLASS-ATTENDANCE-BACKUP",
                   "BACKUP_FORMAT_VERSION=1",
                   "application/octet-stream", ".cabackup",
                   "shareAppWithTextAsync", "SHARE_TRANSFER_TEXT",
                   "parseBackupFileText",
                   "not encryption",
                   "sharedStrings.xml", "uniqueCount", "activeTab",
                   "tabSelected", "hapticStatus",
                   "tick:'tick'", "primary:'primary'", "toggle:'toggle'"):
        assert marker in html, f"v2.8.20 marker missing: {marker!r}"

    # 19. v2.8.21-beta public-beta candidate: compact grouped
    # Backup page + global 50px buttons; Save backup direct
    # chosen-folder/Downloads (no share popup); Share backup in
    # Utilities + Backup page; .cabackup-only restore (raw
    # legacy payload rejected, no visible json copy). Native
    # bridge asserted by qa/final-v2821.js on the Java source.
    for marker in ("backup-group", "backup-actions",
                   "saveBackupToFolderAsync", "shareBackupAsync",
                   "__shareBackupResult", "Share backup",
                   "Save backup", "Restore backup",
                   "Choose folder", "Save to Downloads",
                   "height:50px;min-height:50px;max-height:50px"):
        assert marker in html, f"v2.8.21 marker missing: {marker!r}"
    assert "legacy-json" not in html, "legacy backup parser still present"
    assert "window.APP_VERSION='2.8.21-beta'" not in html
    assert "window.APP_VERSION='2.8.20-beta'" not in html

    # 20. v2.8.22-beta Apple candidate: Timetable By day/By
    # subject icon dropdown sheet + plain weekday strip + compact
    # trailing Mark/Open; automatic weekly backup web Apple sheet
    # via native-prompt bridge (no native dialog); guidance cuts;
    # tagline. Native side asserted by qa/final-v2822.js.
    for marker in ("timetableViewBtn", "Lectures view: By day",
                   "data-tt-view-pick", "tt-view-btn",
                   "__nativePrompt", "nativePromptResult",
                   "chooseBackupFolderDirect", "auto-backup-folder",
                   "storage-error", "share-failed",
                   "picker-cancelled", "restore-error",
                   "unknown-apps", "Automatic weekly backup",
                   "Not now",
                   "Mark. Export. Defend the record."):
        assert marker in html, f"v2.8.22 marker missing: {marker!r}"
    assert "CR Attendance" not in html, "old app name in web copy"

    # 21. v2.8.23-beta declutter candidate: guidance purge by
    # Spark rule (real need / global convention keeps, stupid
    # removed). Help 89 rows/17 topics -> 36/11, max 4 short
    # rows, ? only formula/risk/recovery/gesture, Help sheets
    # X/backdrop/Back with no duplicate title or giant Close,
    # Restore i 4 steps, Warnings one-line summary, caption in
    # legend, no Worst: prefix, +N subjects, no percentage
    # gutter, tighter rows. Risk facts kept once.
    for marker in ("Guidance purge rule", "var CONTEXT_HELP={",
                   "sheetHeadX", "helpCloseBtn",
                   "warnings-summary-line", "warn-sum-seg",
                   "warn-more", ".warn-pct-big{min-width:0",
                   "No duplicate title",
                   "openRestoreGuidance"):
        assert marker in html, f"v2.8.23 marker missing: {marker!r}"
    assert "Worst: " not in html, "Warnings Worst: prefix still present"
    assert "helpCloseBtn2" not in html, "giant Help Close still present"
    assert "Tap a student" not in html, "tap-teaching guidance still present"
    assert "Per subject \u00b7 after" not in html, \
        "Warnings per-subject caption still on page"
    assert "window.APP_VERSION='2.8.22-beta'" not in html

    # 22. v2.8.24-beta RELEASE-FREEZE candidate: Lectures rename
    # (plain Mark/Open today, Edit past occurrence sheet/backfill,
    # future view-only), global centred headers, About trust pages
    # (What's new structured notes, Privacy Policy, GPL-3.0-only
    # License warning, Responsibility/data-loss redress, Terms of
    # Use), Support selectors with classified prefilled GitHub
    # issues + copy fallback, Security private advisory, LinkedIn
    # prominent general contact, GitHub contact only / no email.
    for marker in ("Search lectures", "Mark past lecture",
                   "RELEASE_NOTES", "Privacy Policy",
                   "GPL-3.0-only", "Responsibility",
                   "Terms of Use", "Report a bug",
                   "Suggest a feature", "Security issue",
                   "Copy diagnostics"):
        assert marker in html, f"v2.8.24 marker missing: {marker!r}"
    assert "mailto:" not in html, "email contact present; GitHub contact only"
    assert "window.APP_VERSION='2.8.23-beta'" not in html
    assert "window.APP_VERSION='2.8.24-beta'" not in html

    assert html != original
    open(dest, "w", encoding="utf-8").write(html)
    print(f"patched {src} -> {dest} ({len(html)} bytes, "
          f"{len(REQUIRED_ANCHORS)} anchors verified, 22 patches applied)")


if __name__ == "__main__":
    main()
