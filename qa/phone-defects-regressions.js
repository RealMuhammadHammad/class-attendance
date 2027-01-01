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
  has("'Recovery question'")&&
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
  has("copy refreshes as records change")&&
  has("Automatic backup keeps today")&&
  has("'Automatic backup is daily now: one verified .cabackup '"));
t('daily status row + failure status renderer',
  has('id="autoBackupStatusText"')&&
  has('function renderAutoBackupStatus(){')&&
  has("appLogReasonText(st.reason||'unknown')"));
t('daily Java: keep 7 days, hash refresh gate, failure status',
  java.includes('AUTO_BACKUPS_KEPT = 7')&&
  java.includes('PREF_LAST_AUTO_HASH')&&
  java.includes('PREF_LAST_AUTO_STATUS'));
t('daily Java: readback verify precedes prune, auto prefix only',
  java.indexOf('verifyWrittenBackup(doc,')>=0&&
  java.indexOf('verifyWrittenBackup(doc,')<
    java.indexOf('keptDays')&&
  java.includes('if (!isAutoBackupName(name)) continue;')&&
  java.includes('name.startsWith(AUTO_BACKUP_PREFIX)'));
t('daily Java: status bridge, no weekly success toast',
  java.includes('public String autoBackupStatus()')&&
  !java.includes('Weekly backup saved')&&
  java.includes('__autoBackupResult'));

/* --- Defect 95: Edit PIN grouped rows, no giant CTAs --- */
t('95 PIN grouped inset rows status+actions, hairlines, chevrons, red remove',
  has('.pin-group{background:var(--surface);border-radius:20px;')&&
  has('Protects changes to finished lectures.')&&
  !has('<span class="pin-value">On</span>')&&
  has('class="pin-row is-danger" type="button" id="pinRemove"')&&
  has('#pinCard{background:transparent;padding:0;'));
t('95 no giant PIN buttons; Preferences revert red row',
  !has('class="btn soft block" type="button" id="pinSet"')&&
  !has('<div class="pin-actions">')&&
  has('class="pin-row" type="button" id="prefResetBtn"'));

/* --- Defects 37-40: logs/shared folder/daily failure/toast --- */
t('37 logs: last200 fixed codes, copy/share/clear, tap Failed opens Logs',
  has('id="appLogsBtn"')&&has('id="autoBackupStatusRow"')&&
  has('function openAppLogs()')&&has("id=\"appLogsCopy\"")&&
  has("id=\"appLogsShare\"")&&has("id=\"appLogsClear\"")&&
  java.includes('while (arr.length() > 200)')&&
  java.includes('public String getAppLogs()')&&
  java.includes('public void clearAppLogs()'));
t('37 logs privacy: allowlist actions/reasons, no record payload fields',
  has("var actions={backup:1,restore:1,updater:1,install:1,export:1,folder:1}")&&
  has('function appLogSentence(e)')&&
  java.includes('safeLogCode(action, "app")')&&
  !java.includes('logAppEvent("backup", "failed", backupJson)'));
t('37 logs cover backup restore updater install export',
  has("logAppEvent('backup'")&&has("logAppEvent('restore'")&&
  has("logAppEvent('updater'")&&has("logAppEvent('install'")&&
  has("logAppEvent('export'"));
t('38 daily fallback payload+wrapper checksums canonical',
  java.includes('backup.put("checksum", simpleHash(jsCanonicalJson(data, false)))')&&
  java.includes('wrapper.put("checksum", simpleHash(jsCanonicalJson(payload, false)))'));
t('38 daily failure reason status, one transient retry, web result',
  java.includes('PREF_LAST_AUTO_REASON')&&
  java.includes('for (int attempt = 0; attempt < 2; attempt++)')&&
  java.includes('"verify-failed"')&&java.includes('__autoBackupResult')&&
  has('window.__autoBackupResult=function(ok,reason)'));
t('39 one shared backup-folder state native push + visibility/focus',
  has('var backupFolderState=undefined')&&
  has('function refreshBackupFolderState(render)')&&
  has('window.__backupFolderChanged=function(chosen)')&&
  java.includes('pushBackupFolderState();')&&
  has("document.addEventListener('visibilitychange'")&&
  has("window.addEventListener('focus'"));
t('39 shared state renders Today Getting started Backup status',
  has('renderFirstRun();')&&has('renderBackupFolder();')&&
  has('renderAutoBackupStatus();')&&has('renderToday();'));
t('40/104 toast above nav tap swipe dismiss never title',
  has('Defects 40/104: one global toast place')&&
  has('bottom:calc(var(--chrome-bottom) + var(--bottom-pad) + 24px)!important')&&
  !has('.toast{top:calc(var(--chrome-top)')&&
  has('(Math.abs(dx)<8&&Math.abs(dy)<8)) dismissToast()')&&
  has('Math.abs(dx)>48||Math.abs(dy)>32'));

/* --- Post-release items 1-36 (27 Dec 2026) --- */
t('01 roll format asked first setup before students',
  has("step(rollDone,'1','Roll format")&&has('function rollFormatModal')&&
  has('Use this format')&&has('rollFormatSet=true'));
t('02 roll range editable bulk add skip existing names in order',
  has('Roll range')&&has('function rangePlan()')&&
  has('will be added')&&has('Already added')&&
  has('Extra rolls')&&has('Skip these rolls'));
t('03 superseded by 108 revert above save fills draft',
  has('prefDraft[k]=PREF_DEFAULTS[k]')&&
  !has("toast('Defaults restored')"));
t('04 paste preview removed with paste list',
  !has('function renderBulkPreview'));
t('05 drafts persist page switch minimise kill no secrets',
  has('range:(typeof rangeDraft')&&
  has('studentSelect:')&&has('preferences:')&&
  has("window.addEventListener('pagehide',persistUiState)"));
t('06 open backup folder direct file manager plain failure',
  has('Open backup folder')&&has('function openBackupFolderDirect()')&&
  !has('openBackupFolderSheet')&&has("callBridge('openBackupFolder')")&&
  java.includes('public boolean openBackupFolder()')&&
  java.includes('vnd.android.document/directory'));
t('07 text field focus soft no boxy outline selection grey',
  has('input:focus,textarea:focus,select:focus{outline:none!important')&&
  has('::selection{background:rgba(120,120,128,.32)'));
t('08 selection first tap patches row only no rerender',
  has('Patch only this row + counts')&&
  has("b.setAttribute('aria-pressed',String(on))"));
t('09 selection no stutter batch tick preserves scroll focus',
  has('Patch this row + count in place')&&
  has('if(body) body.scrollTop=y;'));
t('10 selection position held enter and select all',
  has("var y=(typeof appScrollY==='function')?appScrollY():0;\n  renderStudents();"));
t('11 selection and position survive tab switch',
  has('Selection survives a tab switch')&&
  has('studentSelectScrollY=appScrollY()')&&
  !has('Leaving Students ends selection mode'));
t('12 slots inside new subject setup save once',
  has('id="pendingAddSlot"')&&has('pendingSlotError(pendingSlots)')&&
  has('state.timetable.push({id:uid(),\n          semesterId:state.selectedSemesterId,\n          subjectId:newSub.id'));
t('13 one shared subject menu list overview lectures',
  has('function openSubjectStatsMenu(subject){\n  if(!subject) return;\n  openSubjectMenu(subject.id')&&
  has('function openTimetableSubjectMenu(el)')&&
  has("data-tt-menu-action=\"archive\""));
t('19 superseded by 112 bulk subjects fully removed',
  !has('bulkSubjectsModal')&&!has('Add multiple subjects')&&
  !has('Use pasted list')&&has('subjectFormModal(null)'));
t('20 picker wheels endless loop recenter',
  has('Endless hour/minute wheels')&&has('Silent recenter near either end')&&
  has('var CYCLES=7, MID=3;'));
t('21 smart end time start plus hour flip ampm validate',
  has('Smart end time everywhere')&&has('flipAmpm()')&&
  has("return 'End must be after start.';"));
t('22 one sheet at a time picker replaces modal visually',
  has('body.picker-open #modalBackdrop{visibility:hidden!important}')&&
  has('.picker-backdrop.open{background:var(--bg)!important}'));
t('23 sheets flush bottom safe area inside',
  has('.picker-backdrop{align-items:flex-end!important;padding:0!important}')&&
  has('.modal-backdrop{align-items:flex-end!important;padding:0!important}'));
t('24 no redundant toast result visible slot subject student',
  has("if(keptClash) toast('Saved with clash');")&&
  !has("toast(isNew?'Subject added'")&&
  !has("toast(isNew?'Student added'"));
t('25 toast tap swipe dismiss global',
  has('(Math.abs(dx)<8&&Math.abs(dy)<8)) dismissToast()'));
t('26 none none today values one right column',
  has('.stat-row{grid-template-columns:minmax(0,1fr) minmax(0,auto) 12px!important}')&&
  has('visibility:hidden">›</span></div>'));
t('27 first start cute popup not full page',
  has('first-start-card')||has('firstStart'));
t('28 updates screen clean no screaming duplicate footer',
  has('Defect 105: one calm status row')&&has('updates-page'));
t('34 student stats one calm empty state no empty bars',
  has('ss-calm-empty')&&has('ss-subj-row is-empty'));
t('36 student stats right text no clip partial names only',
  has('.ss-subj-row.is-empty .ss-subj-pct'));

t('42 superseded by 112 plus opens add subject directly',
  !has('addSubjectChoiceModal')&&!has('Add one subject')&&
  has("$('addSubjectBtn').addEventListener('click'"));
t('43 ampm two state only hour minute endless flip at 12',
  has("wheelHTML('wheelAmpm','AM or PM',['AM','PM'],function(v){ return v; },1)")&&
  has("if(key==='ampm') return v==='PM'?1:0;")&&
  has('flipAmpm()')&&has('var CYCLES=7, MID=3;'));
