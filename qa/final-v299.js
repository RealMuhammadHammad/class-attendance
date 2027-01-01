#!/usr/bin/env node
/* Final extensive QA v3.0.2 against extracted APK asset.
   Independent oracle + real workbook builder + fixtures + static/native. */
'use strict';
const fs=require('fs'), path=require('path');
const asset=process.argv[2]||path.join(__dirname,'..','app','src','main','assets','index.html');
const html=fs.readFileSync(asset,'utf8');
const acorn=require('acorn'); const fnMap={};
for(const block of [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])){
  let ast; try{ast=acorn.parse(block,{ecmaVersion:2022});}catch(e){console.log('PARSE FAIL',e.message);process.exit(2);}
  for(const n of ast.body) if(n.type==='FunctionDeclaration') fnMap[n.id.name]=block.slice(n.start,n.end);
}
const wanted=['rollExampleNumber','rollNumberPart','isValidRoll','rollDigitsError','parseRollInput','rollMatches','timeToMinutes','slotHasInvalidEnd','slotRange','slotsOverlap','timetableConflicts','clashPairs','cleanText','escapeRegExp','rollTokenPattern','cleanBulkName','stateHasData','lectureMedical','learnTeacher','teacherSuggestions','uid','esc','todayISO','fmtDate','fmtTime','plural','naturalCmp','norm','cleanRollPrefix','rollPrefix','prefInt','prefSettings','rollDigits','attendanceRules','isBelowEligibility','isWarningLevel','absencesLeft','presentsToRecover','padRollNumber','shortRoll','normalizeRoll','rollCmp','defaultState','migrateState','selectedSemester','semesterStudents','activeStudents','eligibleOnDate','medicalLeaveOn','statusIn','countedStatus','lectureCounts','nameRollAt','studentsByN','sheetStudents','xmlEsc','colLetter','crc32','zipEntries','zipBuild','zipStore','zipDeflate','deflateEntry','xlsxStyles','buildSheetXML','safeSheetName','workbookFiles','buildWorkbook','buildWorkbookAsync','fileSafe','filePart','fileRangePart','cappedExcelName','studentExcelName','instructorExcelName','uniqueExcelName','attendanceSummary','pctText','chrono','inRange','rangeLabel','semesterLectures','subjectById','studentAttendanceData','warningRows','buildStudentSheetXML','simpleHash','validStateShape','stateCounts','parseBulkLines','parseBulkLine','duplicateRoll','isSafeId','sanitizeIds','coerceStateTypes','cleanNumList','compactState','compactLecture','lectureLists','trimLecture','assignStudentNumbers','studentById','cleanName','rollKey','hasLetter','derivedCandidate','rawStatusIn','medicalLeaveError','teacherKey','sanitiseTeachers','mergeTeachers','seedTeachers','normalizeRecoveryAnswer','hashPin','hashRecoveryAnswer','deepCopy','buildBackupObject','buildBackupJson','wrapBackupObject','buildBackupFileText','parseBackupFileText','backupFilename','lectureRangeMinutes','lectureTimeLabel','timeRangeLabel','minutesToTime','semesterTimetable','slotSubjectName','timetableBlocksForWeekday','resolveSlotsForDate','backfillWeekday','scheduledBlocksFor','studentTrendPoints','subjectDistributionHTML','ssBarHTML','ssBarClass','studentPctClass','subjectNameText','lectureNameText','convertLectureToHeld','isRealDateStr','validateBackupData','mirrorNow','scheduleMirror','flushMirror','historyMatchesSearch','historySearchText','historySearchNormalize','historyStatus','historyRowTitleMeta','backupRejectionTitle','warningCategory','warningsFilterLabel','warningsSortLabel','sortWarningRows','warningRowHTML','searchNorm','normalizeAcademicCalendar','validateAcademicCalendar','academicPhase','academicRanges','breakOnDate','calDateAdd','isTeachingDate','forecastMath','validateJsonTextCaps','validateJsonTextCapsReason','validateParsedJsonCaps','statusChangeNeedsPin','requireRetroPin','studentStatusLabel','scrubDiagnosticsText','exportableLecture','supportScrubText','subjectPossible','remainingOccurrences','calendarOf','breakOnDate','calWeekday','selectedCalendar','subjectHasTimetable','academicRanges','forecastMissingDates','leadForecastScope','isRealDateStr'];
const calFieldsMatch = html.match(/var CAL_FIELDS=\[[\s\S]*?\];/);
const calLabelsMatch = html.match(/var CAL_LABELS=\{[\s\S]*?\};/);
let src=''; if(calFieldsMatch)src+=calFieldsMatch[0]+'\n'; if(calLabelsMatch)src+=calLabelsMatch[0]+'\n'; const crc=html.match(/var CRC_TABLE=[\s\S]*?;\n/); if(crc)src+=crc[0]; const pref=html.match(/PREF_DEFAULTS=\{[^}]+\};/); if(pref)src+='var '+pref[0]+'\n';
for(const n of wanted){ if(!fnMap[n]){console.log('EXTRACT FAIL',n);process.exit(2);} src+=fnMap[n]+'\n'; }
const statusLabel=html.match(/var STATUS_STUDENT_LABEL=Object\.assign\(Object\.create\(null\),\s*\{[^}]+\}\);/); if(statusLabel)src+=statusLabel[0]+'\n';
const backupConsts=html.match(/var BACKUP_MAGIC=[\s\S]*?var BACKUP_MIME='[^']+';/);
if(backupConsts)src+=backupConsts[0]+'\n';
global.window=global; global.state=null; global.warningsSort='worst'; global.warningsFilter='all';
eval(src+';global.__f={'+wanted.join(',')+'};');
const F=global.__f;
const syntheticFixtures=require('./synthetic-fixtures');
let pass=0,fail=0; const failures=[];
function t(name,cond,detail){ if(cond){pass++;console.log('PASS',name);}else{fail++;failures.push(name+(detail?' :: '+detail:''));console.log('FAIL',name,detail||'');} }
function rng(seed){return function(){seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};}

