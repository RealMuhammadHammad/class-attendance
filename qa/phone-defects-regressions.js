#!/usr/bin/env node
/* Targeted regressions: Subjects/Lectures entry weekday,
   template-only Lectures, paired-button clipping, Apple toast,
   future primary states, sheet footer audit.
   Source + extracted-function probes; no APK/package needed. */
'use strict';
const fs=require('fs'), path=require('path');
const asset=process.argv[2]||path.join(__dirname,'..','app','src','main','assets','index.html');
const html=fs.readFileSync(asset,'utf8');
const acorn=require('acorn');
const fnMap={};
for(const block of [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])){
  let ast; try{ast=acorn.parse(block,{ecmaVersion:2022});}
  catch(e){console.log('PARSE FAIL',e.message);process.exit(2);}
  for(const n of ast.body)
    if(n.type==='FunctionDeclaration') fnMap[n.id.name]=block.slice(n.start,n.end);
}
let pass=0,fail=0; const failures=[];
function t(name,cond,detail){
  if(cond){pass++;console.log('PASS',name);}
  else{fail++;failures.push(name+(detail?' :: '+detail:''));console.log('FAIL',name,detail||'');}
}
const has=s=>html.includes(s);
const contract=html.slice(html.indexOf('Phone-defect contract'));

/* --- Subjects route matrix --- */
t('route: deliberate Attendance tab entry resets List; Subjects popup entry resets segment',
  has("if(deliberateSwitch&&name==='attendance'&&")&&
  has("attendanceView='list';")&&
  has('resetSubjectsOnOpen')&&
  has('var deliberateSwitch=!restoring&&currentView!==name&&')&&
  has('!(opts&&opts.returnToOrigin);'));