t('44 form labels outside focus control only grouped slot rows',
  has('.field:focus-within,.student-form-group .field:focus-within{\n  background:transparent!important')&&
  has('class="pending-slot"')&&has('Remove time slot')&&
  has('Time slots')&&has('Add time slot'));

t('45 add students segmented two panes initial mode synced',
  has('class="segmented" role="group" aria-label="How to add students"')&&
  has('setMode(mode);'));
t('46 pane switch hides others blur focus no black outline',
  has("['addPaneSingle','addPaneRange']")&&
  has('input[type=number]:focus{outline:none!important'));
t('47 range names box supersedes preview row editing blank ok',
  !has('data-range-name=')&&!has('data-range-toggle=')&&
  !has('Paste names in order (optional)')&&
  has('blank allowed: no fake name invented')&&
  !has("||('Student '+n)"));

t('48-55 apple audit forms grouped sentence labels one focus',
  has('Apple+ audit 48-85')&&has('text-transform:none!important')&&
  has('textarea{resize:none!important}'));
t('93 students plus opens add students directly no choice sheet',
  !has('function addStudentChoiceModal')&&!has('By roll range')&&
  has("$('addStudentBtn').addEventListener('click',function(){ haptic('tick'); addStudentsModal(); });")&&
  has("mode=semesterStudents().length?'single':'range'"));
t('65-70 picker hairlines toast chips squircle segmented 44',
  has('.wheel-band{background:transparent!important')&&
  has('.toast{border-radius:16px!important}')&&
  has('.segmented{height:44px!important'));

