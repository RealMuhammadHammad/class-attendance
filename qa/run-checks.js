#!/usr/bin/env node
/* Adversarial automated checks against the CURRENT exported HTML.
   Extracts real function definitions from the export and exercises them.
   No DOM: state-dependent functions get a synthetic global `state`. */
'use strict';
const fs = require('fs');
const path = process.argv[2] || require('path').join(__dirname,'..','app','src','main','assets','index.html');
const html = fs.readFileSync(path, 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');

const acorn = require('acorn');
const fnMap = {};
for (const block of [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1])) {
  let ast; try { ast = acorn.parse(block, {ecmaVersion: 2022}); } catch(e) { console.log('PARSE-FAIL block', e.message); continue; }
  for (const node of ast.body) {
    if (node.type === 'FunctionDeclaration') fnMap[node.id.name] = block.slice(node.start, node.end);
  }
}
function extractFn(name) {
  if (!fnMap[name]) throw new Error('function not found: ' + name);
  return fnMap[name];
}
const wanted = ['uid','esc','todayISO','fmtDate','fmtTime','naturalCmp','norm','cleanRollPrefix','rollPrefix','prefInt','prefSettings','rollDigits','attendanceRules','isBelowEligibility','rollExampleNumber',
 'padRollNumber','rollNumberPart','isValidRoll','shortRoll','normalizeRoll','rollDigitsError','parseRollInput',
 'rollCmp','rollMatches','defaultState','migrateState','selectedSemester','semesterStudents','timeToMinutes',
 'slotHasInvalidEnd','slotRange','slotsOverlap','timetableConflicts','clashPairs','eligibleOnDate','rawStatusIn','statusIn','derivedCandidate','nameRollAt','studentsByN','cleanNumList','compactState','compactLecture','lectureLists','trimLecture','assignStudentNumbers','studentById',
 'subjectById','cleanText','cleanName','duplicateRoll','rollKey','xmlEsc','escapeRegExp','rollTokenPattern','cleanBulkName','parseBulkLine','parseBulkLines',
 'sheetStudents','buildSheetXML','attendanceSummary','pctText','hasLetter','validStateShape','isSafeId','sanitizeIds','coerceStateTypes','simpleHash','stateCounts','stateHasData',
 'countedStatus','lectureMedical','lectureCounts','medicalLeaveOn','medicalLeaveError','semesterLectures','chrono','inRange','exportableLecture','studentAttendanceData','teacherKey','sanitiseTeachers','mergeTeachers','seedTeachers','learnTeacher','teacherSuggestions','normalizeRecoveryAnswer','lectureRangeMinutes','minutesToTime','semesterTimetable','slotSubjectName','timetableBlocksForWeekday','resolveSlotsForDate','backfillWeekday','scheduledBlocksFor','studentTrendPoints','subjectDistributionHTML','plural','isWarningLevel','ssBarHTML','ssBarClass','studentPctClass','absencesLeft','presentsToRecover','subjectNameText','lectureNameText','semesterLectures','lectureTimeLabel','timeRangeLabel','normalizeAcademicCalendar','validateAcademicCalendar','academicPhase','academicRanges','breakOnDate','calDateAdd','isTeachingDate','forecastMath','forecastMissingDates','leadForecastScope','isRealDateStr'];
const prefDefaultsMatch = html.match(/var PREF_DEFAULTS=\{[^}]+\};|PREF_DEFAULTS=\{[^}]+\};/);
const calFieldsMatch = html.match(/var CAL_FIELDS=\[[\s\S]*?\];/);
const calLabelsMatch = html.match(/var CAL_LABELS=\{[\s\S]*?\};/);
let src = '';
if(calFieldsMatch) src+=calFieldsMatch[0]+'\n';
if(calLabelsMatch) src+=calLabelsMatch[0]+'\n';
src += (prefDefaultsMatch ? 'var ' + prefDefaultsMatch[0].replace(/^var /,'') + '\n' : '');
src += "function colLetter(n){var s='';n++;while(n>0){var m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26);}return s;}\n";
for (const n of wanted) { try { src += extractFn(n) + '\n'; } catch (e) { console.log('EXTRACT-FAIL', n, e.message); } }
// globals the functions expect
global.window = global;
global.state = null;
eval(src + '\n;global.__f={parseRollInput,rollCmp,rollMatches,parseBulkLines,parseBulkLine,slotsOverlap,slotHasInvalidEnd,timetableConflicts,clashPairs,migrateState,defaultState,attendanceSummary,buildSheetXML,pctText,normalizeRoll,cleanRollPrefix,eligibleOnDate,statusIn,hasLetter,validStateShape,simpleHash,stateCounts,stateHasData,duplicateRoll,xmlEsc,studentAttendanceData,countedStatus,lectureCounts,cleanName,cleanBulkName,teacherKey,sanitiseTeachers,mergeTeachers,seedTeachers,learnTeacher,teacherSuggestions,normalizeRecoveryAnswer,timetableBlocksForWeekday,scheduledBlocksFor,studentTrendPoints,subjectDistributionHTML,ssBarHTML,ssBarClass,subjectNameText,lectureRangeMinutes};');
const F = global.__f;
const syntheticFixtures = require('./synthetic-fixtures');

let pass = 0, fail = 0; const failures = [];
function t(name, cond, detail) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; failures.push(name + (detail ? ' :: ' + detail : '')); console.log('FAIL', name, detail || ''); }
}
function freshState() {
  global.state = F.defaultState();
  const sem = { id: 'sem1', name: 'Semester 1', startDate: '2026-09-01', endDate: '', archived: false, createdAt: 1 };
  global.state.semesters = [sem]; global.state.currentSemesterId = 'sem1'; global.state.selectedSemesterId = 'sem1';
  return global.state;
}

/* ---- rolls ---- */
freshState();
t('roll 435 literal', F.parseRollInput('435').roll === '2026-SE-435');
t('roll 113 literal', F.parseRollInput('113').roll === '2026-SE-113');
t('roll 114 literal', F.parseRollInput('114').roll === '2026-SE-114');
t('roll 410/456', F.parseRollInput('410').roll.endsWith('410') && F.parseRollInput('456').roll.endsWith('456'));
t('roll 45 rejected', !!F.parseRollInput('45').error, JSON.stringify(F.parseRollInput('45')));
t('roll 5 rejected', !!F.parseRollInput('5').error);
t('roll 10435 rejected', !!F.parseRollInput('10435').error);
t('roll 1045 rejected', !!F.parseRollInput('1045').error);
t('roll full lowercase', F.parseRollInput('2026-se-435').roll === '2026-SE-435');
t('roll full short part rejected', !!F.parseRollInput('2026-SE-45').error);
t('roll spaces stripped', F.parseRollInput(' 435 ').roll === '2026-SE-435');
t('prefix digit repair', F.cleanRollPrefix('2026-SE-10') === '2026-SE-');
t('sort 113<114<410<456', ['2026-SE-456','2026-SE-410','2026-SE-114','2026-SE-113'].sort(F.rollCmp).join() === '2026-SE-113,2026-SE-114,2026-SE-410,2026-SE-456');
t('search 113 exact not 413', F.rollMatches('2026-SE-113','113') && !F.rollMatches('2026-SE-413','113'));

/* ---- bulk ---- */
freshState();
const bulkCases = [
  ['Daniel 453', '2026-SE-453', 'Daniel'], ['453 Daniel', '2026-SE-453', 'Daniel'],
  ['Muhammad Ali Raza 455', '2026-SE-455', 'Muhammad Ali Raza'],
  ['113 Fatima Noor', '2026-SE-113', 'Fatima Noor'],
  ['Daniel, 453', '2026-SE-453', 'Daniel'], ['Daniel - 453', '2026-SE-453', 'Daniel'],
  ['Daniel\t453', '2026-SE-453', 'Daniel'], ['  Daniel   453  ', '2026-SE-453', 'Daniel'],
  ['احمد رضا 440', '2026-SE-440', 'احمد رضا'],
  ['A B C D 441', '2026-SE-441', 'A B C D'],
];
for (const [line, roll, name] of bulkCases) {
  const r = F.parseBulkLine(line);
  t('bulk "' + line + '"', r && r.roll === roll && r.name === name, JSON.stringify(r));
}
for (const bad of ['Daniel 45','Daniel 10435','Daniel','453','Daniel 453 454','Agent 47 453','Daniel 453a']) {
  const r = F.parseBulkLine(bad);
  t('bulk rejects "' + bad + '"', !!(r && r.error), JSON.stringify(r));
}
let rows = F.parseBulkLines('Daniel 453\nAron 453\n\nFatima 113\n');
t('rollover lines parse duplicates left to carry-forward checks', rows.length === 3, JSON.stringify(rows));
rows = F.parseBulkLines(Array.from({length:200},(_,i)=>'Student'+String.fromCharCode(65+(i%26))+' '+(410+(i%47))).join('\n'));
t('rollover 200 lines parse', rows.length === 200,
  'ok=' + rows.filter(r=>!r.error).length + ' total=' + rows.length);
rows = F.parseBulkLines('Roll No, Name\nDaniel 453');
t('bulk header row skipped', rows.length === 1 && !rows[0].error, JSON.stringify(rows));

/* ---- timetable clash ---- */
const slot = (day,s,e)=>({id:Math.random()+'',semesterId:'sem1',subjectId:'x',day,start:s,end:e});
t('clash identical', F.slotsOverlap(slot(1,'09:00','10:00'), slot(1,'09:00','10:00')));
t('clash partial', F.slotsOverlap(slot(1,'09:00','10:00'), slot(1,'09:30','10:30')));
t('clash contained', F.slotsOverlap(slot(1,'09:00','11:00'), slot(1,'09:30','10:30')));
t('back-to-back ok', !F.slotsOverlap(slot(1,'09:00','10:00'), slot(1,'10:00','11:00')));
t('different day ok', !F.slotsOverlap(slot(1,'09:00','10:00'), slot(2,'09:00','10:00')));
t('no end = 1h clash', F.slotsOverlap(slot(1,'09:00',''), slot(1,'09:30','10:30')));
t('end before start invalid', F.slotHasInvalidEnd(slot(1,'10:00','09:00')));
t('end == start invalid', F.slotHasInvalidEnd(slot(1,'10:00','10:00')));
t('midnight end 00:00 invalid (not overnight)', F.slotHasInvalidEnd(slot(1,'23:00','00:00')));
t('invalid end still clash-checked as 1h', F.slotsOverlap(slot(1,'10:00','09:00'), slot(1,'10:30','11:30')));

/* ---- percentage / summary / excel ---- */
const NMAP={s1:1,s2:2};
function mkStudent(id, roll, extra) {
  const n = NMAP[id] || (id.startsWith('st') ? parseInt(id.slice(2),10)+1 : 99);
  return Object.assign({id, n, addedSeq:0, personId:id, semesterId:'sem1', roll, name:'Stu '+roll.slice(-3),
    status:'active', joinedDate:'', leftDate:'', history:[]}, extra||{});
}
function lecturesFor(present, absent, cancelled, sid) {
  const lecs = []; let d = 1;
  const date = () => '2026-09-' + String(d++).padStart(2,'0');
  for (let i=0;i<present;i++) lecs.push({id:'l'+d,semesterId:'sem1',subjectId:'sub',date:date(),time:'09:00',status:'held',absent:[],marked:true,createdSeq:1});
  for (let i=0;i<absent;i++) lecs.push({id:'l'+d,semesterId:'sem1',subjectId:'sub',date:date(),time:'09:00',status:'held',absent:[NMAP[sid]],marked:true,createdSeq:1});
  for (let i=0;i<cancelled;i++) lecs.push({id:'l'+d,semesterId:'sem1',subjectId:'sub',date:date(),time:'09:00',status:'cancelled',cancelReason:'Holiday',absent:[],createdSeq:1});
  return lecs;
}
freshState(); global.state.students = [mkStudent('s1','2026-SE-435')];
let sum = F.attendanceSummary(lecturesFor(3,1,0,'s1'), {})[0];
t('75.0% exact not below', sum.pct === 0.75 && sum.below === false, JSON.stringify(sum));
sum = F.attendanceSummary(lecturesFor(749,251,0,'s1'), {})[0];
t('74.9% below', sum.below === true && F.pctText(sum.pct) === '74.9%');
sum = F.attendanceSummary(lecturesFor(1499,501,0,'s1'), {})[0];
t('F-05 74.95% truncates to 74.9% and flagged below', F.pctText(sum.pct) === '74.9%' && sum.below === true,
  F.pctText(sum.pct) + ' below=' + sum.below);
sum = F.attendanceSummary(lecturesFor(0,0,3,'s1'), {})[0];
t('only cancelled: pct null, not below', sum.pct === null && sum.below === false && sum.held === 0);
const emptySum = F.attendanceSummary([], {});
t('zero lectures -> student row with pct null (not 0%, not below)',
  emptySum.length === 1 && emptySum[0].pct === null && emptySum[0].below === false && emptySum[0].held === 0,
  JSON.stringify(emptySum));
sum = F.attendanceSummary(lecturesFor(2,0,5,'s1'), {})[0];
t('cancelled excluded from denominator', sum.held === 2 && sum.pct === 1);
/* late joiner with joinedDate */
freshState(); global.state.students = [mkStudent('s1','2026-SE-435',{joinedDate:'2026-09-10'})];
sum = F.attendanceSummary(lecturesFor(0,9,0,'s1'), {})[0];
t('late joiner (joinedDate set): pre-join absences excluded', sum.held === 0, JSON.stringify(sum));
/* late joiner WITHOUT joinedDate, no records before joining: blank cells */
freshState(); global.state.students = [mkStudent('s1','2026-SE-435')];
const lecsBlank = lecturesFor(1,0,0,'s1');
lecsBlank.unshift({id:'old',semesterId:'sem1',subjectId:'sub',date:'2026-08-01',time:'09:00',status:'held',absent:[],blank:[1],marked:true,createdSeq:1});
sum = F.attendanceSummary(lecsBlank, {})[0];
t('F-05 blank/no-record lecture excluded from denominator', sum.held === 1 && sum.pct === 1,
  JSON.stringify(sum));
/* student who left, leftDate set */
freshState(); global.state.students = [mkStudent('s1','2026-SE-435',{status:'left',leftDate:'2026-09-02'})];
sum = F.attendanceSummary(lecturesFor(2,8,0,'s1'), {})[0];
t('left student: post-leave lectures excluded', sum.held === 2, JSON.stringify(sum));

/* Excel XML */
freshState();
global.state.students = [mkStudent('s1','2026-SE-113'), mkStudent('s2','2026-SE-435')];
const xlLecs = [];
for (let i=0;i<4;i++) xlLecs.push({id:'x'+i,semesterId:'sem1',subjectId:'sub',subjectName:'Maths',
  date:'2026-09-0'+(i+1),time:'09:00',status:'held',absent:i<3?[]:[2],marked:true,createdSeq:1});
xlLecs.push({id:'xc',semesterId:'sem1',subjectId:'sub',subjectName:'Maths',date:'2026-09-05',time:'09:00',
  status:'cancelled',cancelReason:'Holiday',absent:[],createdSeq:1});
xlLecs.push({id:'xd',semesterId:'sem1',subjectId:'sub',subjectName:'Maths',date:'2026-09-05',time:'11:00',
  status:'held',absent:[1],marked:true,createdSeq:1});
const xml = F.buildSheetXML({title:'Semester 1 • Maths — Instructor: X', lectures:xlLecs, range:{from:'2026-09-01',to:'2026-09-30'}});
t('excel header layout', xml.includes('Roll No.') && xml.includes('Attendance %') && !xml.includes('Total held'));
t('excel cancelled column + reason in title', xml.includes('Cancelled') && xml.includes('Holiday'));
t('excel rolls sorted 113 before 435', xml.indexOf('2026-SE-113') < xml.indexOf('2026-SE-435'));
t('excel same-day lectures separate columns (time shown)', xml.includes('11:00 AM'));
t('excel 75% student not red style 14', (()=>{ const row2 = xml.split('<row').find(r=>r.includes('2026-SE-435')); return row2 && !row2.includes('s="14"'); })(),
  's2 = 4P/1A of 5 held = 80%');
const xml75 = (()=>{ freshState(); global.state.students=[mkStudent('s1','2026-SE-435')];
  return F.buildSheetXML({title:'T', lectures:lecturesFor(3,1,0,'s1'), range:{}}); })();
t('excel exactly 75% uses non-red style', !xml75.includes('s="14"') && xml75.includes('0.750000'));
const xml749 = (()=>{ freshState(); global.state.students=[mkStudent('s1','2026-SE-435')];
  return F.buildSheetXML({title:'T', lectures:lecturesFor(749,251,0,'s1'), range:{}}); })();
t('excel 74.9% uses red style 14', xml749.includes('s="14"'));
t('excel frozen panes + landscape fit', xml.includes('xSplit="2"') && xml.includes('orientation="landscape"') && xml.includes('fitToWidth="1"'));
/* XML injection via name */
freshState(); const evil = mkStudent('s1','2026-SE-435'); evil.name = 'A<B>&"C"'; global.state.students=[evil];
const xmlEvil = F.buildSheetXML({title:'T<bad>', lectures:lecturesFor(1,0,0,'s1'), range:{}});
t('excel escapes XML in names/titles', !xmlEvil.includes('A<B>') && xmlEvil.includes('&lt;'));

/* ---- migration / corrupt state ---- */
let mig = F.migrateState(null);
t('migrate null -> default semester', mig.semesters.length === 1 && Array.isArray(mig.students));
let migThrew = false; let migBad = null;
try { migBad = F.migrateState({students:'garbage', subjects:[], lectures:[]}); } catch(e) { migThrew = true; }
t('F-03 migrateState type-safe on wrong-typed students (no throw, coerced)',
  !migThrew && migBad && Array.isArray(migBad.students) && migBad.students.length === 0,
  'threw=' + migThrew);