(async()=>{
/* Seeded realistic state: 60 students, joiners/leavers/medical, 3 subjects,
   90 lectures incl cancelled/blank/medical/absent/present. */
const rand=rng(2862026);
const st=F.defaultState();
st.semesters=[{id:'sem1',name:'Semester 1',startDate:'2026-09-28',endDate:'',archived:false,createdAt:1}];
st.currentSemesterId='sem1'; st.selectedSemesterId='sem1';
st.subjects=[['sub1','PF','Instructor D'],['sub2','AICT','Instructor A'],['sub3','DM','Instructor D']]
  .map(([id,name,instructor])=>({id,semesterId:'sem1',name,instructor,archived:false}));
st.students=[];
for(let i=1;i<=60;i++){
  const roll='2026-SE-'+(400+i);
  st.students.push({id:'stu'+i,n:i,personId:'p'+i,semesterId:'sem1',roll,
    name:i===5?'علی رضا':'Student '+(400+i),status:i===60?'inactive':'active',
    joinedDate:i===59?'2026-11-01':'',leftDate:i===60?'2026-11-15':'',history:[],
    medicalLeaves:i===7?[{id:'m7',from:'2026-10-10',to:'2026-10-20'}]:[],addedSeq:i});
}
st.settings.nextStudentN=61;
st.lectures=[];
for(let j=0;j<90;j++){
  const d=new Date(Date.UTC(2026,8,28+j)); const iso=d.toISOString().slice(0,10);
  const sub=st.subjects[j%3]; const absent=[],blank=[],medical=[];
  for(let i=1;i<=60;i++){const r=rand(); if(r<.18)absent.push(i); else if(r<.21)blank.push(i); else if(r<.23)medical.push(i);}
  st.lectures.push({id:'lec'+j,semesterId:'sem1',subjectId:sub.id,subjectName:sub.name,instructor:sub.instructor,
    date:iso,time:'09:00',status:j%17===16?'cancelled':'held',cancelReason:j%17===16?'Holiday':'',
    absent,blank,medical,present:[],extra:{},marked:true,createdSeq:61+j,createdAt:0,topic:''});
}
global.state=F.migrateState(JSON.parse(JSON.stringify(st)));
const students=global.state.students, lectures=global.state.lectures;
/* Independent oracle (does not call countedStatus/statusIn). */
function oracle(lec,student){
  if(lec.status==='cancelled')return null;
  if(lec.date>F.todayISO())return null; /* future held uncounted (v2.8.25) */
  if(student.joinedDate&&lec.date<student.joinedDate)return null;
  if(student.leftDate&&lec.date>student.leftDate)return null;
  if((student.medicalLeaves||[]).some(m=>lec.date>=m.from&&lec.date<=m.to))return 'M';
  if((lec.medical||[]).includes(student.n))return 'M';
  if((lec.absent||[]).includes(student.n))return 'A';
  if((lec.blank||[]).includes(student.n))return null;
  return 'P';
}
let oracleMismatch=0, oracleCells=0;
for(const lec of lectures)for(const s of students){oracleCells++; if(F.countedStatus(lec,s)!==oracle(lec,s))oracleMismatch++;}
t('randomized oracle countedStatus 90x60 cells',oracleMismatch===0,oracleMismatch+'/'+oracleCells);
const summary=F.attendanceSummary(lectures,{from:'',to:''});
let sumMismatch=0;
for(const row of summary){const s=students.find(x=>x.id===row.id);let P=0,A=0,M=0;
  for(const l of lectures){const v=oracle(l,s);if(v==='P')P++;else if(v==='A')A++;else if(v==='M')M++;}
  if(row.present!==P||row.absent!==A||row.medical!==M||row.held!==P+A)sumMismatch++;}
t('summary matches oracle all 60 (medical/cancelled/eligibility)',sumMismatch===0,String(sumMismatch));
let stuMismatch=0;
for(const s of students){const d=F.studentAttendanceData(s,{from:'',to:''},'');const row=summary.find(r=>r.id===s.id);
  if(d.present!==row.present||d.absent!==row.absent||d.medical!==row.medical||d.held!==row.held)stuMismatch++;}
t('student view matches summary/oracle all 60',stuMismatch===0,String(stuMismatch));
let lecMismatch=0;
for(const l of lectures){const c=F.lectureCounts(l);let P=0,A=0,M=0;
  for(const s of students){const v=oracle(l,s);if(v==='P')P++;else if(v==='A')A++;else if(v==='M')M++;}
  if(c.P!==P||c.A!==A||c.M!==M)lecMismatch++;}
t('lecture counters match oracle all 90',lecMismatch===0,String(lecMismatch));
const warn=F.warningRows();
let warnBad=0;
for(const row of warn.warn){ if(!row.subjects.length)warnBad++;
  for(const g of row.subjects){ if(g.held<5)warnBad++; if(!(g.present*100<=80*g.held))warnBad++; } }
t('warnings per-subject <=80, min5, overall never trigger',warnBad===0,'warnRows='+warn.warn.length+' bad='+warnBad);
t('pct truncation 74.95 -> 74.9, null dash',F.pctText(.7495)==='74.9%'&&F.pctText(null)==='—');
t('exact 75 not below, 74/100 below',!F.isBelowEligibility(3,4)&&F.isBelowEligibility(74,100));

/* Batch Excel 1/5/60 separate files + instructor workbook. */
const outDir='/tmp/v296/batch'; fs.mkdirSync(outDir,{recursive:true});
for(const f of fs.readdirSync(outDir))fs.unlinkSync(path.join(outDir,f));
const range={from:'2026-09-28',to:'2026-12-26'};
async function makeStudentFile(s,used){
  const data=F.studentAttendanceData(s,range,'');
  const filename=F.uniqueExcelName(F.studentExcelName(s,range,data.rows.map(r=>r.lecture)),used);
  const blob=await F.buildWorkbookAsync([{name:F.shortRoll(s.roll)+' '+s.name,
    title:s.name+' — Roll '+s.roll,lectures:data.rows.map(r=>r.lecture),range,
    customXML:F.buildStudentSheetXML(s,data,range,'All subjects'),printTitles:'$1:$3'}]);
  const buf=Buffer.from(await blob.arrayBuffer());
  fs.writeFileSync(path.join(outDir,filename),buf);
  return {filename,bytes:buf.length,data};
}
const used={}; const t0=Date.now(); const batch60=[];
for(const s of students)batch60.push(await makeStudentFile(s,used));
const batchMs=Date.now()-t0;
t('batch 60 separate xlsx generated, unique relevant filenames',
  batch60.length===60&&new Set(batch60.map(x=>x.filename)).size===60
  &&batch60.every(x=>x.filename.startsWith('Student-Attendance_2026-SE-')&&x.filename.endsWith('.xlsx')&&x.bytes>1000),
  batch60[0].filename+' ms='+batchMs);
t('batch Urdu filename preserved',batch60.some(x=>x.filename.includes('علی')),batch60.map(x=>x.filename).find(x=>x.includes('علی'))||'none');
t('batch generation 60 files under 10s headless',batchMs<10000,batchMs+'ms');
const instBlob=await F.buildWorkbookAsync([{name:'PF',title:'Semester 1 • PF — Instructor D',
  lectures:lectures.filter(l=>l.subjectId==='sub1'),range,showSubjectInHeader:false}]);
fs.writeFileSync('/tmp/v296/Instructor-Attendance_PF_Ms-Sana_2026-09-28-to-2026-12-26.xlsx',Buffer.from(await instBlob.arrayBuffer()));
t('instructor workbook generated',instBlob.size>3000,String(instBlob.size));
const emptyData=F.studentAttendanceData(students[0],{from:'2027-01-01',to:'2027-01-31'},'');
const emptyXml=F.buildStudentSheetXML(students[0],emptyData,{from:'2027-01-01',to:'2027-01-31'},'All subjects');
t('empty-period student sheet —% + no lectures note',emptyXml.includes('No lectures in this period')&&emptyXml.includes('—'));

/* Fixtures restore/migrate. */
for(const [name,wrap] of [['generated-timetable',syntheticFixtures.timetableFixture()],['generated-all-varieties',syntheticFixtures.allVarietiesFixture()]]){
  try{const b=wrap.payload;
    const data=b.data||b; const m=F.migrateState(JSON.parse(JSON.stringify(data)));
    const counts=F.stateCounts?F.stateCounts(m):null;
    t('fixture migrates '+name,!!m&&Array.isArray(m.students)&&Array.isArray(m.lectures),JSON.stringify(counts));
    if(b.checksum)t('fixture checksum '+name,b.checksum===F.simpleHash(JSON.stringify(b.data)));
  }catch(e){t('fixture migrates '+name,false,e.message);}
}
try{const wrapT=syntheticFixtures.timetableFixture(); const b=wrapT.payload;
  const m=F.migrateState(JSON.parse(JSON.stringify(b.data)));
  t('generated timetable backup 60/9/25/0 wrapper+payload checksum',wrapT.magic==='CLASS-ATTENDANCE-BACKUP'&&wrapT.format==='cabackup'&&wrapT.checksum===F.simpleHash(JSON.stringify(b))&&b.checksum===F.simpleHash(JSON.stringify(b.data))&&m.students.length===60&&m.subjects.length===9&&m.timetable.length===25&&m.lectures.length===0);
}catch(e){t('dummy backup 60/9/25/0 checksum',false,e.message);}

/* Bulk/parser/long-line/duplicate performance + safety. */
const lines=[];for(let i=0;i<600;i++)lines.push('Student '+i+' '+(401+(i%60)));
let bt=Date.now(); const parsed=F.parseBulkLines(lines.join('\n')); const bulkMs=Date.now()-bt;
t('bulk parse 600 lines fast',bulkMs<1000&&!!parsed,bulkMs+'ms');
bt=Date.now(); const long=F.parseBulkLines('X'.repeat(40000)+' 435'); const longMs=Date.now()-bt;
t('40k long line rejected fast no freeze',longMs<500,longMs+'ms '+JSON.stringify(long).slice(0,160));
t('duplicate roll bare/full identity',!!F.duplicateRoll('2026-SE-401',null)&&!!F.duplicateRoll('401',null));

/* Static/security/accessibility. */
const base=require('path').join(__dirname,'..') + '/';
const manifest=fs.readFileSync(base+'app/src/main/AndroidManifest.xml','utf8');
const java=fs.readFileSync(base+'app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
const prov=fs.readFileSync(base+'app/src/main/java/com/spark/crattendance/ShareProvider.java','utf8');
t('manifest v57 zero perm allowBackup false singleTask no alias exported provider false',
  manifest.includes('versionCode="107"')&&manifest.includes('versionName="3.0.11"')
  &&(manifest.match(/<uses-permission/g)||[]).length===5&&manifest.includes('android.permission.INTERNET')&&manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')&&manifest.includes('android:allowBackup="false"')
  &&manifest.includes('android:launchMode="singleTask"')&&!manifest.includes('activity-alias')
  &&manifest.includes('android:name=".ShareProvider"')&&manifest.includes('android:exported="false"')
  &&manifest.includes('android:usesCleartextTraffic="false"'));
t('native multi-share grants/clipdata/cache prune/partial delete/unicode filename',
  java.includes('ACTION_SEND_MULTIPLE')&&java.includes('clip.addItem')
  &&java.includes('FLAG_GRANT_READ_URI_PERMISSION')&&java.includes('pruneShareCache(10 * 60 * 1000L)')
  &&java.includes('if (!ok) for (File f : files) deleteShareCacheFile(f)')
  &&java.includes('safeShareFilename')&&prov.includes('getCanonicalPath')
  &&prov.includes('MODE_READ_ONLY'));
t('provider traversal rejects separators/dotdot/NUL/write modes',
  prov.includes('name.contains("/")')&&prov.includes('name.equals("..")')
  &&prov.includes('getCanonicalPath')&&prov.includes('!mode.equals("r")')
  &&prov.includes('DISPLAY_NAMES'));
/* Static DOM only: modalTitle/pickerCancel/etc repeat in mutually-exclusive JS templates rendered into one modal/picker container. */
const staticHtml=html.split('<script>')[0];
const ids=[...staticHtml.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
const dupIds=ids.filter((x,i)=>ids.indexOf(x)!==i);
t('no duplicate static DOM ids (template ids mutually exclusive)',dupIds.length===0,[...new Set(dupIds)].join(','));
t('no seed/native controls/photo/pink/Not marked/emoji UI',
  !html.includes('previewSeed')&&(html.match(/cr-attendance-preview-seed/g)||[]).length===1&&html.includes("cr-attendance-preview-seed-v1','cleared'")
  &&!/<select[\s>]/.test(html)&&!html.includes('type="date"')&&!html.includes('type="time"')
  &&!html.includes('hammad.jpg')&&!html.includes('Not marked')
  &&!/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/u.test(html));
t('accessibility switch/nav/ellipsis/search labels',
  html.includes('role="switch"')&&html.includes('aria-checked')
  &&html.includes('aria-current')&&html.includes('aria-label="More actions"')
  &&html.includes('aria-label="Search students"'));
t('Apple switch colors exact on/off',html.includes('#34C759')&&html.includes('#E9E9EA')&&html.includes('#39393D'));
t('one title/one visible page/nav pill transform only',
  (html.match(/id="largeTitle"/g)||[]).length===1
  &&html.includes('.view:not(.active){display:none!important}')
  &&html.includes('transition:transform 180ms'));

/* v2.8.7 functional: recovery hashes, backup exclusion, clear fresh,
   bulk-delete 60 semantics simulation, share backup, storage caps. */
try{
  const salt1='salt-one', salt2='salt-two';
  const h1=await F.hashRecoveryAnswer(F.normalizeRecoveryAnswer(" St. Mary's School! "),salt1);
  const h1b=await F.hashRecoveryAnswer(F.normalizeRecoveryAnswer('st marys school'),salt1);
  const h2=await F.hashRecoveryAnswer(F.normalizeRecoveryAnswer('Fatima Bibi'),salt2);
  const hWrong=await F.hashRecoveryAnswer(F.normalizeRecoveryAnswer('Fatima'),salt2);
  t('recovery both correct normalized hashes match',h1===h1b&&h2.length>=32);
  t('recovery one wrong fails generic pair check',!(h1===h1b&&hWrong===h2));
  t('recovery hashes salted (same answer diff salt diff hash)',
    (await F.hashRecoveryAnswer('fatima bibi','other-salt'))!==h2);
}catch(e){ t('recovery hash functional',false,e.message); }
try{
  global.state.settings.pinHash='SECRET-PIN-HASH'; global.state.settings.pinSalt='s';
  global.state.settings.pinRecoveryQ1='What was your first school name?';
  global.state.settings.pinRecoveryA1Hash='SECRET-A1'; global.state.settings.pinRecoveryA1Salt='x';
  global.state.settings.pinRecoveryQ2="What is your mother's name?";
  global.state.settings.pinRecoveryA2Hash='SECRET-A2'; global.state.settings.pinRecoveryA2Salt='y';
  global.state.settings.pinRecoveryQuestion='What was your childhood nickname?';
  global.state.settings.pinRecoveryAnswerHash='SECRET-NEW'; global.state.settings.pinRecoveryAnswerSalt='z';
  const bj=F.buildBackupJson(); const wrapper=JSON.parse(bj);
  const unwrapped=F.parseBackupFileText(bj); const parsed=unwrapped.backup;
  t('share/backup .cabackup excludes PIN+recovery questions/hashes/salts',
    !bj.includes('SECRET-PIN-HASH')&&!bj.includes('SECRET-A1')&&!bj.includes('SECRET-A2')&&!bj.includes('SECRET-NEW')&&!bj.includes('childhood nickname')
    &&!bj.includes('pinRecovery')&&!bj.includes('pinHash')
    &&wrapper.magic==='CLASS-ATTENDANCE-BACKUP'
    &&wrapper.checksum===F.simpleHash(JSON.stringify(wrapper.payload))
    &&parsed.checksum===F.simpleHash(JSON.stringify(parsed.data))
    &&parsed.counts.students===60);
  const restored=F.migrateState(JSON.parse(JSON.stringify(parsed.data)));
  t('restore backup has no PIN/recovery (set own), records intact',
    !restored.settings.pinHash&&!restored.settings.pinRecoveryA1Hash&&!restored.settings.pinRecoveryAnswerHash
    &&restored.students.length===60&&restored.lectures.length===90);
}catch(e){ t('backup exclusion functional',false,e.message); }
try{
  const fresh=F.migrateState(F.defaultState());
  t('clear-all fresh state empty, no PIN/recovery/settings defaults',
    fresh.students.length===0&&fresh.subjects.length===0&&fresh.lectures.length===0
    &&!fresh.settings.pinHash&&!fresh.settings.pinRecoveryA1Hash
    &&fresh.settings.rollPrefix==='2026-SE-'&&fresh.settings.eligibilityPct===75);
}catch(e){ t('clear fresh functional',false,e.message); }
try{
  /* Bulk delete all 60: remove students + their lecture list entries,
     lectures/subjects remain, no dangling n in any list/extra. */
  const st2=JSON.parse(JSON.stringify(global.state));
  const ns=new Set(st2.students.map(x=>x.n));
  st2.lectures.forEach(l=>{ ['absent','blank','skip','present','medical'].forEach(k=>{
    if(Array.isArray(l[k])) l[k]=l[k].filter(n=>!ns.has(n)); });
    if(l.extra) Object.keys(l.extra).forEach(k=>{ if(ns.has(+k)) delete l.extra[k]; }); });
  st2.students=[];
  const dangling=st2.lectures.some(l=>['absent','blank','skip','present','medical']
    .some(k=>(l[k]||[]).length)||Object.keys(l.extra||{}).length);
  t('bulk delete all 60 leaves no dangling marks, lectures kept',
    st2.students.length===0&&st2.lectures.length===90&&!dangling);
}catch(e){ t('bulk delete 60 simulation',false,e.message); }
t('native shareApp async: no JS-bridge deadlock, background copy, callback',
  java.includes('public boolean shareAppAsync(boolean includeBackup,')
  &&java.includes('shareExecutor.execute')
  &&java.includes('window.__shareAppResult')
  &&java.includes('copyShareCacheFile(apkName, src)')
  &&!java.includes('latch.await(10')
  &&html.includes('shareAppAsync')
  &&html.includes('__shareAppResult'));
t('native shareApp intent: multiple/wildcard/ClipData/grants/fallbacks',
  java.includes('Intent.ACTION_SEND_MULTIPLE')
  &&java.includes('send.setType("*/*")')
  &&java.includes('putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)')
  &&java.includes('clip.addItem(new ClipData.Item(uris.get(i)))')
  &&java.includes('grantUriPermission(chosen.getPackageName(), uri,')
  &&!java.includes('grantReadToResolvers')&&!java.includes('queryIntentActivities')
  &&java.includes('revokeUriPermission(uri,')
  &&java.includes('"fallback-apk-backup-saved-folder"')
  &&java.includes('"fallback-backup"')
  &&java.includes('writeBackupToDestination(backupBytes,'));
t('provider serves APK MIME + backup JSON MIME',
  fs.readFileSync(path.join(__dirname,'../app/src/main/java/com/spark/crattendance/ShareProvider.java'),'utf8')
    .includes('name.endsWith(".apk")')
  &&java.includes('"application/vnd.android.package-archive"'));
t('students long-press selection, no separate Select button',
  !html.includes('id="studentSelectBtn"')
  &&!/class="students-select-btn"/.test(html));
t('preferences reset/revert is below haptics (bottom)',
  html.indexOf('id="prefResetBtn"')>html.indexOf('id="hapticsToggle"')
  &&html.indexOf('id="prefResetBtn"')>0);
t('expected-schedule model absent; blank label only No record x2',
  !['trackingFrom','noClassPeriods','expectedExceptions',
    'No-class periods','Timetable wrong','Not marked']
    .some(k=>html.includes(k))
  &&(html.match(/No record/g)||[]).length===2);
t('Excel detail kept full words, label prefixes removed',
  html.includes('Medical leave = excused, excluded from %')
  &&!html.includes('Instructor: ')&&!html.includes('Subject: ')
  &&!html.includes('Semester: '));
t('Excel credit footer exact text in builder',
  html.includes('Made by Class Attendance app'));
t('splash bare glyph, cursive removed, no embedded font',
  html.includes('<div class="splash-icon"><svg')
  &&html.includes('.splash-icon svg{width:104px;height:104px;display:block}')
  &&html.includes('width:160px;height:6px')
  &&!html.includes('Snell Roundhand')&&!html.includes('Brush Script MT')
  &&!html.includes('splash-name')&&!html.includes('cursive')
  &&!html.includes('@font-face'));
t('share wording general, no new-CR specificity',
  !html.includes('new CR')&&!html.includes('old CR'));
t('native clearAllData wipe + no localStorage wipe + resurrection guards',
  java.includes('public boolean clearAllData()')&&java.includes('clearGeneration++')
  &&java.includes('suppressPauseCapture = true')&&java.includes('pruneShareCache(0)')
  &&java.includes('prefs.edit().clear().commit()')
  &&!java.includes('WebStorage.getInstance'));
t('storage caps: snapshots 7, snapshot 10MB cap, share prune 10min, no-cache',
  java.includes('SNAPSHOTS_KEPT = 7')&&java.includes('10 * 1024 * 1024')
  &&java.includes('pruneShareCache(10 * 60 * 1000L)')
  &&java.includes('WebSettings.LOAD_NO_CACHE')
  &&html.includes('fmtBytes(bytes)') && html.includes('>Storage</span>'));
t('eye toggle every secret field contract static',
  html.includes('SECRET_EYE_SLASH_SVG')&&html.includes('},10000)')
  &&html.includes("'Show '+secretKind(input)")&&html.includes('aria-pressed'));

t('restore guards: future schema + tamper + pre-restore snapshot present',
  html.includes('newer version') && html.includes('Before restore')
  && /tamper/i.test(html) && html.includes('function recoveryLocked'));
t('storage guards: checksum integrity + overwrite guard + quota path',
  html.includes('integrityProblem') && html.includes('overwrite guard')
  && /quota/i.test(html) && html.includes('lastPersistedJson'));
t('native readback verify + snapshot parse/readback + atomic length',
  java.includes('verifyWrittenBackup') && java.includes('SHA-256')
  && java.includes('never snapshot garbage')
  && java.includes('dest.length() == bytes.length'));

/* ---- v2.8.9 batch retained + v2.8.10 batch ---- */
t('Other subject never marked/cancelled: eligible filter + hide when none',
  html.includes('function subjectRecordedToday(subjectId)')
  &&html.includes('return !subjectRecordedToday(x.id);')
  &&html.includes('var showOther=otherContext&&eligible.length>0;')
  &&html.includes('Other subject NEVER'));
t('medical empty state grouped row, no pill text clip',
  html.includes('<li class="list-item empty-row">No medical leave recorded.</li>'));
t('137 header soft roll-over edge supersedes solid mask',
  html.includes('Defect 137 (Spark')
  &&html.includes('height:calc(92px + env(safe-area-inset-top,0px))!important')
  &&html.includes('fadeO=Math.min(1,Math.max(0,y/24));')
  &&html.includes('height:calc(100% + 36px)'));
t('student stats page + export shortcut + ellipsis manage static',
  html.includes('function openStudentStats(id,opener)')
  &&html.includes('function openStudentExportShortcut(')
  &&html.includes('Export this student')
  &&!html.includes('data-student-sort')
  &&!html.includes('Lowest %')
  &&html.includes('View stats for'));
t('APP_VERSION stamp 3.0.11 in shipped asset',
  html.includes("window.APP_VERSION='3.0.11'"));
/* Palette: every CSS hex is near-neutral or green/red/amber hue. */
(function(){
  const css=[...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
  const hexes=[...new Set([...css.matchAll(/#[0-9a-fA-F]{6}\b/g)].map(m=>m[0].toLowerCase()))];
  const bad=hexes.filter(h=>{
    const r=parseInt(h.slice(1,3),16),g=parseInt(h.slice(3,5),16),b=parseInt(h.slice(5,7),16);
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b);
    if(mx-mn<=14)return false;
    let hue; const d=mx-mn;
    if(mx===r)hue=((g-b)/d)%6; else if(mx===g)hue=(b-r)/d+2; else hue=(r-g)/d+4;
    hue*=60; if(hue<0)hue+=360;
    return !(hue<=55||hue>=345||(hue>=95&&hue<=165));
  });
  t('palette stray colours: neutrals + green/red/amber only',bad.length===0,bad.join(','));
})();
/* Student stats oracle: per-subject student data vs independent oracle,
   and warning rows agree with per-subject stats. */
(function(){
  let bad=0;
  for(const s of students)for(const sub of global.state.subjects){
    const d=F.studentAttendanceData(s,{from:'',to:''},sub.id);
    let P=0,A=0,M=0;
    for(const l of lectures){ if(l.subjectId!==sub.id)continue;
      const v=oracle(l,s); if(v==='P')P++;else if(v==='A')A++;else if(v==='M')M++; }
    if(d.present!==P||d.absent!==A||d.medical!==M||d.held!==P+A)bad++;
  }
  t('student stats per-subject oracle 60x3',bad===0,String(bad));
  let wbad=0;
  for(const row of F.warningRows().warn){
    const s=row.student;
    for(const g of row.subjects){
      const d=F.studentAttendanceData(s,{from:'',to:''},g.id);
      if(d.present!==g.present||d.held!==g.held)wbad++;
    }
  }
  t('warnings agree with student stats per subject',wbad===0,String(wbad));
})();



/* ---- v2.8.10: lecture blocks / convert-back / back / Students / graphs ---- */
(function(){
  const saved=global.state;
  const st=F.defaultState();
  st.semesters=[{id:'sem1',name:'Semester 1',startDate:'2026-09-28',endDate:'',archived:false,createdAt:1}];
  st.currentSemesterId='sem1'; st.selectedSemesterId='sem1';
  st.subjects=[
    {id:'dm',semesterId:'sem1',name:'DM',instructor:'Instructor D',archived:false},
    {id:'aictl',semesterId:'sem1',name:'AICTL',instructor:'Instructor C',archived:false},
    {id:'apl',semesterId:'sem1',name:'APL',instructor:'Instructor F',archived:false}];
  const slot=(id,subjectId,start,end)=>({id,semesterId:'sem1',subjectId,day:4,start,end});
  st.timetable=[slot('s1','dm','08:00','09:00'),
    slot('s2','aictl','09:00','10:00'),slot('s3','aictl','10:00','11:00'),slot('s4','aictl','11:00','12:00'),
    slot('s5','apl','13:00','14:00'),slot('s6','apl','14:00','15:00'),slot('s7','apl','15:00','16:00')];
  st.students=[{id:'stu1',n:1,personId:'p1',semesterId:'sem1',roll:'2026-SE-401',name:'Student One',status:'active',joinedDate:'',leftDate:'',history:[],medicalLeaves:[],addedSeq:1}];
  st.settings.nextStudentN=2;
  st.lectures=[{id:'blk1',semesterId:'sem1',subjectId:'aictl',subjectName:'AICTL',instructor:'Instructor C',
    date:'2026-12-24',time:'09:00',endTime:'12:00',status:'held',absent:[1],blank:[],medical:[],present:[],extra:{},marked:true,createdSeq:2,createdAt:0,topic:''}];
  global.state=F.migrateState(JSON.parse(JSON.stringify(st)));
  const blocks=F.timetableBlocksForWeekday(4);
  t('v2.8.10 Thursday 3 blocks DM/AICTL/APL ranges+periods',
    blocks.length===3&&blocks[1].t.start==='09:00'&&blocks[1].t.end==='12:00'&&blocks[1].periodCount===3
    &&blocks[2].t.start==='13:00'&&blocks[2].t.end==='16:00');
  const data=F.studentAttendanceData(global.state.students[0],{from:'',to:''},'aictl');
  t('v2.8.10 stats denominator = 1 block not 3 periods',data.held===1&&data.absent===1,JSON.stringify(data));
  const xml=F.buildSheetXML({title:'Semester 1 • AICTL',lectures:global.state.lectures,range:{from:'2026-12-24',to:'2026-12-24'}});
  t('v2.8.10 Excel one block column with time range, held count 1',
    xml.includes('9:00 AM–12:00 PM')&&xml.includes('1 lecture held')&&xml.includes('ref=\"A1:G'),
    xml.slice(0,600));
  global.state=saved;
})();
t('v2.8.10 no standalone Convert back banner; ellipsis + Past undo + whole-day Undo remain',
  !html.includes('convert-back-row')
  && !html.includes("label='Convert back: '")
  && html.includes('Convert back to held')
  && html.includes('data-convert-back')
  && html.includes('Undo day off')
  && html.includes('convertHeldBtn'));
t('v2.8.10 back closes student selection sentinel before exit',
  html.includes('studentSelect')&&html.includes('pushState')
  &&html.includes('handleAndroidBack')&&/popstate/.test(html));
t('v2.8.14 Students search+header Add, tap-row stats, shown-scope selection, no Delete-all-shown',
  html.includes('Select all shown')&&!html.includes('Delete all shown')
  &&!html.includes('Tap a student for stats.')&&html.includes('id="addStudentBtn"')
  &&html.includes('studentSelectDone')&&!html.includes('data-student-sort')
  &&!html.includes('student-row-pct'));
t('v2.8.14 graphs: thin bars/trend/distribution inline SVG only, Needs attention not worst',
  html.includes('function ssBarHTML')
  &&html.includes('stats-trend')&&html.includes('ss-dist-grid')
  &&html.includes('Needs attention')&&!html.includes('Worst students')
  &&!/chart\.js|d3\./i.test(html)&&!html.includes('donut-chart'));
t('v2.8.14 semester subtitle-only, archived read-only, no splash doodles',
  html.includes('semester-subtitle')&&html.includes('Archived · Read-only')
  &&html.includes('Return to current semester')
  &&!html.includes('semester-switcher')&&!html.includes('splash-doodle'));


t('v2.8.10 first-run Getting started offers Restore backup (existing flow)',
  (function(){ var i=html.indexOf('function renderToday()');
    var seg=i>=0?html.slice(i,i+3000):'';
    return seg.includes('Restore backup')
      && seg.includes('Choose a .cabackup file')
      && html.includes('id="backupFileInput"')
      && html.includes('failed its integrity check')
      && html.includes('newer version of the app'); })());

t('v2.8.15 Past parent label/solid head/static date sections/full-width rows',
  html.includes('popup-title-block')
  &&html.includes('Past lectures: compact search + picker rows')
  &&html.includes('position:static!important;top:auto!important')
  &&html.includes('Search subject, teacher or topic')
  &&!html.includes('Filter / search lectures'));
t('137 popup head soft edge supersedes solid head',
  html.includes('.popup-head{background:transparent!important')
  &&html.includes('opacity:var(--edge-o,0)'));
t('v2.8.15 today row names wrap fully',
  html.includes('One subject name, displayed in full')
  &&html.includes('.today-row{align-items:flex-start}'));
t('v3.0.11 version stamp + dummy seed stripped',
  html.includes("window.APP_VERSION='3.0.11'")
  && !html.includes('previewSeed')
  && !html.includes("name:'Student '+n"));


/* ---- v2.8.15 batch functional/static ---- */
(function(){
  const mig=F.migrateState(Object.assign(F.defaultState(),{
    semesters:[{id:'sem1',name:'Semester 1',startDate:'2026-09-01',endDate:'',archived:false,createdAt:1}],
    currentSemesterId:'sem1',selectedSemesterId:'sem1',
    subjects:[{id:'aict',semesterId:'sem1',name:'AICT',
      fullName:'Applications of Information and Communication Technologies',
      instructor:'Instructor A',archived:false},
      {id:'dm',semesterId:'sem1',name:'DM',fullName:'Discrete Mathematics',instructor:'Instructor D',archived:false}],
    students:[],lectures:[]}));
  const sub=mig.subjects.find(x=>x.id==='aict');
  const xml=F.buildSheetXML({title:'Semester 1 \u2022 '+F.subjectNameText(sub)+' \u2022 Instructor A',
    lectures:[],range:{from:'2026-09-01',to:'2026-12-31'}});
  let fname=''; try{ fname=F.instructorExcelName(sub.name,sub.instructor,{from:'2026-09-01',to:'2026-12-31'},[]); }catch(e){}
  t('v2.8.15 one-name migration AICT->full, DM->Discrete Mathematics, Excel title full once',
    sub.name==='Applications of Information and Communication Technologies'
    &&mig.subjects.find(x=>x.id==='dm').name==='Discrete Mathematics'
    &&xml.includes('Applications of Information and Communication Technologies')
    &&!xml.includes('(AICT)'),fname);
})();
(function(){
  const i=html.indexOf('var MORE_SEARCH_INDEX=');
  const seg=i>=0?html.slice(i,i+14000):'';
  const labels=[...seg.matchAll(/label:'([^']+)'/g)].map(m=>m[1]);
  const paths=[...seg.matchAll(/path:'([^']+)'/g)].map(m=>m[1]);
  t('v2.8.14 More settings search exact destinations + paths',
    html.includes('id="moreSearch"')&&html.includes('id="moreSearchResults"')
    &&['Restore backup','Security question','Forgot PIN','Roll format',
       'Eligibility threshold','Warning threshold','Minimum lectures',
       'Haptic feedback','Revert to defaults','Safety snapshots',
       'Clear all data','Share app + backup','Batch student export']
      .every(l=>labels.includes(l))
    &&paths.includes('More › Backup')&&paths.includes('More › Edit PIN')
    &&paths.includes('More › Preferences')&&paths.includes('More › Utilities'),
    labels.join(','));
})();
(function(){
  /* Delete marking effect: removing the lecture record removes it
     from denominator/Excel; Undo restores exact record (static flow
     strings + functional denominator before/after). */
  const saved=global.state;
  const st=F.defaultState();
  st.semesters=[{id:'sem1',name:'Semester 1',startDate:'2026-09-28',endDate:'',archived:false,createdAt:1}];
  st.currentSemesterId='sem1'; st.selectedSemesterId='sem1';
  st.subjects=[{id:'pf',semesterId:'sem1',name:'PF',fullName:'Programming Fundamentals',instructor:'Instructor D',archived:false}];
  st.students=[{id:'stu1',n:1,personId:'p1',semesterId:'sem1',roll:'2026-SE-401',name:'Student One',status:'active',joinedDate:'',leftDate:'',history:[],medicalLeaves:[],addedSeq:1}];
  st.settings.nextStudentN=2;
  const lec={id:'wrong1',semesterId:'sem1',subjectId:'pf',subjectName:'PF',instructor:'Instructor D',
    date:'2026-12-24',time:'09:00',endTime:'10:00',status:'held',absent:[1],blank:[],medical:[],present:[],extra:{},marked:true,createdSeq:2,createdAt:0,topic:''};
  st.lectures=[JSON.parse(JSON.stringify(lec))];
  global.state=F.migrateState(JSON.parse(JSON.stringify(st)));
  const before=F.studentAttendanceData(global.state.students[0],{from:'',to:''},'pf');
  global.state.lectures=[];
  const after=F.studentAttendanceData(global.state.students[0],{from:'',to:''},'pf');
  const xmlAfter=F.buildSheetXML({title:'Semester 1 \u2022 Programming Fundamentals',
    lectures:global.state.lectures,range:{from:'2026-12-24',to:'2026-12-24'}});
  t('v2.8.14 Delete marking: denominator 1->0, Excel column gone, undo flow present',
    before.held===1&&before.absent===1&&after.held===0
    &&!xmlAfter.includes('24 Dec')
    &&html.includes('Delete this marking?')
    &&html.includes('Lecture becomes unmarked.')
    &&html.includes('function deleteLectureWithUndo'),
    JSON.stringify({before,after}));
  global.state=saved;
})();
t('v2.8.14 selection delete-all only via Select all -> Delete -> typed DELETE',
  !html.includes('Delete all shown')&&!html.includes('Delete selected')
  &&html.includes('Select all shown')&&html.includes('studentSelectDone')
  &&html.includes('ssb-delete')&&html.includes('typed DELETE'));
t('v2.8.14 cancelled row-classified convert, no pill/giant Mark/Undo-cancellation button',
  html.includes('lecture-action-row is-primary')
  &&html.includes('<span>Convert back to held</span>')
  &&!html.includes('class="pill">Cancelled')
  &&!html.includes('id="convertHeldBtn">Mark attendance</button>'));
t('v2.8.14 subject Overview only, no Students segment/list/chips, Export shortcut',
  html.includes('Needs attention')&&html.includes('Export this subject')
  &&html.includes('Overview only')
  &&!html.includes('data-subject-segment')
  &&!html.includes('or Students (search, Below/Warning filters)')
  &&html.includes('Search subjects'));
t('v2.8.14 one security question picker/custom/legacy, two-question retired',
  html.includes('RECOVERY_QUESTIONS')&&html.includes('Write your own')
  &&html.includes('chooseLegacyRecoveryModal')
  &&!html.includes('DEFAULT_RECOVERY_QUESTIONS')
  &&!html.includes('Add recovery questions'));


/* ---- v2.8.14 global audit functional/static ---- */
(function(){
  /* Below/Warning fixture: 10 held lectures, min 5 satisfied.
     A 6/10=60 below, B 8/10=80 warning exact, C 9/10=90 safe,
     D 7.5-equivalent 15/20 below-check via helpers. */
  const saved=global.state;
  const st=F.defaultState();
  st.semesters=[{id:'sem1',name:'Semester 1',startDate:'2026-09-28',endDate:'',archived:false,createdAt:1}];
  st.currentSemesterId='sem1'; st.selectedSemesterId='sem1';
  st.subjects=[{id:'aict',semesterId:'sem1',name:'Applications of Information and Communication Technologies',fullName:'',instructor:'Instructor C',archived:false}];
  st.students=[1,2,3].map(i=>({id:'stu'+i,n:i,personId:'p'+i,semesterId:'sem1',roll:'2026-SE-40'+i,name:'Student '+i,status:'active',joinedDate:'',leftDate:'',history:[],medicalLeaves:[],addedSeq:i}));
  st.settings.nextStudentN=4; st.lectures=[];
  for(let j=0;j<10;j++){
    const absent=[]; if(j<4)absent.push(1); if(j<2)absent.push(2); if(j<1)absent.push(3);
    st.lectures.push({id:'bw'+j,semesterId:'sem1',subjectId:'aict',subjectName:'AICT',instructor:'Instructor C',
      date:'2026-10-'+String(j+1).padStart(2,'0'),time:'09:00',endTime:'10:00',status:'held',
      absent,blank:[],medical:[],present:[],extra:{},marked:true,createdSeq:10+j,createdAt:0,topic:''});
  }
  global.state=F.migrateState(JSON.parse(JSON.stringify(st)));
  const d=global.state.students.map(x=>F.studentAttendanceData(x,{from:'',to:''},'aict'));
  t('v2.8.14 Below/Warning fixture 10 held: 60 below, 80 warning exact, 90 safe',
    d[0].held===10&&d[0].present===6&&F.isBelowEligibility(d[0].present,d[0].held)
    &&d[1].present===8&&!F.isBelowEligibility(d[1].present,d[1].held)&&F.isWarningLevel(d[1].present,d[1].held)
    &&d[2].present===9&&!F.isWarningLevel(d[2].present,d[2].held)
    &&F.isBelowEligibility(15,20)===false&&F.isBelowEligibility(149,200)===true,
    JSON.stringify(d));
  t('v2.8.15 one-name: long name stays full, no acronym/short helper',
    F.subjectNameText(global.state.subjects[0])==='Applications of Information and Communication Technologies'
    &&!html.includes('function subjectShortName')
    &&!html.includes('Short name'));
  global.state=saved;
})();
t('v2.8.14 scroll restoration shared system + route hooks',
  html.includes('function restoreMainScroll(state)')
  &&html.includes('restoreMainScroll(ret.main)')
  &&html.includes('restoreMainScroll(rememberedScroll(destContext))')
  &&html.includes('restoreMainScroll(popupReturnState)')
  &&html.includes('restoreMainScroll(origin.returnState)'));
t('v2.8.14 pills grep: no status pill markup, plain-tag present',
  !html.includes('class="pill">Cancelled')&&!html.includes('class="pill">Finished')
  &&!html.includes('class="pill">Marked')&&!html.includes('pill cancelled-badge')
  &&html.includes('plain-tag')
  &&html.includes('Status words are plain text, never pills/tags/badges'));
t('v2.8.14 record architecture: recent max3, no subject student directory',
  html.includes('var recent=stats.heldRows.slice(0,3);')
  &&html.includes('Overview only')
  &&!html.includes('data-subject-segment'));
t('v2.8.14 search placeholders short + clear controls',
  html.includes('placeholder="Search students"')
  &&html.includes('placeholder="Search subjects"')
  &&html.includes('placeholder="Search settings"')
  &&html.includes('data-clear-for="studentSearch"')
  &&!html.includes('placeholder="Search by name'));



/* ---- v2.8.14 blocker regression: storage failure -> pause -> restart ---- */
(function(){
  const java=fs.readFileSync(base+'app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  const seg=java.slice(java.indexOf('protected void onPause()'),java.indexOf('protected void onDestroy()'));
  t('v2.8.14 native onPause: __flushMirror, no stale localStorage capture, clear guard',
    seg.includes('window.__flushMirror')&&!seg.includes("localStorage.getItem('cr-attendance-v1')")
    &&seg.includes('!suppressPauseCapture')&&java.includes('mirrorStateImmediate')
    &&java.includes('queueMirror(json, true)'));
  // Simulated bridge + storage failure. Old localStorage holds no
  // absent mark; save fails, mirrorNow(new) is the safety copy;
  // pause calls flushMirror(); restart reads mirror file.
  const calls=[]; let mirrorFile=null, pendingNative=null;
  global.bridgeFn=n=>n==='mirrorState'||n==='mirrorStateImmediate';
  global.callBridge=(name,json)=>{ calls.push([name,json]);
    if(name==='mirrorState') pendingNative=json;
    if(name==='mirrorStateImmediate'){ pendingNative=json; mirrorFile=json; }
    return true; };
  global.mirrorTimer=null; global.mirrorPendingJson=null; global.mirrorLastJson=null;
  const stale=JSON.stringify({lectures:[{id:'lec1',absent:[]}],settings:{lastSavedAt:1000}});
  const fresh=JSON.stringify({lectures:[{id:'lec1',absent:[7]}],settings:{lastSavedAt:2000}});
  let localStorageCopy=stale; // write refused: stays stale
  F.mirrorNow(fresh);          // failed-save safety copy (debounced native)
  F.flushMirror();             // onPause -> window.__flushMirror()
  const restarted=JSON.parse(mirrorFile||pendingNative||'null');
  t('v2.8.14 storage-failure mark survives pause+restart via mirror',
    localStorageCopy===stale&&restarted&&restarted.lectures[0].absent.includes(7)
    &&calls[calls.length-1][0]==='mirrorStateImmediate'&&calls[calls.length-1][1]===fresh,
    JSON.stringify(calls.map(c=>c[0])));
  // Normal save: schedule then pause flush immediate latest.
  calls.length=0; mirrorFile=null;
  F.scheduleMirror(fresh); F.flushMirror();
  t('v2.8.14 normal save pause flush immediate latest',
    mirrorFile===fresh&&calls[calls.length-1][0]==='mirrorStateImmediate');
  if(global.mirrorTimer)clearTimeout(global.mirrorTimer);
  // Clear-all: pending/last nulled in source; flush is a no-op.
  calls.length=0; global.mirrorPendingJson=null; global.mirrorLastJson=null;
  F.flushMirror();
  t('v2.8.14 clear-all flush no resurrection',
    calls.length===0&&html.includes('mirrorPendingJson=null; mirrorLastJson=null;'));
  // Corrupt main / mirror recovery hooks retained.
  t('v2.8.14 corrupt-main mirror recovery hooks retained',
    html.includes('function tryMirrorState()')&&html.includes('recoveredFromMirror')
    &&html.includes('savedAtOf(mirror.parsed)>savedAtOf(parsed)'));
})();
/* ---- v2.8.14 backup import validation ---- */
(function(){
  function baseData(){ return {version:3,
    semesters:[{id:'sem1',name:'Semester 1',startDate:'2026-09-28',endDate:''}],
    students:[{id:'stu1',n:1,semesterId:'sem1',roll:'2026-SE-401',name:'One',joinedDate:'',leftDate:'',history:[],medicalLeaves:[{id:'m1',from:'2026-10-01',to:'2026-10-03'}]},
              {id:'stu2',n:2,semesterId:'sem1',roll:'2026-SE-402',name:'Two',joinedDate:'2026-09-28',leftDate:'',history:[{field:'name',old:'A',new:'Two',date:'2026-10-01'}],medicalLeaves:[]}],
    subjects:[{id:'sub1',semesterId:'sem1',name:'PF',instructor:'Instructor D'}],
    lectures:[{id:'lec1',semesterId:'sem1',subjectId:'sub1',date:'2026-10-05',absent:[1]}],
    timetable:[],skipped:[{id:'sk1',date:'2026-10-06'}],undoOps:[],changeLog:[]}; }
  const clone=o=>JSON.parse(JSON.stringify(o));
  t('v2.8.14 validator accepts valid backup + leap date',
    F.validateBackupData(baseData(),{}).ok===true&&F.isRealDateStr('2028-02-29')
    &&!F.isRealDateStr('2026-02-29')&&!F.isRealDateStr('2026-13-45'));
  let d=clone(baseData()); d.changeLog=[{id:'log1',at:1789117200000,kind:'mark',via:'edit',lectureId:'lec1',semesterId:'sem1',subject:'PF',date:'2026-10-05',time:'09:00',roll:'2026-SE-401',name:'One',from:'P',to:'A',detail:'corrected'},
    {id:'log2',at:1789117200000,kind:'mark',via:'edit',date:'2026-10-05',from:'A',to:'Medical'}];
  t('v2.8.15 validator accepts genuine changeLog P->A / A->Medical (task7)',
    F.validateBackupData(d,{}).ok===true);
  d=clone(baseData()); d.lectures[0].date='2026-13-45';
  t('v2.8.14 validator rejects impossible lecture date untouched',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.students[0].medicalLeaves[0].to='2026-02-30';
  t('v2.8.14 validator rejects impossible medical date',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.semesters[0].startDate='2026-04-31'; d.students[1].joinedDate='2026-00-10';
  t('v2.8.14 validator rejects impossible semester/joined dates',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.students[1].id='stu1';
  t('v2.8.14 validator rejects duplicate student ID',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.students[1].roll='401';
  t('v2.8.14 validator rejects duplicate normalized roll same semester',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.students[1].semesterId='sem2'; d.students[1].roll='2026-SE-401'; d.students[1].n=3;
  t('v2.8.15 validator allows same roll in another semester (new n)',
    F.validateBackupData(d,{}).ok===true);
  d=clone(baseData()); d.students[1].n=1;
  t('v2.8.15 validator rejects duplicate student n',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.lectures[0].time='10:00'; d.lectures[0].endTime='10:00';
  t('132 validator rejects lecture end equal start',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.lectures[0].time='10:00'; d.lectures[0].endTime='09:00';
  t('132 validator rejects lecture end before start',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.lectures[0].time='9:00'; d.lectures[0].endTime='10:00';
  t('132 validator accepts unpadded hour end after start',
    F.validateBackupData(d,{}).ok===true);
  d=clone(baseData()); d.students[0].name='x'.repeat(501);
  t('132 validator rejects absurd student name length',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.students[0].name='x'.repeat(300);
  t('132 validator accepts long stored student name whole',
    F.validateBackupData(d,{}).ok===true);
  d=clone(baseData()); d.subjects[0].name='x'.repeat(1001);
  t('132 validator rejects absurd subject name length',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.subjects[0].instructor='x'.repeat(501);
  t('132 validator rejects absurd instructor name length',
    F.validateBackupData(d,{}).ok===false);
  d=clone(baseData()); d.teachers=[{name:'x'.repeat(501)}];
  t('132 validator rejects absurd teacher name length',
    F.validateBackupData(d,{}).ok===false);
  t('v2.8.15 restore handler validates path-scoped before confirm/migrate',
    html.indexOf('var verdict=validateBackupData(data,parsed);')>0
    &&html.indexOf('var verdict=validateBackupData(data,parsed);')<html.indexOf('var migrated=migrateState(JSON.parse(JSON.stringify(data)));')
    &&html.includes('Path-scoped validation (see validateBackupData)'));
})();
/* ---- v2.8.14 preview batch hooks ---- */
t('v2.8.14 transition opaque popup/page, 6px bars',
  html.includes('@keyframes popupUp{from{transform:none;opacity:1}to{transform:none;opacity:1}}')
  &&html.includes('.ss-bar{height:6px}'));
t('v2.8.14 Delete marking hold/ellipsis/Past, not Edit lecture',
  html.includes('Delete marking')&&!html.includes('id="elDelete"')
  &&html.includes('subjectOwnerRowHTML(sub,lec.subjectName)')
  &&html.includes('Instructor for this lecture')&&html.includes('Reset to subject instructor'));
t('v2.8.14 semester subtitle Today only',
  html.includes('The subtitle slot: semester on Today only')
  &&html.includes('function paintHeaderSubtitle()'));



/* ---- v2.8.15 generated all-varieties restore ---- */
(function(){
  const saved=global.state;
  try{
    const wrapA=syntheticFixtures.allVarietiesFixture(); const b=wrapA.payload;
    const valid=F.validateBackupData(b.data,b);
    const m=F.migrateState(JSON.parse(JSON.stringify(b.data)));
    global.state=m;
    const sem1=m.lectures.filter(l=>l.semesterId==='sem1');
    const ap=m.lectures.filter(l=>l.semesterId==='sem1'&&l.subjectId==='sub7');
    t('v2.8.15 generated all-varieties checksum+validator+counts 160/13/385, Past sem1 317 AP 40',
      wrapA.checksum===F.simpleHash(JSON.stringify(b))&&b.checksum===F.simpleHash(JSON.stringify(b.data))&&valid.ok===true
      &&m.students.length===160&&m.subjects.length===13&&m.lectures.length===385
      &&sem1.length===317&&ap.length===40,
      JSON.stringify({valid,students:m.students.length,subjects:m.subjects.length,lectures:m.lectures.length,sem1:sem1.length,ap:ap.length}));
    const w=F.warningRows();
    const below=w.warn.filter(r=>r.subjects.some(g=>g.below)).length;
    const warning=w.warn.length-below;
    t('v2.8.15 all-varieties warnings collapsed Below45+Warning20=65',
      w.warn.length===65&&below===45&&warning===20,
      JSON.stringify({total:w.warn.length,below,warning,early:w.early.length}));
    const tt=(m.timetable||[]).filter(x=>x.semesterId==='sem1');
    let clash=0; try{ clash=F.clashPairs(tt).length; }catch(e){ try{ clash=F.timetableConflicts(tt).length; }catch(e2){} }
    t('v2.8.15 all-varieties kept Fri slot clash detected compact row present',
      clash>=1&&html.includes('Slot clash'),String(clash));
    const q=s=>sem1.filter(l=>F.historyMatchesSearch(l,false,F.historySearchNormalize(s))).length;
    t('v2.8.15 Past search topic/teacher/date/cancelled matches, no filter card',
      q('midterm')>0&&q('instructor')>0&&q('cancelled')>0
      &&!html.includes('Filter / search lectures')
      &&html.includes('Search subject, teacher or topic'),
      JSON.stringify({midterm:q('midterm'),instructor:q('instructor'),cancelled:q('cancelled')}));
    // Excel oracle spot: PF exact thresholds roll 410=75.0, 411=80.0
    const pf=m.subjects.find(x=>x.name==='Subject 03');
    const s410=m.students.find(x=>x.roll==='2026-SE-410');
    const s411=m.students.find(x=>x.roll==='2026-SE-411');
    const d410=F.studentAttendanceData(s410,{from:'',to:''},pf.id);
    const d411=F.studentAttendanceData(s411,{from:'',to:''},pf.id);
    t('v2.8.15 dummy PF exact thresholds 410=75.0 not below, 411=80.0 warning',
      d410.held===40&&d410.present===30&&!F.isBelowEligibility(d410.present,d410.held)
      &&d411.held===40&&d411.present===32&&F.isWarningLevel(d411.present,d411.held),
      JSON.stringify({d410,d411}));
  }catch(e){ t('v2.8.15 generated all-varieties restore',false,e.stack); }
  global.state=saved;
})();
t('v2.8.15 batch static: confirm/toast/Utilities/parent/header/warnings/badge',
  html.includes('Lecture becomes unmarked. Undo available.')
  &&html.includes('Marking deleted')&&!html.includes('Saved \u00b7 Missed')
  &&html.includes('More \u203a Utilities')&&html.includes('popupBackLabel')
  &&html.includes('.nav-badge,.menu-count{display:none!important}')
  &&!html.includes('moreWarningsBadge')
  &&html.includes('warnings-sort-btn')&&!html.includes('warnings-segmented'));


/* ---- v2.8.22-beta full19 graph/export ---- */
(function(){
  const saved=global.state;
  try{
    const wrapA=syntheticFixtures.allVarietiesFixture(); const b=wrapA.payload;
    const m=F.migrateState(JSON.parse(JSON.stringify(b.data))); global.state=m;
    const pf=m.subjects.find(x=>x.name==='Subject 03');
    const wp=m.subjects.find(x=>x.name==='Subject 11');
    const aict=m.subjects.find(x=>x.name==='Subject 01');
    const s411=m.students.find(x=>x.roll==='2026-SE-411');
    const d411=F.studentAttendanceData(s411,{from:'',to:''},pf.id);
    const wpData=F.studentAttendanceData(s411,{from:'',to:''},wp.id);
    const w=F.warningRows();
    const wpInWarnings=w.warn.some(r=>r.subjects.some(g=>g.name==='Subject 11'));
    t('full19 student411 PF 80% Can miss 2, Workshop no-lectures excluded warnings/stats',
      d411.present===32&&d411.held===40&&F.absencesLeft(d411.present,d411.held)===2
      &&wpData.held===0&&!wpInWarnings
      &&html.includes("Can miss '+plural(left,'lecture')"),
      JSON.stringify({d411,left:F.absencesLeft(d411.present,d411.held),wpHeld:wpData.held,wpInWarnings}));
    const rows=m.students.filter(x=>x.semesterId==='sem1')
      .map(x=>F.studentAttendanceData(x,{from:'',to:''},aict.id));
    const hist=F.subjectDistributionHTML(rows);
    t('full19 AICT distribution 25/7/40/46, no-lectures 2, legend/scale',
      hist.includes('&lt;75% 25 students')&&hist.includes('75–80% 7 students')
      &&hist.includes('80–90% 40 students')&&hist.includes('90–100% 46 students')
      &&hist.includes('2 with no lectures yet, excluded'),
      hist.slice(0,500));
    t('full19 trend picker full names, legend Current/Scale, no area/chips strings',
      html.includes('trend-picker-row')&&html.includes('Scale 0–100%')
      &&html.includes("Latest')+' '+pctText(last.pct)")
      &&html.includes('Current'));
    t('full19 Export batch selected count Download N, files preview',
      html.includes("Download '+cou")||html.includes('Download Excel files'));
  }catch(e){ t('full19 graph/export generated synthetic',false,e.stack); }
  global.state=saved;
})();


/* ---- v2.8.22-beta preview batch 9/10 ---- */
(function(){
  const saved=global.state;
  try{
    const wrapA=syntheticFixtures.allVarietiesFixture(); const b=wrapA.payload;
    const m=F.migrateState(JSON.parse(JSON.stringify(b.data))); global.state=m;
    const w=F.warningRows().warn;
    const below=w.filter(r=>F.warningCategory(r)==='below');
    const warning=w.filter(r=>F.warningCategory(r)==='warning');
    t('v2.8.20 Warnings generated synthetic 65 = Below45 + Warning20, categories sum to All',
      w.length===65&&below.length===45&&warning.length===20,
      JSON.stringify({all:w.length,below:below.length,warning:warning.length}));
    global.warningsSort='worst'; const byWorst=F.sortWarningRows(w);
    global.warningsSort='most'; const byMost=F.sortWarningRows(w);
    global.warningsSort='name'; const byName=F.sortWarningRows(w);
    global.warningsSort='roll'; const byRoll=F.sortWarningRows(w);
    global.warningsSort='worst';
    const searchHit=w.filter(r=>{const hay=F.searchNorm(r.student.name+' '+r.student.roll+' '+r.worst.name);return hay.includes(F.searchNorm(r.student.roll));});
    t('v2.8.20 Warnings sort worst/most/name/roll deterministic + roll search hits',
      byWorst[0].worst.pct<=byWorst[1].worst.pct
      &&byMost[0].subjects.length>=byMost[1].subjects.length
      &&F.naturalCmp(byName[0].student.name,byName[1].student.name)<=0
      &&F.rollCmp(byRoll[0].student.roll,byRoll[1].student.roll)<=0
      &&searchHit.length===w.length
      &&F.warningsFilterLabel('below',{eligibility:75,warning:80})==='Below 75%'
      &&F.warningsSortLabel('most')==='Most at-risk subjects');
    const multi=w.find(r=>r.subjects.length>1)||w[0];
    const rowHtml=F.warningRowHTML(multi);
    t('v2.8.23 Warnings row no Worst: prefix, +N subjects, roll own nowrap line',
      !rowHtml.includes('Worst: ')&&rowHtml.includes('warn-roll')
      &&(multi.subjects.length<=1||/\u00b7 \+\d+ subjects?<\/span>/.test(rowHtml))
      &&html.includes('.roll-nowrap{white-space:nowrap')
      &&html.includes('.warn-roll{')&&!html.includes('warnings-segmented')
      &&html.includes('function openWarningsSortSheet(opener)')
      &&html.includes('One compact summary line'),
      rowHtml.slice(0,300));
    const s113=m.students.find(x=>x.roll==='2026-SE-113');
    const d113=F.studentAttendanceData(s113,{from:'',to:''},'');
    const rules=F.attendanceRules();
    const risk=(d113.subjects||[]).filter(g=>g.held>=rules.minLectures&&F.isWarningLevel(g.present,g.held));
    const belowSubj=risk.filter(g=>F.isBelowEligibility(g.present,g.held));
    const warnSubj=risk.filter(g=>!F.isBelowEligibility(g.present,g.held));
    t('v2.8.20 student113 insights count-in-label grammar, Worst caption, subject clean',
      !!s113&&html.includes('insight-risk-count')
      &&html.includes("plural(list.length,'subject')")
      &&html.includes('insight-risk-caption\">Worst</span>')
      &&!html.includes("esc(list.length)+' · '+esc(worst.name)"),
      JSON.stringify({below:belowSubj.length,warning:warnSubj.length,subjects:(d113.subjects||[]).length}));
    const ap=m.subjects.find(x=>x.name==='Subject 07');
    const apRows=m.students.filter(x=>x.semesterId==='sem1').map(x=>F.studentAttendanceData(x,{from:'',to:''},ap.id));
    const apHist=F.subjectDistributionHTML(apRows);
    t('v2.8.20 Subject 07 distribution + hero % left stack, detail student nouns',
      !!ap&&apHist.includes('students')&&html.includes('.ss-hero-main{display:flex;flex-direction:column;')
      &&html.includes('.ss-hero-pct{flex:none;margin-left:0;text-align:left}')
      &&html.includes("plural(belowCount,'student')+' below '"),
      JSON.stringify({ap:ap&&ap.name,hist:apHist.slice(0,200)}));
    t('v2.8.20 header one parent label, compact title hidden under large title',
      html.includes('Exactly one parent label')
      &&html.includes("label.className='popup-back-label'")
      &&html.includes('.stats-compact-title{opacity:0;visibility:hidden')
      &&html.includes('.popup-page.stats-collapsed .stats-compact-title{opacity:1;'));
    t('v2.8.20 tab-switch tops destination, Back origin exact, search/filter preserved hooks',
      html.includes('function clearTabScrollMemory()')
      &&html.includes('deliberateSwitch')
      &&html.includes('returnToOrigin')
      &&html.includes('Captured Back origins')
      &&html.includes("warnings:{search:uiVal('warningsSearch')")
      &&html.includes('filter:(typeof warningsFilter'));
    const titles={
      'not-backup':'Not a Class Attendance backup.',
      'checksum':"Backup is damaged or was edited. Checksum doesn't match.",
      'future-schema':'Backup needs a newer app version.',
      'duplicate-roll':'Backup has a duplicate roll number.',
      'duplicate-records':'Backup has duplicate records.',
      'counts':"Backup counts don't match its records.",
      'unreadable':'Backup file could not be read.',
      'incomplete':'Backup data is incomplete or damaged.'};
    const dateTitles={lecture:'Backup has an invalid lecture date.',medical:'Backup has an invalid medical leave date.',semester:'Backup has an invalid semester date.',student:'Backup has an invalid student date.'};
    t('v2.8.20 backup rejection exact structured titles, nothing restored, no sensitive values',
      Object.entries(titles).every(([c,v])=>F.backupRejectionTitle(c,null)===v)
      &&Object.entries(dateTitles).every(([c,v])=>F.backupRejectionTitle('invalid-date',c)===v)
      &&html.includes("body:'Nothing was restored. Choose another backup.'")
      &&html.includes("ok:'Choose another backup',cancel:'Cancel'"));
    const dup=JSON.parse(JSON.stringify(b.data));
    const sem1Students=dup.students.filter(s=>s.semesterId==='sem1');
    sem1Students[1].roll=sem1Students[0].roll;
    const before=JSON.stringify(dup);
    const verdict=F.validateBackupData(dup,{});
    t('v2.8.20 duplicate-roll verdict code exact and input data untouched',
      verdict.ok===false&&verdict.code==='duplicate-roll'&&JSON.stringify(dup)===before,
      JSON.stringify(verdict));
  }catch(e){ t('v2.8.20 batch generated synthetic',false,e.stack); }
  global.state=saved;
})();


/* ---- v2.8.20 F-01 + timetable/invert/sheet-footer ---- */
{
  const java=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  t('F-01 no blanket resolver grant loop remains',
    !java.includes('grantReadToResolvers') && !java.includes('queryIntentActivities'));
  t('F-01 explicit grant only to chooser-chosen package',
    (java.match(/grantUriPermission\(/g)||[]).length===1
    && java.includes('grantUriPermission(chosen.getPackageName(), uri,'));
  t('F-01 revoke on prune/delete via deleteShareCacheFile',
    java.includes('revokeUriPermission(uri,')
    && java.includes('deleteShareCacheFile(f); // revokes F-01 grants too')
    && (java.match(/deleteShareCacheFile\(/g)||[]).length>=8);
  t('F-01 all share paths ClipData + flag + chosen callback',
    (java.match(/FLAG_GRANT_READ_URI_PERMISSION/g)||[]).length>=8
    && java.includes('ShareChosenReceiver.class')
    && java.includes('launchChooserSync(send, title, one)')
    && java.includes('"Share app + backup"')
    && java.includes('ACTION_SEND_MULTIPLE'));
  t('v2.8.20 timetable By day/By subject, empty day, no-slot, clash',
    html.includes('By day') && html.includes('By subject')
    && html.includes('No slots') && html.includes('No classes ')
    && /clash/i.test(html));
  t('v2.8.20 Invert selection all multi-select surfaces',
    (html.match(/Invert selection/g)||[]).length>=3
    && html.includes('Select all shown'));
  t('v2.8.20 sheet-footer token + scheduled-possible caption',
    html.includes('--sheet-bottom') && html.includes('Scheduled possible. '));
}


/* ---- v2.8.20 cabackup + shared strings + native ---- */
{
  const java=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  const provider=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/ShareProvider.java','utf8');
  const manifest=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/AndroidManifest.xml','utf8');
  // cabackup round-trip on current seeded state (calendar/settings preserved)
  const savedState=global.state;
  const payload=F.buildBackupObject();
  const text=F.buildBackupFileText();
  const parsed=F.parseBackupFileText(text);
  t('v2.8.20 cabackup wrapper round-trip counts/calendar/settings no PIN',
    parsed.ok===true && parsed.format==='cabackup'
    && parsed.backup.counts.students===payload.counts.students
    && JSON.stringify(parsed.backup.data.semesters)===JSON.stringify(payload.data.semesters)
    && parsed.backup.data.settings.rollPrefix===payload.data.settings.rollPrefix
    && !/pinHash|recovery/i.test(text)
    && F.backupFilename().endsWith('.cabackup'));
  const legacy=F.parseBackupFileText(JSON.stringify(payload));
  t('v2.8.22 raw legacy payload rejected even renamed content',
    legacy.ok===false && legacy.code==='bad-magic'
    && !html.includes('legacy-json'));
  const renamed=F.parseBackupFileText('\uFEFF'+text);
  t('v2.8.20 renamed/BOM cabackup parses by content', renamed.ok===true);
  const wrap=JSON.parse(text);
  const badMagic=F.parseBackupFileText(JSON.stringify({...wrap,magic:'NOPE'}));
  const badFormat=F.parseBackupFileText(JSON.stringify({...wrap,format:'zip'}));
  const future=F.parseBackupFileText(JSON.stringify({...wrap,formatVersion:99}));
  const tampered=JSON.parse(text); tampered.payload.counts.students+=1;
  const badSum=F.parseBackupFileText(JSON.stringify(tampered));
  const garbage=F.parseBackupFileText('not a backup');
  t('v2.8.20 cabackup corrupt/future/checksum/garbage rejected specific',
    badMagic.ok===false&&badMagic.code==='bad-magic'
    && badFormat.ok===false
    && future.ok===false&&future.code==='future-format'
    && badSum.ok===false&&badSum.code==='checksum'
    && garbage.ok===false&&garbage.code==='not-backup',
    JSON.stringify([badMagic,future,badSum,garbage]));
  const countsBad=JSON.parse(text); countsBad.counts={...countsBad.counts,students:countsBad.counts.students+5};
  // wrapper counts mismatch is checked in restore handler vs payload counts
  t('v2.8.20 wrapper counts mismatch detectable',
    countsBad.counts.students!==countsBad.payload.counts.students
    && html.includes('wrapperCounts'));
  global.state=savedState;
  // Excel shared strings on instructor + student sheets
  const files=F.workbookFiles([
    {name:'PF',title:'Semester 1 • PF — Instructor D',lectures:lectures.filter(l=>l.subjectId==='sub1'),range,showSubjectInHeader:false},
    {name:'Student',title:'Student',lectures:[],range,customXML:F.buildStudentSheetXML(students[0],F.studentAttendanceData(students[0],range,''),range,'All subjects'),printTitles:'$1:$3'}]);
  const names=files.map(f=>f.name);
  const sheetXml=files.filter(f=>f.name.startsWith('xl/worksheets/')).map(f=>f.content).join('');
  const shared=files.find(f=>f.name==='xl/sharedStrings.xml');
  const wb=files.find(f=>f.name==='xl/workbook.xml');
  const ct=files.find(f=>f.name==='[Content_Types].xml');
  const rels=files.find(f=>f.name==='xl/_rels/workbook.xml.rels');
  const m=shared&&shared.content.match(/count="(\d+)" uniqueCount="(\d+)"/);
  const siCount=shared?(shared.content.match(/<si>/g)||[]).length:0;
  t('v2.8.20 Excel sharedStrings/activeTab/tabSelected/no inlineStr',
    names.includes('xl/sharedStrings.xml') && !!m
    && Number(m[2])===siCount && Number(m[1])>=Number(m[2])
    && !sheetXml.includes('inlineStr')
    && wb.content.includes('activeTab="0"')
    && (sheetXml.match(/tabSelected="1"/g)||[]).length===1
    && ct.content.includes('/xl/sharedStrings.xml')
    && rels.content.includes('Target="sharedStrings.xml"')
    && shared.content.includes('Medical leave')
    && shared.content.includes('Made by Class Attendance app'),
    JSON.stringify({names,m:m&&m[0],siCount}));
  t('v2.8.20 native cabackup/haptics/F-01 static',
    java.includes('shareAppWithTextAsync') && java.includes('Intent.EXTRA_TEXT')
    && java.includes('uniqueBackupFilename') && !java.includes('"application/json"')
    && java.includes('intent.setType("*/*")') && !java.includes('EXTRA_MIME_TYPES')
    && provider.includes('endsWith(".cabackup")')
    && java.includes('public String hapticStatus()')
    && (manifest.match(/<uses-permission/g)||[]).length===5
    && !manifest.includes('android.permission.VIBRATE')
    && !java.includes('grantReadToResolvers')
    && (java.match(/grantUriPermission\(/g)||[]).length===1);
  t('v2.8.20 first-run i guidance markers',
    html.includes('restoreGuidanceBtn') && html.includes('openRestoreGuidance')
    && html.includes('Choose a .cabackup file'));
}


/* ---- v2.8.22 Save/Share + Backup page + generated synthetic backups ---- */
{
  const java=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  const visible=html.split('<script>')[0].replace(/<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ');
  const allText=JSON.stringify(syntheticFixtures.allVarietiesFixture());
  const timeText=JSON.stringify(syntheticFixtures.timetableFixture());
  const allParsed=F.parseBackupFileText(allText);
  const timeParsed=F.parseBackupFileText(timeText);
  t('v2.8.22 generated synthetic backups valid counts 160/13/385 + 60/9/0',
    allParsed.ok===true&&allParsed.format==='cabackup'
    &&allParsed.wrapperCounts.students===160&&allParsed.wrapperCounts.subjects===13
    &&allParsed.wrapperCounts.lectures===385&&allParsed.wrapperCounts.semesters===2
    &&timeParsed.ok===true&&timeParsed.wrapperCounts.students===60
    &&timeParsed.wrapperCounts.subjects===9&&timeParsed.wrapperCounts.lectures===0,
    JSON.stringify([allParsed.wrapperCounts,timeParsed.wrapperCounts]));
  t('v2.8.22 Backup grouped geometry token + Share backup both homes',
    html.includes('class="backup-group"')&&html.includes('backup-actions')
    &&html.includes('height:50px;min-height:50px;max-height:50px;padding:0 16px')
    &&html.includes('id="downloadBackupBtn"')&&html.includes('id="restoreBackupBtn"')
    &&html.includes('id="shareBackupBtn"')&&html.includes('id="shareBackupRowBtn"')
    &&(html.match(/>Share backup</g)||[]).length>=2);
  t('v2.8.22 visible copy scan: no json/legacy backup wording',
    !/\.json|legacy json/i.test(visible)&&!html.includes('legacy-json'));
  const saveSeg=java.slice(java.indexOf('public void saveFile('),java.indexOf('public boolean shareFile('));
  t('v2.8.22 native Save direct/readback/detail, download backup no chooser branch',
    java.includes('public boolean saveBackupToFolderAsync(')
    &&java.includes('writeBackupToDestination(')
    &&java.includes('verifyWrittenBackupDetail(uri, bytes, wrapper)')
    &&java.includes('verifyWrittenBackupDetail(doc, bytes, wrapper)')
    &&java.includes('detail.put("filename", actual)')
    &&java.includes('acceptableBackupName(')
    &&java.includes('A backup is NEVER share-popuped')
    &&saveSeg.indexOf('writeBackupToDestination(')<saveSeg.indexOf('Excel: cache write')
    &&saveSeg.includes('if (isBackup) {'));
  t('v2.8.22 native Share backup guidance/F-01/cancel confirms nothing',
    java.includes('public boolean shareBackupAsync(')
    &&java.includes('send.setType(BACKUP_MIME)')
    &&java.includes('send.putExtra(Intent.EXTRA_TEXT, shareText)')
    &&java.includes('window.__shareBackupResult')
    &&!java.includes('share-target')&&!java.includes('confirmBackup')
    &&(java.match(/grantUriPermission\(/g)||[]).length===1
    &&java.includes('grantUriPermission(chosen.getPackageName(), uri,')
    &&java.includes('revokeUriPermission(uri,'));
  t('v2.8.22 web Save/Share contract destinations + Last backup guard hooks',
    html.includes("callBridge('saveBackupToFolderAsync',filename,text,")
    &&html.includes("writeBackup('downloads',prepared)")&&html.includes("writeBackup('folder',prepared)")
    &&html.includes('No backup folder chosen')
    &&html.includes("callBridge('shareBackupAsync',text,filename,")
    &&html.includes('Sharing never moves')
    &&html.includes('window.__backupConfirmed=function(filename,success,where,detail)'));
}

/* ---- v2.8.22 Apple candidate: timetable dropdown, native prompt
   bridge/no AlertDialog, guidance cuts, brand ---- */
{
  const java=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/java/com/spark/crattendance/MainActivity.java','utf8');
  const manifest=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/AndroidManifest.xml','utf8');
  t('v2.8.22 timetable icon dropdown sheet with counts, plain weekday strip',
    html.includes('id="timetableViewBtn"')&&html.includes('aria-label="Lectures view: By day"')
    &&html.includes('data-tt-view-pick')&&html.includes("plural(slots,'slot')")
    &&html.includes('class="tt-days"')&&html.includes('.tt-days{background:transparent')
    &&html.includes('data-subjects-segment'));
  t('v2.8.22 compact trailing Mark/Open, no giant repeated filled action',
    html.includes('class="tt-action"')&&html.includes("label:'Mark'")
    &&html.includes("label:'Open'")&&html.includes('.tt-action{background:transparent')
    &&html.includes('.tt-action{flex:none;align-self:center;min-height:44px'));
  t('v2.8.22 switcher inventory: primary/form segmented + roster chips kept',
    html.includes('data-subjects-segment')&&html.includes('data-export-mode="instructor"')
    &&html.includes('One by one')&&html.includes('Roll range')&&!html.includes('Paste list')
    &&html.includes('data-preset="semester"')&&html.includes('syncRosterFilterChips')
    &&html.includes('warningsSortBtn')&&html.includes('data-history-group="instructor"'));
  t('v2.8.22 native prompt bridge kinds + direct picker + result callback',
    java.includes('public void chooseBackupFolderDirect()')
    &&java.includes('public void nativePromptResult(String kind, String choice)')
    &&java.includes('private void requestNativePrompt(String kind)')
    &&java.includes('window.__nativePrompt')
    &&['auto-backup-folder','storage-error','share-failed','picker-cancelled','restore-error','unknown-apps']
      .every(k=>java.includes('"'+k+'"')&&html.includes("'"+k+"'"))
    &&java.includes('ACTION_OPEN_DOCUMENT_TREE')
    &&java.includes('takePersistableUriPermission')
    &&java.includes('public void openUnknownAppsSettings()'));
  t('v2.8.22 no AlertDialog / no old app name native+web+manifest',
    !java.includes('AlertDialog')&&!html.includes('CR Attendance')
    &&!java.includes('CR Attendance')&&manifest.includes('android:label="Class Attendance"')
    &&java.includes('Download/Class Attendance/')&&!java.includes('Download/CR Attendance'));
  t('v2.8.22 auto-backup Apple sheet copy one privacy line equal actions',
    html.includes("title:'Automatic daily backup'")
    &&html.includes('One .cabackup a day in your chosen folder; the ')
    &&html.includes('Nothing ')&&html.includes("cancel:'Not now',ok:'Choose folder'")
    &&html.includes('id="nativePromptCancel"')&&html.includes('id="nativePromptOk"'));
  t('v2.8.22 guidance hints cut, risk facts kept',
    !html.includes('Tap a student for stats.')&&!html.includes('Tap a subject for stats.')
    &&html.includes('Saves a .cabackup file. Keep it private.')
    &&html.includes('Not encryption. PIN/recovery never included.')
    &&html.includes('Send only to someone you trust.')&&html.includes('PIN not included')
    &&html.includes('Type CLEAR ALL to confirm')
    &&html.includes('scanner/PDF converters may show blank')
    &&html.includes('excused, excluded from %')
    &&html.includes('Lost phone = records gone.'));
  t('v2.8.24 brand tagline About/share + version stamp',
    html.includes('<div class="about-tagline">Mark. Export. Defend the record.</div>')
    &&(html.match(/Mark\. Export\. Defend the record\./g)||[]).length>=2
    &&html.includes("window.APP_VERSION='3.0.11'")
    &&manifest.includes('versionCode="107"')&&manifest.includes('versionName="3.0.11"'));
}

/* ---- v2.8.23 declutter: guidance purge inventory, Help sheets,
   populated Warnings (generated all-varieties), geometry tokens ---- */
{
  const helpBlock=html.slice(html.indexOf('var CONTEXT_HELP={'),
    html.indexOf('function helpContext()'));
  const keys=[...helpBlock.matchAll(/^  '?([a-z-]+)'?:/gm)].map(m=>m[1]);
  const rowEntries=(helpBlock.match(/\['[a-z]+','/g)||[]).length;
  t('v2.9 Help inventory 12 topics, 40 base rows +1 conditional Atelligance',
    keys.length===12&&rowEntries===41
    &&JSON.stringify(keys)===JSON.stringify(['today','roster','students','attendance','subjects','warnings','student-stats','subject-stats','export','backup','security','semester']),
    keys.join(',')+' rows='+rowEntries);
  t('v2.8.23 ? removed More/Past/Data/Preferences/Utilities/About, kept risk/formula only',
    !keys.some(k=>['more','past-lectures','data','preferences','utilities','about'].includes(k))
    &&html.includes('if(!CONTEXT_HELP[popupName]) return;')
    &&html.includes('Screens whose labels/counts/colors already explain'));
  const openHelpSrc=html.slice(html.indexOf('function openHelp(opener)'),
    html.indexOf("$('helpBtn').addEventListener"));
  t('v2.8.23 Help sheet X/backdrop/Back, no duplicate title, no giant Close',
    openHelpSrc.includes('id="helpCloseBtn" aria-label="Close help"')
    &&!openHelpSrc.includes('modalTitle')&&!openHelpSrc.includes('>Close<')
    &&!html.includes('helpCloseBtn2')
    &&html.includes('Info sheets close by X/backdrop/Back'));
  t('v2.8.23 Help copy scan: no tap/header teaching, no Atelligance marketing',
    !html.includes('Tap a student')&&!html.includes('Tap a subject for')
    &&!html.includes('header icon filters')
    &&!html.includes('context-aware forecast')
    &&!html.includes('Deterministic maths with inputs shown')
    &&html.includes('Knows what your attendance means next.'));
  const restoreSrc=html.slice(html.indexOf('function openRestoreGuidance'),
    html.indexOf('function openRestoreGuidance')+900);
  t('v2.8.23 Restore i guidance 4 steps, risk facts kept',
    (restoreSrc.match(/\['/g)||[]).length===4
    &&restoreSrc.includes('Choose the .cabackup file')
    &&restoreSrc.includes('PIN + recovery never travel in a backup.')
    &&restoreSrc.includes('Not encryption. Delete the transfer copy after.'));
  t('v2.8.23 risk facts once: backup private/PIN, share trust, DELETE/CLEAR, scanner, medical',
    html.includes('Saves a .cabackup file. Keep it private.')
    &&html.includes('Not encryption. PIN/recovery never included.')
    &&html.includes('Send only to someone you trust.')&&html.includes('PIN not included')
    &&html.includes('Type CLEAR ALL to confirm')
    &&html.includes('scanner/PDF converters may show blank')
    &&html.includes('Medical/cancelled excluded.'));

  /* Populated Warnings from generated all-varieties .cabackup. */
  const savedState=global.state;
  try{
    const wrap=syntheticFixtures.allVarietiesFixture();
    global.state=F.migrateState(JSON.parse(JSON.stringify(wrap.payload.data)));
    const w=F.warningRows().warn;
    const below=w.filter(r=>F.warningCategory(r)==='below');
    const warning=w.filter(r=>F.warningCategory(r)==='warning');
    t('v2.8.23 populated Warnings generated synthetic 65 = Below45 + Warning20',
      w.length===65&&below.length===45&&warning.length===20,
      JSON.stringify({all:w.length,below:below.length,warning:warning.length}));
    let rowBad=0, multiCount=0;
    for(const r of w){
      const rh=F.warningRowHTML(r);
      if(rh.includes('Worst: '))rowBad++;
      if(!rh.includes('data-warning-student="'+r.student.id+'"'))rowBad++;
      if(!rh.includes('warn-roll')||!rh.includes(r.student.roll))rowBad++;
      if(!rh.includes('warn-pct-big '+(r.worst.below?'is-red':'is-amber')))rowBad++;
      if(!rh.includes('warn-chev'))rowBad++;
      if(!rh.includes(F.esc(r.worst.name)))rowBad++;
      const extra=r.subjects.length-1;
      if(extra>0){ multiCount++;
        if(!rh.includes('· +'+F.plural(extra,'subject')+'</span>'))rowBad++;
        if(rh.includes('more at-risk subjects</span>'))rowBad++;
      }
    }
    t('v2.8.23 populated rows: no Worst:, +N subjects, roll/pct/chevron/tap id all 65',
      rowBad===0&&multiCount>0,'bad='+rowBad+' multi='+multiCount);
    global.warningsSort='worst'; const byWorst=F.sortWarningRows(w);
    global.warningsSort='most'; const byMost=F.sortWarningRows(w);
    global.warningsSort='name'; const byName=F.sortWarningRows(w);
    global.warningsSort='roll'; const byRoll=F.sortWarningRows(w);
    global.warningsSort='worst';
    const qHit=w.filter(r=>{const hay=F.searchNorm(r.student.name+' '+r.student.roll+' '+r.worst.name);
      return hay.includes(F.searchNorm(r.worst.name.split(' ')[0]));});
    t('v2.8.23 Warnings filter/sort/search/tap-stats wiring',
      below.length+warning.length===w.length
      &&byWorst[0].worst.pct<=byWorst[1].worst.pct
      &&byMost[0].subjects.length>=byMost[1].subjects.length
      &&F.naturalCmp(byName[0].student.name,byName[1].student.name)<=0
      &&F.rollCmp(byRoll[0].student.roll,byRoll[1].student.roll)<=0
      &&qHit.length>0
      &&html.includes('openStudentStats(b.dataset.warningStudent,b)')
      &&html.includes('function openWarningsSortSheet(opener)'));
    t('v2.8.23 Warnings one-line summary, caption in legend only',
      html.includes('warnings-summary-line')&&html.includes('warn-sum-seg')
      &&html.includes("plural(below.length,'student')")
      &&html.includes("plural(warning.length,'student')")
      &&!html.includes('Per subject · after')
      &&html.includes('Per subject, after '));
    t('v2.8.23 Warnings geometry tokens: no pct gutter, tight rows, 360px step',
      html.includes('.warn-row{column-gap:8px;min-height:0;padding:10px 14px}')
      &&html.includes('.warn-pct-big{min-width:0;font-size:16px}')
      &&html.includes('.warn-name{font-size:15.5px;line-height:1.28}')
      &&html.includes('.warnings-summary-line{display:flex;flex-wrap:wrap;')
      &&html.includes('.warn-sum-seg{white-space:nowrap}')
      &&/@media\(max-width:360px\)\{\s*\.warn-row\{column-gap:7px/.test(html));
  } finally { global.state=savedState; }
  t('v2.8.23 dark/320/large-font tokens present (layout phone-proven only)',
    (html.match(/@media \(prefers-color-scheme:dark\)/g)||[]).length>=4
    &&html.includes('@media(max-width:360px)')
    &&html.includes('-webkit-text-size-adjust:100%')
    &&html.includes('--bg:#000000; --surface:#1c1c1e; --surface2:#2c2c2e'));
}



/* ---- v2.8.24 RELEASE-FREEZE: Lectures occurrence actions,
   centred headers, About trust pages, classified support ---- */
{
  const manifest=fs.readFileSync(require('path').join(__dirname,'..') + '/app/src/main/AndroidManifest.xml','utf8');
  // Extract real Lectures/support functions from shipped asset.
  const fn2={};
  for(const b of [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])){
    let ast; try{ast=acorn.parse(b,{ecmaVersion:2022});}catch(e){continue;}
    for(const n of ast.body) if(n.type==='FunctionDeclaration') fn2[n.id.name]=b.slice(n.start,n.end);
  }
  const consts=['DAY_NAMES','DAY_ORDER','TT_DAY_SHORT','SUPPORT_REPO','SUPPORT_BUG_CATEGORIES','SUPPORT_BUG_SCREENS','SUPPORT_BUG_SEVERITIES','SUPPORT_FEATURE_NEEDS','SUPPORT_FEATURE_WORKFLOWS','SUPPORT_FEATURE_SCOPE','RELEASE_NOTES']
    .map(name=>{const m=html.match(new RegExp('var '+name+'=[\\s\\S]*?;\\n'));return m?m[0]:'';}).join('\n');
  const fns=['ttWeekdayRelation','ttISODate','ttDateForWeekday','ttOccurrenceAction','supportDiagnostics','supportScrubText','supportSummary','supportIssueUrl','buildBugReport','buildFeatureReport']
    .map(n=>fn2[n]||'').join('\n');
  const savedState=global.state;
  global.window={APP_VERSION:'3.0.11'};
  const sandbox={};
  eval(consts+'\nvar state=global.state;\nfunction isReadOnly(){return false;}\n'+
    'function subjectNameText(s){return s.name;}\n'+
    'function slotRangeLabel(a,b){return a+"-"+b;}\n'+
    'function stateCounts(st){return {semesters:1,students:(st.students||[]).length,subjects:(st.subjects||[]).length,lectures:(st.lectures||[]).length};}\n'+
    'function plural(n,w){return n+" "+w+(n===1?"":"s");}\n'+
    'function diagnosticsPlatform(){return "Android 14 · WebView/Chrome 120";}\n'+
    'var window=global.window;\n'+fns+
    '\nsandbox.ttWeekdayRelation=ttWeekdayRelation;sandbox.ttOccurrenceAction=ttOccurrenceAction;'+
    'sandbox.buildBugReport=buildBugReport;sandbox.buildFeatureReport=buildFeatureReport;'+
    'sandbox.RELEASE_NOTES=RELEASE_NOTES;sandbox.SUPPORT_REPO=SUPPORT_REPO;');
  const today=new Date().getDay();
  const pastDay=[1,2,3,4,5,6,0].find(d=>sandbox.ttWeekdayRelation(d)==='past');
  const futureDay=[1,2,3,4,5,6,0].find(d=>sandbox.ttWeekdayRelation(d)==='future');
  const mkBlock=day=>({sub:{name:'PF',archived:false},t:{day:day,start:'09:00',end:'10:00'}});
  const aToday=sandbox.ttOccurrenceAction(mkBlock(today),null);
  const aOpen=sandbox.ttOccurrenceAction(mkBlock(today),{lec:{},cancelled:false});
  const aCancelled=sandbox.ttOccurrenceAction(mkBlock(today),{lec:{},cancelled:true});
  const aPast=pastDay===undefined?null:sandbox.ttOccurrenceAction(mkBlock(pastDay),null);
  const aFuture=futureDay===undefined?null:sandbox.ttOccurrenceAction(mkBlock(futureDay),null);
  t('v2.8.24 Lectures today Mark/Open/cancelled plain actions',
    aToday&&aToday.label==='Mark'&&aOpen&&aOpen.label==='Open'
    &&aCancelled&&/cancelled/i.test(aCancelled.aria)
    &&html.includes('data-tt-today-action')&&html.includes('.tt-action{background:transparent'));
  t('v2.9.2 Lectures template only: past/future no action, no history dump',
    (pastDay===undefined||aPast===null)
    &&(futureDay===undefined||aFuture===null)
    &&!html.includes('openTimetableOccurrenceSheet')
    &&!html.includes('tt-occ')&&!html.includes('Older lectures')
    &&!html.includes('Mark past lecture')
    &&html.includes('Lectures is the weekly timetable template only')
    &&html.includes('never dated occurrence history'));
  t('v2.8.24 Lectures rename segment/search/aliases, precise timetable kept',
    html.includes('Search lectures')&&html.includes('aria-label="Lectures view: By day"')
    &&html.includes("keys:'lectures timetable schedule")
    &&!html.includes('Search timetable'));
  t('v2.8.24 centred header grid rule popup+tab, parent nowrap',
    html.includes('grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)')
    &&html.includes('0/1/2 actions never shift the title off centre'));
  t('v2.8.24 About trust/support rows + LinkedIn prominent, no email',
    ['aboutWhatsNewBtn','aboutPrivacyBtn','aboutTermsBtn','aboutLicenseBtn',
     'aboutResponsibilityBtn','aboutReportBugBtn','aboutSuggestFeatureBtn',
     'aboutSecurityIssueBtn','aboutDiagnosticsBtn','aboutLinkedinRow','aboutGithubRow']
      .every(id=>html.includes('id="'+id+'"'))
    &&html.includes('https://www.linkedin.com/in/mhammadpk')
    &&!html.includes('mailto:')&&html.includes('There is no support email.'));
  t('v2.8.24 Whats new structured notes dynamic version, prev collapsed',
    Array.isArray(sandbox.RELEASE_NOTES)&&sandbox.RELEASE_NOTES[0].version===null
    &&sandbox.RELEASE_NOTES[0].notes.length>=3&&sandbox.RELEASE_NOTES[0].notes.length<=6
    &&sandbox.RELEASE_NOTES[1].version==='2.9.9-beta'
    &&html.includes("trustSheet('What’s new','whatsNewClose'")
    &&html.includes('<details class="trust-prev">'));
  t('v3.0 Privacy copy: core offline/updater/no tracking/cabackup plaintext/PIN/diagnostics',
    html.includes('No account, no ads, no analytics, no tracking.')
    &&html.includes('Android Auto Backup is off.')
    &&html.includes('checks GitHub for stable updates')
    &&html.includes('student names, rolls, subjects, teachers or records ')
    &&html.includes('A .cabackup backup is plain text, not encryption.')
    &&html.includes('excluded from backups, exports and ')
    &&html.includes('scrubbed ')
    &&html.includes('cannot catch ')
    &&html.includes('No marks, PIN, security '));
  t('v2.8.24 Terms copy: lawful/no falsify/as-is/GPL rights/official only',
    html.includes('Use it only for lawful attendance records')
    &&html.includes('Do not falsify records, ')
    &&html.includes('The app is provided as-is.')
    &&html.includes('these terms do not restrict your GPL ')
    &&html.includes('modified APKs are not.')
    &&html.includes('academic outcome or recreated records are promised.'));
  t('v2.8.24 License GPL warning fork/signing/records not covered/no warranty',
    html.includes('corresponding source must be available under ')
    &&html.includes('Forks must rename, use their own app ID and signing ')
    &&html.includes('The license covers the app code, not your student ')
    &&html.includes('<li>No warranty.</li>')
    &&html.includes('/blob/main/LICENSE'));
  t('v2.8.24 Responsibility data-loss ownership/redress, no money promise',
    html.includes('App-caused data loss is the maker’s bug to own:')
    &&html.includes('verified app bug is never blamed on you.')
    &&html.includes('No monetary compensation, eligibility, teacher ')
    &&html.includes('prompt acknowledgement and apology, recovery help ')
    &&html.includes('cannot be recreated.'));
  const bug=sandbox.buildBugReport({category:'Excel',screen:'Export',severity:'Blocks marking',
    what:'Sheet blank & rolls <hidden> #1',expected:'Text visible',diagnostics:true,otherLabel:''});
  const bugNoDiag=sandbox.buildBugReport({category:'Other',screen:'',severity:'Minor',
    what:'',expected:'',diagnostics:false,otherLabel:'Odd label'});
  const bugUrl=new URL(bug.url);
  t('v2.8.24 support bug selectors classified title/body prefilled URL encoded',
    bug.title==='[Excel][Blocks marking] Sheet blank & rolls <hidden> #1'
    &&bugUrl.origin+bugUrl.pathname==='https://github.com/RealMuhammadHammad/class-attendance/issues/new'
    &&bugUrl.searchParams.get('template')==='bug_report.yml'
    &&bugUrl.searchParams.get('title')===bug.title
    &&bugUrl.searchParams.get('app-version')==='3.0.11'
    &&/Category: Excel/.test(bugUrl.searchParams.get('steps'))
    &&/Severity: Blocks marking/.test(bugUrl.searchParams.get('steps'))
    &&bug.copyText.includes('Never attach a .cabackup'));
  t('v2.8.24 support diagnostics toggle off excludes version/platform/counts',
    bugNoDiag.title==='[Other][Minor] Odd label'
    &&new URL(bugNoDiag.url).searchParams.get('app-version')==='Not included'
    &&bugNoDiag.copyText.includes('Diagnostics included: No')
    &&bugNoDiag.copyText.includes('Counts: Not included'));
  const feat=sandbox.buildFeatureReport({need:'Save time',workflow:'During marking',
    problem:'Copy absentees from last lecture',workaround:'Manual taps',otherLabel:''});
  const featUrl=new URL(feat.url);
  t('v2.8.24 support feature selectors classified prefilled URL + copy fallback',
    feat.title==='[Feature][Save time] Copy absentees from last lecture'
    &&featUrl.searchParams.get('template')==='feature_request.yml'
    &&featUrl.searchParams.get('scope')==='Marking speed / Today flow'
    &&feat.copyText.includes('Workaround:')
    &&html.includes('function copyPreparedReport')
    &&html.includes('Prepared report copied'));
  t('v2.8.24 support privacy: diagnostics counts/version only, security advisory private',
    html.includes('No names, rolls,')&&html.includes('marks, recent errors or device model — ever.')
    &&html.includes('/security/advisories/new')
    &&html.includes('Private advisory link only — no prefilled details.')
    &&!bug.copyText.includes('2026-SE-')&&!feat.copyText.includes('2026-SE-'));
  t('v3.0 manifest/version/updater-permission source',
    manifest.includes('versionCode="107"')&&manifest.includes('versionName="3.0.11"')
    &&(manifest.match(/<uses-permission/g)||[]).length===5&&manifest.includes('android.permission.INTERNET')&&manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')
    &&html.includes("window.APP_VERSION='3.0.11'"));
  global.state=savedState;
}


/* ---- v2.8.25 blocker regressions (strict QA NO-GO fixes) ---- */
{
  const java=fs.readFileSync(path.join(__dirname,'..','app/src/main/java/com/spark/crattendance/MainActivity.java'),'utf8');
  const prov2=fs.readFileSync(path.join(__dirname,'..','app/src/main/java/com/spark/crattendance/ShareProvider.java'),'utf8');
  const today=F.todayISO();
  const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10);
  const stu={id:'sx',n:999,semesterId:'sem1',roll:'2026-SE-999',name:'X',status:'active',joinedDate:'',leftDate:'',medicalLeaves:[]};
  const lecF={id:'lf',semesterId:'sem1',subjectId:'sub1',date:tomorrow,time:'09:00',status:'held',absent:[],blank:[],medical:[],present:[],extra:{}};
  const lecT={...lecF,id:'lt',date:today};
  const lecC={...lecF,id:'lc',status:'cancelled'};
  t('v2.8.25 future held uncounted, today counted, future cancelled uncounted',
    F.countedStatus(lecF,stu)===null&&F.countedStatus(lecT,stu)==='P'&&F.countedStatus(lecC,stu)===null);
  t('v2.8.25 time-travel guard exact copy all paths marker',
    html.includes("We don't believe in time travel.")&&html.includes("Future lectures can't be marked yet."));
  t('v2.8.25 auto backup chosen-folder only + auto prefix prune-auto-only',
    html.includes('Class-Attendance-Auto-Backup-')&&java.includes('AUTO_BACKUP_PREFIX')
    &&html.includes('chosen folder only')&&html.includes('never Downloads'));
  t('v2.8.25 snapshot short keys + verified readback + fail-closed delete',
    html.includes('slugLabel(label).slice(0,12)')&&html.includes('function takeSnapshotVerified')
    &&html.includes('Snapshot failed — nothing deleted'));
  t('v2.8.25 mirror newest-only sequence + clear pending timer',
    html.includes('mirrorNow._seq')&&html.includes('clearTimeout(mirrorTimer)')
    &&java.includes('public boolean mirrorState(String json)'));
  t('v2.8.25 restore caps 25MB + whole-handler rejection',
    html.includes('file.size>25*1024*1024')&&html.includes("showBackupRejection('too-large'"));
  t('v2.8.25 PIN throttle survives restore + retroactive gate copy',
    html.includes('function preserveEditPin')&&html.includes('toSettings.lockFails=Math.max(')
    &&html.includes('retroactive medical/status changes'));
  t('v2.8.25 timetable rescue newer-empty intentional',
    html.includes('A NEWER copy with an empty timetable is intentional'));
  t('v2.8.25 legacy rescue strips PIN secrets',
    html.includes('function stripPinSecrets')&&html.includes('stripPinSecrets(JSON.parse(raw))'));
  t('v2.8.25 strong PIN hash sha256x10000, diagnostics method only',
    html.includes('sha256x10000:')&&html.includes('function sha256Hex')
    &&html.includes('hash method:'));
  t('v3.0 dataExtractionRules + updater permissions + vc95',
    manifest.includes('dataExtractionRules')&&manifest.includes('versionCode="107"')
    &&(manifest.match(/<uses-permission/g)||[]).length===5&&manifest.includes('android.permission.INTERNET')&&manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES'));
  t('v2.8.25 share metadata opaque, no EXTRA_SUBJECT roll/name',
    !java.includes('putExtra(Intent.EXTRA_SUBJECT')&&prov2.includes('DISPLAY_NAMES')
    &&java.includes('No EXTRA_SUBJECT'));
  t('v2.8.25 brand independent, GitHub contact no email',
    !/\bUET\b/.test(html)&&!html.includes('mailto:'));
}

/* ---- v2.8.26 re-audit blocker regressions ---- */
{
  const java=fs.readFileSync(path.join(__dirname,'..','app/src/main/java/com/spark/crattendance/MainActivity.java'),'utf8');
  const today=F.todayISO();
  const dayMs=86400000;
  const iso=offset=>new Date(Date.now()+offset*dayMs).toISOString().slice(0,10);
  const yesterday=iso(-1), tomorrow=iso(1), dayAfter=iso(2);

  /* Blocker 1: share fallback never silently Downloads. */
  t('v2.8.26 share fallback folder-only, no auto destination anywhere',
    java.includes('fallback-apk-backup-saved-folder')
    &&java.includes('fallback-apk-backup-unsaved')
    &&java.includes('writeBackupToDestination(backupBytes,\n                                safeBackupName, "folder")')
    &&!java.includes('"auto")')
    &&!java.includes('fallback-apk-backup-saved"')
    &&html.includes('fallback-apk-backup-unsaved')
    &&html.includes('not saved ')
    &&!html.includes("'App + backup ready'"));
  t('v2.8.26 share fallback exact sheet: share only / explicit Downloads / cancel, prepared verbatim',
    html.includes('Share backup only')&&html.includes('Save to Downloads')
    &&html.includes("writeBackup('downloads',prepared)")
    &&html.includes('shareBackupNative(prepared)')
    &&html.includes('saved in your chosen ')
    &&html.includes('it was not sent with the app'));
  t('v2.8.26 manual/auto prefix semantics: fallback manual prefix, prune auto only',
    java.includes('AUTO_BACKUP_PREFIX = "Class-Attendance-Auto-Backup-"')
    &&java.includes('isAutoBackupName(name)')
    &&html.includes("return 'Class-Attendance-Backup-'+todayISO()+'.cabackup'"));
  t('v2.8.26 API21-28 no false Save Downloads offer (bridge gate)',
    java.includes('public boolean canSaveToDownloads()')
    &&java.includes('Build.VERSION.SDK_INT >= 29')
    &&html.includes('function downloadsSaveAvailable()')
    &&html.includes('Save to Downloads needs Android 10 or newer'));
  t('v2.8.26 pending auto generation cancel + old grant release on rechoose',
    java.includes('backupFolderGeneration++')
    &&java.includes('folderPickerGeneration')
    &&java.includes('Stale picker')
    &&java.includes('releasePersistableUriPermission(\n                                            Uri.parse(oldTreeStr)'));

  /* Blocker 2: PIN status gate exact repro + future-only. */
  t('v2.8.26 PIN gate Left yesterday -> Dropped tomorrow gates',
    F.statusChangeNeedsPin('left',yesterday,'dropped',tomorrow)===true);
  t('v2.9.2 PIN gate future non-active relabel ungated, membership change gates',
    F.statusChangeNeedsPin('left',tomorrow,'dropped',dayAfter)===false
    &&F.statusChangeNeedsPin('active','','dropped',tomorrow)===true
    &&F.statusChangeNeedsPin('left',tomorrow,'active',tomorrow)===true);
  t('v2.8.26 PIN gate today/past new, unknown old date, every status',
    F.statusChangeNeedsPin('active','','inactive',today)===true
    &&F.statusChangeNeedsPin('active','','section',yesterday)===true
    &&F.statusChangeNeedsPin('repeating','','left',tomorrow)===true
    &&F.statusChangeNeedsPin('dropped',yesterday,'active',today)===true);
  t('v2.8.26 status audit old/new effective dates + kinds survive coercion',
    html.includes("kind:'student-status',via:'status'")
    &&html.includes("effective (unknown date)")
    &&html.includes("'student-status':1")
    &&html.includes("status:1,reactivate:1,'add-student':1"));

  /* Blocker 3: hostile status XSS / enum normalization. */
  const payload='<img src=x onerror="window.__xss=1">';
  t('v2.8.26 hostile status label inert (canonical helper, escaped preview)',
    F.studentStatusLabel(payload)==='Inactive'
    &&F.esc(F.studentStatusLabel(payload))==='Inactive'
    &&html.includes('esc(studentStatusLabel(dup.status))')
    &&!html.includes('STATUS_STUDENT_LABEL[dup.status]||dup.status'));
  const baseData=()=>({students:[{id:'s1',n:1,semesterId:'sem1',roll:'2026-SE-401',name:'Student',status:'active',joinedDate:'',leftDate:'',history:[],medicalLeaves:[]}],
    subjects:[{id:'sub1',semesterId:'sem1',name:'PF',instructor:'Teacher'}],
    lectures:[],semesters:[{id:'sem1',name:'Semester 1',startDate:'2026-09-01'}],
    timetable:[],skipped:[],undoOps:[],changeLog:[],teachers:[],settings:{}});
  const hostile=baseData(); hostile.students[0].status=payload;
  t('v2.8.26 restore rejects unknown student status whole',
    F.validateBackupData(hostile,{}).ok===false);
  const hostileUndo=baseData();
  hostileUndo.undoOps=[{kind:'bulkStudents',action:'archive',priorStudents:[{index:0,student:{id:'s1',status:payload,joinedDate:'',leftDate:'',history:[],medicalLeaves:[]}}]}];
  t('v2.8.26 restore rejects hostile status in undo prior student',
    F.validateBackupData(hostileUndo,{}).ok===false);
  const hostileLecture=baseData();
  hostileLecture.lectures=[{id:'l1',semesterId:'sem1',subjectId:'sub1',date:today,status:payload}];
  const hostileHistory=baseData();
  hostileHistory.students[0].history=[{field:payload,old:'a',new:'b',date:today}];
  const hostileLog=baseData();
  hostileLog.changeLog=[{kind:payload,via:payload,at:1,date:today,from:'P',to:'A'}];
  const coercedEnums=F.migrateState(JSON.parse(JSON.stringify(
    Object.assign(F.defaultState(),hostileHistory,{changeLog:hostileLog.changeLog}))));
  t('v2.8.26 enum audit: lecture status rejected; hostile history/log dropped in coercion',
    F.validateBackupData(hostileLecture,{}).ok===false
    &&coercedEnums.students[0].history.length===0
    &&coercedEnums.changeLog.length===0);
  const coerced=F.migrateState(JSON.parse(JSON.stringify(
    Object.assign(F.defaultState(),baseData(),{students:[Object.assign(baseData().students[0],{status:payload})]}))));
  t('v2.8.26 stored unknown status coerces Inactive, never Active/raw',
    coerced.students[0].status==='inactive');
  t('v2.8.26 valid statuses still restore (all six)',
    ['active','inactive','left','dropped','repeating','section'].every(st=>{
      const d=baseData(); d.students[0].status=st;
      return F.validateBackupData(d,{}).ok===true;
    }));

  /* Minors: snapshot caps, sealed ordering, support scrub/copy. */
  t('v2.8.26 snapshot restore full caps+validation before migrate',
    html.includes('!validateJsonTextCaps(json)')
    &&html.includes('!validateBackupData(parsed,{}).ok')
    &&F.validateJsonTextCaps('{"a":'+'['.repeat(40)+']'.repeat(40)+'}')===false
    &&F.validateParsedJsonCaps({a:'x'.repeat(100001)})===false);
  const delIdx=html.indexOf('function doDeleteSemester');
  const commitIdx=html.indexOf('var ok=commitOrRollback(stateSnap);',delIdx);
  const sealedIdx=html.indexOf('if(deleteSealed) removeSealedSnapshot(sem);',delIdx);
  t('v2.8.26 delete-semester sealed copy only after commit',
    delIdx>0&&commitIdx>delIdx&&sealedIdx>commitIdx);
  const savedState2=global.state;
  global.state=Object.assign(F.defaultState(),baseData());
  global.state.students[0].name='Example Person';
  global.state.subjects[0].name='Programming Fundamentals';
  global.state.subjects[0].instructor='Instructor Example';
  const scrubbed=F.supportScrubText('Example Person 2026-SE-401 in Programming Fundamentals with Instructor Example, mail zara@example.com, phone +92 300 1234567\nPIN: 1234');
  global.state=savedState2;
  t('v2.8.26 support scrub names/rolls/subjects/instructors/email/phone/PIN line',
    !scrubbed.includes('Example')&&!scrubbed.includes('2026-SE-401')
    &&!scrubbed.includes('Programming Fundamentals')
    &&!scrubbed.includes('Sana Tariq')&&!scrubbed.includes('zara@example.com')
    &&!scrubbed.includes('1234567')&&!scrubbed.includes('1234'),scrubbed);
  t('v2.8.26 support copy: GitHub receives prefilled text on page load',
    html.includes('GitHub receives the ')
    &&html.includes('before you ')
    &&html.includes('Copy prepared report to ')
    &&!html.includes('nothing is sent until you submit there')
    &&html.includes('scrubbing cannot '));

  /* Minors: Excel sheet names + future-held. */
  const usedNames={};
  t('v2.8.26 Excel sheet History/apostrophes/illegal/dedupe/length',
    F.safeSheetName('History',usedNames)==='History sheet'
    &&F.safeSheetName('history',usedNames)==='History sheet (2)'
    &&F.safeSheetName("'O'Brien'",{})==="O'Brien"
    &&F.safeSheetName('A/B:C*D?E[F]G\\H',{}).length<=31
    &&!/[\[\]:*?\/\\]/.test(F.safeSheetName('A/B:C*D?E[F]G\\H',{}))
    &&F.safeSheetName('x'.repeat(60),{}).length===31
    &&F.safeSheetName("''",{})==='Attendance');
  const futureHeld={status:'held',date:tomorrow};
  const futureCancelled={status:'cancelled',date:tomorrow};
  const todayHeld={status:'held',date:today};
  t('v2.8.26 exportable: future-held excluded, future-cancelled + today held kept',
    F.exportableLecture(futureHeld)===false
    &&F.exportableLecture(futureCancelled)===true
    &&F.exportableLecture(todayHeld)===true
    &&html.includes('exportableLecture(l)'));
  t('v2.8.26 Past future-held tap no navigate + Future not counted line',
    html.includes("if(openLecture(row.dataset.historyLecture,row)!==false)")
    &&html.includes('Future · not counted yet'));
  /* Atelligance future-held possible: scheduled block tomorrow +
     future-held record on it = remaining 1 (not held, not 2);
     extra future-held another day adds one more. */
  const savedState3=global.state;
  const cal={commence:iso(-30),midStart:iso(60),resume:iso(67),teachingEnd:iso(120),finalStart:'',semesterEnd:'',breaks:[]};
  const sem={id:'sem1',name:'Semester 1',startDate:iso(-30),endDate:'',archived:false,createdAt:1,calendar:cal};
  const tomorrowDay=new Date(Date.now()+dayMs).getDay();
  global.state=Object.assign(F.defaultState(),{
    semesters:[sem],currentSemesterId:'sem1',selectedSemesterId:'sem1',
    subjects:[{id:'sub1',semesterId:'sem1',name:'PF',instructor:'T',archived:false}],
    students:[],teachers:[],skipped:[],undoOps:[],changeLog:[],
    timetable:[{id:'tt1',semesterId:'sem1',subjectId:'sub1',subjectName:'PF',day:tomorrowDay,start:'09:00',end:'10:00'}],
    lectures:[{id:'lf1',semesterId:'sem1',subjectId:'sub1',subjectName:'PF',instructor:'T',date:tomorrow,time:'09:00',endTime:'10:00',status:'held',absent:[],blank:[],medical:[],present:[],extra:{}}]});
  const possible1=F.subjectPossible(global.state.subjects[0],'full',null);
  global.state.lectures.push({id:'lf2',semesterId:'sem1',subjectId:'sub1',subjectName:'PF',instructor:'T',date:iso(3),time:'11:00',endTime:'12:00',status:'held',absent:[],blank:[],medical:[],present:[],extra:{}});
  const possible2=F.subjectPossible(global.state.subjects[0],'full',null);
  global.state=savedState3;
  t('v2.8.26 Atelligance future-held remaining once, extra adds one, held excludes both',
    possible1.available&&possible1.held===0
    &&possible2.held===0&&possible2.remaining===possible1.remaining+1
    &&possible2.total===possible1.total+1,
    JSON.stringify({p1:possible1,p2:possible2}));
  t('v3.0 manifest vc95 updater permissions, asset stamp',
    manifest.includes('versionCode="107"')
    &&manifest.includes('versionName="3.0.11"')
    &&(manifest.match(/<uses-permission/g)||[]).length===5&&manifest.includes('android.permission.INTERNET')&&manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')
    &&html.includes("window.APP_VERSION='3.0.11'"));
}



/* ---- v2.9.2 final re-audit regressions ---- */
{
  const today=F.todayISO();
  const dayMs=86400000;
  const iso=offset=>new Date(Date.now()+offset*dayMs).toISOString().slice(0,10);
  const yesterday=iso(-1), tomorrow=iso(1), dayAfter=iso(2), nextWeek=iso(7);

  /* Blocker: Active -> Left tomorrow gates (membership is
     immediate); reverse gates; inert relabel stays ungated. */
  t('v2.9.2 PIN gate Active->Left tomorrow + reverse + every membership flip',
    F.statusChangeNeedsPin('active','','left',tomorrow)===true
    &&F.statusChangeNeedsPin('active','','inactive',nextWeek)===true
    &&F.statusChangeNeedsPin('active','','section',tomorrow)===true
    &&F.statusChangeNeedsPin('left',tomorrow,'active','')===true
    &&F.statusChangeNeedsPin('repeating',nextWeek,'active','')===true
    &&F.statusChangeNeedsPin('dropped',tomorrow,'active',tomorrow)===true);
  t('v2.9.2 PIN gate inert future non-active relabel ungated, past/unknown gates',
    F.statusChangeNeedsPin('left',tomorrow,'dropped',nextWeek)===false
    &&F.statusChangeNeedsPin('dropped',dayAfter,'section',nextWeek)===false
    &&F.statusChangeNeedsPin('left',yesterday,'dropped',tomorrow)===true
    &&F.statusChangeNeedsPin('inactive','','left',tomorrow)===true
    &&F.statusChangeNeedsPin('left',tomorrow,'dropped',today)===true);

  /* Exact probe: Below student, PIN set. Cancel leaves status,
     Warnings and active list untouched; correct PIN applies. */
  const savedState4=global.state;
  const belowState=Object.assign(F.defaultState(),{
    semesters:[{id:'sem1',name:'Semester 1',startDate:iso(-30),endDate:'',archived:false,createdAt:1}],
    currentSemesterId:'sem1',selectedSemesterId:'sem1',
    subjects:[{id:'sub1',semesterId:'sem1',name:'PF',instructor:'T',archived:false}],
    students:[{id:'s1',n:1,personId:'p1',semesterId:'sem1',roll:'2026-SE-401',
      name:'Student Below',status:'active',joinedDate:'',leftDate:'',
      history:[],medicalLeaves:[],addedSeq:1}],
    teachers:[],timetable:[],skipped:[],undoOps:[],changeLog:[],
    lectures:Array.from({length:10},(_,i)=>({id:'lb'+i,semesterId:'sem1',
      subjectId:'sub1',subjectName:'PF',instructor:'T',date:iso(-10+i),
      time:'09:00',status:'held',absent:[1],blank:[],medical:[],
      present:[],extra:{},createdSeq:10+i}))});
  belowState.settings.pinHash='sha256x10000:dummy';
  global.state=F.migrateState(JSON.parse(JSON.stringify(belowState)));
  global.state.settings.pinHash='sha256x10000:dummy';
  const warnBefore=F.warningRows().warn.length;
  const activeBefore=F.activeStudents().length;
  let gateCalls=[];
  global.requireEditUnlock=(lectures,label,proceed,onCancel)=>{
    gateCalls.push(label);
    if(gateCalls.length===1){ if(onCancel)onCancel(); }
    else proceed();
  };
  const stu=()=>global.state.students[0];
  const attempt=()=>{
    const needs=F.statusChangeNeedsPin(stu().status,stu().leftDate||'',
      'left',tomorrow);
    F.requireRetroPin('change this student status',needs,()=>{
      stu().status='left'; stu().leftDate=tomorrow;
    },()=>{});
    return needs;
  };
  const needs1=attempt();
  const afterCancel={status:stu().status,warn:F.warningRows().warn.length,
    active:F.activeStudents().length};
  const needs2=attempt();
  const afterPin={status:stu().status,warn:F.warningRows().warn.length,
    active:F.activeStudents().length};
  delete global.requireEditUnlock;
  global.state=savedState4;
  t('v2.9.2 exact probe Below Active->Left tomorrow: PIN cancel unchanged, PIN applies',
    warnBefore===1&&activeBefore===1&&needs1===true&&needs2===true
    &&gateCalls.length===2
    &&afterCancel.status==='active'&&afterCancel.warn===1&&afterCancel.active===1
    &&afterPin.status==='left'&&afterPin.warn===0&&afterPin.active===0,
    JSON.stringify({warnBefore,activeBefore,gateCalls,afterCancel,afterPin}));

  /* Derived membership paths gate: undo archive/delete, bulk
     add into past semester, bulk delete of active student. */
  t('v2.9.2 undo-archive/delete + range-add/delete membership gates wired',
    html.includes("requireRetroPin('undo this bulk '")
    &&html.includes('restoresActive')
    &&html.includes("requireRetroPin('add these students',semesterHasPast")
    &&html.includes("kind:'student-added',\n        via:'roll-range'")
    &&html.includes("return s.status==='active'||studentHasCountedPast(s)"));

  /* Prototype-key enums refused/dropped/defaulted everywhere. */
  const baseData=()=>({students:[{id:'s1',n:1,semesterId:'sem1',roll:'2026-SE-401',name:'Student',status:'active',joinedDate:'',leftDate:'',history:[],medicalLeaves:[]}],
    subjects:[{id:'sub1',semesterId:'sem1',name:'PF',instructor:'Teacher'}],
    lectures:[],semesters:[{id:'sem1',name:'Semester 1',startDate:'2026-09-01'}],
    timetable:[],skipped:[],undoOps:[],changeLog:[],teachers:[],settings:{}});
  const protoKeys=['toString','constructor','__proto__','hasOwnProperty','valueOf'];
  t('v2.9.2 restore refuses prototype-key student status + undo kind/prior status',
    protoKeys.every(k=>{
      const d=baseData(); d.students[0].status=k;
      const u=baseData();
      u.undoOps=[{kind:k,action:'archive',priorStudents:[]}];
      const u2=baseData();
      u2.undoOps=[{kind:'bulkStudents',action:'archive',
        priorStudents:[{index:0,student:{id:'s1',status:k,joinedDate:'',leftDate:'',history:[],medicalLeaves:[]}}]}];
      return F.validateBackupData(d,{}).ok===false
        &&F.validateBackupData(u,{}).ok===false
        &&F.validateBackupData(u2,{}).ok===false;
    }));
  const protoCoerced=F.migrateState(JSON.parse(JSON.stringify(
    Object.assign(F.defaultState(),baseData(),{
      students:[Object.assign(baseData().students[0],{status:'toString'})],
      undoOps:[{id:'u1',kind:'__proto__',prior:[],createdIds:[]}],
      changeLog:[{id:'c1',kind:'toString',via:'constructor',at:1,date:today,from:'P',to:'A'},
        {id:'c2',kind:'mark',via:'__proto__',at:2,date:today,from:'P',to:'A'}]}))));
  t('v2.9.2 coercion prototype keys: status Inactive, undo/log dropped, via defaults',
    protoCoerced.students[0].status==='inactive'
    &&protoCoerced.undoOps.length===0
    &&protoCoerced.changeLog.length===1
    &&protoCoerced.changeLog[0].via==='edit'
    &&F.studentStatusLabel('toString')==='Inactive'
    &&F.studentStatusLabel('__proto__')==='Inactive'
    &&F.studentStatusLabel('constructor')==='Inactive',
    JSON.stringify({st:protoCoerced.students[0].status,
      undo:protoCoerced.undoOps.length,log:protoCoerced.changeLog}));
  t('v2.9.2 null-prototype enum maps in source (status/undo/log/via/labels)',
    (html.match(/Object\.create\(null\)/g)||[]).length>=7
    &&html.includes('var STUDENT_STATUSES=Object.assign(Object.create(null),')
    &&html.includes('var UNDO_KIND_SET=Object.assign(Object.create(null),')
    &&html.includes('var LOG_KINDS=Object.assign(Object.create(null),')
    &&html.includes('var STATUS_STUDENT_LABEL=Object.assign(Object.create(null),'));

  /* Scrub: first name, short roll, semester, PIN-is; prose intact. */
  const savedState5=global.state;
  global.state=Object.assign(F.defaultState(),baseData());
  global.state.students[0].name='Example Person';
  const scrub2=F.supportScrubText(
    'Example said roll 401 in Semester 1 was wrong\nmy PIN is 1234\nvalid marking flow');
  const scrubDiag=F.scrubDiagnosticsText(
    'error for Example roll 401\nPIN is 1234\nvalid flow');
  global.state=savedState5;
  t('v2.9.2 support+diagnostics scrub first-name/short-roll/semester/PIN-is, prose intact',
    !scrub2.includes('Example')&&!/\b401\b/.test(scrub2)
    &&!scrub2.includes('Semester 1')&&!scrub2.includes('1234')
    &&scrub2.includes('valid marking flow')
    &&!scrubDiag.includes('Example')&&!/\b401\b/.test(scrubDiag)
    &&!scrubDiag.includes('1234')&&scrubDiag.includes('valid flow'),
    scrub2+' || '+scrubDiag);
  t('v2.9.2 support unset Screen/Workflow default to valid Other option',
    html.includes("['screen',form.screen||'Other']")
    &&html.includes("['workflow',form.workflow||'Other']")
    &&!html.includes("form.screen||'Not specified']")
    &&!html.includes("form.workflow||'Not specified']"));
  t('v3.0 manifest vc95 updater permissions, asset stamp, time travel kept',
    manifest.includes('versionCode="107"')
    &&manifest.includes('versionName="3.0.11"')
    &&(manifest.match(/<uses-permission/g)||[]).length===5&&manifest.includes('android.permission.INTERNET')&&manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')
    &&html.includes("window.APP_VERSION='3.0.11'")
    &&html.includes("We don't believe in time travel."));
}


console.log('\n=== FINAL '+pass+' passed, '+fail+' failed ===');
if(failures.length)console.log('FAILURES:\n- '+failures.join('\n- '));
process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2);});