t('86 segmented swipe two modes both directions no stuck draft tap',(()=>{
  const m=html.match(/var MODE_ORDER=\[([^\]]+)\]/);
  if(!m) return false;
  const order=m[1].split(',').map(x=>x.trim().replace(/'/g,''));
  const step=(mode,dx)=>{const i=order.indexOf(mode);return order[i+(dx<0?1:-1)]||null;};
  /* left,next / right,previous through all three, ends resisted */
  return JSON.stringify(order)==='["range","single"]'&&
    step('range',-40)==='single'&&step('single',-40)===null&&
    step('single',40)==='range'&&step('range',40)===null&&
    has("mode==='range'?'addPaneRange'")&&
    has('idx>=MODE_ORDER.length-1&&s.dx<0')&&
    has("$('addModeRange').onclick")&&!has('addModeBulk')&&
    has("$('addModeSingle').onclick")&&
    has('both panes stay in the DOM, so typed input survives switching');
})());

t('87 open backup folder document uri itself name shown parent never',(()=>{
  const open=java.slice(java.indexOf('public boolean openBackupFolder()'),
    java.indexOf('public String backupFolderName()'));
  return open.indexOf('buildDocumentUriUsingTree')>=0&&
    open.indexOf('buildDocumentUriUsingTree')<open.indexOf('setDataAndType(tree')&&
    open.includes('FLAG_GRANT_PREFIX_URI_PERMISSION')&&
    java.includes('backupFolderDisplayName()')&&
    has("callBridge('backupFolderName')")&&has('Open backup folder');
})());
t('88 daily failed plain reason tap sheet manual folder satisfies stale cleared',
  has('function openAutoBackupFailure()')&&
  has('Reason was not saved by the older version')&&
  !has("||'See Logs for details'")&&
  has("addEventListener('click',openAutoBackupFailure)")&&
  java.includes('markDailySatisfiedByVerifiedBackup()')&&
  java.includes('.remove(PREF_LAST_AUTO_STATUS)'));

t('89 logs plain sentences dedupe compact actions no false success',
  has('function appLogSentence(e)')&&has('function dedupedAppLogs()')&&
  has('Daily backup saved')&&has('Folder choice cancelled')&&
  has('class="app-log-actions"')&&
  !has("esc(e.action)+' · '+esc(e.result)")&&
  (java.match(/logAppEvent\("folder", "info", "picker-cancelled"\)/g)||[]).length===1);

t('90 superseded by 107 direct open accepted tradeoff',(()=>{
  const render=html.slice(html.indexOf('function renderBackupFolder()'),
    html.indexOf('function reportNativePrompt'));
  return has("Item 107 (supersedes defect 90 by Spark's choice)")&&
    render.includes('openBtn.onclick=function(){ openBackupFolderDirect(); }')&&
    !has('listBackupFolderFiles')&&!java.includes('listBackupFolderFiles');
})());

t('91 logs in more not backup search finds failed route returns backup',(()=>{
  const more=html.slice(html.indexOf('id="moreNormal"'),
    html.indexOf('<div class="popup-page" id="popup-backup"'));
  const backup=html.slice(html.indexOf('id="popup-backup"'),
    html.indexOf('id="popup-security"'));
  return (html.match(/id="appLogsBtn"/g)||[]).length===1&&
    more.includes('id="appLogsBtn"')&&
    more.indexOf('Data status')<more.indexOf('id="appLogsBtn"')&&
    more.indexOf('id="appLogsBtn"')<more.indexOf('Preferences')&&
    !backup.includes('appLogsBtn')&&!backup.includes('>Logs<')&&
    has("{label:'Logs',path:'More',icon:'list',action:'logs'")&&
    has("if(entry.action==='logs'){ openAppLogs(); return; }")&&
    /* Failed route unchanged: sheet over Backup, close returns there */
    has("$('autoFailLogs').onclick=openAppLogs;")&&
    has('function openAppLogs()')&&
    has("$('appLogsBtn')")&&
    has('addEventListener(\'click\',openAppLogs)');
})());


/* Defect 92: Spark's exact Roll-range layout + plan behaviour,
   exercised on the extracted real functions. */
const rangeSandbox=(()=>{
  const names=['norm','cleanText','cleanName','nameLengthError','plural','prefInt',
    'prefSettings','rollDigits','rollExampleNumber','cleanRollPrefix',
    'rollPrefix','padRollNumber','rollNumberPart','normalizeRoll',
    'rollDigitsError','parseRollInput','rollKey','emptyRangeDraft',
    'rangeDraft','rangeBoxRolls','rangePlan'];
  const src=names.map(n=>fnMap[n]).join('\n');
  const factory=new Function('existingRolls',`
    var NAME_LIMIT=100, SUBJECT_NAME_LIMIT=200;
    var PREF_DEFAULTS={rollPrefix:'2026-SE-',rollDigits:3};
    var state={settings:{rollPrefix:'2026-SE-',rollDigits:3}};
    var addStudentsDraft={range:null};
    function duplicateRoll(roll){
      return existingRolls.some(r=>rollKey(r)===rollKey(roll))
        ? {roll:roll} : null;
    }
    ${src}
    return {
      plan:function(draft){ addStudentsDraft.range=draft; return rangePlan(); },
      draft:function(draft){ addStudentsDraft.range=draft; return rangeDraft(); }
    };`);
  return factory;
})();
function rangePlanWith(draft,existing){
  return rangeSandbox(existing||[]).plan(draft);
}
t('92/93 range layout order extra skip names preview read-only',(()=>{
  const fields=html.slice(html.indexOf('function rangeFieldsHTML()'),
    html.indexOf('function renderRangePreview'));
  const order=['id="rangeFrom"','id="rangeTo"','id="rangeOutsiders"',
    'id="rangeExcluded"','id="rangeNames"','id="rangePreview"',
    'id="rangeSave"'].map(id=>fields.indexOf(id));
  return order.every((v,i)=>v>=0&&(i===0||v>order[i-1]))&&
    fields.includes('>Extra rolls</label>')&&
    fields.includes('Outside · one per line')&&
    fields.includes('>Skip these rolls</label>')&&
    fields.includes('Inside · do not add')&&
    fields.includes('One per line, final-roll order. Extra rolls last.')&&
    !fields.includes('Out of range')&&!fields.includes('Excluded from range')&&
    (fields.match(/inputmode="numeric"/g)||[]).length===4&&
    !html.includes('data-range-name=')&&
    !html.includes('data-range-toggle=')&&
    !html.includes('rangePasteNames')&&!html.includes('rangeExtra');
})());
t('92 range plan excluded outsiders written order names pairing',(()=>{
  const plan=rangePlanWith({from:'410',to:'413',
    outsiders:'502\n2026-SE-501',excluded:'412',
    names:'Ali\nBina\nChen\nDana'});
  return plan.errors.length===0&&
    JSON.stringify(plan.entries.map(e=>e.roll))===
      '["2026-SE-410","2026-SE-411","2026-SE-413","2026-SE-502","2026-SE-501"]'&&
    JSON.stringify(plan.entries.map(e=>e.name))===
      '["Ali","Bina","Chen","Dana",""]'&&
    plan.addable===5&&plan.excluded===1;
})());
t('92 range plan blank middle fewer extra names existing alignment',(()=>{
  const plan=rangePlanWith({from:'410',to:'412',outsiders:'',
    excluded:'',names:'Ali\n\nChen\n'},['411']);
  const extra=rangePlanWith({from:'410',to:'410',outsiders:'',
    excluded:'',names:'Ali\nBina'});
  return plan.errors.length===0&&
    JSON.stringify(plan.entries.map(e=>e.name))==='["Ali","","Chen"]'&&
    plan.entries[1].existing&&plan.addable===2&&plan.existing===1&&
    extra.errors.some(e=>e.includes('2 name lines for 1 rolls'));
})());
t('92 range plan validation errors plain by box line',(()=>{
  const cases=[
    [{from:'413',to:'410',outsiders:'',excluded:'',names:''},
      'From must not be after To'],
    [{from:'410',to:'412',outsiders:'41x',excluded:'',names:''},
      'Extra rolls line 1'],
    [{from:'410',to:'412',outsiders:'501\n2026-SE-501',excluded:'',names:''},
      'already written on line 1'],
    [{from:'410',to:'412',outsiders:'',excluded:'411\n411',names:''},
      'Skip these rolls line 2'],
    [{from:'410',to:'412',outsiders:'',excluded:'501',names:''},
      'is outside the range'],
    [{from:'410',to:'412',outsiders:'411',excluded:'',names:''},
      'already inside the range'],
    [{from:'410',to:'412',outsiders:'411',excluded:'411',names:''},
      'also written in Skip these rolls'],
    [{from:'410',to:'',outsiders:'',excluded:'',names:''},
      'enter both From and To']];
  return cases.every(([draft,part])=>
    rangePlanWith(draft).errors.some(e=>e.includes(part)));
})());
t('92 range draft persists and migrates old draft',(()=>{
  const migrated=rangeSandbox([]).draft({from:'410',to:'412',
    extra:'502, 501',off:{411:true},
    names:{410:'Ali',412:'Chen',502:'Dana'},pasteNames:''});
  return migrated.outsiders==='502\n501'&&
    migrated.excluded==='411'&&
    migrated.names==='Ali\nChen\nDana'&&
    has("rd.outsiders=$('rangeOutsiders').value")&&
    has("rd.excluded=$('rangeExcluded').value")&&
    has("rd.names=$('rangeNames').value")&&
    has('range:(typeof rangeDraft');
})());


/* Defects 93-99 (external QA + Spark phone, code 89). */
t('93 compact boxes helper attached footer clearance css',(()=>{
  const css=html.slice(html.indexOf('Defects 92/93'));
  return css.includes('textarea.range-rolls-box')&&
    css.includes('height:72px')&&css.includes('height:136px')&&
    css.includes('.field-helper{')&&
    css.includes('scroll-padding-bottom:104px')&&
    has('aria-describedby="rangeOutsidersHelp"')&&
    has('aria-describedby="rangeNamesHelp"')&&
    html.indexOf('id="rangeOutsidersHelp"')<html.indexOf('id="rangeOutsiders"')&&
    html.indexOf('id="rangeNamesHelp"')<html.indexOf('id="rangeNames"');
})());
t('93 no old wording anywhere in add flow',
  !has('Out of range rolls')&&!has('Excluded from range')&&
  !has('out-of-range rolls')&&!has('By roll range')&&
  has("' skipped'")||has("plan.excluded+' skipped'"));
t('94 snapshot refreshes on any data change hash keyed',
  has('Defect 94: today\'s daily snapshot is REFRESHED')&&
  has("var attemptKey=today+':'+simpleHash(expected);")&&
  !has('lectureCount>snapLectures'));
t('94 auto backup refresh debounce pause flush prune by day manual safe',
  java.includes('PREF_LAST_AUTO_HASH')&&
  java.includes('flushAutoBackup()')&&
  java.includes('15, TimeUnit.SECONDS')&&
  java.includes('keptDays')&&
  java.includes('AUTO_BACKUP_PREFIX')&&
  !java.includes('success closes the day'));
t('95 untouched roster draft only commit on first change',
  has('var draftLecture = null')&&has('function commitDraftLecture(lec)')&&
  has('draftLecture=lec;')&&has('Not recorded yet')&&
  has('Record all present')&&!has('All present — save lecture')&&
  has('if(isDraftLecture(leaving)) discardDraftLecture(leaving);')&&
  has('commitDraftLecture(lec);\n    if(before) auditMarkDiff'));
t('95 draft never persisted in ui state or records',
  has("var lec=state.lectures.find(function(l){return l.id===currentLectureId;})||null;")&&
  has('Defect 95: opening the roster records nothing'));
t('97 landscape roster compact bars last row clear',
  has('Defects 97/101: landscape roster')&&
  has('@media(orientation:landscape) and (max-height:600px)')&&
  has('body.roster-open #view-mark{padding-bottom:calc(118px'));
t('98 nav label wraps no clip large text',
  has('Defects 98/102: large text')&&
  has('.nav-btn .nav-label{max-width:100%;white-space:nowrap;')&&
  has('font-size:clamp(10px,3.4vw,13px)'));
/* Defects 101/102 (external QA retest of code 89). */
t('101 landscape counter bar single lift no double raise',(()=>{
  const css=html.slice(html.indexOf('Defects 97/101'));
  const block=css.slice(0,css.indexOf('Defects 98/102'));
  return block.includes('body.counter-visible .counter-bar{')&&
    block.includes('bottom:calc(8px + var(--bottom-pad))')&&
    block.includes('transform:translate(-50%,-56px)')&&
    !block.includes('bottom:calc(52px')&&
    block.includes('body.chrome-hidden.counter-visible .counter-bar')&&
    block.includes('body.roster-open .bottomnav{height:48px}')&&
    block.includes('grid-template-areas:"card card" "search filter"');
})());
t('101 landscape no all-present button in counter bar',
  !has('draftAllPresentBtn')&&!has('placeDraftActions'));
t('102 nav label one word no mid-word break large text',(()=>{
  const css=html.slice(html.indexOf('Defects 98/102'));
  const block=css.slice(0,css.indexOf('</style>'));
  return block.includes('white-space:nowrap')&&
    block.includes('overflow-wrap:normal')&&
    block.includes('word-break:normal')&&
    !block.includes('overflow-wrap:anywhere')&&
    has('<span class="nav-label">Attendance</span>');
})());
t('version agreement 3.0.12 code108 manifest asset update.json',(()=>{
  const manifest=fs.readFileSync(path.join(__dirname,'..',
    'app','src','main','AndroidManifest.xml'),'utf8');
  const updatePath=path.join(__dirname,'..','release','update.json');
  const update=fs.existsSync(updatePath)
    ?JSON.parse(fs.readFileSync(updatePath,'utf8')):null;
  return manifest.includes('android:versionCode="108"')&&
    manifest.includes('android:versionName="3.0.12"')&&
    has("window.APP_VERSION='3.0.12'")&&
    (!update||(update.versionName==='3.0.12'&&
      update.versionCode===108&&
      update.apk==='Class-Attendance-v3.0.12.apk'))&&
    !has("window.APP_VERSION='3.0.0'");
})());
t('99 recovery count grammar singular plural',
  has("plural(ic.lectures,'lecture')")&&
  has("plural(sCounts.lectures,'lecture')")&&
  !has("ic.lectures+' lectures'")&&
  !has("sCounts.lectures+' lectures'"));



/* Defects 125/126 (Spark dark-mode screenshots + QA minor). */
t('125 field token distinct both schemes every field type',(()=>{
  const css=html.slice(html.indexOf('Defect 125 (code95)'));
  return css.includes('--field-bg:rgba(120,120,128,.16)')&&
    css.includes('--field-bg:rgba(120,120,128,.34)')&&
    css.includes('input[type=search]')&&css.includes('textarea,select,')&&
    css.includes('.picker-field,.subject-select{')&&
    css.includes('background:var(--field-bg)!important')&&
    css.includes('--placeholder:rgba(235,235,245,.58)')&&
    css.includes('input::placeholder,textarea::placeholder')&&
    css.includes('box-shadow:inset 0 0 0 2px var(--ink)!important');
})());
t('125 group segmented stepper cancel visible surfaces',(()=>{
  const css=html.slice(html.indexOf('Defect 125 (code95)'));
  return css.includes('.student-form-group,.pending-slot{')&&
    css.includes('background:var(--group-bg)!important')&&
    css.includes('.segmented{background:var(--field-bg)!important}')&&
    css.includes('--seg-thumb:#636366')&&
    css.includes('.stepper{background:var(--field-bg)!important}')&&
    css.includes('.modal .actions>.btn:not(.primary)')&&
    css.includes('.student-form-group .field input[type=text],');
})());

/* Defect 125 REOPENED code97: code95 token layer sat in the first
   style block; the later Apple+ layer repainted modal fields
   var(--surface)!important (sheet-coloured). Pin cascade order,
   solid fills, edge contrast and full form inventory. */
t('125 reopened final layer wins cascade solid field edge contrast',(()=>{
  const apple=html.indexOf('.modal input[type=text],.modal input[type=number],.modal select,');
  const fin=html.indexOf('Defect 125 REOPENED (code97)');
  const css=html.slice(fin,html.indexOf('</style>',fin));
  const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255)
    .map(x=>x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4));
    return .2126*c[0]+.7152*c[1]+.0722*c[2];};
  const ratio=(a,b)=>{const x=lum(a),y=lum(b);
    return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  const inventory=['body input[type=text]','body input[type=search]',
    'body input[type=password]','body input[type=number]',
    'body input[type=email]','body input[type=tel]',
    'body input[type=date]','body input[type=time]','body textarea',
    'body select','body .picker-field','body .subject-select',
    'body .modal.add-students-sheet textarea','body .pending-slot select',
    'body .segmented{','body .stepper{','body .student-form-group'];
  return apple>-1&&fin>apple&&
    css.includes('--field-solid:#e8e8ed')&&
    css.includes('--field-solid:#353537')&&
    css.includes('background:var(--field-solid)!important')&&
    css.includes('box-shadow:inset 0 0 0 1px var(--field-edge)!important')&&
    inventory.every(sel=>css.includes(sel))&&
    /* fill steps off sheet/page/card/group both schemes */
    ratio('#353537','#1c1c1e')>1.3&&ratio('#353537','#000000')>1.6&&
    ratio('#353537','#242426')>1.2&&ratio('#e8e8ed','#ffffff')>1.15&&
    /* edge composite contrast (dark .40 / light .38) decisive */
    ratio('#7e7e83','#1c1c1e')>3.5&&ratio('#a7a7ac','#ffffff')>2;
})());
t('126 export preview per-subject no combined pct',(()=>{
  const fn=fnMap.renderStudentAttendance||'';
  const batch=fnMap.openBatchFilesSheet||'';
  return fn.includes('data.subjects.length>1')&&
    fn.includes('export-subject-row')&&
    batch.includes('data.subjects.length>1')&&
    batch.includes('bp-subjects');
})());


t('127 updates apple inset grouped list',(()=>{
  const css=html.slice(html.indexOf('Defect 127 (code95)'));
  return css.includes('.update-group{border-radius:16px;box-shadow:none}')&&
    css.includes('padding:10px 16px!important')&&
    css.includes('left:16px;right:0;height:1px;background:var(--line)')&&
    css.includes('width:51px;min-width:51px;height:31px')&&
    css.includes('.update-check-row{')&&
    has('class="update-check-row" type="button" id="updateCheckBtn"')&&
    css.includes('.about-group{border-radius:16px}');
})());