mig = F.migrateState({version:99, students:[], subjects:[], lectures:[], semesters:[{id:'a',name:'S'}], currentSemesterId:'a', selectedSemesterId:'a'});
t('F-04 future-schema rejection gate present in source (load/restore refuse version>3)',
  scripts.includes('version>3') && scripts.includes('newer version of the app'));
mig = F.migrateState({students:[{id:'s',roll:'2026-SE-10435',name:'X'}],subjects:[],lectures:[{id:'l',date:'2026-09-01',records:{s:'L'}}]});
t('migrate Late->Present (compact: not absent, no records/roster)', !mig.lectures[0].records && !mig.lectures[0].roster && !(mig.lectures[0].absent||[]).length, JSON.stringify(mig.lectures[0]));
t('migrate keeps absurd roll for manual fix (not rewritten)', mig.students[0].roll.includes('10435'), mig.students[0].roll);

/* ---- scale simulation ---- */
freshState();
const studs = [];
for (let i=0;i<48;i++) studs.push(mkStudent('st'+i, '2026-SE-' + (i===0?'113':String(410+i-1))));
global.state.students = studs;
const subjects = ['Programming','Maths','Physics','English','ICT','Lab'];
global.state.subjects = subjects.map((n,i)=>({id:'sub'+i,semesterId:'sem1',name:n,instructor:'Inst '+i,archived:false}));
const allLecs = [];
let day = new Date(2026,8,1);
for (let s=0;s<6;s++) for (let l=0;l<45;l++) {
  const d = new Date(day); d.setDate(d.getDate() + l*2 + s);
  const rec = studs.filter((st,i)=>(i+l)%7===0).map(st=>st.n);
  allLecs.push({id:'L'+s+'-'+l, semesterId:'sem1', subjectId:'sub'+s, subjectName:subjects[s],
    date:d.toISOString().slice(0,10), time:'09:00', status: l%15===14?'cancelled':'held',
    cancelReason:'Holiday', absent:rec, marked:true, createdSeq:1});
}
global.state.lectures = allLecs;
const stateJson = JSON.stringify(global.state);
const t0 = Date.now();
const oneSheet = F.buildSheetXML({title:'Semester 1 • Programming — Instructor: Inst 0',
  lectures: allLecs.filter(l=>l.subjectId==='sub0'), range:{}});
const sheetMs = Date.now()-t0;
/* ---- v2.6.1: Export swipe, equal presets, Today privacy, undo buttons ---- */
t('v2.6.1 export swipe: left=Student right=Instructor anywhere in popup',
  scripts.includes('Export segment swipe')
  && scripts.includes("dx<0?'student':'instructor'")
  && scripts.includes('function setExportMode(mode)'));
t('v2.6.1 export presets: 3 equal columns, dates filled, Download primary',
  html.includes('#popup-export .preset-row{display:grid;')
  && html.includes('grid-template-columns:repeat(3,minmax(0,1fr))')
  && html.includes('#popup-export input[type=date]:disabled{color:var(--ink);opacity:1;')
  && html.includes('#popup-export .card .btn.primary.block{display:flex;width:100%;'));
t('v2.8.9 Today: Other never marked/cancelled, no P/A/M counts',
  scripts.includes('No P/A/M counts here.')
  && scripts.includes('return !subjectRecordedToday(x.id);')
  && scripts.includes('var showOther=otherContext&&eligible.length>0;'));
t('v2.6.1 Today date title: safe-area top padding',
  html.includes('calc(94px + env(safe-area-inset-top,0px))')
  && html.includes('#setupCard .date-sticker{line-height:1.2;padding-top:6px'));
t('v2.6.1 undo/banner buttons: filled squircle centred normal height',
  html.includes('.notice .btn,.card .notice .btn{display:inline-flex;height:auto;min-height:48px;')
  && html.includes('justify-content:center;align-items:center;text-align:center;'));
/* ---- v2.6.2: medical long-press flicker fix ---- */
t('v2.6.2 long-press: no scale, progress fill grows across row',
  html.includes('Long-press medical, smooth hold')
  && html.includes('@keyframes holdFill{from{transform:scaleX(0)}to{transform:scaleX(1)}}')
  && html.includes('#rosterList .student-row.pressing::before{opacity:1;')
  && html.indexOf('#rosterList .student-row.pressing .status-btn{transform:none}')
     > html.indexOf('.student-row.pressing .status-btn{transform:scale(.88)')
  && html.includes('#rosterList .status-btn:active{transform:none;box-shadow:none}'));
t('v2.6.2 long-press: header Medical stat always present (0 included)',
  html.includes('id="countMStat"><b id="countM">0</b><span>Medical</span>')
  && !scripts.includes('countMStat'));
t('v2.6.2 long-press: quiet (no toast), row patched in place, one haptic',
  scripts.includes('function patchRosterRow(lec,studentId,opts)')
  && scripts.includes('if(!patchRosterRow(lec,studentId,opts)) renderRoster();')
  && scripts.includes("{quiet:true,noTick:true}")
  && !scripts.includes('Saved \u00b7')
  && scripts.includes("haptic('tick'); /* the one haptic, at the threshold */")
  && scripts.includes("list.addEventListener('contextmenu',function(e){ e.preventDefault(); });"));

/* ---- v2.6.3: compact filters, picker sheet, cancelled clean, no photo, native state ---- */
t('v2.6.3 filters: context-aware compact chip row (live no Present, review adds it)',
  scripts.includes('function syncRosterFilterChips(lec,rows)')
  && scripts.includes("wrap.dataset.context=review?'review':'live'")
  && scripts.includes("ch.hidden=!review&&f==='P'")
  && html.includes('#rosterFilter{display:flex;flex-wrap:nowrap;')
  && html.includes('min-height:36px')
  && !html.includes('Absent only') && !html.includes('Present only'));
t('v2.8.15 picker: custom sheet, Marked never labelled, Cancelled plain, selected distinct',
  scripts.includes('function openSubjectPicker(opts)')
  && scripts.includes('function subjectDayStateHTML(subjectId,date,extraClass)')
  && scripts.includes('Marked is never labelled')
  && scripts.includes("' cancelled'")
  && scripts.includes('No P/A/M counts here.')
  && html.includes('.pick-row[aria-checked=true] .pick-radio{background:transparent;'));
t('v2.8.12 cancelled: row-classified Details/Actions, Convert back row, no pill/giant Mark',
  html.includes('cancelled-state')
  && scripts.includes('id="convertHeldBtn"')
  && scripts.includes('<span>Convert back to held</span>')
  && !scripts.includes('class="pill">Cancelled')
  && !html.includes('Mark attendance instead'));
t('v2.6.3 header opaque/no ghost, search placeholder fits, roll-only rows',
  html.includes('Header never ghosts')
  && html.includes('.topbar{background:var(--bg)}')
  && html.includes('html.apk{--material:#f9f9f9}') && html.includes('html.apk{--material:rgba(28,28,30,.98)}')
  && html.includes('placeholder="Search students"')
  && scripts.includes('No status word beside the roll'));
t('v2.6.3 About: no photo/avatar/data-URI image',
  !html.includes('about-avatar') && !html.includes('hammad.jpg')
  && !/data:image\/(jpeg|png|webp)/.test(html)
  && html.includes('Made by Muhammad Hammad'));