t('route: swipe commit uses showView deliberate switch',
  /showView\(NAV_ORDER\[targetIdx\],dir,true,/.test(html));
t('route: active Attendance retap resets List + renders + tops',
  has("if(currentView==='attendance'&&")&&
  has("attendanceView='list';")&&has('clearTabScrollMemory();'));
t('route: cold open resets segment, weekday today, search/view kept',
  has('Cold open: Subjects segment and timetable weekday start')&&
  has("subjectsSegment='subjects';\n      timetableDay=new Date().getDay();")&&
  has("uiSetVal('subjectSearch',ui.subjects.search||'');"));
t('route: process restore keeps exact segment (restore flag, no reset)',
  has('subjectsSegment=ui.subjects.segment;')&&
  has("showView(view,null,null,{restore:true});")&&
  has('var restoring=!!(opts&&opts.restore);'));
t('route: detail Back returnToOrigin preserves Lectures origin',
  has('{preserveOutgoingScroll:true,returnToOrigin:true}')&&
  has('exact weekday')&&has('process restore'));
t('route: explicit Lectures deep link lands Lectures today',
  has("openSubjectsPage(opener,{segment:'timetable'});")&&
  has("subjectsSegment=opts.segment==='timetable'?'timetable':'subjects';"));
t('route: deliberate Attendance entry resets List, cached instant no skeleton',
  has("if(deliberateSwitch&&name==='attendance'&&")&&
  has("(deliberateSwitch&&name==='attendance')){")&&
  has('warmAttendanceListCache')&&
  has('attendanceListCacheValid')&&
  !has('viewer-skeleton'));
t('route: explicit Lectures segment entry resets weekday today',
  has("if(next==='timetable'&&!opts.keepWeekday)")&&
  has('Explicit Lectures entry always starts on today'));
t('route: explicit weekday survives detail Back, not tab re-entry',
  has('explicit weekday choice survives detail Back')&&
  has('{preserveOutgoingScroll:true,returnToOrigin:true}'));
t('route: midnight rollover weekday today unless sheet/detail origin',
  has('Lectures weekday follows the calendar across midnight')&&
  has('!modalOpen&&!openPopupName&&!currentLectureId'));
t('lectures: template only, no occurrence picker/history dump',
  !has('openTimetableOccurrenceSheet')&&!has('tt-occ')&&
  !has('Older lectures')&&!has('Mark past lecture')&&
  !has('Edit past lecture')&&
  has('Lectures is the weekly timetable template only')&&
  has('never dated occurrence history'));
t('lectures: today Mark/Open only, past/future no action label',
  has("if(ttWeekdayRelation(block.t.day)!=='today') return null;")&&
  has("label:'Open'")&&has("label:'Mark'")&&
  !has("label:'Edit'")&&!has("label:'Past'")&&!has("label:'View'"));
t('lectures: no duplicate chevron beside today action',
  has('No chevron beside the action')&&
  !has('data-tt-slot-chev')&&!has('tt-chev'));
t('lectures: hold Edit slot/subject/Export/Mark extra distinct',
  has("' Edit slot</button>'")&&has("' Edit subject</button>'")&&
  has("' Export this subject</button>'")&&
  has("' Mark extra lecture</button>'")&&
  has("var extraRow=relation!=='future'"));
t('sheets: list/info X header, no giant Close footer',
  has("sheetHeadX(title,'subjectActionClose')")&&
  has("'batchFilesClose')")&&
  has("sheetHeadX('Diagnostics','diagnosticsClose')")&&
  has("sheetHeadX('Prepared report','supportPreparedClose')")&&
  has("sheetHeadX(student.name+' — status','stCancel')")&&
  !has('id="ttOccClose"'));
t('sheets: footer seal scroll/focus room, action Cancel kept',
  contract.includes('overscroll-behavior:contain;')&&
  contract.includes('scroll-padding-bottom:calc(196px + var(--bottom-pad))')&&
  contract.includes('scroll-margin-bottom:calc(112px + var(--bottom-pad))')&&
  has('Action sheets keep the separate Apple Cancel'));
t('status counts: number semantic, noun muted, chevron dark contrast',
  has('st-num')&&
  has('.status-line .st-num{font-weight:700')&&
  has('.subject-chev{color:#8e8e93}'));
t('siblings audited unchanged: Export prefill, Add draft, forecast lead scope',
  has('requestedExportMode=opener.dataset.exportMode;')&&
  has('box._addStudentsMode')&&
  has('studentForecastScope=scope;')&&
  has('leadForecastScope(cal,todayISO())'));

/* --- Paired buttons / PIN --- */
t('paired: final contract wraps, min-width 0, no fixed height/ellipsis',
  contract.includes('.modal .actions>.btn,.card .btn-grid>.btn,')&&
  contract.includes('#backfillPanel .bf-actions>.btn')&&
  contract.includes('min-width:0;height:auto;min-height:50px;max-height:none;')&&
  contract.includes('white-space:normal;overflow:visible;')&&
  contract.includes('text-overflow:clip;overflow-wrap:anywhere'));
t('paired: segmented + sheet rows share no-clip rule',
  contract.includes('.segmented button,.sheet-actions>.btn,.sheet-cancel>.btn{'));
t('paired: disabled grey state on every paired surface',
  contract.includes('#backfillPanel .bf-actions>.btn:disabled{')&&
  contract.includes('opacity:.38;pointer-events:none'));
t('PIN: grouped inset rows, short labels, Remove red row (defect 95)',
  has('class="pin-group"')&&
  has('aria-label="Change edit PIN">')&&
  has("?'Recovery question':'Add recovery question'")&&
  has('id="pinRemove">')&&
  has('.pin-row.is-danger{color:var(--absent)}'));

/* --- Toast component --- */
t('toast: compact floating squircle, safe margins, hairline, subtle shadow',
  contract.includes('width:min(440px,calc(100vw - 32px))')&&
  contract.includes('border-radius:16px;')&&
  contract.includes('border:.5px solid rgba(255,255,255,.14);')&&
  contract.includes('box-shadow:0 10px 30px rgba(0,0,0,.22);')&&
  contract.includes('text-align:left;'));
t('toast: no red sliver / accent edge anywhere',
  !html.includes('inset 3px')&&
  contract.includes('.toast.is-error{color:#ffffff;'));
t('toast: above sheet footer, never header; picker above picker sheet',
  contract.includes('body.modal-open .toast{top:auto;')&&
  contract.includes('bottom:calc(188px + var(--bottom-pad))}')&&
  contract.includes('body.picker-open .toast{z-index:190;')&&
  !contract.includes('body.modal-open .toast{bottom:auto;top:'));
t('toast: bare icon + title/subtitle structure, dark surface',
  has("iconEl.className='toast-icon';")&&
  has("title.className='toast-title';")&&
  has("sub.className='toast-subtitle';")&&
  contract.includes('@media(prefers-color-scheme:dark)')&&
  contract.includes('.toast-icon{flex:none;display:inline-flex;'));
t('toast: all variants one component (success/error/undo/action)',
  has('function renderToast(msg,kind,actionLabel,actionFn){')&&
  has("renderToast(msg,kind,null,null);")&&
  has("renderToast(msg,null,'Undo'")&&
  has('renderToast(msg,null,label,fn);')&&
  has("kind==='error'?'alert':'check'")&&
  has("actionLabel?'undo':"));
const toastSrc=['toastParts','toastIconSVG'].map(n=>{
  if(!fnMap[n]){console.log('EXTRACT FAIL',n);process.exit(2);}
  return fnMap[n];
}).join('\n');
const TF=eval(toastSrc+';({toastParts,toastIconSVG})');
const exact=TF.toastParts("We don't believe in time travel. Future lectures can't be marked yet.");
t('toast: exact time-travel title/subtitle/clock icon',
  exact.title==="We don't believe in time travel."&&
  exact.subtitle==="Future lectures can't be marked yet."&&
  exact.icon==='clock'&&TF.toastIconSVG('clock').includes('<circle'));
const split=TF.toastParts('Not saved — save a backup now');
t('toast: generic two-part message title/subtitle split',
  split.title==='Not saved'&&split.subtitle==='save a backup now');
t('toast: single message title only, text wraps',
  TF.toastParts('Excel ready').subtitle===''&&
  contract.includes('.toast-title{display:block;font-weight:600;overflow-wrap:anywhere}'));

/* --- Future primary states (extracted refreshBackfillPrimary) --- */
if(!fnMap.refreshBackfillPrimary){console.log('EXTRACT FAIL refreshBackfillPrimary');process.exit(2);}
function futureProbe(date,dup){
  const els={};
  const mk=()=>({value:'',textContent:'',disabled:false,hidden:false,
    attrs:{},setAttribute(k,v){this.attrs[k]=v;}});
  ['startMarkingBtn','markSubject','markDate','markTime','markEndTime',
   'cancelLectureBtn','bfFutureNote'].forEach(id=>els[id]=mk());
  els.markSubject.value='sub1'; els.markDate.value=date;
  els.markTime.value='09:00'; els.markEndTime.value='10:00';
  global.$=id=>els[id];
  global.isReadOnly=()=>false;
  global.activeSubjects=()=>[{}]; global.activeStudents=()=>[{}];
  global.findDuplicate=()=>dup;
  global.isFutureDateStr=d=>d>'2026-12-26';
  eval(fnMap.refreshBackfillPrimary+';refreshBackfillPrimary();');
  return els;
}
let p=futureProbe('2026-12-27',[]);
t('future backfill: Continue disabled grey, note shown, cancelled enabled',
  p.startMarkingBtn.disabled===true&&
  p.startMarkingBtn.attrs['aria-disabled']==='true'&&
  p.bfFutureNote.hidden===false&&
  p.cancelLectureBtn.disabled===false&&p.cancelLectureBtn.hidden===false&&
  p.startMarkingBtn.textContent==='Continue to marking');
p=futureProbe('2026-12-26',[]);
t('today backfill: Continue re-enabled, note hidden',
  p.startMarkingBtn.disabled===false&&p.bfFutureNote.hidden===true);
p=futureProbe('2026-12-20',[]);
t('past backfill: Continue enabled, note hidden',
  p.startMarkingBtn.disabled===false&&p.bfFutureNote.hidden===true);
p=futureProbe('2026-12-27',[{status:'cancelled'}]);
t('future cancelled duplicate: View enabled, note hidden',
  p.startMarkingBtn.disabled===false&&p.bfFutureNote.hidden===true&&
  p.startMarkingBtn.textContent==='View cancelled lecture');
p=futureProbe('2026-12-27',[{status:'held'}]);
t('future held duplicate: Open disabled, note shown',
  p.startMarkingBtn.disabled===true&&p.bfFutureNote.hidden===false&&
  p.startMarkingBtn.textContent==='Open lecture');
t('future inline exact copy in backfill + Edit lecture',
  (html.match(/future-note/g)||[]).length>=4&&
  has('id="bfFutureNote"')&&has('id="elFutureNote"')&&
  has("Future lectures can't be marked yet.</p>"));
t('future Edit lecture: Save disabled held, cancelled allowed, re-enable listener',
  has('var syncEditFuture=function(){')&&
  has("lec.status!=='cancelled'&&")&&
  has("$('elSave').disabled=futureHeld;")&&
  has("$('elDate').addEventListener('change',syncEditFuture);")&&
  has("if(lec.status!=='cancelled'&&futureHeldBlocked(date,'held'))"));
t('future attempted paths still exact toast guard',
  has('function futureHeldBlocked(date,status){')&&
  has('"We don\'t believe in time travel. "'));

/* --- Defect 10: roster filter chip label+count one line --- */
t('roster chips: content-sized grow, no equal-width squeeze wrap',
  has('#rosterFilter>.chip{flex:1 0 auto;min-width:max-content;')&&
  has('white-space:nowrap;line-height:1}'));
t('roster chips: equal height stretch, 44px target',
  has('#rosterFilter{align-items:stretch}')&&
  has('min-height:44px;padding:0 12px'));
t('chips global: inline-flex label+count centred one baseline',
  has('.chip{display:inline-flex;align-items:center;justify-content:center;gap:6px}')&&
  has('#rosterFilter .chip-count{line-height:1}'));
t('segmented count badge centred inline-flex',
  has('.segmented .menu-badge{display:inline-flex;align-items:center;justify-content:center}'));
t('roster chips: aria-label carries count + student noun',
  has("ch.setAttribute('aria-label',label+', '+counts[f]+' '+noun)")&&
  has("var noun=counts[f]===1?'student':'students'")&&
  has('aria-label="Medical leave students"'));
t('roster row scrolls sideways instead of wrapping at large font',
  has('#rosterFilter{display:flex;flex-wrap:nowrap;gap:8px;')&&
  has('overflow-x:auto'));

/* --- Defects 91-93: sticky tab search, bottom clearance,
   nav roll hysteresis (More screenshot) --- */
t('91 tab search sticks under compact bar, opaque band',
  has('#view-students>.field,#view-more>.more-search-field{')&&
  has('position:sticky;top:calc(52px + env(safe-area-inset-top,0px));')&&
  has('z-index:55;background:var(--bg);'));
t('91 Attendance controls stick, Sheet immersive untouched',
  has('#attendanceViewerRoot .viewer-controls{')&&
  has('body.sheet-immersive #attendanceViewerRoot .viewer-controls{\n  position:static}'));
t('91 Subjects popup search sticks under popup head',
  has('#popup-subjects .subjects-search-field{')&&
  has('position:sticky;top:0;z-index:5;background:var(--bg);'));
t('92 bottom clearance nav+float gap+safe+breathing, scroll padding',
  has('main{padding-bottom:calc(var(--chrome-bottom) +\n  var(--bottom-pad) + 48px);')&&
  has('scroll-padding-bottom:calc(var(--chrome-bottom) +\n  var(--bottom-pad) + 48px)}'));
t('93 nav roll transform/opacity, slow reveal, fast hide',
  has('.bottomnav{transition:transform .48s cubic-bezier(.32,.72,0,1),')&&
  has('body.chrome-hidden .bottomnav{opacity:0;')&&
  has('transition:transform .32s cubic-bezier(.32,.72,0,1),'));
t('93 hysteresis: top always, hide 28 down past 56, reveal 12 up',
  has('if(y<=24){')&&
  has('if(y>56&&chromeDownAccum>=28) hideChrome();')&&
  has('if(chromeUpAccum>=12) revealChrome();')&&
  has('if(maxScroll<28) return true;'));
t('93 Sheet immersive never rolls nav',
  has("if(document.body.classList.contains('sheet-immersive')) return;")&&
  has("if(document.body.classList.contains('sheet-immersive')){\n    if(chromeHidden) revealChrome(true);"));

/* --- Defect 94: one header system everywhere --- */
t('94 popup header grid 1fr auto 1fr, 52px bar token',
  has('grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)!important;')&&
  has('--head-h:52px;--head-side:8px;--head-title:17px'));
t('94 parent left fixed, title centred same baseline, actions right 44 slots',
  has('.popup-head .popup-back,.popup-head .stats-back{')&&
  has('justify-self:start;max-width:100%;height:44px')&&
  has('justify-self:center;text-align:center;')&&
  has('.popup-head-actions>*{flex:none;width:44px;height:44px;')&&
  has('.popup-head-actions:empty{display:flex!important;width:44px}'));
t('94 subtitle under title only, absolute, body reserves line',
  has('.popup-title-block .head-count{position:absolute;top:22px;')&&
  has('left:50%;transform:translateX(-50%)')&&
  has('.popup-body{padding-top:36px}'));
t('94 roster + tab compact title same grid/centre/baseline',
  has('body.roster-open .topbar-inner{display:grid!important;')&&
  has('body.roster-open #view-mark.active .compact-title{')&&
  has('top:calc(env(safe-area-inset-top,0px) + 15px);'));

/* --- Daily auto backup: chosen folder, 1/day, keep 7 auto-only --- */
const javaPath=path.join(__dirname,'..','app','src','main','java',
  'com','spark','crattendance','MainActivity.java');
const java=fs.existsSync(javaPath)?fs.readFileSync(javaPath,'utf8'):'';
t('daily policy: cadence daily, perDay 1, keepLatest 7, verify before prune',
  has("cadence:'daily',perDay:1,keepLatest:7,")&&
  has('verifyReadbackBeforePrune:true')&&
  has('pruneManual:false'));
t('daily copy: prompt, Help, Privacy, What\u2019s new',
  has("title:'Automatic daily backup'")&&
  has("'Automatic daily','One a day in your chosen folder, latest 7 kept; manual backups never deleted.")&&
  has("'Automatic backup writes one verified copy a day '")&&
  has("'Automatic backup is daily now: one verified .cabackup '"));
t('daily status row + failure status renderer',
  has('id="autoBackupStatusText"')&&
  has('function renderAutoBackupStatus(){')&&
  has("el.textContent='Failed '+fmt(st.statusAt)+' \u2014 Save backup';"));
t('daily Java: keep 7, same-local-day gate, failure retry only',
  java.includes('AUTO_BACKUPS_KEPT = 7')&&
  java.includes('sameLocalDay(last, now)')&&
  java.includes('PREF_LAST_AUTO_STATUS'));
t('daily Java: readback verify precedes prune, auto prefix only',
  java.indexOf('verifyWrittenBackup(doc,')>=0&&
  java.indexOf('verifyWrittenBackup(doc,')<
    java.indexOf('for (int i = AUTO_BACKUPS_KEPT;')&&
  java.includes('if (!isAutoBackupName(name)) continue;')&&
  java.includes('name.startsWith(AUTO_BACKUP_PREFIX)'));
t('daily Java: status bridge, no weekly success toast',
  java.includes('public String autoBackupStatus()')&&
  !java.includes('Weekly backup saved')&&
  java.includes('Daily backup failed'));

/* --- Defect 95: Edit PIN grouped rows, no giant CTAs --- */
t('95 PIN grouped inset rows status+actions, hairlines, chevrons, red remove',
  has('.pin-group{background:var(--surface);border-radius:20px;')&&
  has('<span class="pin-label">Edit PIN</span>')&&
  has('<span class="pin-value">On</span>')&&
  has('class="pin-row is-danger" type="button" id="pinRemove"')&&
  has('#pinCard{background:transparent;padding:0;'));
t('95 no giant PIN buttons; Preferences revert red row',
  !has('class="btn soft block" type="button" id="pinSet"')&&
  !has('<div class="pin-actions">')&&
  has('class="pin-row" type="button" id="prefResetBtn"'));

console.log('\n=== PHONE DEFECTS '+pass+' passed, '+fail+' failed ===');
if(failures.length)console.log('FAILURES:\n- '+failures.join('\n- '));
process.exit(fail?1:0);