t('128 one squircle radius scale switch standard',(()=>{
  const css=html.slice(html.indexOf('Defect 128 (code95)'));
  return css.includes('.update-group,.student-form-group,.pending-slot,')&&
    css.includes('border-radius:16px!important')&&
    css.includes('border-radius:12px!important')&&
    css.includes('border-radius:14px!important')&&
    css.includes('border-radius:24px 24px 0 0!important')&&
    css.includes('.chip,.pill,.today-chip,.bf-scheduled-block,.tt-day,')&&
    css.includes('width:51px!important;min-width:51px!important')&&
    css.includes('transform:translateX(20px)!important');
})());


t('129 selection controls tick haptic every surface',(()=>{
  const seg=(id)=>{const i=html.indexOf(id);return i<0?'':html.slice(i,i+420);};
  return seg("$('studentSelectDone').addEventListener").includes("haptic('tick')")&&
    seg("$('studentSelectFiltered').addEventListener").includes("haptic('tick')")&&
    seg("$('studentSelectInvert').addEventListener").includes("haptic('tick')")&&
    seg("$('studentSelectClear').addEventListener").includes("haptic('tick')")&&
    seg("$('batchSelectAllBtn').addEventListener").includes("haptic('tick')")&&
    seg("$('batchInvertBtn').addEventListener").includes("haptic('tick')")&&
    seg("$('batchClearBtn').addEventListener").includes("haptic('tick')")&&
    has('state.settings.haptics===false');
})());

t('130 popup subtitle in header never floats over rows',(()=>{
  const css=html.slice(html.indexOf('Defect 130 (code96)'),
    html.indexOf('</style>',html.indexOf('Defect 130 (code96)')));
  return css.includes('.popup-title-block .head-count{position:static!important;')&&
    css.includes('transform:none!important')&&
    css.includes('.popup-head{height:auto!important;')&&
    css.includes('.popup-head-inner{height:auto!important;')&&
    css.includes('.popup-body{padding-top:16px!important}')&&
    css.includes('.head-count:empty{display:none!important}')&&
    has('id="warningsActiveLabel"')&&
    /* sticky audit siblings stay opaque/in-flow */
    has('.viewer-sticky-stack{position:sticky;')&&
    has('#view-attendance .history-group-head{position:static;');
})());