t('v2.6.3 native state: singleTask, onNewIntent no reload, restore fallback, teardown',
  (()=>{ try {
    const base = require('path').join(__dirname,'..') + '/';
    const java = fs.readFileSync(base+'app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
    const manifest = fs.readFileSync(base+'app/src/main/AndroidManifest.xml','utf8');
    const resume = java.slice(java.indexOf('protected void onResume()'),
                               java.indexOf('protected void onPause()'));
    return manifest.includes('android:launchMode="singleTask"')
      && manifest.includes('screenLayout') && manifest.includes('keyboard|')
      && java.includes('protected void onNewIntent(Intent intent)')
      && java.includes('Deliberately no reload')
      && java.includes('restored == null || restored.getSize() == 0')
      && java.includes('webView.destroy()')
      && !resume.includes('loadUrl') && !resume.includes('.reload(');
  } catch(e) { return false; } })());


t('v2.6.3 web state restore: persist/restore UI state, pagehide+hidden hooks',
  scripts.includes('Launch rule + restore-before-paint')
  && scripts.includes("var UI_STATE_KEY='cr-attendance-ui-v1'")
  && scripts.includes('function persistUiState()')
  && scripts.includes('function restoreUiState()')
  && scripts.includes("window.addEventListener('pagehide',persistUiState)")
  && scripts.includes("document.visibilityState==='hidden'"));
t('v2.8.9 splash: bare glyph + bar, no text/cursive/tip/dev credit',
  html.includes('class="splash-bar"') && html.includes('id="splashBarFill"')
  && scripts.includes('MIN_MS=1150')
  && html.includes('width:160px;height:6px')
  && html.includes('z-index:300;background:#f2f2f7')
  && (()=>{ const a=html.indexOf('<div id="splash"');
      const seg=html.slice(a, html.indexOf('<script>', a));
      return a>0 && !seg.includes('Made by')
        && seg.includes('<div class="splash-icon"><svg')
        && !seg.includes('splash-name') && !seg.includes('>Class Attendance<')
        && !/splash-(tip|title)/.test(seg)
        && !html.includes('Snell Roundhand') && !html.includes('cursive')
        && !html.includes('@font-face'); })());
t('v2.8.9 hero/Other dedupe: Other unrecorded non-hero-family subject',
  scripts.includes('hero-family dedupe')
  && scripts.includes('function subjectsAreFamily(a,b)')
  && scripts.includes('var heroSub=hero?hero.sub:null')
  && scripts.includes("'Choose subject'"));
t('v2.8.1 future lecture: hero never suggests future, info only',
  scripts.includes('a future class is never a Mark')
  && scripts.includes('function nextScheduledClass()')
  && !scripts.includes("title:'Mark a future lecture?'"));
t('v2.6.3 opaque header/tabbar material on touch/APK (no ghost bleed)',
  html.includes('Opaque on touch')
  && html.includes('html.apk{--material:#f9f9f9}')
  && html.includes('html.apk{--material:rgba(28,28,30,.98)}')
  && html.includes('.topbar{background:var(--bg)}'));

console.log('SCALE state JSON bytes=' + stateJson.length + ' lectures=' + allLecs.length +
  ' one-subject sheet XML bytes=' + oneSheet.length + ' buildMs=' + sheetMs);
t('scale: semester state < 2MB', stateJson.length < 2*1024*1024, stateJson.length + ' bytes');
t('scale: sheet builds < 2s', sheetMs < 2000, sheetMs + 'ms');

/* ---- static source probes ---- */
t('source: no INTERNET-ish fetch/XHR with data', !/fetch\(|XMLHttpRequest|sendBeacon/.test(scripts));
t('F-02 unicode regex \\p{L} absent (old WebView safe), hasLetter ranges used',
  !/\/[^/\n]*\\p\{L\}/.test(scripts) && F.hasLetter('احمد') && F.hasLetter('Daniel') && !F.hasLetter('123'));
t('source probe: optional chaining absent', !scripts.includes('?.'));
t('source probe: nullish coalescing absent', !scripts.includes('??'));


/* ---- v1.1.0 additions: F-01 corrupt chain helpers, lock/recovery, time defaults ---- */
t('F-01 validStateShape rejects garbage', !F.validStateShape(null) && !F.validStateShape({students:'x',subjects:[],lectures:[]})
  && F.validStateShape({students:[],subjects:[],lectures:[]}));
t('checksum simpleHash deterministic + sensitive',
  F.simpleHash('abc') === F.simpleHash('abc') && F.simpleHash('abc') !== F.simpleHash('abd')
  && F.simpleHash('abc').length === 16);
t('stateCounts/stateHasData', (()=>{ freshState(); global.state.students=[mkStudent('s1','2026-SE-435')];
  const c=F.stateCounts(global.state); return c.students===1 && c.semesters===1 && F.stateHasData(global.state)
    && !F.stateHasData(F.defaultState()); })());
t('v2.2/v2.8.7 source: no app-open lock; recovery is edit-PIN only',
  !html.includes('lockScreen') && scripts.includes('RECOVERY_QUESTIONS')
  && !html.includes('Lock now') && scripts.includes('editUnlocked'));
t('source: time default 09:00 in markup (custom picker field)', html.includes('id="markTime" data-picker="time"') && html.includes('data-value="09:00"'));
t('source: snapshots + Data check OK + overwrite guard markers',
  html.includes('Data check OK') && scripts.includes('SNAPSHOT_KEY'));
t('source: reversed range swap + same-day second lecture warning markers',
  /swap|reversed/i.test(scripts) && /second lecture|another lecture|already.*lecture/i.test(scripts));


/* ---- v1.2.0 additions: compact model, 3 tabs, swipe, credit, contracts ---- */
t('v1.2 compact: absent ids only, present derived', (()=>{ freshState();
  global.state.students=[mkStudent('s1','2026-SE-113'),mkStudent('s2','2026-SE-435')];
  const lec={id:'c1',semesterId:'sem1',subjectId:'sub',date:'2026-09-01',time:'09:00',absent:[2],marked:true,createdSeq:1};
  return F.statusIn(lec,global.state.students[0])==='P' && F.statusIn(lec,global.state.students[1])==='A'
    && JSON.stringify(lec).length < 160; })());
t('v1.2 source: schema v3 + migration retained copy markers',
  scripts.includes('version:3') && /compactLecture|absent:\[n\]/.test(scripts));
t('v2.4 source: tabs Today/Students/Subjects/More (Records merged into More)',
  html.includes('>Today<') && html.includes('>Students<') && html.includes('>Subjects<') && html.includes('>More<') && !html.includes('data-view="records"'));
t('v1.2 source: swipe both directions markers (touchcancel + threshold)',
  scripts.includes('touchcancel') && /touchstart/.test(scripts) && /touchend/.test(scripts));
t('v1.2 source: credit + links', html.includes('Made by Muhammad Hammad')
  && html.includes('https://www.linkedin.com/in/mhammadpk')
  && html.includes('https://github.com/RealMuhammadHammad'));
t('v1.2 source: native contracts', ['mirrorState','getMirror','saveSnapshot','saveSealedSnapshot',
  'listSnapshots','getSnapshot','chooseBackupFolder','hasBackupFolder','clearBackupFolder',
  '__backupConfirmed','__flushMirror'].every(k=>scripts.includes(k)));
t('v1.2 source: Class Attendance name, no CR Attendance title',
  html.includes('<title>Class Attendance</title>'));

/* ---- v1.3.0 additions: duplicate rolls, student view, xmlEsc, midnight ---- */
t('v1.3 duplicateRoll: 453 == 2026-SE-453 blocked', (()=>{ freshState();
  global.state.students=[mkStudent('s1','2026-SE-453')];
  return !!F.duplicateRoll('453',null) && !!F.duplicateRoll('2026-SE-453',null)
    && !F.duplicateRoll('2026-SE-453','s1') && !F.duplicateRoll('2026-SE-454',null); })());
t('v1.3 duplicateRoll: inactive still blocks (reactivate path)', (()=>{ freshState();
  global.state.students=[mkStudent('s1','2026-SE-453',{status:'left',leftDate:'2026-09-02'})];
  const d=F.duplicateRoll('453',null); return !!d && d.status==='left'; })());
t('v1.3 source: duplicate messages + reactivate + existing-duplicate flag',
  /already belongs to|already used by/.test(scripts) && /reactivate/i.test(html+scripts)
  && html.includes('duplicateRollWarning'));
t('v1.3 xmlEsc strips VT/FF/NUL', (()=>{ const out=F.xmlEsc('A\u000BB\u000CC\u0000D');
  return out==='ABCD'; })(), JSON.stringify(F.xmlEsc('A\u000BB')));
t('v1.3 xmlEsc caps cell at 32767', F.xmlEsc('x'.repeat(40000)).length===32767);
t('v1.3 excel with control-char name has no raw VT/FF', (()=>{ freshState();
  const st=mkStudent('s1','2026-SE-435'); st.name='Bad\u000BName\u000C'; global.state.students=[st];
  const x=F.buildSheetXML({title:'T',lectures:lecturesFor(1,0,0,'s1'),range:{}});
  return x.indexOf('\u000B')<0 && x.indexOf('\u000C')<0 && x.includes('BadName'); })());
t('v1.3 source: Records Student attendance section + presets + export',
  html.includes('Student attendance') && /This week|This month|All time/.test(html)
  && html.includes('Export Excel'));
t('v1.3 source: today refresh on visibilitychange markers',
  scripts.includes('visibilitychange') && /todayISO\(\)/.test(scripts));
t('v1.3 source: pluralisation (no literal "1 lectures")', !html.includes('1 lectures'));

/* ---- v1.3.1 additions: deterministic swipe, delete semester, help ---- */
t('v1.3.1 source: delete semester (counts, backup-first, type DELETE, sealed tick, only-semester blocked)',
  /Delete semester|delete semester/i.test(html+scripts)
  && scripts.includes('delSemBackup') && scripts.includes('delSemSealed')
  && /DELETE/.test(scripts) && html.includes('only semester') === false
  ? /only semester/.test(scripts) : /only semester/.test(scripts));
t('v1.3.1 source: sealed delete bridge calls',
  scripts.includes('deleteSealedSnapshot') && scripts.includes('deleteSnapshot'));
t('v2.4 source: About + per-screen Help (update, new phone)',
  html.includes('id="popup-about"') && /new phone/i.test(html)
  && /Never uninstall first/.test(html) && scripts.includes('CONTEXT_HELP')
  && scripts.includes('helpContext()') && html.includes('Help for this screen'));
t('v1.3.1 source: swipe touchcancel + diagonal/drag handling markers',
  scripts.includes('touchcancel') && /touchstart/.test(scripts)
  && /touchmove/.test(scripts) && /touchend/.test(scripts));
t('v1.3.1 native: guarded sealed-delete bridge in MainActivity.java', (()=>{ try {
  const java = fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  return java.includes('public boolean deleteSealedSnapshot(String semester)')
    && java.includes('public boolean deleteSnapshot(String key)')
    && java.includes('semester-[A-Za-z0-9_-]+-final')
    && java.includes('getCanonicalPath');
} catch(e) { return false; } })());

/* ---- v1.3.2: student view/Excel eligibility matches class summary ---- */
t('v1.3.2 Ali case: left 15 Nov, absent after -> student view 100% (2/2) = summary', (()=>{ freshState();
  const ali=mkStudent('s1','2026-SE-401',{name:'Ali',status:'left',leftDate:'2026-11-15'});
  const mk=(id,date,extra)=>Object.assign({id,semesterId:'sem1',subjectId:'sub',subjectName:'Maths',
    instructor:'Dr A',date,time:'09:00',status:'held',marked:true,createdSeq:1},extra||{});
  const lecs=[mk('a1','2026-11-10'),mk('a2','2026-11-15'),
    mk('a3','2026-11-17',{absent:[1]}),mk('a4','2026-11-19',{absent:[1]}),mk('a5','2026-11-21',{absent:[1]})];
  global.state.students=[ali]; global.state.lectures=lecs;
  const sum=F.attendanceSummary(lecs,{from:'',to:''})[0];
  const stu=F.studentAttendanceData(ali,{from:'',to:''},'');
  return sum.present===2&&sum.held===2&&stu.present===2&&stu.absent===0&&stu.held===2
    &&stu.pct===1&&!stu.below&&stu.rows.length===2; })());
t('v1.3.2 random cross-check: student view = summary (joiners/leavers/reactivated)', (()=>{ 
  let seed=987654321; const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
  for(let trial=0;trial<50;trial++){ freshState();
    const students=[],lecs=[];
    for(let i=1;i<=25;i++){ const kind=['normal','late','leaver','both','reactivated'][Math.floor(rnd()*5)];
      const extra={};
      if(kind==='late'||kind==='both'||kind==='reactivated') extra.joinedDate='2026-11-'+String(5+Math.floor(rnd()*15)).padStart(2,'0');
      if(kind==='leaver'||kind==='both'){ extra.leftDate='2026-11-'+String(5+Math.floor(rnd()*20)).padStart(2,'0'); extra.status='left'; }
      if(extra.joinedDate&&extra.leftDate&&extra.leftDate<extra.joinedDate) extra.leftDate=extra.joinedDate;
      students.push(mkStudent('st'+(i-1),'2026-SE-'+(400+i),extra)); }
    for(let j=0;j<30;j++){ const absent=[],blank=[],present=[];
      for(let i=1;i<=25;i++){ const r=rnd(); if(r<0.2)absent.push(i); else if(r<0.25)blank.push(i); else if(r<0.3)present.push(i); }
      const l={id:'L'+trial+'-'+j,semesterId:'sem1',subjectId:'sub',subjectName:'Maths',instructor:'Dr A',
        date:'2026-11-'+String(1+Math.floor(rnd()*28)).padStart(2,'0'),time:'09:00',status:'held',
        absent,blank,present,marked:true,createdSeq:1};
      if(rnd()<0.15){ l.status='cancelled'; l.cancelReason='Holiday'; }
      lecs.push(l); }
    global.state.students=students; global.state.lectures=lecs;
    const byId={}; F.attendanceSummary(lecs,{from:'',to:''}).forEach(r=>byId[r.id]=r);
    for(const st of students){ const d=F.studentAttendanceData(st,{from:'',to:''},''), r=byId[st.id];
      if(!r){ if(d.held!==0) return false; continue; }
      if(d.present!==r.present||d.absent!==r.absent||d.held!==r.held||d.pct!==r.pct||d.below!==r.below) return false;
      if(d.rows.some(row=>!F.eligibleOnDate(st,row.lecture.date))) return false; }
  } return true; })());

/* ---- v1.4.0: five tabs + recovery lock on destructive ops ---- */
t('v2.9 source: 4 nav tabs Today|Students|Attendance|More + swipe order',
  (html.match(/class="nav-btn"/g)||[]).length===4
  && /data-view="mark"[\s\S]*data-view="students"[\s\S]*data-view="attendance"[\s\S]*data-view="more"/.test(html)
  && scripts.includes("NAV_ORDER=['mark','students','attendance','more']"));
t('v1.4 source: Students/Subjects are tabs, not moved into More',
  !scripts.includes('panel-students') && !scripts.includes('panel-subjects')
  && !html.includes('section-students') && !html.includes('section-subjects')
  && !scripts.includes('showSetupPanel'));
t('v2.9 source: popup openers — subjects/warnings/export in More (student inside Export)',
  html.includes('data-popup="subjects"') && html.includes('data-popup="warnings"')
  && !html.includes('data-popup="student"') && html.includes('data-popup="export"')
  && !html.includes('data-popup="timetable"'));
t('v1.4 source: no stale tab routes in copy',
  !/More \u2192 Students/.test(html+scripts)
  && !scripts.includes("showView('setup')"));
t('v1.4 source: doDeleteSemester recovery lock at top, before snapshot/mutation',
  /function doDeleteSemester\(sem,deleteSealed\)\{[\s\S]{0,600}?if\(loadProblem\|\|integrityProblem\)\{[\s\S]{0,400}?Nothing was deleted[\s\S]{0,200}?return;/.test(scripts)
  && (()=>{const fn=scripts.slice(scripts.indexOf('function doDeleteSemester'));
       return fn.indexOf('if(loadProblem||integrityProblem)')>=0
         && fn.indexOf('if(loadProblem||integrityProblem)')<fn.indexOf('takeSnapshot');})());
t('v1.4 source: other destructive ops recovery-locked',
  (scripts.match(/recoveryLocked\('/g)||[]).length>=8
  && scripts.includes('function recoveryLocked(what)'));
t('v2.3 source: snapshot rows compact date + counts, collapsed in Data',
  scripts.includes('fmtDateTime(sn.savedAt)') && scripts.includes('Safety snapshots'));

/* ---- v1.4.1: single Add students panel ---- */
t('119 source: one Add students panel Roll range | One by one',
  html.includes('One by one') && html.includes('Roll range') && !html.includes('Paste list')
  && html.includes('id="addModeSingle"') && html.includes('id="addModeRange"')
  && html.includes('id="addPaneSingle"') && html.includes('id="addPaneRange"'));
t('v1.4.1 source: add-mode toggle wired in scripts',
  scripts.includes('addModeSingle') && scripts.includes('addModeRange') && !scripts.includes('addModeBulk'));
t('v1.4.1 source: help behind ? icon in header',
  html.includes('id="helpBtn"') && html.includes('aria-label="Help"')
  && scripts.includes('helpBtn'));
t('v2.4 source: mobile large-title header + semester subtitle + saved indicator',
  html.includes('class="topbar"') && html.includes('class="large-title is-date" id="largeTitle"')
  && html.includes('semester-subtitle') && html.includes('id="savedIndicator"'));

/* ---- v1.5.0: optional emails + 80% warnings + native openEmail ---- */
t('v2.2 source: warnings list stays, email feature removed',
  html.includes('data-popup="warnings"') && !scripts.includes('openEmail')
  && !scripts.includes('Email all') && !scripts.includes('warnedDaysAgo'));
t('v2.2 native: openEmail/parseEmails removed', (()=>{ try {
  const java = fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  return !java.includes('openEmail') && !java.includes('parseEmails')
    && !java.includes('mailto:');
} catch(e) { return false; } })());

t('v1.5 source: popup pages + handleAndroidBack modal>popup>exit',
  scripts.includes('window.handleAndroidBack') && scripts.includes('openPopup')
  && (html.match(/data-popup=/g)||[]).length>=8);
t('v1.5 native: onBackPressed asks handleAndroidBack first, exits only on false', (()=>{ try {
  const java = fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  return java.includes('window.handleAndroidBack') && java.includes('evaluateJavascript')
    && java.includes('MainActivity.super.onBackPressed()');
} catch(e) { return false; } })());

/* ---- v1.6.0: neo-lite, auto-hide chrome, one-tap marking, name hygiene ---- */
t('v1.6 name hygiene: control chars, doubled spaces, 100-char cap', (()=> {
  const long='A'.repeat(20000);
  return F.cleanName('  Ali\u0000  Raza\u007f  Khan ') === 'Ali Raza Khan'
    && F.cleanName(long).length === 100
    && F.cleanBulkName(' -- Ali\t Raza; ') === 'Ali Raza';
})());
t('v1.6 source: auto-hide chrome + quick marking markers',
  html.includes('chrome-hidden') && (scripts.includes('subject-chip') || html.includes('quickSubjectSelect'))
  && scripts.includes('cleanText','cleanName'));

/* ---- v1.6.1: undo day-off/cancel/delete + haptics ---- */
t('v1.6.1 source: undo journal + toast + Records undo markers',
  scripts.includes('toastUndo') && scripts.includes('performUndo')
  && scripts.includes('undoOps') && html.includes('Undo day off')
  && scripts.includes('dayOff') && scripts.includes('deleteLecture'));
t('v1.6.1 source: haptics kinds + toggle, bridge-first with vibrate fallback',
  scripts.includes('HAPTIC_PATTERNS') && html.includes('hapticsToggle')
  && scripts.includes("callBridge('haptic'") && scripts.includes('navigator.vibrate'));
t('v1.6.1 native: haptic bridge performHapticFeedback, no VIBRATE permission', (()=>{ try {
  const java = fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  const manifest = fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/AndroidManifest.xml','utf8');
  return java.includes('public boolean haptic(String kind)')
    && java.includes('performHapticFeedback')
    && !java.includes('first = HapticFeedbackConstants.CLOCK_TICK')
    && java.includes('HapticFeedbackConstants.VIRTUAL_KEY')
    && java.includes('HapticFeedbackConstants.KEYBOARD_TAP')
    && java.includes('HapticFeedbackConstants.LONG_PRESS')
    && java.includes('HapticFeedbackConstants.CONFIRM')
    && java.includes('HapticFeedbackConstants.REJECT')
    && !java.includes('FLAG_IGNORE_GLOBAL_SETTING,') && !java.includes(', HapticFeedbackConstants.FLAG')
    && !manifest.includes('android.permission.VIBRATE');
} catch(e) { return false; } })());


/* ---- v1.7.0: floating Done fix, neo-brutalism, per-subject warnings, semi-auto, xmlEsc emoji ---- */
t('v1.7 xmlEsc keeps emoji/astral pairs, strips lone surrogates', (()=> {
  return F.xmlEsc('Ali \u{1F600} \u{20BB7}') === 'Ali \u{1F600} \u{20BB7}'
    && F.xmlEsc('a\uD800b') === 'ab' && F.xmlEsc('a\uDC00b') === 'ab';
})());
t('v1.7 source: per-subject warnings markers (semi-auto email removed v2.2)',
  scripts.includes('warningRows') && /per subject/.test(html+scripts)
  && !scripts.includes('maybeWarnPrompt'));
t('v1.7 source: full neo-brutalism restored (3px borders)',
  /border:3px solid/.test(html));
t('v1.7 source: counter-bar present, no roster Done bar (picker Done is fine)',
  html.includes('counter-bar') && !html.includes('done-bar') && !html.includes('id="doneBtn"'));

/* ---- v1.7.1: exact v1.5.0 style restored (V150-STYLE.md) ---- */
t('v1.7.1 style: v1.5.0 tokens, no neo-lite/v1.7 drift',
  !html.toLowerCase().includes('fff6e0') && !html.toLowerCase().includes('ffd60a')
  && html.includes('--primary-soft:#e9e9ec')
  && html.includes('--present-bg:rgba(52,199,89,.16)')
  && html.includes('--absent-bg:rgba(255,59,48,.13)')
  && !html.toLowerCase().includes('ff70a6')
  && html.includes('--shadow:none') && html.includes('--radius:12px')
  && !html.includes('#fdf3d0') && !html.includes('--line-soft') && !html.includes('#faf6ec'));
t('v1.7.1 style: dark tokens v1.5.0',
  html.includes('--bg:#161616') && html.includes('--surface:#232323'));

/* ---- v1.8.0: Mark dropdown+date, brutalist buttons, secret Q, teachers ---- */
t('v1.8 source: Mark subject dropdown + date sticker, no subject scroll list',
  html.includes('quickSubjectSelect') && html.includes('date-sticker')
  && html.includes('markDateManual') && !html.includes('subject-chip'));
t('v1.8 source: universal teacher directory + suggestions',
  scripts.includes('teacherSuggestions') && scripts.includes('learnTeacher')
  && scripts.includes('seedTeachers') && scripts.includes('teacherKey'));
t('v2.8.7 source: recovery questions exist only for forgot edit PIN',
  scripts.includes('RECOVERY_QUESTIONS') && !html.includes('lockScreen'));

/* ---- v1.9.0: PIN edit-lock + audit log, no Done, no pink, alive ---- */
t('v1.9 source: audit log + change log UI markers',
  scripts.includes('auditMarkDiff') && scripts.includes('auditEntry')
  && html.includes('changeLog') && /Change log/.test(html));
t('v1.9 source: PIN edit-lock for past lectures',
  scripts.includes('editUnlocked') && scripts.includes('editUnlockUntil'));
t('v1.9 source: no roster Done button, counter bar only (autosave)',
  html.includes('counter-bar') && !html.includes('done-bar') && !html.includes('id="doneBtn"'));
t('v1.9 source: no pink anywhere',
  !html.toLowerCase().includes('ff70a6') && !html.toLowerCase().includes('ffd6dd'));
t('v2.4 source: spring motion + haptics throughout, reduced-motion respected',
  (html.match(/@keyframes/g)||[]).length>=10 && html.includes('prefers-reduced-motion')
  && html.includes('--spring:cubic-bezier') && scripts.includes("haptic('tick')")
  && scripts.includes('.segmented button') && scripts.includes("haptic('primary')")
  && scripts.includes("haptic('finish')") && scripts.includes("haptic('error')"));

/* ---- v2.0.0: Airbnb-minimal redesign, no pink/coral ---- */
t('v2.0 style: Airbnb-minimal tokens override neo-brutalism',
  html.includes('Airbnb-minimal theme') && html.includes('--bg:#ffffff; --surface:#ffffff; --surface2:#f7f7f7; --ink:#222222')
  && html.includes('--primary:#222222; --primary-ink:#ffffff')
  && html.includes('--shadow:0 2px 12px rgba(0,0,0,.06); --radius:16px')
  && html.indexOf('--bg:#ffffff') > html.indexOf('--bg:#fff6e0'));
t('v2.0 style: no pink/coral colour values',
  !['ff70a6','ffd6dd','ff385c','e61e4d','d70466','ff5a5f'].some(c=>html.toLowerCase().includes(c)));
t('v2.0 source: v1.9 features retained (audit, counter-bar, teachers)',
  scripts.includes('auditMarkDiff') && html.includes('counter-bar')
  && scripts.includes('teacherSuggestions') && html.includes('quickSubjectSelect'));

/* ---- v2.0.1: active-tab black sliding pill ---- */
t('v2.0.1 nav: black sliding pill behind active tab, white label, fallback before JS',
  html.includes('class="nav-pill"') && html.includes('.nav-pill{position:absolute')
  && html.includes('background:var(--ink)') && html.includes('border-radius:999px;opacity:0')
  && html.includes('.bottomnav-inner.pill-ready .nav-pill{opacity:1}')
  && html.includes('.nav-btn[aria-current=page]::before') && html.includes('background:var(--ink);border-radius:999px')
  && scripts.includes('function positionNavPill'));
t('v2.0.1 nav: pill repositions on tab change, resize and first paint',
  scripts.includes('positionNavPill(!!instantPill)') && scripts.includes('positionNavPill(true)'));


/* ---- v2.0.2: yellow removed, pill inset fix ---- */
t('v2.0.2 style: no yellow colour values in web layer',
  !['ffd23f','ffd60a'].some(c=>html.toLowerCase().includes(c)));
t('v2.0.2 nav: pill inset inside nav bounds, fallback paints inset too',
  html.includes('.bottomnav-inner{position:relative;height:60px;padding:6px;gap:2px}')
  && scripts.includes('w=Math.max(0,w-8); x+=4')
  && html.includes('border:4px solid transparent')
  && html.includes('background-clip:padding-box'));

/* ---- v2.0.3: roll shown once, pill height capped ---- */
t('v2.8.17 students: roll once nowrap + tap-row stats, no % row/short+full',
  scripts.includes('function studentDirectoryRowHTML(student,rollCounts)')
  && scripts.includes('<span class="roll-nowrap">')
  && scripts.includes("esc(student.roll)+'</span> · '")
  && scripts.includes('View stats for')
  && !scripts.includes('student-row-pct')
  && !scripts.includes("Roll <strong>") && !/Roll '\+shortRoll/.test(scripts));
t('v2.0.3 nav: pill height capped at 54px and vertically centred, fallback capped too',
  scripts.includes('Math.min(54,Math.max(0,h-8))')
  && scripts.includes('y+=(h-pillH)/2')
  && html.includes('max-height:54px')
  && html.includes('height:min(54px,calc(100% - 8px))'));

/* ---- v2.1.0: Backup/Security separate, equal buttons, header, toast ---- */
t('v2.1 source: Backup and Security are separate More rows + popups',
  html.includes('data-popup="backup"') && html.includes('data-popup="security"')
  && html.includes('id="popup-backup"') && html.includes('id="popup-security"')
  && html.includes('menu-title">Backup</span>') && html.includes('menu-title">Edit PIN</span>')
  && !html.includes('Backup &amp; PIN') && !html.includes('Backup & PIN'));
t('v2.1 style: equal button groups (2-col grid, same height, odd spans)',
  html.includes('equal button groups + header fit')
  && html.includes('grid-template-columns:repeat(2,minmax(0,1fr))')
  && html.includes('grid-auto-rows:1fr') && html.includes('grid-column:1/-1'));
t('v2.1 style: header semester chip keeps room (no S truncation)',
  html.includes('.semester-chip{flex:1 1 auto;min-width:118px')
  && html.includes('.semester-chip{min-width:112px'));
t('v2.1 style: toast rounded rectangle, explicit width, no giant circle',
  html.includes('toast + banner shape')
  && html.includes('.toast{width:min(480px,calc(100vw - 32px))')
  && html.includes('border-radius:16px;padding:14px 16px'));


/* ---- v2.2.0: audit fixes, medical leave, email gone, no emoji ---- */
t('v2.2 source: medical leave markers + M in Excel',
  html.includes('Medical leave') && scripts.includes('medical')
  && /Medical/.test(scripts));
t('v2.2 source: __getBackupJson full backup exposed',
  scripts.includes('window.__getBackupJson') && scripts.includes('nextStudentN')
  && scripts.includes('checksum'));
t('v2.2 source: no emoji in UI (SVG icons only)',
  !/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u2B00-\u2BFF]/u.test(html)
  && html.includes('<svg'));
t('v2.2 native: audit fixes (explicit receiver, verbatim backup, write-first)',
  (()=>{ try {
    const base = require('path').join(__dirname,'..') + '/';
    const java = fs.readFileSync(base+'app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
    const manifest = fs.readFileSync(base+'app/src/main/AndroidManifest.xml','utf8');
    const receiver = fs.readFileSync(base+'app/src/main/java/com/spark/crattendance/ShareChosenReceiver.java','utf8');
    return manifest.includes('ShareChosenReceiver') && receiver.length>0
      && java.includes('__getBackupJson') && java.includes('isUsableBackupJson')
      && java.includes('awaitTermination')
      && manifest.includes('android:versionCode="107"')
      && manifest.includes('android:versionName="3.0.11"')
      && manifest.includes('android:allowBackup="false"')
      && (manifest.match(/<uses-permission/g)||[]).length===5
      && manifest.includes('android.permission.INTERNET')
      && manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES');
  } catch(e) { return false; } })());


/* ---- v2.3.0: declutter, 4 tabs, warnings in More, long-press M ---- */
t('v2.9 nav: exactly 4 tabs Today/Students/Attendance/More, no Records tab',
  ['mark','students','attendance','more'].every(v=>html.includes('data-view="'+v+'"'))
  && !html.includes('data-view="records"')
  && (html.match(/class="nav-btn"/g)||[]).length===4
  && html.includes('grid-template-columns:repeat(4,1fr)'));
t('v2.9 More: Subjects/Warnings/Export rows, no Student row, no warnings badge, parent back label',
  html.includes('data-popup="subjects"') && html.includes('data-popup="warnings"')
  && html.includes('data-popup="export"') && !html.includes('data-popup="student"') && !html.includes('moreWarningsBadge')
  && scripts.includes('popupBackLabel'));
t('v2.8.15 warnings: collapsed inbox rows, no expand dump',
  scripts.includes('warn-row') && scripts.includes('data-warning-student')
  && !scripts.includes('data-warn-toggle'));
t('v2.3 declutter: timetable page gone, slots in Subjects; Data minimal',
  !html.includes('data-popup="timetable"') && html.includes('data-popup="data"')
  && scripts.includes('Safety snapshots'));
t('v2.3 long-press M: markers + help line + press state',
  html.includes('Long-press a row') && html.includes('.student-row.pressing')
  && scripts.includes('suppressSwipeUntil') && scripts.includes('function lectureMedical'));
(function(){
  freshState();
  const st={id:'s1',n:1,semesterId:'sem1',roll:'2026-SE-435',name:'Test One',status:'active',joinedDate:'2026-09-01',history:[],medicalLeaves:[]};
  const st2={id:'s2',n:2,semesterId:'sem1',roll:'2026-SE-436',name:'Test Two',status:'active',joinedDate:'2026-09-01',history:[],medicalLeaves:[]};
  global.state.students=[st,st2];
  const lec={id:'l1',semesterId:'sem1',subjectId:'sub1',subjectName:'Maths',date:'2026-09-02',time:'09:00',status:'held',absent:[2],present:[],blank:[],skip:[],medical:[1],extra:{},marked:true};
  const lec2={id:'l2',semesterId:'sem1',subjectId:'sub1',subjectName:'Maths',date:'2026-09-03',time:'09:00',status:'held',absent:[],present:[],blank:[],skip:[],medical:[],extra:{},marked:true};
  global.state.lectures=[lec,lec2];
  t('v2.3 single M: statusIn/countedStatus M, underlying absent kept for other student',
    F.statusIn(lec,st)==='M' && F.countedStatus(lec,st)==='M' && F.statusIn(lec,st2)==='A');
  const c=F.lectureCounts(lec);
  t('v2.3 single M: lectureCounts P0 A1 M1 total1', c.P===0&&c.A===1&&c.M===1&&c.total===1, JSON.stringify(c));
  const sum=F.attendanceSummary([lec,lec2],{from:'',to:''}).find(r=>r.id==='s1');
  t('v2.3 single M: summary excused (1P 0A 1M, 100%)',
    sum.present===1&&sum.absent===0&&sum.medical===1&&sum.pct===1, JSON.stringify(sum));
  const xml=F.buildSheetXML({title:'T',lectures:[lec,lec2],range:{from:'',to:''}});
  t('v2.7.1 single M: Excel spells Medical leave, no bare M cell (teacher clarity)',
    xml.includes('>Medical leave<') && !/>M</.test(xml)
    && xml.includes('Medical leave = excused, excluded from %'));
  const mig=F.migrateState(JSON.parse(JSON.stringify(global.state)));
  const mlec=(mig.lectures||[]).find(l=>l.id==='l1');
  t('v2.3 single M: survives migrate/backup round-trip', !!mlec && (mlec.medical||[]).includes(1), JSON.stringify(mlec&&mlec.medical));
})();


/* ---- v2.3.1: long-line bulk paste guard + recovery fields dropped ---- */
(function(){
  freshState();
  const long40k='a'.repeat(40000);
  const t0=Date.now();
  const r=F.parseBulkLine(long40k);
  const ms=Date.now()-t0;
  t('v2.3.1 long line: 40k paste flagged too long, no freeze (<1000ms)',
    !!(r&&r.error&&/too long/.test(r.error))&&ms<1000, 'ms='+ms+' '+JSON.stringify(r&&r.error));
  const mixed=F.parseBulkLines(long40k+'\nDaniel 453\n'+'b'.repeat(5000)+' 454');
  t('v2.3.1 long line: mixed paste still parses the real student',
    mixed.length===3&&mixed.filter(x=>x.error).length===2
    &&mixed.some(x=>!x.error&&x.roll==='2026-SE-453'), JSON.stringify(mixed.map(x=>x.error||x.roll)));
  const at200=F.parseBulkLine('Daniel '+' '.repeat(180)+'453');
  t('v2.3.1 long line: ordinary spaced line under guard still parses',
    !!(at200&&at200.roll==='2026-SE-453'), JSON.stringify(at200));
  const st=F.defaultState();
  st.settings.pinHash='keephash'; st.settings.pinSalt='keepsalt';
  st.settings.recoveryHash='dead'; st.settings.recoveryQuestion='q';
  st.settings.recoveryAnswerHash='dead2'; st.settings.recoveryAnswerSalt='dead3';
  const mig=F.migrateState(JSON.parse(JSON.stringify(st)));
  t('v2.3.1 migration: recovery* settings dropped, edit PIN kept',
    !Object.keys(mig.settings).some(k=>k.indexOf('recovery')===0)
    &&mig.settings.pinHash==='keephash'&&mig.settings.pinSalt==='keepsalt',
    JSON.stringify(Object.keys(mig.settings)));
})();


/* ---- v2.4.0: Apple HIG redesign, Today dashboard, splash ---- */
t('v2.4 style: Apple grouped tokens + squircle radius scale + dark greys',
  html.includes('Apple HIG redesign') && html.includes('--bg:#f2f2f7')
  && html.includes('--surface:#ffffff') && html.includes('--bg:#000000')
  && html.includes('--surface:#1c1c1e') && html.includes('--r-5:20px')
  && html.includes('--r-6:24px'));
t('v2.4 header/nav: large title collapses, material tab bar, no active pill',
  html.includes('transform:scale(calc(1 - .44*var(--collapse)))')
  && html.includes('backdrop-filter:saturate(180%) blur(20px)')
  && html.includes('translucent material tab bar'));
t('v2.4 Today: stats dashboard + next-class hero + at-risk/backup rows',
  html.includes('>Today<') && scripts.includes('At risk') && scripts.includes('Last backup')
  && html.includes('big-mark hero') && html.includes('today-picker'));
t('v2.4 Past lectures: Date|Subject|Instructor grouping',
  html.includes('data-history-group="date"') && html.includes('data-history-group="subject"')
  && html.includes('data-history-group="instructor"') && html.includes('history-group-head'));
t('v2.4 help: scoped per tab/screen, no general dump',
  scripts.includes('CONTEXT_HELP') && scripts.includes('today:{title:')
  && scripts.includes('roster:{title:') && html.includes('Help for this screen'));
t('v2.4 splash superseded v2.7: icon+bar only, tap skips, embedded hidden',
  html.includes('id="splash"') && html.includes('splash-icon')
  && !html.includes('html.embedded #splash{display:none}')
  && !html.includes('75% needed in every subject.'));
t('v2.4 flatten: grouped surfaces, no cards-in-cards markers',
  html.includes('One grouped surface per') && html.includes('no boxed buttons, inputs or')
  && html.includes('The single filled hero'));
t('v2.4 native: system bars match grouped bg light/dark', (()=>{ try {
  const java = fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  return java.includes('Color.parseColor("#F2F2F7")') && java.includes('Color.BLACK')
    && !java.includes('Color.parseColor("#111111")');
} catch(e) { return false; } })());

/* ---- v2.4.1: back-to-origin + rolling bars on device ---- */
t('v2.4.1 back-origin: popup stack remembers origin tab, no tab switch on open',
  scripts.includes('popupOriginView=currentView')
  && scripts.includes('popupStack.push')
  && scripts.includes("return 'Back to '+popupParentName()")
  && scripts.includes('popupFocusFallback')
  && scripts.includes('setAppScrollY(popupReturnScroll)'));
t('v2.4.1 rolling bars: capture scroll + touch poll feed one deduped path',
  scripts.includes('function feedAppScroll()')
  && scripts.includes("{passive:true,capture:true}")
  && scripts.includes('function pollScroll()')
  && scripts.includes('if(y>56&&chromeDownAccum>=28) hideChrome()')
  && scripts.includes('if(chromeUpAccum>=12) revealChrome()'));
t('v2.4.1 rolling bars: blocked by popup/modal/focus/alerts/short page, reveal on close',
  scripts.includes('function chromeBlocked(maxScroll)')
  && scripts.includes('if(maxScroll<28) return true')
  && html.includes('body.chrome-hidden .topbar')
  && html.includes('body.chrome-hidden .bottomnav'));

/* ---- v2.4.2: green saved dot removed from header ---- */
t('v2.4.2 header: no green saved dot, indicator hidden+error-only',
  html.includes('no saved indicator while saves succeed')
  && html.includes('class="saved error" id="savedIndicator"')
  && /id="savedIndicator"[^>]*hidden/.test(html)
  && html.includes('>NOT saved!</span>'));
t('v2.4.2 header: success hides indicator, failure shows NOT-saved',
  scripts.includes("$('savedIndicator').hidden=true")
  && (scripts.match(/\$\('savedIndicator'\)\.hidden=false/g)||[]).length>=2);

/* ---- v2.5.0: WebView perf, first-swipe, single splash, no blue tap block ---- */
t('v2.5 perf: no backdrop blur on touch/APK, near-opaque material',
  html.includes('WebView smoothness pass')
  && html.includes('@media (hover:none),(pointer:coarse)')
  && html.includes('html.apk .topbar,html.apk .bottomnav')
  && html.includes('-webkit-backdrop-filter:none;backdrop-filter:none')
  && html.includes('html.apk{--material:#f9f9f9}') && html.includes('html.apk{--material:rgba(28,28,30,.98)}'));
t('v2.5 perf: transform/opacity motion, offscreen rows skip, stagger capped',
  html.includes('transform:scale(calc(1 - .44*var(--collapse)))')
  && html.includes('content-visibility:auto')
  && html.includes('.view.active .list-item:nth-child(n+9)')
  && html.includes('main[data-swipe-dir] .view.active .menu-row'));
t('v2.5 swipe: first swipe switches (18px commit / 12px flick, no settle lock)',
  scripts.includes('var COMMIT_PX=18') && scripts.includes('var FLICK_PX=12')
  && scripts.includes('var FLICK_VELOCITY=0.15')
  && scripts.includes('dist>=COMMIT_PX||flick')
  && scripts.includes('dist>Math.abs(s.dy)*0.65')
  && scripts.includes('cancelSwipe();'));
t('v2.5.3 designed splash: shown in APK, native launch plain/blank icon',
  html.includes('the designed splash shows in the APK')
  && !html.includes('html.apk #splash{display:none}')
  && !html.includes('html.embedded #splash{display:none}')
  && (()=>{ try {
    const b=require('path').join(__dirname,'..') + '/app/src/main/res/';
    const light=fs.readFileSync(b+'values-v31/styles.xml','utf8');
    const night=fs.readFileSync(b+'values-night-v31/styles.xml','utf8');
    const blank=fs.readFileSync(b+'drawable/splash_blank.xml','utf8');
    return light.includes('windowSplashScreenBackground">#F2F2F7')
      && night.includes('windowSplashScreenBackground">#000000')
      && light.includes('windowSplashScreenAnimatedIcon">@drawable/splash_blank')
      && night.includes('windowSplashScreenAnimatedIcon">@drawable/splash_blank')
      && blank.includes('@android:color/transparent');
  } catch(e){ return false; } })());
t('v2.5 blue block: tap highlight transparent, no selection, grey focus-visible only',
  html.includes('*{-webkit-tap-highlight-color:transparent}')
  && html.includes('body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}')
  && html.includes('button:focus:not(:focus-visible)')
  && html.includes(':focus-visible{outline:2px solid #8e8e93;outline-offset:2px}'));


/* ---- v2.5.1: Preferences own More row, out of About ---- */
t('v2.5.1 Preferences: own More row after Data status, before About',
  html.includes('data-popup="preferences"')
  && html.indexOf('data-popup="data"') < html.indexOf('data-popup="preferences"')
  && html.indexOf('data-popup="preferences"') < html.indexOf('data-popup="about"')
  && !html.includes('id="preferencesSub"')
  && html.includes('>Preferences</span>'));
t('v2.5.1 Preferences: own popup holds haptics toggle, About does not',
  html.includes('id="popup-preferences"')
  && html.includes('id="popup-preferences-title">Preferences</h2>')
  && (()=>{ const a=html.indexOf('id="popup-about"');
      const seg=html.slice(a, a+3000);
      return a>0 && !seg.includes('hapticsToggle') && !seg.includes('Vibration'); })()
  && html.indexOf('id="hapticsToggle"') > html.indexOf('id="popup-preferences"')
  && html.indexOf('id="hapticsToggle"') < html.indexOf('id="popup-about"'));
t('v2.5.1 Preferences: popup wired (label, render, subtitle, help)',
  scripts.includes("preferences:'Preferences'")
  && scripts.includes("if(name==='preferences'&&typeof renderPreferences==='function') renderPreferences();")
  && scripts.includes("$('preferencesSub')")
  && scripts.includes('function renderPreferences()'));

/* ---- v2.5.2: Past lectures sort dropdown + squircle fields ---- */
t('v2.5.2 sort: icon top-right opens Date/Subject/Instructor dropdown, no switcher',
  html.includes('id="historySortBtn"') && html.includes('id="historySortMenu"')
  && html.includes('data-history-group="date"') && html.includes('data-history-group="subject"')
  && html.includes('data-history-group="instructor"')
  && html.includes('role="menuitemradio"')
  && !html.includes('id="historyGroupSeg"'));
t('v2.5.2 sort: menu wiring (toggle, checkmark, outside close, aria)',
  scripts.includes("var wrap=$('historySortWrap'), btn=$('historySortBtn'), menu=$('historySortMenu')")
  && scripts.includes("btn.setAttribute('aria-expanded'")
  && scripts.includes("b.setAttribute('aria-checked',String(b.dataset.historyGroup===historyGroup))")
  && scripts.includes("if(e.target.closest&&e.target.closest('#historySortWrap')) return;"));
t('v2.5.2 fields: every text box/select/textarea one squircle radius',
  html.includes('Every field one squircle')
  && html.includes('input[type=search],input[type=password],input[type=tel],select,textarea,')
  && html.includes('.semester-subtitle{border-radius:var(--r-3)}')
  && html.includes('background-color:var(--fill);border-bottom:0;border-radius:var(--r-3)'));

/* ---- v2.5.3: hero swipe/timetable, designed splash, About version ---- */
t('v2.5.3 hero swipe: Mark/Marked area no dead band (form controls eligible)',
  scripts.includes('Form controls start swipes too')
  && scripts.includes("var field=t.closest('input,textarea,[contenteditable=\"true\"]')")
  && !scripts.includes("t.closest('input,select,textarea")
  && html.includes('big-mark hero'));
t('v2.8.1 hero timetable: today unresolved only Now/Missed/Next',
  scripts.includes('function heroSlot()')
  && scripts.includes('function suggestedTodaySlot()')
  && scripts.includes("current.kind='now'")
  && scripts.includes("missed[0].kind='missed'")
  && scripts.includes('hero-cta">Mark attendance'));
t('v2.5.3 About: icon/name/version/maker/links/offline/build like other apps',
  html.includes('about-icon') && html.includes('about-name">Class Attendance')
  && html.includes('Version <span id="aboutVersion">')
  && scripts.includes("window.APP_VERSION='3.0.11'")
  && html.includes('Made by Muhammad Hammad')
  && html.includes('Core works without internet')
  && html.includes('class="about-hero"'));


/* ---- v2.6.0: Export hub presets + splash-mark launcher icon ---- */
t('v2.6 export hub: Instructor|Student segments, student attendance inside Export',
  html.includes('data-export-mode="instructor"') && html.includes('data-export-mode="student"')
  && scripts.includes('function setExportMode(mode)')
  && scripts.includes("exportMode=mode==='student'?'student':'instructor'")
  && !html.includes('data-popup="student"'));
t('v2.6 export presets: Custom From-To | This week | Full semester, no half',
  html.includes('data-preset="custom"') && html.includes('data-preset="week"')
  && html.includes('data-preset="semester"') && html.includes('>Full semester</button>')
  && html.includes('data-student-preset="semester"')
  && scripts.includes('function presetRange(name)')
  && scripts.includes("var exportPreset='semester', studentPreset='semester'")
  && !html.includes('Half semester'));
t('v2.6 icon: splash black squircle clipboard-check, vector/adaptive source, no binary PNGs in repo',
  (()=>{ try {
    const b=require('path').join(__dirname,'..') + '/app/src/main/res/';
    const colors=fs.readFileSync(b+'values/colors.xml','utf8');
    const adaptive=fs.readFileSync(b+'mipmap-anydpi-v26/ic_launcher.xml','utf8');
    const vector=fs.readFileSync(b+'drawable/ic_launcher_foreground.xml','utf8');
    const build=fs.readFileSync(require('path').join(__dirname,'..') + '/build.sh','utf8');
    return colors.includes('ic_launcher_background">#000000')
      && adaptive.includes('@color/ic_launcher_background')
      && adaptive.includes('@drawable/ic_launcher_foreground')
      && vector.includes('<vector') && build.includes('gen-res')
      && !fs.existsSync(b+'mipmap-mdpi/ic_launcher.png')
      && html.includes('.splash-icon svg{width:104px;height:104px;display:block}')
        && !html.includes('.splash-icon{width:92px');
  } catch(e){ return false; } })());


/* ---- v2.7.0: seamless header, floating nav, custom pickers, hardening ---- */
t('v2.7 header seamless: no border/hairline/shadow, soft fade mask only',
  html.includes('.topbar{background:transparent;border-bottom:0;box-shadow:none;')
  && html.includes('.topbar.scrolled{background:var(--material)}')
  && !html.includes('.topbar::before{content:"";position:absolute;inset:0;')
  && html.includes('.popup-head{position:relative;z-index:3;background:transparent;'));
t('v2.7 floating nav: squircle inset, 64px, no border, black selected, badge',
  html.includes('Floating tab bar')
  && html.includes('left:16px;right:16px;max-width:600px;margin:0 auto;')
  && html.includes('height:64px;padding:0;border:0;border-radius:var(--r-6);')
  && html.includes('.nav-btn[aria-current=page]{')
  && html.includes('background:var(--ink);color:var(--bg)')
  && html.includes('.nav-badge{top:2px}'));
t('v2.7 pickers: custom selection/calendar/time sheets, no native controls',
  scripts.includes('function openPicker(el)')
  && html.includes('.picker-sheet{') && html.includes('.cal-grid{')
  && html.includes('wheelHour') && html.includes('wheelMinute') && html.includes('wheelAmpm')
  && html.includes('scroll-snap-type:y mandatory')
  && !/<select[\s>]/.test(html)
  && !html.includes('type="date"') && !html.includes('type="time"'));
t('v2.7 xlsx deflate: CompressionStream method 8 with stored fallback',
  scripts.includes("new CompressionStream('deflate-raw')")
  && scripts.includes('entry.method=8')
  && scripts.includes("if(typeof CompressionStream==='undefined')")
  && scripts.includes('return Promise.resolve(zipBuild(entries));')
  && scripts.includes('function zipDeflate(files)'));
t('v2.7 webview check: robust CSS-vars probe, unsupported screen last resort',
  scripts.includes('function cssVariablesWork()')
  && scripts.includes("cssSupports('color','var(--cr-probe)')") && scripts.includes('appendChild(d)')
  && html.includes('Your records have not been touched.')
  && html.includes('needs a newer WebView'));
t('v2.7 diagnostics: copy button, counts/version/UA only, no student data',
  html.includes('id="aboutDiagnosticsBtn"') && html.includes('>Copy diagnostics</span>')
  && scripts.includes('function diagnosticsText(estimate)')
  && (()=>{ const a=scripts.indexOf('function diagnosticsText(estimate)');
      const seg=scripts.slice(a, scripts.indexOf('function copyDiagnostics(onCopied)', a));
      return a>0 && seg.includes('stateCounts(state)') && seg.includes('diagnosticsPlatform()')
        && scripts.includes('navigator.userAgent') && !seg.includes('navigator.userAgent')
        && !seg.includes('.roll') && seg.includes('pinHashMethod') && seg.includes('scrubDiagnosticsText') && !seg.includes('pinSalt')
        && !/students\.map|students\.forEach/.test(seg); })());
t('v2.7 backup setup: choose-folder prompt + lost-phone warning plain',
  scripts.includes('Lost phone = records gone. ')
  && scripts.includes('data-action="choose-backup-folder">Choose backup folder</button>')
  && scripts.includes('function backupNoticeHTML()'));
t('v2.8.24 restore corpus: generated synthetic backups restore with counts+marks',
  (()=>{ try {
    const wraps = [syntheticFixtures.timetableFixture(), syntheticFixtures.allVarietiesFixture()];
    return wraps.every(wrap=>{
      const parsed = wrap.payload;
      if (wrap.magic !== 'CLASS-ATTENDANCE-BACKUP' || wrap.formatVersion !== 1) return false;
      if (wrap.checksum !== F.simpleHash(JSON.stringify(parsed))) return false;
      const data = parsed.data || parsed;
      if (parsed.checksum && parsed.checksum !== F.simpleHash(JSON.stringify(parsed.data))) return false;
      if (!F.validStateShape(data)) return false;
      const m = F.migrateState(JSON.parse(JSON.stringify(data)));
      const c = F.stateCounts(m);
      return c.students === parsed.counts.students && c.lectures === parsed.counts.lectures
          && c.subjects === parsed.counts.subjects && c.semesters === parsed.counts.semesters;
    });
  } catch(e) { console.log('fixture error', e.message); return false; } })());



/* ---- v2.7.1: bug-fix batch ---- */
t('v2.7.1 hero-family dedupe: AICT hero skips AICTL, explicit pick exempt, restored pick re-checked',
  scripts.includes('function subjectsAreFamily(a,b)')
  && scripts.includes('hero-family dedupe')
  && scripts.includes('quickPickExplicitHeroKey')
  && scripts.includes('isHeroFamilyId(quickPickId)'));
t('v2.7.1 students: Medical leave chip once, no redundant search label',
  !html.includes('M · Medical leave')
  && html.includes('aria-label="Search students"')
  && html.includes('placeholder="Search students"')
  && !html.includes('<label for="studentSearch">'));
t('v2.7.1 nav: solid opaque capsule, compact 48px selected pill, no ghosting',
  html.includes('SOLID material')
  && html.includes('background:#f9f9f9;')
  && html.includes('min-height:48px;height:48px;max-height:48px')
  && html.includes('rgba(28,28,30,.98)'));
t('v2.7.1 excel: Medical leave full text cell/header/note, never bare M',
  scripts.includes("statusCells.push(cell(2+i,r,'Medical leave',17))")
  && scripts.includes("'Present','Absent','Medical leave','Attendance %'")
  && scripts.includes('Medical leave = excused, excluded from %')
  && !scripts.includes("cell(2+i,r,'M',"));
t('v2.7.1 modal buttons obvious: filled primary/secondary, picker field icons',
  html.includes('Obvious actions')
  && html.includes('id="stSave">Save status</button>')
  && scripts.includes("pf('medFrom','date'")
  && (html.includes('data-icon="calendar"') || scripts.includes("'calendar'"))
  && (html.includes('data-icon="clock"') || scripts.includes("'clock'")));
t('v2.7.1 anti-flicker: restore-before-paint, native restore signal, bg match',
  html.includes('boot-hold') && html.includes('boot-restoring')
  && scripts.includes('AndroidBridge.isRestoreLaunch')
  && scripts.includes('window.__bootRestoring=restoring')
  && html.includes('html.boot-restoring #splash{display:none!important}')
  && html.includes('html{background:#f2f2f7}')
  && html.includes('html.boot-hold body{background:#000000}'));
t('v2.7.1 diagnostics polish: plural, meaningful estimate, human backup, minimized platform',
  scripts.includes('estimateMeaningful')
  && scripts.includes("plural(c.semesters,'semester')")
  && scripts.includes('fmtDateTime(state.settings.lastBackupAt)')
  && scripts.includes('diagnosticsPlatform()')
  && scripts.includes('WebView/Chrome ')
  && !scripts.includes("'1 semesters'"));
t('v2.7.1 Apple dark tokens exact system dark',
  html.includes('--bg:#000000; --surface:#1c1c1e; --surface2:#2c2c2e')
  && html.includes('--muted:rgba(235,235,245,.60)')
  && html.includes('--line:rgba(84,84,88,.60)')
  && html.includes('--present:#30d158') && html.includes('--absent:#ff453a')
  && html.includes('Apple system dark'));
t('v2.7.1 native: isRestoreLaunch bridge + singleTask + bg match + no icon alias',
  (()=>{ try {
    const base = require('path').join(__dirname,'..') + '/';
    const java = fs.readFileSync(base+'app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
    const manifest = fs.readFileSync(base+'app/src/main/AndroidManifest.xml','utf8');
    const styles = fs.readFileSync(base+'app/src/main/res/values/styles.xml','utf8');
    const night = fs.readFileSync(base+'app/src/main/res/values-night/styles.xml','utf8');
    return java.includes('public boolean isRestoreLaunch()')
      && java.includes('restoreLaunch = savedInstanceState != null;')
      && java.indexOf('restoreLaunch = savedInstanceState') < java.indexOf('addJavascriptInterface')
      && java.indexOf('addJavascriptInterface') < java.indexOf('loadUrl("file:///android_asset/index.html")')
      && java.includes('Color.parseColor("#F2F2F7")') && java.includes('Color.BLACK')
      && manifest.includes('android:launchMode="singleTask"')
      && !manifest.includes('activity-alias')
      && (manifest.match(/<uses-permission/g)||[]).length===5
      && manifest.includes('android.permission.POST_NOTIFICATIONS')
      && styles.includes('#F2F2F7') && night.includes('#000000');
  } catch(e) { return false; } })());
(function(){
  freshState();
  const st={id:'s1',n:1,semesterId:'sem1',roll:'2026-SE-435',name:'Test One',status:'active',joinedDate:'2026-09-01',history:[],medicalLeaves:[{from:'2026-09-02',to:'2026-09-02'}]};
  global.state.students=[st];
  const lec={id:'l1',semesterId:'sem1',subjectId:'sub1',subjectName:'AICT',date:'2026-09-02',time:'09:00',status:'held',absent:[],present:[],blank:[],skip:[],medical:[1],extra:{},marked:true,createdSeq:1};
  const xml=F.buildSheetXML({title:'Semester 1 • AICT',lectures:[lec],range:{from:'',to:''}});
  t('v2.7.1 excel functional: medical period cell reads Medical leave, % excludes it',
    xml.includes('>Medical leave<') && !/>M</.test(xml)
    && xml.includes('Medical leave = excused, excluded from %')
    && xml.includes('>—<'), xml.slice(0,400));
})();


/* ---- v2.7.2: perf only ---- */
t('v2.7.2 splash perf: icon static, bar scaleX compositor animation',
  html.includes('.splash-icon{animation:none!important;transform:none;opacity:1}')
  && html.includes('.splash-bar-fill{width:100%;transform:scaleX(0)')
  && html.includes('@keyframes splashBarFill{from{transform:scaleX(0)}to{transform:scaleX(1)}}')
  && html.includes('contain:layout paint style;will-change:opacity'));
t('v2.7.2 boot perf: non-restore boot chunks renders one per frame',
  scripts.includes('Chunk the rest into one render per frame')
  && scripts.includes('opts.boot&&!window.__bootRestoring')
  && scripts.includes("document.body.classList.contains('swipe-active')"));
t('v2.7.2 swipe perf: neighbours pre-rendered on idle, never a visible surface',
  html.includes('main .view.warm-mount:not(.active),main .view.page-surface:not(.active),')
  && scripts.includes('function warmAdjacentTabs()')
  && scripts.includes('requestIdleCallback(warmAdjacentTabs,{timeout:1200})')
  && scripts.includes('function tabIsWarm(name)'));
t('v2.7.2 swipe perf: rAF translate3d drag of active page only',
  scripts.includes('function paintDrag(s)')
  && scripts.includes('rAF-coalesced, transform-only')
  && scripts.includes("s.view.style.transform='translate3d('+dragShift(s)+'px,0,0)'")
  && !scripts.includes('incomingOffset'));
t('v2.7.2 swipe perf: shadows/backdrop paint effects off while swiping',
  html.includes('body.swipe-active .bottomnav,body.swipe-active .counter-bar{')
  && html.includes('box-shadow:none}')
  && html.includes('-webkit-backdrop-filter:none;backdrop-filter:none}')
  && html.includes('body.swipe-active .topbar .help-btn{box-shadow:none}'));
t('v3.0 native/version: code107, singleTask, updater permissions, no alias',
  (()=>{ try {
    const manifest=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/AndroidManifest.xml','utf8');
    return manifest.includes('android:versionCode="107"')
      && manifest.includes('android:versionName="3.0.11"')
      && manifest.includes('android:launchMode="singleTask"')
      && manifest.includes('android:allowBackup="false"')
      && (manifest.match(/<uses-permission/g)||[]).length===5
      && manifest.includes('android.permission.POST_NOTIFICATIONS')
      && !manifest.includes('activity-alias');
  } catch(e) { return false; } })());



/* ---- v2.8.0: global pack + opaque pager + cold Today + squircle ---- */
t('v2.8 global defaults unchanged: 2026-SE-/3 digits, 75/80/5',
  scripts.includes("PREF_DEFAULTS={rollPrefix:'2026-SE-',rollDigits:3,")
  && scripts.includes('eligibilityPct:75,warningPct:80,minLectures:5}')
  && scripts.includes('function attendanceRules()')
  && scripts.includes('Single source for every threshold decision'));
t('v2.8 preferences UI: roll preview, threshold steppers, existing rolls stay',
  html.includes('New students only — existing rolls stay')
  && html.includes('data-pref-step="eligibilityPct:-1"')
  && html.includes('data-pref-step="warningPct:1"')
  && html.includes('data-pref-step="minLectures:1"')
  && html.includes('data-pref-step="rollDigits:1"')
  && scripts.includes('function savedPreferences()'));
t('v2.8.5 swipe: incoming-only 160ms enter, no dual-layer pager',
  html.includes('@keyframes pageEnterNext{')
  && html.includes('animation:pageEnterNext 160ms cubic-bezier(.32,.72,0,1)}')
  && scripts.includes('function paintDrag(s)')
  && !scripts.includes('function mountIncoming'));
t('v2.8 cold Today / recents exact restore contract',
  scripts.includes('Fresh cold/launcher open lands on Today')
  && scripts.includes('AndroidBridge.isRestoreLaunch')
  && scripts.includes('window.__bootRestoring=restoring'));
t('v2.8 squircle audit: nav 24, selected 18, slot chip r-2, no capsule nav',
  /\.bottomnav\{[^}]*border-radius:var\(--r-6\);/.test(html)
  && html.includes('border:0;border-radius:18px;font-size:10px')
  && html.includes('white-space:nowrap;border-radius:var(--r-2)}')
  && html.includes('--r-6:24px'));
t('v2.8 labels/subjects: Mark attendance only, stats rows + stats sheet',
  scripts.includes('hero-cta">Mark attendance')
  && !scripts.includes('hero-cta">Mark \'+esc(hero.sub.name)')
  && scripts.includes('function subjectStatsData(subject,atRiskCount)')
  && scripts.includes('Export this subject'));
t('v2.8 excel threshold note follows configured eligibility, Medical leave intact',
  !scripts.includes('prefRulesFoot')
  && scripts.includes("prefDraft.eligibilityPct+'%). Raise the warning level")
  && scripts.includes("statusCells.push(cell(2+i,r,'Medical leave',17))")
  && !scripts.includes("cell(2+i,r,'M',"));
t('v2.8 settings backup/restore: settings in state, old fixture defaults',
  (()=>{ try {
    const parsed=syntheticFixtures.timetableFixture().payload;
    const m=F.migrateState(JSON.parse(JSON.stringify(parsed.data||parsed)));
    const d=F.defaultState ? F.defaultState() : null;
    return !!m.settings && (m.settings.eligibilityPct===undefined || m.settings.eligibilityPct===75)
      && scripts.includes('eligibilityPct:rules.eligibility');
  } catch(e){ console.log('settings fixture error',e.message); return false; } })());


/* ---- v2.8.1: context hero, occurrence identity, slots, bare icons ---- */
t('v2.8.1 hero states: All done / No classes / next info only, no future Mark',
  scripts.includes('All done today') && scripts.includes('No classes today')
  && scripts.includes('function nextClassInfoText(info)')
  && scripts.includes("return 'Next: '+subjectNameText(info.sub)")
  && scripts.includes('The hero is actionable ONLY for today'));
t('v2.8.1 occurrence identity: one record, open existing, never a copy',
  scripts.includes('function resolveSlotsForDate(date,weekday)')
  && scripts.includes('open that one lecture. Never a copy.')
  && scripts.includes('if(slot.lec){ openLecture(slot.lec.id); return; }')
  && scripts.includes('The ONLY duplicate path'));
t('v2.8.9 Other excludes recorded; reopen via row/backfill, extra explicit',
  scripts.includes('function subjectRecordedToday(subjectId)')
  && scripts.includes('return !subjectRecordedToday(x.id);')
  && scripts.includes('Open marked lecture')
  && scripts.includes('function markAnotherLecture(subjectId,date,opts)'));
t('v2.8.3 mark-another time is backfill custom wheel field, zero native controls',
  html.includes('id="markTime" data-picker="time"')
  && !html.includes('type="time"') && !html.includes('type="date"')
  && !/<select[\s>]/.test(html));
t('v2.8.1 header seamless: plain title, bare ?, no pill/capsule/box',
  html.includes('No header bar, no capsule, no pill, no box')
  && !html.includes('title-pill') && !html.includes('head-pill')
  && !html.includes('header-capsule'));
t('v2.8.1 bare icons: final override transparent/no border/shadow/radius',
  html.includes('.icon-btn,.topbar .help-btn,.popup-help-btn,.popup-back,.sort-btn,')
  && html.includes('.cal-nav,.menu-ic,.menu-ic.warn,.help-ic,.hero-done-ic,')
  && html.includes('background:transparent;border:0;box-shadow:none}')
  && html.includes('no filled box ever appears')
  && html.includes('.menu-ic.warn{color:var(--absent)}'));
t('v2.8.1 subjects slot chips render + add slot',
  scripts.includes('function subjectSlotsHTML(subject)')
  && scripts.includes('data-sub-slot="')
  && scripts.includes('data-sub-add-slot="'));
t('115 subject delete separate: snapshot+audit+undo path',
  scripts.includes('function deleteSubjectFlow(s)')
  && scripts.includes("takeSnapshotVerified(JSON.stringify(state),") && scripts.includes("'Before deleting '+s.name)") && scripts.includes('Snapshot failed')
  && scripts.includes("kind:'subject-delete'")
  && scripts.includes('Subject deleted permanently'));
t('v2.8.1 slots legacy harvest + orphan reattach + semester align (functional)',
  (()=>{ try {
    const st=F.defaultState();
    st.semesters=[{id:'sem1',name:'S1',startDate:'2026-09-01',endDate:'',archived:false,createdAt:1}];
    st.currentSemesterId='sem1'; st.selectedSemesterId='sem1';
    st.subjects=[
      {id:'sub1',semesterId:'sem1',name:'AICT',instructor:'T',archived:false,
       slots:[{id:'legacy1',day:1,start:'09:00',end:'10:00'}]},
      {id:'sub2',semesterId:'sem1',name:'PF',instructor:'T',archived:false}];
    st.timetable=[
      {id:'orphan1',semesterId:'wrong',subjectId:'gone',subjectName:'PF',day:2,start:'11:00',end:'12:00'},
      {id:'dup1',semesterId:'sem1',subjectId:'sub1',subjectName:'AICT',day:1,start:'09:00',end:'10:00'}];
    const m=F.migrateState(JSON.parse(JSON.stringify(st)));
    const aict=m.timetable.filter(x=>x.subjectId==='sub1');
    const pf=m.timetable.filter(x=>x.subjectId==='sub2');
    return aict.length===1 && pf.length===1 && pf[0].semesterId==='sem1'
      && !m.subjects[0].slots;
  } catch(e){ console.log('slot repair error',e.message); return false; } })());
t('v2.8.1 slots survive backup/restore/reload + Preferences settings (functional)',
  (()=>{ try {
    const st=F.defaultState();
    st.semesters=[{id:'sem1',name:'S1',startDate:'2026-09-01',endDate:'',archived:false,createdAt:1}];
    st.currentSemesterId='sem1'; st.selectedSemesterId='sem1';
    st.subjects=[{id:'sub1',semesterId:'sem1',name:'AICT',instructor:'T',archived:false}];
    st.timetable=[{id:'tt1',semesterId:'sem1',subjectId:'sub1',subjectName:'AICT',day:1,start:'09:00',end:'10:00'},
                  {id:'tt2',semesterId:'sem1',subjectId:'sub1',subjectName:'AICT',day:3,start:'11:00',end:'12:00'}];
    st.settings=Object.assign({},st.settings,{eligibilityPct:70,warningPct:78,minLectures:4,rollPrefix:'CS-',rollDigits:4});
    // backup JSON round-trip -> restore migrate -> reload migrate again
    const restored=F.migrateState(JSON.parse(JSON.stringify(st)));
    const reloaded=F.migrateState(JSON.parse(JSON.stringify(restored)));
    return reloaded.timetable.length===2
      && reloaded.timetable.every(x=>x.subjectId==='sub1'&&x.semesterId==='sem1')
      && reloaded.settings.eligibilityPct===70;
  } catch(e){ console.log('slot survive error',e.message); return false; } })());
t('v2.8.1 empty-timetable guard present (partial copy cannot wipe slots)',
  scripts.includes('Empty-slots guard')
  && scripts.includes('mergeTimetableFromOtherCopy')
  && scripts.includes('parsed.timetable=rescued'));

/* ---- v2.8.2: Apple HIG design reset ---- */
t('v2.8.16 sheets: grouped plain rows, paired Cancel+primary (supersedes separate Cancel)',
  html.includes('paired actions: side by side, equal, centred, sticky bar')
  && html.includes('Every action group is ONE grouped list of plain rows with')
  && html.includes(".modal .actions{display:block;background:var(--surface);")
  && html.includes('border-radius:12px;overflow:hidden;margin-top:16px}')
  && html.includes('.modal .sheet-cancel{position:sticky;'));
t('v2.8.2 grouped tokens: radius12 sections, grouped bg, hairlines',
  html.includes('--bg:#f2f2f7') && html.includes('--r-2:12px')
  && html.includes('border-radius:12px;overflow:hidden'));
t('v2.8.2 hero calmer radius16 + nav squircle 20/14 not capsule',
  html.includes('.big-mark.hero{border-radius:16px;padding:16px}')
  && html.includes('floating nav: squircle rectangle, not a capsule')
  && html.includes('.bottomnav{height:60px;border-radius:20px}')
  && html.includes('border-radius:14px;font-size:10px;padding:3px 2px}'));
t('v2.8.2 bare icons reaffirmed + seamless header retained',
  html.includes('Bare icons, reaffirmed over every rule above')
  && html.includes('background:transparent;border:0;box-shadow:none}')
  && html.includes('No header bar, no capsule, no pill, no box'));
t('v2.8.3 source fixes: backfill time custom wheel + orphan unique-name, no native controls',
  html.includes('id="markTime" data-picker="time"')
  && !html.includes('type="time"') && !html.includes('type="date"')
  && !/<select[\s>]/.test(html));
t('v2.8.13 version stamp 2.8.13, no stale stamp',
  scripts.includes("window.APP_VERSION='3.0.11'")
  && !scripts.includes("window.APP_VERSION='2.8.13'")
  && !scripts.includes("window.APP_VERSION='2.8.0'"));

/* ---- v2.8.3: defect batch + preview-seed exclusion ---- */
t('v2.8.3 seed stripped: no preview seed/dummy roster in bundled asset',
  !scripts.includes('previewSeed')
  && scripts.includes("localStorage.setItem('cr-attendance-preview-seed-v1','cleared')")
  && (scripts.match(/cr-attendance-preview-seed/g)||[]).length===1
  && !scripts.includes("name:'Student '+n")
  && !scripts.includes('for(var n=401;n<=460;n++)'));
t('v2.8.3 fresh install state empty: no students/subjects/slots/lectures',
  (()=>{ const d=F.defaultState();
    return d.students.length===0 && d.subjects.length===0
      && d.timetable.length===0 && d.lectures.length===0
      && d.semesters.length===0; })());
t('v2.8.3 upgrade preserves existing records through migration',
  (()=>{ try {
    const st=F.defaultState();
    st.semesters=[{id:'sem1',name:'Semester 1',startDate:'2026-09-28',endDate:'',archived:false,createdAt:1}];
    st.currentSemesterId='sem1'; st.selectedSemesterId='sem1';
    st.students=[{id:'stu1',n:1,personId:'p1',semesterId:'sem1',roll:'2026-SE-435',name:'Example Student',status:'active',joinedDate:'',leftDate:'',history:[],medicalLeaves:[],addedSeq:1}];
    st.subjects=[{id:'sub1',semesterId:'sem1',name:'AICT',instructor:'Instructor A',archived:false}];
    st.timetable=[{id:'tt1',semesterId:'sem1',subjectId:'sub1',subjectName:'AICT',day:1,start:'08:00',end:'09:00'}];
    st.lectures=[{id:'lec1',semesterId:'sem1',subjectId:'sub1',date:'2026-12-21',time:'08:00',absent:[1],marked:true,createdSeq:10,subjectName:'',instructor:'',createdAt:0}];
    st.settings.nextStudentN=2;
    const m=F.migrateState(JSON.parse(JSON.stringify(st)));
    return m.students.length===1 && m.students[0].roll==='2026-SE-435'
      && m.subjects.length===1 && m.timetable.length===1
      && m.lectures.length===1 && m.lectures[0].absent.join()=== '1';
  } catch(e){ console.log('upgrade preserve error',e.message); return false; } })());
t('v2.8.21 generated timetable backup: wrapper checksum, 60/9/25/0',
  (()=>{ try {
    const wrap=syntheticFixtures.timetableFixture();
    const b=wrap.payload;
    if(wrap.magic!=='CLASS-ATTENDANCE-BACKUP'||wrap.format!=='cabackup') return false;
    if(wrap.checksum!==F.simpleHash(JSON.stringify(b))) return false;
    if(b.checksum!==F.simpleHash(JSON.stringify(b.data))) return false;
    const m=F.migrateState(JSON.parse(JSON.stringify(b.data)));
    return m.students.length===60 && m.subjects.length===9
      && m.timetable.length===25 && m.lectures.length===0
      && m.students[0].roll==='2026-SE-401'
      && m.students[59].roll==='2026-SE-460';
  } catch(e){ console.log('generated fixture error',e.message); return false; } })());
t('v2.8.3 add sheet: swipe modes, equal segmented 44/40, decluttered form',
  html.includes('.modal.add-students-sheet,.modal.add-students-sheet *{touch-action:pan-y}')
  && html.includes('.segmented{height:44px;padding:2px;gap:0;align-items:stretch;')
  && html.includes('height:40px;min-height:40px;max-height:40px;padding:0 8px;')
  && html.includes('Add students: Apple grouped form, no clutter'));
t('v2.8.3 haptics label truthful scope, old label gone',
  html.includes('Haptic feedback') && html.includes('id="hapticsToggle"')
  && !html.includes('Marking, taps and alerts')
  && !html.includes('Vibration on marking'));
t('v2.8.3 whole-day collapse + Undo above fold, no cancelled list',
  html.includes('Whole day off: one comprehensive hero, no cancelled list')
  && html.includes('.hero-dayoff-undo{width:calc(100% - 32px);margin:0 16px 16px;')
  && scripts.includes("toastUndo('Day off',op.id)"));
t('v2.8.3 contextual More actions: exact cancel, no generic cancel',
  scripts.includes('More actions (nav ellipsis on Today) is state-aware')
  && scripts.includes("icon('ban')+' Cancel '+esc(subjectNameText(hero.sub))")
  && scripts.includes('Mark extra lecture'));
t('v2.8.3 backfill sheet Continue to marking, Mark another overflow/sheet only',
  scripts.includes('Backfill / Mark another is a sheet that asks which lecture')
  && scripts.includes(":'Continue to marking';")
  && scripts.includes('No permanent "Mark another lecture" row')
  && html.includes('function openRosterActions()'));
t('v2.8.5 header inside active page, one title node, legacy large-header hidden',
  scripts.includes('function mountHeaderIn(view){')
  && scripts.includes('There is exactly one title node')
  && (html.match(/id="largeTitle"/g)||[]).length===1
  && html.includes('.large-header{display:none!important}'));
t('v2.8.3 picker compact bare check + aggregate periods wording',
  html.includes('Selection picker system: 56px grouped rows, status under the')
  && html.includes('.pick-row{min-height:56px;padding:10px 0;gap:8px}')
  && scripts.includes("' cancelled'"));
t('v2.8.3 roster no Not marked filter',
  !html.includes('Not marked')
  && html.includes('data-filter="A"') && html.includes('data-filter="M"'));
t('v2.8.3 rollover Remove checklist/Add popup, no textarea roundtrip',
  scripts.includes('carry forward')
  && scripts.includes('Remove students')
  && scripts.includes('Students carry forward; subjects/slots start fresh.'));
t('v2.8.3 parser full roll + digit name accepted (functional)',
  (()=>{ freshState();
    const r=F.parseBulkLine('2026-SE-429, Student 429');
    return r && r.roll==='2026-SE-429' && r.name==='Student 429';
  })());



/* ---- v2.8.4: rolling title / ellipsis / hairlines / pager ---- */
t('v2.8.8 header roll-to-fade: large in flow, compact hidden till geometry, gradient',
  html.includes('Apple rolling header, roll-to-fade')
  && html.includes('linear-gradient(180deg,var(--bg) 0,')
  && html.includes('opacity:var(--compact-o,0);visibility:hidden;')
  && scripts.includes('function paintTitleCollapse(y)')
  && scripts.includes('titleBottomInHeader=largeTitleEl.offsetTop+titleLargeH')
  && (html.match(/id="largeTitle"/g)||[]).length===1
  && (html.match(/id="compactTitle"/g)||[]).length===1);
t('v2.8.12 Add students/subject are bare header + buttons, no full-width pill',
  html.includes('class="header-add" id="addStudentBtn"')
  && html.includes('class="header-add" id="addSubjectBtn"')
  && html.includes('aria-label="Add students"')
  && html.includes('aria-label="Add subject"'));
t('v2.8.4 More hairlines every row incl Warnings-Export, none after last',
  html.includes('Grouped-list hairlines, audited app-wide')
  && html.includes('.menu-row::after{left:56px}')
  && html.includes('.menu-row:last-child::after,.list-item:last-child::after,')
  && html.includes('.menu-group-gap{display:none!important}'));
t('v2.8.9 Other hidden whole-day/all-recorded/no eligible; manual Other stays in exam/break context',
  scripts.includes('var showOther=otherContext&&eligible.length>0;')
  && scripts.includes('var otherContext=nonTeaching||!timetable||(!!hero&&!wholeDayOff);'));
t('v2.8.4 Today/roster ellipsis top-right, contextual sheets',
  html.includes('id="markMoreBtn" type="button" aria-haspopup="dialog" aria-label="More actions"')
  && scripts.includes('function openRosterActions(){')
  && scripts.includes('More actions (nav ellipsis on Today) is state-aware')
  && html.includes('.topbar #markMoreBtn{width:44px;height:44px;'));
t('v2.8.9 splash critical paint bare glyph solid, reveal at fade start',
  html.includes('critical paint: the full icon+bar layout lives here')
  && scripts.includes('MIN_MS=1150')
  && scripts.includes('Reveal content in the same frame the fade starts')
  && html.includes('z-index:300;background:#f2f2f7'));
t('v2.8.5 one-page: exactly one visible page, drag cap 72 resistance, commit instant',
  html.includes('.view:not(.active){display:none!important}')
  && html.includes('resistance, max 72px. No incoming page exists during the')
  && scripts.includes('var MAX_SHIFT=72;') && scripts.includes('var SPRING_MS=180;')
  && scripts.includes('sign*MAX_SHIFT*(1-Math.exp(-Math.abs(raw)/MAX_SHIFT))')
  && html.includes('from{transform:translate3d(24px,0,0);opacity:.96}')
  && html.includes('animation:pageEnterPrev 160ms cubic-bezier(.32,.72,0,1)}')
  && !scripts.includes('function mountOutgoing')
  && !scripts.includes('function makeSurface'));
t('137 header sticky soft edge, title 34->17, semester clip',
  html.includes('.view>.topbar{position:sticky;top:0;')
  && html.includes('.view>.topbar{background:transparent!important')
  && html.includes('opacity:var(--fade-o,0)!important;pointer-events:none}')
  && html.includes('font-size:calc(34px - 17px*var(--collapse,0))')
  && html.includes('clip-path:inset(0 0 min(28px,calc(var(--collapse,0)*67px)) 0)'));
t('v2.8.5 nav pill constant size, translateX only 180ms, colour switches at commit',
  html.includes('transition:transform 180ms cubic-bezier(.32,.72,0,1)}')
  && scripts.includes('if(pill._slotW!==w||pill._slotH!==h){')
  && html.includes('.nav-btn[aria-current=page] .ic,')
  && !html.includes('transition:transform 220ms cubic-bezier(.32,.72,0,1)}'));
t('v2.8.4 no native controls/photo/pink/emoji-UI/bare-M Excel markers',
  !/<select[\s>]/.test(html) && !html.includes('type="date"') && !html.includes('type="time"')
  && !html.includes('hammad.jpg') && !html.includes('about-avatar')
  && !html.includes("cell(2+i,r,'M',")
  && scripts.includes("statusCells.push(cell(2+i,r,'Medical leave',17))"));



/* ---- v2.8.6 final: Apple switch + batch export + native multi-share ---- */
t('v2.8.6 Apple switch on green/off grey both schemes, aria state', (()=>{ try {
  const css=html;
  return css.includes('ON is Apple green #34C759 in both schemes')
    && css.includes('(#E9E9EA light, #39393D dark)')
    && css.includes('51x31 track, 27 white thumb')
    && html.includes('role="switch"') && html.includes('aria-checked');
} catch(e){ return false; } })());
t('v2.8.6 batch student export separate files no zip, preview/filenames', (()=>{ try {
  return html.includes('Select multiple')
    && scripts.includes('function deliverBatchFiles(files,btn)')
    && scripts.includes('one per student, never a zip to unzip')
    && scripts.includes('Student-Attendance_<Roll>_<Name>_<From>-to-<To>.xlsx')
    && scripts.includes('function batchSelectedStudents(')
    && scripts.includes('function uniqueExcelName(')
    && !scripts.includes('application/zip');
} catch(e){ return false; } })());
t('v2.8.6 native shareFiles ACTION_SEND_MULTIPLE grants ClipData prune fallback', (()=>{ try {
  const base=require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/';
  const java=fs.readFileSync(base+'MainActivity.java','utf8');
  const prov=fs.readFileSync(base+'ShareProvider.java','utf8');
  return java.includes('public boolean shareFiles(String json)')
    && java.includes('public boolean shareFile(String filename, String base64, String mimeType)')
    && java.includes('Intent.ACTION_SEND_MULTIPLE')
    && java.includes('putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)')
    && java.includes('clip.addItem(new ClipData.Item(uris.get(i)))')
    && java.includes('FLAG_GRANT_READ_URI_PERMISSION')
    && java.includes('writeShareCacheFile') && java.includes('pruneShareCache(10 * 60 * 1000L)')
    && java.includes('safeShareFilename')
    && prov.includes('\\\\p{L}') && prov.includes('exported=false')===false
    && prov.includes('getCanonicalPath');
} catch(e){ console.log('native share check',e.message); return false; } })());
t('v2.8.6 filename convention all export types', (()=>{ try {
  return scripts.includes('Instructor-Attendance_<Subject>_<Instructor>_')
    && scripts.includes('Instructor-Attendance_All-Subjects_')
    && scripts.includes('Attendance-Everything_<Semester>_')
    && scripts.includes('function studentExcelName(');
} catch(e){ return false; } })());


// v2.8.6 final-audit additions
t('About support statement Android 8+ recommended, 5-7 best-effort',
  html.includes('Android 8 or newer recommended') && html.includes('Android 5–7 best-effort'));
t('P/A/M non-color cues: letter code + aria-label with status word',
  html.includes("esc(r.name)+': '+meta.label") && html.includes("meta.code+'</button>'") &&
  html.includes("setAttribute('aria-label',student.name+': '+meta.label"));
t('focus-visible rings + reduced-motion + zoomable viewport',
  html.includes(':focus-visible') && html.includes('prefers-reduced-motion') &&
  !html.includes('maximum-scale') && !html.includes('user-scalable=no'));
t('native large-font: applyTextZoom honours fontScale clamped 100-140', (()=>{ try {
  const j = fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  return j.includes('applyTextZoom') && j.includes('fontScale') &&
    j.includes('zoom > 140') && !j.includes('setTextZoom(100)');
} catch(e){ return false; } })());


/* ---- v2.8.7 recovery + eye + bulk + clear + share + storage ---- */
t('v2.8.12 recovery ONE chosen question, picker + custom + legacy migration',
  html.includes("RECOVERY_QUESTIONS=['What was your first school name?',")
  && html.includes('"What is your mother\'s name?",')
  && html.includes('Write your own')
  && html.includes('function forgotPinModal(onDone,onCancel)')
  && html.includes('function hasPinRecovery()')
  && html.includes('chooseLegacyRecoveryModal'));
t('v2.8.7 recovery normalization case/space/punctuation/Urdu-safe', (()=>{ try {
  return F.normalizeRecoveryAnswer("  St. Mary's  SCHOOL!! ")==='st marys school'
    && F.normalizeRecoveryAnswer('  FATIMA   Bibi ')===F.normalizeRecoveryAnswer('fatima bibi')
    && F.normalizeRecoveryAnswer('')==='';
} catch(e){ return false; } })());
t('v2.8.7 recovery generic wrong, 5-try exponential lockout persisted, audit',
  html.includes('generic refusal') && html.includes('function recordRecoveryFailure()')
  && html.includes('fails>=5') && html.includes('60*Math.pow(2,fails-5)')
  && html.includes('pinRecoveryUntil=Date.now()+wait*1000')
  && html.includes("kind:'pin-recovery-failed'") && html.includes('Edit PIN reset'));
t('v2.8.7 recovery/PIN excluded from backup serializer', (()=>{ try {
  const i=scripts.indexOf('function buildBackupObject()');
  const seg=scripts.slice(i,i+1600);
  return i>=0 && !seg.includes('pinHash') && !seg.includes('pinRecovery')
    && seg.includes('rollPrefix') && seg.includes('nextStudentN');
} catch(e){ return false; } })());
t('v2.8.7 remove PIN removes recovery; existing PIN prompt path',
  html.includes('pinRecoveryQuestion=null') && html.includes('pinRecoveryPromptDismissed')
  && html.includes('No recovery question') && html.includes('reinstall fresh'));
t('v2.8.7 Apple eye/eye.slash bare 20px 1.5 stroke, aria, 10s auto-hide',
  html.includes('SECRET_EYE_SVG') && html.includes('SECRET_EYE_SLASH_SVG')
  && html.includes('stroke-width="1.5"') && html.includes('.secret-eye svg{width:20px;height:20px')
  && html.includes("btn.setAttribute('aria-pressed','false')")
  && html.includes("'Show '+secretKind(input)") && html.includes("'Hide '+secretKind(input)")
  && html.includes('},10000)') && html.includes('function hideSecret(input)')
  && html.includes('function showSecret(input)'));
t('v2.8.7 bulk select/archive/delete, archived block, snapshot+undo+audit',
  html.includes('Archive selected') && !html.includes('Delete selected')
  && !html.includes('Delete all shown') && html.includes('function executeBulkDelete(ids)')
  && html.includes('studentInArchivedSemester') && html.includes('Before bulk delete')
  && html.includes('function captureBulkBefore(') && html.includes('function recordBulkUndo(')
  && html.includes('typed DELETE'));
t('v2.8.7 clear all danger zone CLEAR ALL, no undo/snapshot, external kept',
  !html.includes('Danger zone') && html.includes('function doClearAllData()') && html.includes('dz-group')
  && html.includes("this.value!=='CLEAR ALL'") && html.includes('Cannot be undone.')
  && html.includes('must NOT clear WebView localStorage')
  && html.includes('Backups outside the app are not deleted.'));
t('v2.8.7 share app utilities + backup modal privacy/fallback',
  html.includes('Utilities') && html.includes('Share app + backup')
  && html.includes('function shareAppNative(includeBackup)')
  && html.includes('Contains names, rolls and marks')
  && html.includes('Send only to someone you trust.')&&html.includes('PIN not included')
  && html.includes('Nearby Share or Drive'));
t('v2.8.7 native clearAllData/shareApp/storage prune bridges', (()=>{ try {
  const base=require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/';
  const java=fs.readFileSync(base+'MainActivity.java','utf8');
  return java.includes('public boolean clearAllData()')
    && java.includes('clearGeneration++') && java.includes('suppressPauseCapture = true')
    && java.includes('pruneShareCache(0)')
    && java.includes('releasePersistableUriPermission')
    && !java.includes('WebStorage.getInstance().deleteAllData()')
    && java.includes('public boolean shareApp(boolean includeBackup)')
    && java.includes('getApplicationInfo().sourceDir')
    && java.includes('"application/vnd.android.package-archive"')
    && java.includes('Intent.ACTION_SEND_MULTIPLE')
    && java.includes('window.__getBackupJson')
    && java.includes('Class-Attendance-Backup-') && java.includes('BACKUP_EXT')
    && java.includes('pruneShareCache(10 * 60 * 1000L)')
    && java.includes('WebSettings.LOAD_NO_CACHE')
    && java.includes('SNAPSHOTS_KEPT = 7');
} catch(e){ console.log('native v287',e.message); return false; } })());
t('v2.8.7 storage breakdown records KB + snapshot bytes diagnostics',
  html.includes('fmtBytes(bytes)') && html.includes('>Storage</span>') && html.includes('Safety snapshots: ')
  && html.includes('function storageBytes()'));
t('v2.8.13 version stamp + no seed/native controls/pink/emoji/Not marked',
  html.includes("window.APP_VERSION='3.0.11'")
  && !html.includes('previewSeed') && !html.includes('<select ') && !html.includes('<select>')
  && !html.includes('type="date"') && !html.includes('type="time"')
  && !html.includes('Not marked'));



/* ---- v2.8.8 batch + stability ---- */
t('v2.8.8 long-press student selection, no Select button',
  !html.includes('id="studentSelectBtn"')
  && scripts.includes('function enterStudentSelect(id)'));
t('v2.8.8 preferences revert bottom after haptics',
  html.indexOf('id="prefResetBtn"')>html.indexOf('id="hapticsToggle"')
  && html.includes('id="prefResetBtn"><span class="pin-label">Revert to defaults</span>'));
t('v2.8.8 share general wording, async contract, no new/old CR',
  scripts.includes('shareAppAsync') && scripts.includes('__shareAppResult')
  && !html.includes('new CR') && !html.includes('old CR'));
t('v2.8.8 Excel credit + no label prefixes + full Medical leave',
  html.includes('Made by Class Attendance app')
  && html.includes('oddFooter')
  && !html.includes('Instructor: ') && !html.includes('Subject: ')
  && !html.includes('Semester: ')
  && html.includes('Medical leave = excused, excluded from %'));
t('v2.8.8 no expected-schedule remnants',
  !['trackingFrom','noClassPeriods','expectedExceptions',
    'No-class periods','Timetable wrong'].some(k=>html.includes(k))
  && (html.match(/No record/g)||[]).length===2);
t('v2.8.8 native share async + readback verify + off-UI backup IO', (()=>{ try {
  const base=require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/';
  const java=fs.readFileSync(base+'MainActivity.java','utf8');
  const provider=fs.readFileSync(base+'ShareProvider.java','utf8');
  return java.includes('public boolean shareAppAsync(boolean includeBackup,')
    && java.includes('shareExecutor.execute')
    && java.includes('window.__shareAppResult')
    && !java.includes('latch.await(10')
    && java.includes('verifyWrittenBackup')
    && java.includes('MessageDigest.isEqual')
    && (java.match(/verifyWrittenBackupDetail\(/g)||[]).length>=5
    && java.includes('shareExecutor.execute(() -> writeAutoBackup(backup, gen, stateHash))') && java.includes('AUTO_BACKUP_PREFIX')
    && java.includes('"rollDigits", "eligibilityPct"')
    && provider.includes('name.endsWith(".apk")');
} catch(e){ console.log('native v288',e.message); return false; } })());



t('v2.8.15 Past header parent label + solid head + static date sections',
  html.includes('popup-title-block')
  && html.includes('#popup-past-lectures .popup-back{max-width:30%}')
  && html.includes('.popup-head::before{display:none!important')
  && html.includes('position:static!important;top:auto!important')
  && !html.includes('<span class="pill">Finished</span>'));
t('v2.8.10 student stats + export shortcut, no % filter/sort',
  scripts.includes('function openStudentStats(id,opener)')
  && scripts.includes('function openStudentExportShortcut(')
  && !html.includes('data-student-sort')
  && !html.includes('Lowest %'));
t('137 soft single header system, no solid strip',
  html.includes('Defect 137 (Spark')
  && html.includes('rgba(var(--edge-rgb),.44)')
  && html.includes('function paintPopupEdge(body)'));

/* ---- v2.8.10 lecture blocks / back / Students / graphs ---- */
(function(){
  freshState();
  const st=global.state;
  st.subjects=[
    {id:'dm',semesterId:'sem1',name:'DM',instructor:'Instructor D',archived:false},
    {id:'aictl',semesterId:'sem1',name:'AICTL',instructor:'Instructor C',archived:false},
    {id:'apl',semesterId:'sem1',name:'APL',instructor:'Instructor F',archived:false},
    {id:'pf',semesterId:'sem1',name:'PF',instructor:'Instructor D',archived:false}];
  const slot=(id,subjectId,start,end,day)=>({id,semesterId:'sem1',subjectId,day:day==null?4:day,start,end});
  st.timetable=[
    slot('s1','dm','08:00','09:00'),
    slot('s2','aictl','09:00','10:00'),slot('s3','aictl','10:00','11:00'),slot('s4','aictl','11:00','12:00'),
    slot('s5','apl','13:00','14:00'),slot('s6','apl','14:00','15:00'),slot('s7','apl','15:00','16:00')];
  st.lectures=[];
  const blocks=F.timetableBlocksForWeekday(4);
  t('v2.8.10 Thursday blocks DM 8-9 AICTL 9-12 APL 1-4 (3 lectures/7 periods)',
    blocks.length===3
    && blocks.map(b=>b.sub.name+' '+b.t.start+'-'+b.t.end+'x'+b.periodCount).join('|')
       ==='DM 08:00-09:00x1|AICTL 09:00-12:00x3|APL 13:00-16:00x3',
    JSON.stringify(blocks.map(b=>[b.sub.name,b.t.start,b.t.end,b.periodCount])));
  // gap separates; different instructor (same subject id cannot differ,
  // so a second subject entry with same name/other instructor) separates
  st.subjects.push({id:'aictl2',semesterId:'sem1',name:'AICTL',instructor:'Other Teacher',archived:false});
  st.timetable.push(slot('s8','pf','09:00','10:00',5),slot('s9','pf','11:00','12:00',5),
    slot('s10','aictl','09:00','10:00',3),slot('s11','aictl2','10:00','11:00',3));
  t('v2.8.10 gap separates blocks', F.timetableBlocksForWeekday(5).length===2);
  t('v2.8.10 different instructor separates blocks', F.timetableBlocksForWeekday(3).length===2);
  // historical separate records preserved; earliest inside block resolves it
  st.lectures=[
    {id:'h1',semesterId:'sem1',subjectId:'aictl',subjectName:'AICTL',instructor:'Instructor C',date:'2026-12-24',time:'09:00',status:'held',absent:[],blank:[],medical:[],present:[],extra:{}},
    {id:'h2',semesterId:'sem1',subjectId:'aictl',subjectName:'AICTL',instructor:'Instructor C',date:'2026-12-24',time:'10:00',status:'held',absent:[],blank:[],medical:[],present:[],extra:{}}];
  const resolved=F.scheduledBlocksFor('aictl','2026-12-24');
  t('v2.8.10 historical 9+10 preserved, block resolves to earliest, no merge/delete',
    resolved.length===1 && st.lectures.length===2
    && JSON.stringify(resolved).includes('h1'),
    JSON.stringify(resolved).slice(0,300));
  t('v2.8.10 lectureRangeMinutes block + legacy 1h default',
    JSON.stringify(F.lectureRangeMinutes('09:00','12:00'))==='{"start":540,"end":720}'
    && JSON.stringify(F.lectureRangeMinutes('09:00',''))==='{"start":540,"end":600}');
})();
t('v2.8.10 back closes student selection (sentinel, no phantom)',
  scripts.includes('studentSelect') && scripts.includes('pushState')
  && scripts.includes('handleAndroidBack')
  && /popstate/.test(scripts));
t('v2.8.12 Students search+header Add, selection shown-scope, no Delete-all-shown',
  scripts.includes('Select all shown') && !html.includes('Delete all shown')
  && html.includes('id="addStudentBtn"') && html.includes('studentSelectDone')
  && !html.includes('data-student-sort') && !html.includes('Lowest %'));
(function(){
  const stats={data:{rows:[
    {status:'P',lecture:{subjectId:'pf',date:'2026-12-01'}},
    {status:'A',lecture:{subjectId:'pf',date:'2026-12-02'}},
    {status:'M',lecture:{subjectId:'pf',date:'2026-12-03'}},
    {status:'P',lecture:{subjectId:'pf',date:'2026-12-04'}},
    {status:'P',lecture:{subjectId:'dm',date:'2026-12-04'}}]}};
  const pts=F.studentTrendPoints(stats,'pf');
  t('v2.8.10 trend cumulative, medical marker no denominator change',
    pts.length===4 && pts[0].pct===1 && pts[1].pct===0.5
    && pts[2].kind==='M' && pts[2].pct===0.5
    && Math.abs(pts[3].pct-2/3)<1e-9, JSON.stringify(pts));
  const rows=[
    {present:2,held:4},{present:3,held:4},{present:4,held:5},
    {present:17,held:20},{present:19,held:20},{present:0,held:0}];
  const hist=F.subjectDistributionHTML(rows);
  t('v2.8.12 distribution bands exact edges + excluded no-lecture',
    hist.includes('&lt;75% 1 student') && hist.includes('75–80% 2 students')
    && hist.includes('80–90% 1 student') && hist.includes('90–100% 1 student')
    && hist.includes('longest bar = 2 students')
    && hist.includes('1 with no lectures yet, excluded'), hist.slice(0,400));
  const bar=F.ssBarHTML(3,4);
  t('v2.8.12 thin subject bar amber at exactly 75, red below, ink safe',
    bar.includes('ss-bar') && bar.includes('is-amber')
    && bar.includes('width:75.0%')
    && F.ssBarHTML(2,4).includes('is-red')
    && !F.ssBarHTML(19,20).includes('is-'), bar.slice(0,300));
})();
t('v2.8.12 graphs inline SVG, no donut/library, semester subtitle only',
  html.includes('ss-dist-grid') && html.includes('stats-trend')
  && !/chart\.js|d3\./i.test(html) && !html.includes('donut-chart')
  && html.includes('semester-subtitle')
  && !html.includes('semester-switcher'));


t('v2.8.10 no standalone Convert back banner on Today',
  !html.includes('convert-back-row')
  && !scripts.includes("label='Convert back: '")
  && scripts.includes('Convert back to held')
  && html.includes('Undo day off')
  && scripts.includes('data-convert-back'));


t('v2.8.10 first-run Getting started offers Restore backup (existing flow)',
  (function(){ var i=scripts.indexOf('function renderToday()');
    var seg=i>=0?scripts.slice(i,i+3000):'';
    return seg.includes('Restore backup')
      && seg.includes('Choose a .cabackup file')
      && html.includes('id="backupFileInput"')
      && scripts.includes('failed its integrity check')
      && scripts.includes('newer version of the app'); })());


t('v2.8.15 today row subject/instructor wrap fully, no ellipsis',
  html.includes('.tr-name,.tr-sub,.hero-title,.hero-sub,.hero-done-title,')
  && html.includes('overflow-wrap:anywhere}')
  && html.includes('.today-row{align-items:flex-start}'));

/* ---- v2.8.12 batch ---- */
t('v2.8.12 semester subtitle-only + archived read-only banner/return',
  html.includes('id="semesterSubtitle"')
  && html.includes('Archived · Read-only')
  && html.includes('Return to current semester')
  && scripts.includes('function renderSemesterBar()')
  && scripts.includes('isReadOnly()'));
t('v2.8.12 Students spaced tap-row stats, hint cut v2.8.22, chevron, no Stats icon/%',
  !html.includes('Tap a student for stats.')
  && html.includes('Search students')
  && !html.includes('student-row-pct')
  && !scripts.includes('>Stats</button>'));
t('v2.8.12 selection redesign Done + Archive|Delete one-line, no duplicate delete-all',
  html.includes('id="studentSelectDone"')
  && html.includes('student-select-bar')
  && html.includes('ssb-delete')
  && html.includes('>Archive</span>')
  && !html.includes('Delete all shown')
  && !html.includes('Delete selected'));
t('v2.8.12 Subjects search + header Add, hint cut v2.8.22 + hold menu',
  html.includes('Search subjects')
  && html.includes('id="addSubjectBtn"')
  && !html.includes('Tap a subject for stats.'));
(function(){
  freshState();
  const sub={id:'aict',semesterId:'sem1',name:'AICT',
    fullName:'Applications of Information and Communication Technologies',
    instructor:'Instructor A',archived:false};
  const mig=F.migrateState(Object.assign(F.defaultState(),{
    semesters:[{id:'sem1',name:'Semester 1',startDate:'2026-09-01',endDate:'',archived:false,createdAt:1}],
    currentSemesterId:'sem1',selectedSemesterId:'sem1',
    subjects:[sub,{id:'pf',semesterId:'sem1',name:'PF',fullName:'',instructor:'Instructor D',archived:false},
      {id:'dm',semesterId:'sem1',name:'DM',fullName:'Discrete Mathematics',instructor:'Instructor D',archived:false}],
    students:[],lectures:[]}));
  const byId={}; mig.subjects.forEach(x=>byId[x.id]=x);
  t('v2.8.15 one subject name migration full-or-short, no short/full pair',
    byId.aict.name==='Applications of Information and Communication Technologies'
    && byId.pf.name==='PF' && byId.dm.name==='Discrete Mathematics'
    && F.subjectNameText(byId.aict)===byId.aict.name
    && !('fullName' in byId.aict && byId.aict.fullName));
})();
t('v2.8.12 one chosen security question + legacy migration + backup exclusion strings',
  scripts.includes('RECOVERY_QUESTIONS')
  && scripts.includes('Write your own')
  && scripts.includes('chooseLegacyRecoveryModal')
  && scripts.includes('pinRecoveryMigrate')
  && !scripts.includes('DEFAULT_RECOVERY_QUESTIONS'));
t('v2.8.12 student stats clean hero/bars/trend/insights, overall dump gone',
  scripts.includes('Attend next ')
  && scripts.includes('Can miss ')
  && scripts.includes('function ssBarHTML')
  && scripts.includes('function statsTrendSVG')
  && !html.includes('Worst students'));
t('v2.8.13 subject Overview-only row-classified Needs attention + Export shortcut',
  html.includes('Needs attention')
  && scripts.includes('Overview')
  && scripts.includes('Export this subject'));
t('v2.8.12 cancelled lecture row-classified, no pill/giant buttons/duplicate header strings',
  scripts.includes('Convert back to held')
  && html.includes('lecture-action-row is-primary')
  && !scripts.includes('class="pill">Cancelled')
  && !scripts.includes('class="pill cancelled'));
(function(){
  const i=scripts.indexOf('var MORE_SEARCH_INDEX=');
  const seg=i>=0?scripts.slice(i,i+12000):'';
  const labels=[...seg.matchAll(/label:'([^']+)'/g)].map(m=>m[1]);
  t('v2.8.12 More settings search index destinations',
    html.includes('id="moreSearch"') && html.includes('Search settings')
    && ['Restore backup','Security question','Roll format','Eligibility threshold',
        'Haptic feedback','Safety snapshots','Clear all data','Share app + backup',
        'Export Excel','Attendance','Subjects'].every(l=>labels.includes(l)),
    labels.join(','));
})();
t('v2.8.12 Delete marking unmark flow strings (confirm/undo/distinguish cancel)',
  scripts.includes('Delete this marking?')
  && scripts.includes('Lecture becomes unmarked.')
  && scripts.includes('Lecture becomes unmarked. Undo available.')
  && scripts.includes('function deleteLectureWithUndo')
  && scripts.includes('Delete marking</button>'));
t('v2.8.13 version stamp + dummy seed stripped',
  html.includes("window.APP_VERSION='3.0.11'")
  && !html.includes('previewSeed')
  && !html.includes("name:'Student '+n"));


/* ---- v2.8.13 global UI/UX audit ---- */
t('v2.8.13 shared scroll restoration + cold/retap resets only',
  scripts.includes('function restoreMainScroll(state)')
  && scripts.includes('restoreMainScroll(ret.main)')
  && scripts.includes('restoreMainScroll(rememberedScroll(destContext))')
  && scripts.includes('restoreMainScroll(popupReturnState)'));
t('v2.8.15 one-name helper + Subjects search/header',
  scripts.includes('function subjectNameText(sub)')
  && !scripts.includes('function subjectShortName')
  && html.includes('placeholder="Search subjects"')
  && !html.includes('Tap a subject for stats.')
  && scripts.includes('subjectNameText(hero.sub)'));
t('v2.8.13 subject Overview only, no Students segment/list/chips',
  scripts.includes('Overview only')
  && scripts.includes('Needs attention')
  && !scripts.includes('or Students (search, Below/Warning filters)')
  && !html.includes('data-subject-segment'));
t('v2.8.13 plain status text, no status pills',
  html.includes('Status words are plain text, never pills/tags/badges')
  && !html.includes('class="pill">Cancelled')
  && !html.includes('class="pill">Finished'));
t('v2.8.13 student recent max3 + empty words not thick dash',
  scripts.includes('var recent=stats.heldRows.slice(0,3);')
  && html.includes('No lectures yet'));
t('v2.8.13 search placeholders short/consistent',
  html.includes('placeholder="Search students"')
  && html.includes('placeholder="Search subjects"')
  && html.includes('placeholder="Search settings"')
  && !html.includes('placeholder="Search by name'));



/* ---- v2.8.14 blocker + preview batch ---- */
t('v2.8.14 native onPause flushes mirror, never captures stale localStorage',
  (()=>{ try {
    const java=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
    const seg=java.slice(java.indexOf('protected void onPause()'),java.indexOf('protected void onDestroy()'));
    return seg.includes('window.__flushMirror') && seg.includes('flushMirror();')
      && !seg.includes("localStorage.getItem('cr-attendance-v1')")
      && seg.includes('!suppressPauseCapture')
      && java.includes('public boolean mirrorStateImmediate(String json)')
      && java.includes('queueMirror(json, true)');
  } catch(e){ return false; } })());
t('v2.8.14 JS flush sends latest mirror payload immediately, clear nulls it',
  scripts.includes('mirrorLastJson') && scripts.includes('mirrorStateImmediate')
  && scripts.includes('var json=mirrorPendingJson;') && scripts.includes('mirrorNow._seq')
  && scripts.includes('if(json) mirrorNow(json,true);')
  && (scripts.match(/mirrorPendingJson=null; mirrorLastJson=null;/g)||[]).length>=2
  && scripts.includes('function validateBackupData(data,meta)')
  && scripts.includes('function isRealDateStr(s)')
  && !scripts.includes('DATE_KEYS'));
t('v2.8.14 transition one opaque page, 6px bars',
  html.includes('@keyframes popupUp{from{transform:none;opacity:1}to{transform:none;opacity:1}}')
  && html.includes('.ss-bar{height:6px}')
  && html.includes('Root cause: the incoming popup page animated opacity .4 -> 1'));
t('v2.8.14 Edit lecture subject read-only, substitute reset, no Delete in edit',
  scripts.includes('subjectOwnerRowHTML(sub,lec.subjectName)')
  && scripts.includes('Instructor for this lecture')
  && scripts.includes('Reset to subject instructor')
  && scripts.includes('never by transferring marks')
  && !scripts.includes('Wrong subject: delete, then mark the correct subject')
  && !scripts.includes('id="elDelete"') && !scripts.includes('id="elSubject"'));
t('v2.8.14 semester subtitle Today only, selection contextual',
  scripts.includes('The subtitle slot: semester on Today only')
  && scripts.includes('function paintHeaderSubtitle()')
  && scripts.includes("currentView==='mark'")
  && scripts.includes('sub.hidden=true;'));
t('v2.8.24 version stamp 2.8.25-beta code66',
  scripts.includes("window.APP_VERSION='3.0.11'"));



/* ---- v2.8.15 batch 10/10 ---- */
t('v2.8.15 confirm sheet compact, toast short, no Marked label/toast narration',
  scripts.includes('Delete this marking?')
  && scripts.includes('Lecture becomes unmarked. Undo available.')
  && scripts.includes('Marking deleted')
  && !scripts.includes('Saved \u00b7 Missed')
  && !html.includes('moreWarningsBadge')
  && html.includes('.nav-badge,.menu-count{display:none!important}'));
t('v2.8.15 Utilities row inside Sharing + search path + parent back labels',
  scripts.includes('More \u203a Utilities')
  && html.includes('Share app + backup')
  && scripts.includes('popup-back-label') || scripts.includes('parentLabel'));
t('v2.8.15 header actions live 44px pointer-events',
  html.includes('min-width:44px;min-height:44px')
  && (html.includes('pointer-events:auto')));
t('v2.8.17 Warnings sort/filter sheet + one summary, clash compact, Past search/static dates',
  html.includes('warnings-sort-btn')
  && scripts.includes('function openWarningsSortSheet(opener)')
  && !html.includes('warnings-segmented')
  && html.includes('Search subject, teacher or topic')
  && !html.includes('Filter / search lectures')
  && html.includes('position:static!important;top:auto!important')
  && html.includes('Slot clash'));
t('v2.8.15 one subject name wraps fully, no Short/Full fields',
  html.includes('One subject name, displayed in full')
  && !scripts.includes('function subjectShortName')
  && !html.includes('Short name'));

/* ---- v2.8.16 global design-system batch7 ---- */
t('v2.8.16 paired sheet actions + sticky cancel bar',
  html.includes('paired actions: side by side, equal, centred, sticky bar')
  && html.includes('.modal .sheet-cancel{position:sticky;'));
t('v2.8.16 Today one-line date, year out of large title',
  html.includes('Thursday, 24 Dec'));
t('v2.8.16 label/value minmax no-overlap construction',
  html.includes('minmax(0,1fr)'));

t('v2.8.17 batch9: insight counts, header one label, hero left, tab-top, backup reasons',
  scripts.includes('insight-risk-count')
  && scripts.includes('Exactly one parent label')
  && html.includes('.ss-hero-pct{flex:none;margin-left:0;text-align:left}')
  && scripts.includes('function clearTabScrollMemory()')
  && scripts.includes('function backupRejectionTitle(code,category)')
  && scripts.includes('Nothing was restored. Choose another backup.'));


/* ---- v2.8.18 Atelligance + UX state contract ---- */
t('v2.8.18 Atelligance calendar/forecast markers, deterministic, no AI claim',
  scripts.includes('function validateAcademicCalendar')
  && scripts.includes('function academicPhase')
  && scripts.includes('function forecastMath')
  && scripts.includes('window.__academicCalendarQA=function')
  && html.includes('Atelligance')
  && html.includes('Knows what your attendance means next. Must-attend/can-miss, deterministic — not AI.')
  && !html.includes('Deterministic maths with inputs shown')
  && html.includes('Skip for now')
  && html.includes('not AI') && !/AI-powered|powered by AI|AI forecast/.test(html));
t('v2.8.18 UX state contract markers: back/dirty/drafts/batch',
  scripts.includes('window.__uxStateQA=function')
  && scripts.includes('function guardModalForm')
  && scripts.includes('function modalFormDirty')
  && html.includes('Keep editing')
  && scripts.includes('formDrafts')
  && scripts.includes('batchSelected'));

/* ---- v2.8.19 F-01 + timetable/invert/sheet-footer ---- */
{
  const java=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  t('F-01 no blanket resolver grants; chosen-only grant; revoke on prune',
    !java.includes('grantReadToResolvers') && !java.includes('queryIntentActivities')
    && (java.match(/grantUriPermission\(/g)||[]).length===1
    && java.includes('chosen.getPackageName()')
    && java.includes('revokeUriPermission(uri,'));
  t('v2.8.24 lectures/invert/sheet-footer markers',
    html.includes('By day') && html.includes('By subject')
    && html.includes('No slots')
    && (html.match(/Invert selection/g)||[]).length>=3
    && html.includes('--sheet-bottom')
    && html.includes('Scheduled possible. '));
}


/* ---- v2.8.20 cabackup + Samsung haptics + Excel shared strings ---- */
{
  const java=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  const provider=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/ShareProvider.java','utf8');
  const manifest=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/AndroidManifest.xml','utf8');
  t('v2.8.20 first-run Restore i guidance source',
    html.includes('restoreGuidanceBtn') && html.includes('data-action="restore-guidance"')
    && html.includes('function openRestoreGuidance')
    && html.includes('Choose a .cabackup file')
    && html.includes('Delete the transfer copy'));
  t('v2.8.21 cabackup-only wrapper/not-encryption copy',
    html.includes('CLASS-ATTENDANCE-BACKUP') && html.includes('parseBackupFileText')
    && !html.includes('legacy-json') && html.includes('not encryption')
    && html.includes("'.cabackup'"));
  t('v2.8.20 native cabackup octet/collision/picker/share-text',
    java.includes('BACKUP_MIME = "application/octet-stream"')
    && java.includes('uniqueBackupFilename') && java.includes('"-" + i + ext')
    && java.includes('shareAppWithTextAsync') && java.includes('Intent.EXTRA_TEXT')
    && java.includes('intent.setType("*/*")') && !java.includes('EXTRA_MIME_TYPES')
    && !java.includes('"application/json"')
    && provider.includes('endsWith(".cabackup")')
    && provider.includes('application/octet-stream'));
  t('v2.8.20 Samsung haptics distinct/diagnostics/no VIBRATE',
    java.includes('HapticFeedbackConstants.VIRTUAL_KEY')
    && java.includes('HapticFeedbackConstants.KEYBOARD_TAP')
    && java.includes('HapticFeedbackConstants.CONTEXT_CLICK')
    && java.includes('public String hapticStatus()')
    && !java.includes('first = HapticFeedbackConstants.CLOCK_TICK')
    && !manifest.includes('android.permission.VIBRATE'));
  t('v2.8.20 Excel shared-strings generator markers',
    html.includes('xl/sharedStrings.xml') && html.includes('uniqueCount')
    && html.includes('activeTab="0"') && html.includes('tabSelected="1"'));
}


/* ---- v2.8.21 Save/Share backup + Backup page ---- */
{
  const java=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  const visible=html.split('<script>')[0].replace(/<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ');
  t('v2.8.21 Backup grouped rows + global 50px one-line buttons',
    html.includes('backup-group') && html.includes('backup-actions')
    && html.includes('height:50px;min-height:50px;max-height:50px')
    && html.includes('white-space:nowrap;overflow:hidden;text-overflow:ellipsis')
    && (html.match(/Share backup/g)||[]).length>=2
    && html.includes('id="shareBackupBtn"') && html.includes('id="shareBackupRowBtn"'));
  t('v2.8.21 no visible json backup copy',
    !/\.json|legacy json/i.test(visible) && !html.includes('legacy-json'));
  t('v2.8.21 native direct Save bridge + verified detail callback',
    java.includes('public boolean saveBackupToFolderAsync(')
    && java.includes('writeBackupToDestination(')
    && java.includes('verifyWrittenBackupDetail(')
    && java.includes('notifyBackupConfirmedDetail(result.filename,')
    && java.includes('acceptableBackupName(')
    && java.includes('uniqueBackupFilename')
    && html.includes("callBridge('saveBackupToFolderAsync',filename,text,")
    && html.includes('Choose folder') && html.includes('Save to Downloads'));
  t('v2.8.21 native Share backup EXTRA_TEXT/F-01, share confirms nothing',
    java.includes('public boolean shareBackupAsync(')
    && java.includes('shareBackupAsyncInternal(')
    && java.includes('window.__shareBackupResult')
    && java.includes('send.putExtra(Intent.EXTRA_TEXT, shareText)')
    && !java.includes('share-target') && !java.includes('confirmBackup')
    && (java.match(/grantUriPermission\(/g)||[]).length===1
    && html.includes("callBridge('shareBackupAsync',text,filename,"));
  t('v2.8.21 download handler never share-popups a backup',
    java.includes('A backup is NEVER share-popuped from the')
    && java.includes('writeBackupToDestination(\n                                bytes, safeName, "folder")')
    && !java.includes('"auto")')
    && java.includes('return lower.contains("backup") && lower.endsWith(BACKUP_EXT);'));
}

console.log('\n=== ' + pass + ' passed, ' + fail + ' failed ===');
if (failures.length) { 


console.log('FAILURES:\n- ' + failures.join('\n- ')); }
process.exit(fail ? 1 : 0);