t('131 render process gone recovers no crash loop',(()=>{
  const java=fs.readFileSync(path.join(__dirname,'..','app','src',
    'main','java','com','spark','crattendance',
    'MainActivity.java'),'utf8');
  return java.includes('onRenderProcessGone')&&
    java.includes('renderGoneCount')&&java.includes('recreate()')&&
    java.includes('count > 2')&&java.includes('records are saved');
})());
t('133 name limit plain error existing unchanged saves',(()=>{
  return has('var NAME_LIMIT=100, SUBJECT_NAME_LIMIT=200;')&&
    has('function nameLengthError(raw,limit,label)')&&
    has("nameLengthError(rawName,NAME_LIMIT,'Student name')")&&
    has("errors.push('Names line '+(i+1)+': too long")&&
    has('SUBJECT_NAME_LIMIT,\'Subject name\')')&&
    has("nameLengthError(rawInstructor,NAME_LIMIT,")&&
    has('student&&rawName===student.name')&&
    has('subject&&rawSubName===subject.name')&&
    has('overflow-wrap:anywhere;min-width:0}');
})());
t('134 file access off bundled asset native paths intact',(()=>{
  const java=fs.readFileSync(path.join(__dirname,'..','app','src',
    'main','java','com','spark','crattendance',
    'MainActivity.java'),'utf8');
  return java.includes('settings.setAllowFileAccess(false);')&&
    !java.includes('settings.setAllowFileAccess(true);')&&
    java.includes('loadUrl("file:///android_asset/index.html")')&&
    java.includes('isBundledAssetUrl(url)')&&
    java.includes('setAllowContentAccess(false)');
})());
t('121 no object object leak stays fixed',(()=>{
  return !has('[object Object]')&&
    !/openModal\([^)]*\+\{/.test(html);
})());

/* Defects 103/104 (Spark phone screenshot, code 91). */
t('103 deleted hidden list calendar sheet past search counts',(()=>{
  const hist=fnMap.renderHistoryListOnly||'';
  return !has('data-history-deleted')&&
    !hist.includes('deleteLecture')&&
    hist.includes('total=semLecs.length;')&&
    has('function semesterLectures(){ var sel=selectedSemester(); return state.lectures.filter')&&
    (html.match(/semesterLectures\(\)/g)||[]).length>10&&
    !has('historyDeletedRowHTML')&&!has('openDeletedLectureMenu');
})());
t('103 recently deleted in more search newest first empty state',
  has('data-popup="recently-deleted"')&&
  has('id="popup-recently-deleted"')&&
  has("{label:'Recently deleted',path:'More',icon:'trash'")&&
  has('function recentlyDeletedOps()')&&
  has('(b.createdAt||0)-(a.createdAt||0)')&&
  has('Nothing deleted')&&
  has('data-rd-restore')&&has('data-rd-forever')&&
  has("'recently-deleted':'Recently deleted'"));
t('103 no automatic purge journal cap exempts deleted',(()=>{
  const vm=require('vm');
  const ctx={state:{undoOps:[],lectures:[]},uid:(()=>{let n=0;return()=>'op'+(++n);})(),
    simpleHash:()=>'h'};
  vm.createContext(ctx);
  vm.runInContext((fnMap.undoOpsList||'')+'\n'+(fnMap.recordUndo||''),ctx);
  for(let i=0;i<3;i++)ctx.recordUndo({kind:'deleteLecture',prior:[{id:'d'+i}]});
  for(let i=0;i<60;i++)ctx.recordUndo({kind:'cancelLecture',prior:[]});
  const ops=ctx.state.undoOps;
  return ops.filter(o=>o.kind==='deleteLecture').length===3&&
    ops.filter(o=>o.kind!=='deleteLecture').length===50;
})());
t('103 restore conflict blocks duplicate live slot',(()=>{
  const vm=require('vm'); let msg='';
  const gone={id:'gone1',semesterId:'s1',subjectId:'sub1',
    date:'2026-12-20',time:'09:00',endTime:'10:00',status:'held'};
  const op={id:'op1',kind:'deleteLecture',semesterId:'s1',
    prior:[gone],createdIds:[],post:{}};
  const ctx={state:{lectures:[{id:'live1',semesterId:'s1',
      subjectId:'sub1',date:'2026-12-20',time:'09:00',
      endTime:'10:00',status:'held'}],undoOps:[op]},
    findUndoOp:()=>op,recoveryLocked:()=>false,
    isFutureDateStr:()=>false,toast:m=>{msg=m;},
    simpleHash:()=>'h',confirmModal:()=>{msg='confirm';}};
  vm.createContext(ctx);
  vm.runInContext((fnMap.timeToMinutes||'')+'\n'+(fnMap.lectureRangeMinutes||'')+'\n'+(fnMap.performUndo||''),ctx);
  ctx.performUndo('op1');
  return msg.includes('already exists for this slot')&&
    ctx.state.undoOps.length===1&&ctx.state.lectures.length===1;
})());
t('94 restore overlap 0930 blocks deleted 0900',(()=>{
  const vm=require('vm'); let msg='';
  const gone={id:'gone1',semesterId:'s1',subjectId:'sub1',
    date:'2026-12-20',time:'09:00',endTime:'10:00',status:'held'};
  const op={id:'op1',kind:'deleteLecture',semesterId:'s1',
    prior:[gone],createdIds:[],post:{}};
  const ctx={state:{lectures:[{id:'live1',semesterId:'s1',
      subjectId:'sub1',date:'2026-12-20',time:'09:30',
      endTime:'10:30',status:'held'}],undoOps:[op]},
    findUndoOp:()=>op,recoveryLocked:()=>false,
    isFutureDateStr:()=>false,toast:m=>{msg=m;},
    simpleHash:()=>'h',confirmModal:()=>{msg='confirm';}};
  vm.createContext(ctx);
  vm.runInContext((fnMap.timeToMinutes||'')+'\n'+(fnMap.lectureRangeMinutes||'')+'\n'+(fnMap.performUndo||''),ctx);
  ctx.performUndo('op1');
  return msg.includes('already exists for this slot')&&
    ctx.state.lectures.length===1;
})());
t('103 delete forever pin confirm audit backup daily refresh',
  has('function deleteForeverOp(opId)')&&
  has("requireEditUnlock(prior,'delete this lecture forever'")&&
  has("title:'Delete forever?'")&&
  has('This cannot be undone in the app.')&&
  has("fields.kind='delete-forever'")&&
  has("'delete-forever':1")&&
  has('undoOps:state.undoOps||[]')&&
  has('undoOps:20000')&&
  java.includes('PREF_LAST_AUTO_HASH'));
t('103 undo toast restores exact and cancelled stays visible',
  has("toastUndo('Marking deleted',op.id)")&&
  has("return 'Marking restored'")&&
  has("text:'Cancelled'")&&
  has("if(l.status==='cancelled'){"));
t('104 toast geometry counter modal landscape large font',(()=>{
  const css=html.slice(html.indexOf('Defects 40/104'));
  const block=css.slice(0,css.indexOf('.app-log-list'));
  return block.includes('body.counter-visible .toast')&&
    block.includes('body.modal-open .toast,body.picker-open .toast')&&
    block.includes('@media(orientation:landscape) and (max-height:600px)')&&
    block.includes('top:auto!important')&&
    !block.includes('var(--chrome-top)');
})());
t('104 toast dismiss tap swipe undo tappable no autosave toast',
  has("e.target.closest('.toast-undo')) return;")&&
  has('btn.onclick=function(){ dismissToast(); actionFn(); };')&&
  has('Math.abs(dx)>48||Math.abs(dy)>32')&&
  has('Routine autosave never toasts'));


t('105 updates status row professional no hero no duplicates',
  has('Class Attendance is up to date')&&
  has('update-status-row')&&!has('update-hero-title')&&
  !has('You are up to date')&&
  !has('<span class="update-row-title">Current version</span>')&&
  !has('<span class="update-row-title">Last checked</span>')&&
  has("'Update alerts'")&&
  has('Crucial updates are always checked')&&
  has('Wi-Fi downloads automatically')&&
  has("' is ready to install'")&&has("'Update available'"));
t('106 about source code row once exact url after support',
  (html.match(/id="aboutSourceRow"/g)||[]).length===1&&
  has('<span class="ar-title">Source code</span>')&&
  has('href="https://github.com/RealMuhammadHammad/class-attendance"')&&
  html.indexOf('id="aboutDiagnosticsBtn"')<
    html.indexOf('id="aboutSourceRow"')&&
  html.indexOf('id="aboutLicenseBtn"')<
    html.indexOf('id="aboutSourceRow"')&&
  html.indexOf('id="aboutLinkedinRow"')<
    html.indexOf('id="aboutGithubRow"'));


t('107 direct open chosen folder no sheet failure honesty',
  has('function openBackupFolderDirect()')&&
  !has('backup-file-list')&&!has('Open in file manager')&&
  has("logAppEvent('folder',ok?'ok':'failed',ok?'opened':'open-failed')")&&
  has("toast('Could not open folder — open your file manager','error')")&&
  java.includes('buildDocumentUriUsingTree')&&
  !java.includes('listBackupFolderFiles'));


t('108 stepper geometry compact identical right column',
  has('.pref-row .stepper{flex:none;width:136px;height:40px')&&
  has('.pref-row .stepper button{flex:none;width:44px;height:40px')&&
  has('Needed in each subject')&&has('Listed at or below')&&
  has('Before warnings list'));
t('108 no summary paragraph save last below revert dirty obvious',(()=>{
  const page=html.slice(html.indexOf('id="popup-preferences"'),
    html.indexOf('id="popup-utilities"'));
  return !page.includes('prefRulesFoot')&&
    page.indexOf('id="prefResetBtn"')<page.indexOf('id="prefSaveBtn"')&&
    page.indexOf('id="prefSaveBtn"')>page.indexOf('Haptic feedback')&&
    has("save.textContent=prefDraftDirty()?'Save changes':'Saved'")&&
    has('makes Save pending');
})());
t('108 revert fills draft save persists back guarded',
  has('prefDraft[k]=PREF_DEFAULTS[k]')&&
  has("title:'Discard changes?'")&&
  has("openPopupName==='preferences'&&!opts.force"));
t('108 switch token 51x31 thumb27 preferences updates header clearance',
  has('.switch-track{flex:none;align-self:center;width:51px;height:31px')&&
  has('.switch-track::after{top:2px;left:2px;width:27px;height:27px}')&&
  has('#popup-preferences .popup-body{padding-top:20px')&&
  has('update-switch')&&has('id="hapticsToggle"'));


t('109 audit radius toast chip search squircle gates',
  has('.toast{border-radius:16px!important}')&&
  has('.chip,.pill,.today-chip,.bf-scheduled-block{border-radius:12px!important}')&&
  has('input[type=search]{border-radius:12px!important;box-shadow:none!important}')&&
  has('.switch-track{flex:none;align-self:center;width:51px;height:31px'));
t('109 audit forms focus textarea segmented target gates',
  has('textarea{resize:none!important}')&&
  has('.segmented{height:44px!important')&&
  has('.segmented button{min-height:44px}')&&
  has('box-shadow:inset 0 0 0 1px var(--hairline-strong'));
t('109 audit copy plain no scolding no cryptic',
  !has('Undo not saved — see warning')&&
  !has('Tap M = Present')&&
  !has('please add what should have happened')&&
  has('Tap again = Present'));


t('110 superseded by 112 bulk subjects removal', 
  !has('bulk-subject-row')&&!has('bsPaste')&&!has('Save all'));
t('111 input writing starts left urdu plaintext normal height',
  has('text-align:left!important;direction:ltr;unicode-bidi:plaintext')&&
  !has('.bs-row input')&&has('.modal input[type=text],.modal textarea,.modal select{\n  min-height:48px}'));
t('112 subjects plus direct no choice students range stays',
  has("if(a==='add-subject') subjectFormModal(null);")&&
  has('Roll range')&&!has('Paste list')&&!has('bulkSubjectsDraft'));
t('113 one radius scale cards fields buttons sheets',
  has('.card,.group,.list-group,.pending-slot')&&
  has('border-radius:16px}')&&has('.btn,.actions>.btn,.sheet-actions>.btn{border-radius:14px}')&&
  has('.modal,.picker-sheet{border-radius:24px 24px 0 0!important}')&&
  has('.segmented button,.segmented .seg-thumb{border-radius:10px!important}'));
t('114 roll range pairs compact names height helpers one line',
  has('range-field range-pair')&&
  has('grid-template-columns:1fr 1fr;gap:10px')&&
  has('height:56px;min-height:56px!important')&&
  has('height:152px;min-height:152px!important')&&
  !has('<label>Roll range</label>')&&
  has('Outside · one per line'));
t('115 archive delete separate pin snapshot audit undo',
  has("data-subject-action=\"archive\"")&&
  has("data-subject-action=\"delete\"")&&
  has('Archive subject')&&has('Delete subject')&&
  has("requireRetroPin(\n        'delete this subject and its lectures',true,doDelete)")&&
  has('takeSnapshotVerified')&&has("kind:'subject-delete'")&&
  has("toastAction('Subject deleted','Undo'")&&
  has('data-tt-menu-action="delete"')&&
  has('Delete permanently'));

t('116 no visible all-present button cannot erase absentees',
  !has('All present — save lecture')&&!has('draftAllPresentBtn')&&
  has('function commitDraftLecture(lec)'));
t('116 menu record all confirm counts undo never silent',
  has("confirmModal({title:'Record all present?'")&&
  has("plural(absentNow,'student')+' absent'")&&
  has("toastAction(msg,'Undo'")&&has('function doMarkAllPresent(lec)'));
t('117 preferences subtitle wraps no run into preview',
  has('.pref-sub{white-space:normal!important;overflow-wrap:break-word}')&&
  has('.pref-text{min-width:0;flex:1}'));

t('118 roll placeholders obey format helpers wrap',
  has("padRollNumber(1,digits)")&&has("padRollNumber(60,digits)")&&
  has("padRollNumber(61,digits)")&&has("padRollNumber(7,digits)")&&
  !has('placeholder="1"')&&!has('placeholder="60"')&&
  has('.modal.add-students-sheet .field-helper{white-space:normal;'));
t('119 paste list removed range single swipe defaults',
  !has('Paste list')&&!has('addModeBulk')&&!has('addPaneBulk')&&
  !has('function renderBulkPreview')&&
  has("var MODE_ORDER=['range','single'];")&&
  has("mode=semesterStudents().length?'single':'range'"));
t('120 record all present menu only untouched records nothing',
  !has('All present — save lecture')&&has('Record all present')&&
  has("confirmModal({title:'Record all present?'")&&
  has('function discardDraftLecture(lec)'));


/* --- Code94 behavioral (extracted real functions, stubbed edges) --- */
t('121 add students opts not concatenated into html',
  !has("+'</div>'+\n    {focus:")&&
  has("+'</div>',\n    {focus:mode==='range'?'addModeRange':'addModeSingle'})")&&
  !/openModal\([\s\S]{0,3000}?\+'\s*\+\s*\{focus/.test(html));
t('122 paired extra skip helpers equal height',
  has('.modal.add-students-sheet .range-pair .field-helper{\n  min-height:2.8em}'));
t('123 all sheets flush sealed dimmed first-start centred',
  has('.modal-backdrop,.picker-backdrop,.viewer-filter-backdrop{\n    align-items:flex-end!important')&&
  has('padding:0!important;background:rgba(0,0,0,.55)!important')&&
  has('#modalBackdrop.first-start-open{align-items:center!important')&&
  has("$('viewerFilterSheet'),$('sheetOptionsSheet')"));
(function(){
  const names=['cleanNumList','lectureLists','trimLecture','deepCopy',
    'doMarkAllPresent'];
  let src=names.map(n=>fnMap[n]).join('\n');
  let commitResult=true, undoFn=null, toasts=[], committed=[];
  const students={1:{id:'s1',n:1,semesterId:'sem'},2:{id:'s2',n:2,semesterId:'sem'},
    3:{id:'s3',n:3,semesterId:'sem'}};
  const env={
    requireEditUnlock:(lec,what,fn)=>fn(),
    recoveryLocked:()=>false,
    snapshotStateJson:()=>'snap',
    isLectureProtected:()=>false,
    isDraftLecture:lec=>!!lec._draft,
    lectureRoster:lec=>[1,2,3].map(n=>({id:'s'+n,n,
      status:(lec.absent||[]).includes(n)?'A':
        (lec.medical||[]).includes(n)?'M':'P'})),
    studentsByN:()=>students,
    statusIn:(lec,st)=>(lec.medical||[]).includes(st.n)?'M':
      (lec.absent||[]).includes(st.n)?'A':'P',
    studentById:id=>Object.values(students).find(x=>x.id===id),
    derivedCandidate:()=>false,
    commitDraftLecture:lec=>{committed.push(lec.id);},
    auditMarkDiff:()=>{},
    commitOrRollback:()=>commitResult,
    restoreDraftAfterFailedSave:(lec,before)=>{
      Object.keys(lec).forEach(k=>delete lec[k]);
      Object.assign(lec,JSON.parse(JSON.stringify(before)));},
    renderMarking:()=>{}, haptic:()=>{},
    toastAction:(msg,label,fn)=>{toasts.push(msg);undoFn=fn;},
    toast:msg=>toasts.push(msg),
  };
  const fn=new Function(...Object.keys(env),
    src+';return doMarkAllPresent;')(...Object.values(env));
  // untouched trimmed draft: absent only, no other lists
  let lec={id:'l1',semesterId:'sem',date:'2026-12-27',absent:[],_draft:true};
  let threw=false; try{fn(lec);}catch(e){threw=true;}
  t('124 untouched trimmed draft records all present',
    !threw&&lec.marked===true&&
    JSON.stringify(lec.present)==='[1,2,3]'&&committed.includes('l1'));
  // absentee trimmed: confirm path calls doMarkAllPresent; undo exact
  lec={id:'l2',semesterId:'sem',date:'2026-12-27',absent:[2],marked:true};
  threw=false; undoFn=null;
  try{fn(lec);}catch(e){threw=true;}
  const cleared=!lec.absent&&JSON.stringify(lec.present)==='[1,2,3]';
  if(undoFn)undoFn();
  t('124 absentee trimmed clears and Undo restores exact',
    !threw&&cleared&&JSON.stringify(lec.absent)==='[2]'&&
    !lec.present);
  // absentee tapped back to present (present-only trimmed)
  lec={id:'l3',semesterId:'sem',date:'2026-12-27',present:[1,2,3],marked:true};
  threw=false; try{fn(lec);}catch(e){threw=true;}
  t('124 present-only trimmed lecture no crash',
    !threw&&JSON.stringify(lec.present)==='[1,2,3]');
  // medical kept
  lec={id:'l4',semesterId:'sem',date:'2026-12-27',absent:[2],medical:[3],marked:true};
  threw=false; try{fn(lec);}catch(e){threw=true;}
  t('124 medical kept while absentee cleared',
    !threw&&JSON.stringify(lec.medical)==='[3]'&&
    JSON.stringify(lec.present)==='[1,2]');
  // save failure rollback on draft
  commitResult=false;
  lec={id:'l5',semesterId:'sem',date:'2026-12-27',absent:[2],_draft:true};
  threw=false; try{fn(lec);}catch(e){threw=true;}
  t('124 save failure rolls draft back plain error',
    !threw&&JSON.stringify(lec.absent)==='[2]'&&!lec.marked&&
    toasts.includes('Mark all not saved'));
  commitResult=true;
})();
t('94 first-start not now normal off crucial always',
  has('var notify=allow; normal=allow;')&&
  has('Normal alerts only if you allow'));
t('94 restore overlap clash not exact slot',
  has('goneRange.start<other.end&&other.start<goneRange.end'));
t('94 backup validator orphan duplicate held slot',
  has('Orphan + duplicate-slot lectures')&&
  has("return fail('duplicate-records');\n    }\n    heldSlots.push"));
t('94 excel per-subject no overall',
  has('function instructorSheets(')&&!has('function instructorSheet(')&&
  has('var multiSubject=data.subjects&&data.subjects.length>1;')&&
  has('(!multiSubject&&data.pct!==null'));

/* Defect 135 (Spark 31 Dec 20:44 PKT): Apple dark hierarchy.
   Page black, main grouped surfaces/hero/sheets #1C1C1E, tertiary
   #2C2C2E only for small nested/elevated pieces (selected nav
   pill, toast, table header, sheet inner groups), never a whole
   hero/nav/sheet slab. Fields stay visible; light tokens pinned. */
t('135 dark hierarchy hero nav toast no tertiary slabs',(()=>{
  const navDark=html.slice(html.indexOf('Defect 135: floating nav'));
  return has('--bg:#000000; --surface:#1c1c1e; --surface2:#2c2c2e;')&&
    has('.big-mark.hero{background:#1c1c1e;color:#ffffff}')&&
    !has('.big-mark.hero{background:#2c2c2e')&&
    navDark.includes('.bottomnav{background:rgba(28,28,30,.98)}')&&
    navDark.includes('.nav-pill{background:#2c2c2e;')&&
    !has('.bottomnav{background:#2c2c2e}')&&
    !navDark.slice(0,500).includes('.nav-pill{background:#000000')&&
    has('.modal,.picker-sheet,.viewer-filter-sheet{\n    background:var(--surface)!important}')&&
    has('.toast{background:rgba(44,44,46,.96);')&&
    !/\.toast\{background:(?:#3a3a3c|rgba\(58,58,60)/.test(html)&&
    has('--field-solid:#353537')&&has('--field-solid-focus:#424244')&&
    has('--bg:#f2f2f7; --surface:#ffffff; --surface2:#e9e9ec;')&&
    has('.big-mark.hero{display:block;width:100%;text-align:left;background:var(--ink);')&&
    has('.bottomnav{background:#e8e8ed}');
})());

/* Defect 136: Apple search anatomy + loupe trigger discipline. */
t('136 apple search height fill no outline icon clear cancel',(()=>{
  const layer=html.slice(html.indexOf('Defect 136 (Spark'));
  return layer.includes('--search-fill:#e9e9eb')&&
    layer.includes('--search-fill:#2c2c2e')&&
    layer.includes('height:38px;min-height:38px;max-height:38px')&&
    layer.includes('border-radius:10px!important')&&
    layer.includes('box-shadow:none!important;outline:none!important')&&
    layer.includes('.search-magnifier')&&
    layer.includes('.search-cancel')&&
    has("input.id!=='pickerSearch'")&&
    has('window.enhanceAppleSearch=enhanceSearch')&&
    has('new MutationObserver')&&
    has('--field-solid:#353537');
})());
t('136 loupe hold typed only empty drag no preview',(()=>{
  return has('press.empty&&press.el.type===\'search\'')&&
    has('if(el.value&&!isDouble)')&&
    has('},340);')&&has('showLoupe(el,idx,press.x,press.y)')&&
    has('setCaret(press.el,indexAt(press.el,e.clientX,e.clientY))')&&
    has('wordRange(p.el.value')&&
    has('body input::selection,body textarea::selection')&&
    has('caret-color:var(--ink)');
})());

/* Defect 137: soft roll-over header edge, no solid strip. */
t('137 soft header edge seamless rest compact transition',(()=>{
  const layer=html.slice(html.indexOf('Defect 137 (Spark'));
  return layer.includes('--edge-rgb:242,242,247')&&
    layer.includes('--edge-rgb:0,0,0')&&
    layer.includes('.view>.topbar{background:transparent!important')&&
    layer.includes('height:calc(92px + env(safe-area-inset-top,0px))!important')&&
    layer.includes('rgba(var(--edge-rgb),.44)')&&
    layer.includes('opacity:var(--fade-o,0)!important')&&
    layer.includes('.popup-head{background:transparent!important')&&
    layer.includes('height:calc(100% + 36px)')&&
    layer.includes('opacity:var(--edge-o,0)')&&
    has('fadeO=Math.min(1,Math.max(0,y/24))')&&
    has('(y-(titleBottomInHeader-18))/20')&&
    has('function paintPopupEdge(body)')&&
    has("head.style.setProperty('--edge-o',o.toFixed(3))")&&
    layer.includes('.sheet-topbar::after')&&
    layer.includes('pinned table header\n   stays solid on purpose');
})());
t('137 frozen search unchanged by header edge',(()=>{
  const search=html.slice(html.indexOf('Defect 136 (Spark'),
    html.indexOf('Defect 137 (Spark'));
  return search.includes('height:38px;min-height:38px;max-height:38px')&&
    search.includes('--search-fill:#2c2c2e')&&
    search.includes('border-radius:10px!important')&&
    search.includes('.apple-loupe')&&
    has("press.empty&&press.el.type==='search'");
})());

/* Defect 138 (batch 2/10): slim segmented + Subjects hierarchy. */
t('138 segmented slim soft track no outline weights',(()=>{
  const layer=html.slice(html.indexOf('Defect 138 (Spark'));
  return layer.includes('--seg-track-soft:rgba(120,120,128,.12)')&&
    layer.includes('--seg-thumb-soft:#636366')&&
    layer.includes('min-height:40px')&&
    layer.includes('box-shadow:none!important;outline:none!important')&&
    layer.includes('font-weight:400;color:var(--seg-label)')&&
    layer.includes('button[aria-pressed=true]{font-weight:600')&&
    layer.includes('#popup-export .preset-row')&&
    layer.includes('#rosterFilter .chip')&&
    layer.includes('.tt-day[aria-pressed=true]');
})());
t('138 subjects large title once back more quiet help rows',(()=>{
  const layer=html.slice(html.indexOf('Defect 138 (Spark'));
  return has('<h1 class="popup-large-title">Subjects</h1>')&&
    has('aria-label="Back to More"')&&
    has('<span class="popup-back-label">More</span>')&&
    layer.includes('#popup-subjects .popup-title-block{opacity:var(--edge-o,0)}')&&
    layer.includes('#popup-subjects .subject-name{font-size:17px;font-weight:500')&&
    !has("b.textContent='?'")&&
    has('circle cx="12" cy="12" r="9"')&&
    has("page.style.setProperty('--edge-o',o.toFixed(3))");
})());

/* Defect 139 (batch 3/10): calm forms + Export hierarchy. */
t('139 form picker date label primary disabled anatomy',(()=>{
  const layer=html.slice(html.indexOf('Defect 139 (Spark'));
  return layer.includes('body .picker-field{min-height:48px!important')&&
    layer.includes('background:var(--seg-track-soft)!important')&&
    layer.includes('box-shadow:none!important;font-size:17px;font-weight:400')&&
    layer.includes('body .picker-field[data-picker="date"] .pf-value')&&
    layer.includes('white-space:nowrap')&&
    layer.includes('#popup-export .card{background:transparent!important')&&
    layer.includes('body .btn.primary.block{min-height:50px')&&
    layer.includes('body .btn.primary:disabled')&&
    has('<h1 class="popup-large-title">Export Excel</h1>');
})());
t('139 export download disabled no lectures logic intact',(()=>{
  return has("box.innerHTML='<p class=\"export-counts\">'+(everything?'No lectures yet.':'No lectures in this period.')+'</p>';\n    btn.disabled=true; return;")&&
    has('btn.disabled=false;')&&
    has('Medical leave')&&has('function instructorSheets(');
})());

t('139 student export grouped form switch capsule',(()=>{
  const layer=html.slice(html.indexOf('Defect 139 continued'));
  return layer.includes('#popup-export .field{display:flex')&&
    layer.includes('#popup-export .batch-toggle{background:var(--surface)')&&
    layer.includes('body .btn.primary.block{border-radius:999px}')&&
    layer.includes('.switch-track{width:51px!important;height:31px!important')&&
    has('id="batchExportToggle"')&&has('Separate Excel file per student');
})());

t('138/139 no outline controls writing box exception',(()=>{
  const layer=html.slice(html.indexOf('No-outline rule'));
  return layer.includes('body .segmented,body .picker-field,body .chip,body .stepper')&&
    layer.includes('border:0!important;outline:none!important')&&
    layer.includes('.backup-actions .btn{border-radius:999px')&&
    has('--field-solid:#353537')&&has('--field-edge');
})());

t('140 backup destructive clear footer no debug storage',(()=>{
  const layer=html.slice(html.indexOf('Defect 140 (batch'));
  return layer.includes('#popup-backup .backup-row.is-destructive .br-label{color:var(--absent)}')&&
    layer.includes('#popup-backup .br-label{white-space:nowrap}')&&
    has('backup-row is-destructive')&&
    has('Storage filling up — back up now.')&&
    !has("' · Storage '+pct+'%'")&&
    has('Saves a .cabackup file. Keep it private.');
})());

t('141 share backup grouped rows no text wall capsule pair',(()=>{
  const layer=html.slice(html.indexOf('Defect 141 (batch'));
  return has('shareBackupSummaryHTML')&&
    has('Contains names, rolls and marks')&&
    has('Not encrypted')&&has('PIN not included')&&
    has('How they restore')&&has('delete the transfer copy')&&
    !has('<strong>Names, rolls and marks in plain text</strong>')&&
    layer.includes('.modal.confirm-sheet::before{display:none!important}')&&
    layer.includes('border-radius:999px!important')&&
    layer.includes('min-height:50px');
})());

t('142 pin grouped rows calm focus disabled set',(()=>{
  const layer=html.slice(html.indexOf('Defect 142 (batch'));
  return has("classList.add('pin-sheet')")&&
    has('sheet-section')&&has('sheet-footer')&&
    layer.includes('.modal.pin-sheet .field{display:flex')&&
    layer.includes('min-height:52px')&&
    layer.includes('box-shadow:inset 0 0 0 1px var(--muted)!important')&&
    !layer.includes('0 0 0 2px')&&
    has('save.disabled=!valid()')&&
    has('normalizeRecoveryAnswer');
})());

t('142 picker gap checkmark press inset no square band',(()=>{
  const layer=html.slice(html.indexOf('Defect 142 continued'));
  return layer.includes('.modal .pick-list{background:var(--fill);border-radius:14px;')&&
    layer.includes('margin:0 0 12px')&&
    layer.includes('.modal .pick-row[aria-checked=true]{background:transparent!important}')&&
    layer.includes('.modal .pick-row[aria-checked=true] .pick-radio{color:var(--ink);')&&
    layer.includes('.modal .pick-row:active{background:var(--press)!important;')&&
    layer.includes('border-radius:10px')&&
    layer.includes('.modal .pick-cancel-btn{margin-top:0');
})());

t('143 pin page no duplicate status meaning footer',(()=>{
  return has('Protects changes to finished lectures.')&&
    has("recovery?'Set':'Not set'")&&
    has('pin-danger-group')&&
    !has('<span class="pin-value">On</span>')&&
    !has('<span class="pin-value">Off</span>');
})());

t('144 semester grouped checkmark actions no exposed trash',(()=>{
  return has('data-sem-actions')&&has('sem-check')&&
    has('New semester')&&!has('id="startSemesterBtn" type="button">Start new semester')&&
    has("stateLabel")&&has('Academic calendar</span>')&&
    has("'Not added'");
})());


t('145 new semester grouped sections no outline capsule pair',(()=>{
  const layer=html.slice(html.indexOf('Defect 145 (batch'));
  return has('>New semester</h2>')&&
    has('will be archived. Subjects and lecture slots start fresh.')&&
    has('<p class="sheet-section">Semester</p>')&&
    has('<p class="sheet-section">Students</p>')&&
    has('<p class="sheet-section">Calendar</p>')&&
    has('<p class="sheet-section">Backup</p>')&&
    has('Carrying forward')&&!has('Students carrying forward')&&
    !has('Archive &amp; start semester')&&
    has('id="newSemSave">Start semester</button>')&&
    has('wireBackupRow')&&has("'Not saved'")&&has('Saved \\u2713')&&
    layer.includes('body .student-form-group,body .pending-slot{')&&
    layer.includes('box-shadow:none!important;border:0!important')&&
    layer.includes('.field:focus-within::after{')&&
    layer.includes('height:.5px')&&!layer.includes('height:2px')&&
    layer.includes('.modal.semester-sheet::before{display:none!important}')&&
    layer.includes('border-radius:999px!important')&&
    layer.includes('white-space:nowrap');
})());


t('146 data status grouped no tooltip one feedback',(()=>{
  const layer=html.slice(html.indexOf('Defect 146 (batch'));
  return has('<p class="sheet-section data-section">Status</p>')&&
    has('<p class="sheet-section data-section">Tools</p>')&&
    !has('data-tip="Records|')&&!has('data-tip="Last backup|')&&
    has("matchMedia('(hover:none)')")&&
    has('id="copyDiagnosticsValue"')&&has('Copied \\u2713')&&
    has('id="snapshotsRow"')&&has("sheetHeadX('Safety snapshots'")&&
    !has('<details class="data-fold">')&&
    !has('Danger zone')&&has('danger-soft')&&
    has('Backup saved \\u2713')&&
    has('pendingToast')&&has('flushPendingToast')&&
    layer.includes('.change-log li{background:transparent!important')&&
    layer.includes('.bulk-counts{background:var(--surface)!important')&&
    layer.includes('.modal.confirm-sheet .actions>.btn.danger:not(:disabled){')&&
    layer.includes('background:var(--absent)!important;color:#ffffff!important');
})());

t('147 export stable rows aligned full dates picker sheet',(()=>{
  const layer=html.slice(html.indexOf('Defect 147 (new batch'));
  return layer.includes('#popup-export .field:focus-within')&&
    layer.includes('background:var(--surface)!important')&&
    layer.includes('#popup-export .grid2{display:block}')&&
    layer.includes('white-space:normal;overflow:visible')&&
    layer.includes('text-overflow:clip')&&
    layer.includes('.picker-sheet .picker-sub{display:none}')&&
    layer.includes('.picker-sheet .pick-row{min-height:50px')&&
    layer.includes('border-radius:999px')&&
    has("var sub=''; /* defect147")&&
    !has('class="picker-grabber"')&&
    !has("' option':' options'");
})());

t('148 original taller logo glyph restored everywhere',(()=>{
  const glyph='width="14" height="17"';
  return (html.split(glyph).length-1)>=5&&
    !html.includes('width="17.6" height="15.8"')&&
    has('splash-bar');
})());

t('149 header material sealed soft below',(()=>{
  const layer=html.slice(html.indexOf('Defect 149 (batch'));
  return layer.includes('rgba(var(--edge-rgb),1) 0')&&
    layer.includes('#view-students>.field')&&
    layer.includes('background:var(--bg)!important')&&
    layer.includes('box-shadow:0 -12px 0 var(--bg)');
})());

t('150 pin sheets grouped visible disabled picker padding',(()=>{
  const layer=html.slice(html.indexOf('Defect 150 (batch'));
  return layer.includes('.modal.pin-sheet .field:focus-within')&&
    layer.includes('background:var(--surface)!important')&&
    layer.includes('.modal .pick-row{padding:10px 12px!important')&&
    layer.includes('.modal .pick-radio{flex:none;width:22px')&&
    has("id=\"pinSave\">Save</button>")&&
    (html.split("classList.add('pin-sheet')").length-1)>=5;
})());

t('151 squircle buttons new semester alignment footer',(()=>{
  const layer=html.slice(html.indexOf('Defect 151 (batch'));
  return layer.includes('border-radius:14px!important')&&
    layer.includes('.modal.semester-sheet .sem-list-row{padding:10px 16px}')&&
    layer.includes('padding-bottom:calc(96px')&&
    layer.includes('position:sticky');
})());

t('152 search scrolls over pins only while searching',(()=>{
  const layer=html.slice(html.indexOf('Defect 152'));
  return layer.includes('#view-students>.field,#view-more>.more-search-field{')&&
    layer.includes('position:static')&&
    layer.includes('.search-host-active')&&
    layer.includes('position:sticky;top:calc(52px')&&
    html.includes("host.classList.toggle('search-host-active'")&&
    layer.includes('Sheet immersive');
})());

t('153 grouped form label column value column',(()=>{
  const layer=html.slice(html.indexOf('Defect 153'));
  return layer.includes('.student-form-group{padding:2px 16px}')&&
    layer.includes('flex:0 0 104px')&&
    layer.includes('.student-form-group .field{gap:12px;min-height:52px}');
})());

t('154 editable placeholder caret left value column',(()=>{
  /* Cascade-aware: compute the WINNING text-align (important >
     specificity > order) for representative grouped-form
     elements. Code105 passed a grep for a left rule while an
     older attribute-selector right rule actually won on
     Spark's phone; presence is not proof. */
  const css=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .map(m=>m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g,'');
  const rules=[]; let order=0;
  for(const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)){
    const tm=m[2].match(/(?:^|;)\s*text-align\s*:\s*([^;}]+)/);
    if(!tm)continue;
    const imp=/!important\s*$/.test(tm[1].trim());
    const val=tm[1].replace('!important','').trim();
    for(const sel of m[1].split(','))
      if(sel.trim())rules.push({order:order++,sel:sel.trim(),val,imp});
  }
  const spec=sel=>[
    (sel.match(/#[\w-]+/g)||[]).length,
    (sel.match(/\.[\w-]+/g)||[]).length+
      (sel.match(/\[[^\]]+\]/g)||[]).length+
      (sel.match(/(?<!:):(?!:)[\w-]+/g)||[]).length,
    (sel.match(/(?:^|[\s>+~])[a-zA-Z][\w-]*/g)||[]).length+
      (sel.match(/::[\w-]+/g)||[]).length];
  const compound=(comp,el)=>{
    comp=comp.split('::')[0];
    if(/(?<!:):(?!:)[\w-]+/.test(comp))return false;
    const tm=comp.match(/^([a-zA-Z][\w-]*|\*)/);
    if(tm&&tm[1]!=='*'&&tm[1].toLowerCase()!==el.tag)return false;
    for(const c of comp.matchAll(/\.([\w-]+)/g))
      if(!el.cls.includes(c[1]))return false;
    for(const i of comp.matchAll(/#([\w-]+)/g))
      if(i[1]!==el.id)return false;
    for(const a of comp.matchAll(/\[([\w-]+)(?:\s*=\s*"?([\w-]+)"?)?\]/g)){
      if(!(a[1] in el.attrs))return false;
      if(a[2]&&el.attrs[a[1]]!==a[2])return false;
    }
    return true;
  };
  const matches=(sel,chain,ph)=>{
    if(sel.includes('::placeholder')!==ph)return false;
    const parts=sel.trim().split(/\s*(>)\s*|\s+/).filter(Boolean);
    const seq=[]; let comb=' ';
    for(const part of parts){
      if(part==='>')comb='>';
      else{seq.push([comb,part]);comb=' ';}
    }
    let idx=chain.length-1;
    if(!compound(seq[seq.length-1][1],chain[idx]))return false;
    for(let k=seq.length-2;k>=0;k--){
      const [c,comp]=seq[k];
      if(c==='>'){
        if(--idx<0||!compound(comp,chain[idx]))return false;
      }else{
        let found=false;
        while(idx>0){if(compound(comp,chain[--idx])){found=true;break;}}
        if(!found)return false;
      }
    }
    return true;
  };
  const winner=(chain,ph)=>{
    const cand=rules.filter(r=>matches(r.sel,chain,ph))
      .map(r=>({imp:r.imp?1:0,spec:spec(r.sel),order:r.order,val:r.val}))
      .sort((a,b)=>a.imp-b.imp||a.spec[0]-b.spec[0]||
        a.spec[1]-b.spec[1]||a.spec[2]-b.spec[2]||a.order-b.order);
    return cand.length?cand[cand.length-1].val:null;
  };
  const E=(tag,cls=[],attrs={},id=null)=>({tag,cls,attrs,id});
  const body=E('body');
  const student=t=>[body,E('div',['student-form-group']),
    E('div',['field']),E('input',[],{type:t})];
  const pin=t=>[body,E('div',['modal','pin-sheet']),
    E('div',['field']),E('input',[],{type:t})];
  const cases=[
    [student('text'),true],[student('number'),true],
    [student('text'),false],
    [[body,E('div',['student-form-group']),E('div',['field']),
      E('button',['picker-field'])],false],
    [[body,E('div',['student-form-group']),E('div',['field']),
      E('button',['picker-field']),
      E('span',['pf-value','pf-placeholder'])],false],
    [pin('password'),true],[pin('text'),true],
    [[body,E('input',['pref-prefix'],{type:'text'})],true],
    [[body,E('input',['pref-prefix'],{type:'text'})],false],
    /* frozen search placeholder must stay left, unchanged */
    [[body,E('div',['field']),E('div',['search-wrap']),
      E('input',[],{type:'search'})],true],
    [[body,E('div',['modal']),E('div',['field']),
      E('input',[],{type:'text'})],true]
  ];
  return cases.every(([chain,ph])=>winner(chain,ph)==='left')&&
    html.includes('unicode-bidi:plaintext');
})());


t('155 roll range grouped card no outlines one label weight',(()=>{
  /* Winning-rule proof, not presence: compute cascade winners
     for box-shadow/background on range writing areas and
     font-weight on From vs Names labels. Code106 fails: no
     range-group, field-edge ring wins, Names weight differs. */
  const fields=html.slice(html.indexOf('function rangeFieldsHTML()'),
    html.indexOf('function renderRangePreview'));
  if(!fields.includes('class="range-group"'))return false;
  if(!fields.includes('Outside · one per line')||
     !fields.includes('Inside · do not add'))return false;
  const css=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .map(m=>m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g,'');
  const rules=[]; let order=0;
  for(const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)){
    const decls={};
    for(const d of m[2].split(';')){
      const i=d.indexOf(':'); if(i<0)continue;
      decls[d.slice(0,i).trim()]=d.slice(i+1).trim();
    }
    for(const sel of m[1].split(','))
      if(sel.trim())rules.push({order:order++,sel:sel.trim(),decls});
  }
  const spec=sel=>[
    (sel.match(/#[\w-]+/g)||[]).length,
    (sel.match(/\.[\w-]+/g)||[]).length+
      (sel.match(/\[[^\]]+\]/g)||[]).length+
      (sel.match(/(?<!:):(?!:)[\w-]+/g)||[]).length,
    (sel.match(/(?:^|[\s>+~])[a-zA-Z][\w-]*/g)||[]).length+
      (sel.match(/::[\w-]+/g)||[]).length];
  const compound=(comp,el)=>{
    comp=comp.split('::')[0];
    if(/(?<!:):(?!:)[\w-]+/.test(comp))return false;
    const tm=comp.match(/^([a-zA-Z][\w-]*|\*)/);
    if(tm&&tm[1]!=='*'&&tm[1].toLowerCase()!==el.tag)return false;
    for(const c of comp.matchAll(/\.([\w-]+)/g))
      if(!el.cls.includes(c[1]))return false;
    for(const i of comp.matchAll(/#([\w-]+)/g))
      if(i[1]!==el.id)return false;
    for(const a of comp.matchAll(/\[([\w-]+)(?:\s*=\s*"?([\w-]+)"?)?\]/g)){
      if(!(a[1] in el.attrs))return false;
      if(a[2]&&el.attrs[a[1]]!==a[2])return false;
    }
    return true;
  };
  const matches=(sel,chain)=>{
    if(sel.includes('::'))return false;
    const parts=sel.trim().split(/\s*(>|\+|~)\s*|\s+/).filter(Boolean);
    const seq=[]; let comb=' ';
    for(const part of parts){
      if(['>','+','~'].includes(part))comb=part;
      else{seq.push([comb,part]);comb=' ';}
    }
    let idx=chain.length-1;
    if(!compound(seq[seq.length-1][1],chain[idx]))return false;
    for(let k=seq.length-2;k>=0;k--){
      const [c,comp]=seq[k];
      if(c==='>'||c==='+'||c==='~'){
        if(--idx<0||!compound(comp,chain[idx]))return false;
      }else{
        let found=false;
        while(idx>0){if(compound(comp,chain[--idx])){found=true;break;}}
        if(!found)return false;
      }
    }
    return true;
  };
  const winner=(chain,prop)=>{
    const cand=[];
    for(const r of rules){
      let v=r.decls[prop];
      if(v===undefined&&prop==='background-color')v=r.decls.background;
      if(v===undefined||!matches(r.sel,chain))continue;
      cand.push({imp:/!important\s*$/.test(v)?1:0,spec:spec(r.sel),
        order:r.order,val:v.replace('!important','').trim()});
    }
    cand.sort((a,b)=>a.imp-b.imp||a.spec[0]-b.spec[0]||
      a.spec[1]-b.spec[1]||a.spec[2]-b.spec[2]||a.order-b.order);
    return cand.length?cand[cand.length-1].val:null;
  };
  const E=(tag,cls=[],attrs={})=>({tag,cls,attrs,id:null});
  const base=[E('body'),E('div',['modal','add-students-sheet']),
    E('div',['range-group'])];
  const pairField=[...base,E('div',['range-field','range-pair']),
    E('div',['field'])];
  const fromInput=[...pairField,E('input',[],{type:'text'})];
  const rollsBox=[...pairField,E('textarea',['range-rolls-box'])];
  const namesBox=[...base,E('div',['range-field']),
    E('textarea',['range-names-box'])];
  const fromLabel=[...pairField,E('label')];
  const namesLabel=[...base,E('div',['range-field']),E('label')];
  return [fromInput,rollsBox,namesBox].every(chain=>
      winner(chain,'box-shadow')==='none'&&
      winner(chain,'background-color')==='transparent')&&
    winner(base,'background-color')==='var(--surface)'&&
    winner(fromLabel,'font-weight')==='600'&&
    winner(namesLabel,'font-weight')==='600';
})());

t('156 bulk undo toast only no persistent banner',(()=>{
  /* DOM proof: parse the shipped page; the banner element and
     its styles must not exist at all, so a stored bulkStudents
     undo op from an older build renders nothing. Undo lives
     only in the brief toast fired by bulkCommit. Code107
     fails: #bulkUndoRow is in the DOM. */
  const {JSDOM}=require('jsdom');
  const dom=new JSDOM(html);
  const d=dom.window.document;
  const renderSrc=fnMap.renderStudents||'';
  const commitSrc=fnMap.bulkCommit||'';
  const toastSrc=fnMap.toastUndo||'';
  return !d.querySelector('#bulkUndoRow')&&
    !d.querySelector('.bulk-undo-row')&&
    !html.includes('bulkUndoRow')&&!html.includes('bur-text')&&
    !renderSrc.includes('bulkStudents')&&
    commitSrc.includes('toastUndo(')&&
    toastSrc.includes('armToast(8000)')&&
    html.includes('function dismissToast()');
})());


console.log('\n=== PHONE DEFECTS '+pass+' passed, '+fail+' failed ===');
if(failures.length)console.log('FAILURES:\n- '+failures.join('\n- '));
process.exit(fail?1:0);
