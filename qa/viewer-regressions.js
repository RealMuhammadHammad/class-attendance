#!/usr/bin/env node
/* Attendance Viewer + tab IA regressions (jsdom, synthetic fixture).
   Usage: NODE_PATH=/tmp/jsdom-qa/node_modules node viewer-regressions.js [asset] */
'use strict';
const fs=require('fs'), path=require('path');
let JSDOM;
try{ ({JSDOM}=require('jsdom')); }
catch(e){ ({JSDOM}=require('/tmp/jsdom-qa/node_modules/jsdom')); }
const asset=process.argv[2]||path.join(__dirname,'..','app','src','main','assets','index.html');
const html=fs.readFileSync(asset,'utf8');
const fixture=require('./synthetic-fixtures').allVarietiesFixture();
let pass=0,fail=0; const failures=[];
function t(name,cond,detail){
  if(cond){pass++;console.log('PASS',name);}
  else{fail++;failures.push(name+(detail?' :: '+detail:''));console.log('FAIL',name,detail||'');}
}
function boot(storage){
  const errors=[];
  const dom=new JSDOM(html,{url:'http://localhost/',runScripts:'dangerously',
    pretendToBeVisual:true,beforeParse(window){
      window.addEventListener('error',e=>errors.push(String(e.message||e.error)));
      for(const [k,v] of Object.entries(storage||{})){
        try{window.localStorage.setItem(k,v);}catch(e){}
      }
      window.matchMedia=window.matchMedia||(q=>({matches:false,media:q,
        addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}));
      if(!window.ResizeObserver)window.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
      if(!window.IntersectionObserver)window.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
      if(!window.HTMLElement.prototype.scrollIntoView)
        window.HTMLElement.prototype.scrollIntoView=function(){};
      if(!window.URL.createObjectURL)window.URL.createObjectURL=()=>'blob:qa';
      if(!window.URL.revokeObjectURL)window.URL.revokeObjectURL=()=>{};
    }});
  return {dom,window:dom.window,errors};
}
const tick=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn,timeout=4000){
  const t0=Date.now();
  while(Date.now()-t0<timeout){ if(fn()) return true; await tick(25); }
  return fn();
}
(async()=>{
  const data=JSON.parse(JSON.stringify(fixture.payload.data));
  /* Hostile names must render as text in every viewer surface. */
  data.students[0].name='<img src=x onerror=alert(1)> Hostile';
  data.subjects[0].name='<script>alert(2)</script> Subject';
  const storage={'cr-attendance-v1':JSON.stringify(data)};
  const a=boot(storage); await tick(700);
  const w=a.window,d=w.document;
  t('boot no errors',a.errors.length===0,a.errors.slice(0,3).join(' | '));
  t('fixture loaded 160/385',w.state.students.length===160&&w.state.lectures.length===385,
    w.state.students.length+'/'+w.state.lectures.length);
  t('tabs Today Students Attendance More',
    [...d.querySelectorAll('.nav-btn')].map(b=>b.dataset.view).join(',')===
      'mark,students,attendance,more');
  t('cold lands Today',w.currentView==='mark');
  t('More Subjects row, no Past lectures row',
    !!d.querySelector('[data-popup="subjects"]')&&
    !d.querySelector('#view-more [data-popup="past-lectures"]')&&
    d.querySelector('[data-popup="subjects"]').textContent.includes('Subjects · Lectures'));

  /* Attendance tab entry resets List; explicit view same visit.
     Defect 55: real cached rows paint instantly, no placeholder
     in or out, rapid in/out keeps pane nodes/scroll/filter. */
  const warmedRows=d.querySelectorAll('[data-history-lecture]').length;
  t('55 List cache warmed invisibly before entry',
    w.currentView==='mark'&&warmedRows>0&&warmedRows<=24&&
    w.attendanceListCacheValid()&&
    !d.querySelector('.viewer-skeleton-row'),
    'rows='+warmedRows+' valid='+w.attendanceListCacheValid());
  const entryT0=Date.now();
  d.querySelector('[data-view="attendance"]').click();
  const entryMs=Date.now()-entryT0;
  const entryFirstRow=d.querySelector('[data-history-lecture]');
  t('Attendance tab List default',w.currentView==='attendance'&&w.attendanceView==='list');
  t('55 Attendance entry instant real rows, no skeleton/busy',
    !!entryFirstRow&&
    d.querySelectorAll('[data-history-lecture]').length>0&&
    d.querySelectorAll('[data-history-lecture]').length<=24&&
    !d.querySelector('.viewer-skeleton-row')&&
    !d.querySelector('#attendanceViewerRoot').hasAttribute('aria-busy')&&
    !html.includes('viewer-skeleton'),
    'rows='+d.querySelectorAll('[data-history-lecture]').length+
    ' entryMs='+entryMs+' nodes='+d.querySelectorAll('*').length);
  console.log('METRIC defect55 entry instant '+entryMs+'ms rows '+
    d.querySelectorAll('[data-history-lecture]').length+
    ' DOM nodes '+d.querySelectorAll('*').length);
  /* Rapid swipe/tap in-out: same pane nodes every entry, rows
     present synchronously, never a placeholder frame. */
  const rapidT0=Date.now(); let rapidOk=true;
  for(let i=0;i<20;i++){
    w.showView(i%2?'more':'students');
    if(d.querySelector('.viewer-skeleton-row')) rapidOk=false;
    w.showView('attendance');
    if(d.querySelector('[data-history-lecture]')!==entryFirstRow||
       d.querySelector('.viewer-skeleton-row')||
       d.querySelector('#attendanceViewerRoot').hasAttribute('aria-busy'))
      rapidOk=false;
  }
  const rapidMs=Date.now()-rapidT0;
  t('55 rapid in/out x20 cached pane identity, no placeholder',
    rapidOk&&w.currentView==='attendance'&&w.attendanceView==='list',
    'rapidMs='+rapidMs);
  console.log('METRIC defect55 rapid in/out x20 '+rapidMs+'ms DOM nodes '+
    d.querySelectorAll('*').length);
  /* Scroll + filter survive leaving and returning. jsdom has no
     layout height, so stub the main scroller's metrics. */
  const filterSub=w.semesterSubjects().find(x=>
    w.state.lectures.some(l=>l.subjectId===x.id&&
      l.semesterId===w.state.selectedSemesterId));
  const subjSel=d.querySelector('#historySubject');
  subjSel.value=filterSub.id;
  subjSel.dispatchEvent(new w.Event('change',{bubbles:true}));
  const filteredFirstRow=d.querySelector('[data-history-lecture]');
  const mainEl=d.querySelector('main');
  Object.defineProperty(mainEl,'scrollHeight',
    {configurable:true,get:()=>5000});
  Object.defineProperty(mainEl,'clientHeight',
    {configurable:true,get:()=>800});
  w.setAppScrollY(640);
  w.showView('students');
  const capturedScroll=w.attendanceListScrollY;
  w.showView('attendance'); await tick(100);
  t('55 scroll + subject filter preserved across in/out',
    capturedScroll===640&&w.appScrollY()===640&&
    subjSel.value===filterSub.id&&
    d.querySelector('[data-history-lecture]')===filteredFirstRow&&
    !d.querySelector('.viewer-skeleton-row'),
    'captured='+capturedScroll+' scroll='+w.appScrollY()+
    ' filter='+subjSel.value);
  subjSel.value='all';
  subjSel.dispatchEvent(new w.Event('change',{bubbles:true}));
  w.attendanceListScrollY=0; w.setAppScrollY(0);
  d.querySelector('#attendanceViewBtn').click();
  d.querySelector('[data-attendance-view="calendar"]').click(); await tick(80);
  t('Calendar month renders',w.attendanceView==='calendar'&&
    d.querySelectorAll('.calendar-day').length===42);
  t('Calendar month-only: no Week segmented/state',
    !d.querySelector('[data-calendar-mode]')&&
    !d.querySelector('.calendar-mode')&&
    w.calendarMode===undefined&&
    d.querySelectorAll('.calendar-day').length===42&&
    !!d.querySelector('.calendar-day.is-selected')&&
    !!d.querySelector('.calendar-day.is-today'));
  const monthTitle0=d.querySelector('.calendar-toolbar h3').textContent;
  d.querySelector('[data-calendar-nav="1"]').click(); await tick(40);
  const monthTitle1=d.querySelector('.calendar-toolbar h3').textContent;
  d.querySelector('[data-calendar-nav="-1"]').click(); await tick(40);
  t('Calendar prev/next month',
    monthTitle1!==monthTitle0&&
    d.querySelector('.calendar-toolbar h3').textContent===monthTitle0,
    monthTitle0+' -> '+monthTitle1);
  d.querySelector('[data-calendar-today]').click(); await tick(40);
  t('Calendar today jump',w.calendarSelected===w.todayISO());
  d.querySelector('[data-view="more"]').click(); await tick(40);
  d.querySelector('[data-view="attendance"]').click(); await tick(80);
  t('tab re-entry resets List',w.attendanceView==='list');

  /* Sheet matrix + virtualization + oracle vs countedStatus/Excel helper. */
  const t0=Date.now();
  w.setAttendanceView('sheet'); await tick(80);
  const renderMs=Date.now()-t0;
  const cells=d.querySelectorAll('.sheet-cell-btn').length;
  t('46 Sheet native subject table cells',cells>0&&cells<6000&&!!w.sheetSubjectId&&d.querySelector('#sheetSubject').value===w.sheetSubjectId,'cells='+cells+' subject='+d.querySelector('#historySubject').value);
  t('Sheet render under 2s jsdom',renderMs<2000,renderMs+'ms');
  const sd=w.sheetData();
  t('Sheet data lectures/students',sd.lectures.length>0&&sd.rows.length>0,
    sd.lectures.length+'/'+sd.rows.length);
  let oracleOk=true,checked=0;
  for(const row of sd.rows.slice(0,12)){
    let p=0,ab=0,m=0;
    for(const l of sd.lectures){
      const v=w.countedStatus(l,row.student);
      if(v==='P')p++; else if(v==='A')ab++; else if(v==='M')m++;
      const cell=w.sheetCellValue(l,row.student);
      const expect=l.status==='cancelled'
        ?(w.eligibleOnDate(row.student,l.date)?'Cancelled':'')
        :v==='P'?'P':v==='A'?'A':v==='M'?'Medical leave':'';
      if(cell!==expect)oracleOk=false;
      checked++;
    }
    if(p!==row.present||ab!==row.absent||m!==row.medical)oracleOk=false;
  }
  t('Sheet matrix oracle countedStatus',oracleOk,'checked='+checked);
  t('hostile names escaped in Sheet',
    !d.querySelector('#viewerSheetPane img')&&
    !d.querySelector('#viewerSheetPane script'));
  let sheetHeads=[...d.querySelectorAll('.sheet-table thead th')]
    .filter(x=>x.style.display!=='none'&&x.textContent.trim());
  let sheetFirstRow=d.querySelector('.sheet-table tbody tr');
  t('54 Sheet columns Name+roll subtitle | dates, totals/% end',
    sheetHeads[0].textContent==='Name'&&
    /\d/.test(sheetHeads[1].textContent)&&
    !sheetHeads.some(x=>x.textContent==='Roll No.')&&
    sheetFirstRow.children[0].classList.contains('sheet-name')&&
    !!sheetFirstRow.children[0].querySelector('[data-sheet-student] .sheet-student-roll')&&
    sheetFirstRow.children[1].dataset.sheetLecture!==undefined&&
    sheetHeads.slice(-4).map(x=>x.textContent).join('|')==='Present|Absent|Medical leave|%',
    sheetHeads.slice(0,3).map(x=>x.textContent).join('|'));
  t('57 frozen identity one column 112px, date cols 52px',
    w.getComputedStyle(sheetHeads[0]).position==='sticky'&&
    w.getComputedStyle(sheetHeads[0]).left==='0px'&&
    w.getComputedStyle(sheetHeads[0]).width==='112px'&&
    w.getComputedStyle(sheetHeads[1]).width==='52px',
    w.getComputedStyle(sheetHeads[0]).width+'/'+
    w.getComputedStyle(sheetHeads[1]).width);
  t('canonical XLSX columns unchanged Roll No. | Name',
    html.includes("cell(0,2,'Roll No.',3),cell(1,2,'Name',3)"));
  /* Sort/filter/search */
  w.sheetSort='worst'; w.renderAttendanceSheet();
  const worst=w.sheetData().rows;
  t('Sheet worst sort',worst.length<2||worst[0].pct===null||
    worst[1].pct===null||worst[0].pct<=worst[1].pct+1e-9);
  w.sheetFilter='below'; const below=w.sheetData().rows;
  t('Sheet Below filter',below.every(r=>r.below));
  w.sheetFilter='warning'; const warn=w.sheetData().rows;
  t('Sheet Warning filter',warn.every(r=>r.warning));
  w.sheetFilter='all'; w.sheetSort='roll';
  /* Export prefill exact subject/date */
  const subj=w.semesterSubjects()[0];
  d.querySelector('#historySubject').value=subj.id; w.sheetSubjectId=subj.id;
  w.viewerFrom='2026-08-01'; w.viewerTo='2026-12-31';
  w.renderAttendanceViewer();
  d.querySelector('#sheetExportBtn').click(); await tick(80);
  t('Sheet Export prefilled canonical',
    w.openPopupName==='export'&&d.querySelector('#exportScope').value==='subj:'+subj.id&&
    d.querySelector('#exportFrom').value==='2026-08-01');
  w.handleAndroidBack(); await tick(60);
  t('Export Back returns Attendance Sheet',
    !w.openPopupName&&w.currentView==='attendance'&&w.attendanceView==='sheet');
  w.viewerFrom='';w.viewerTo='';d.querySelector('#historySubject').value='all';
  w.renderAttendanceViewer();

  /* Cell -> roster -> Back exact Attendance Sheet */
  const cell=d.querySelector('[data-sheet-lecture]');
  cell.click(); await tick(80);
  t('Sheet cell opens roster',!!w.currentLectureId&&w.currentView==='mark');
  w.handleAndroidBack(); await tick(320);
  t('roster Back returns Sheet',!w.currentLectureId&&
    w.currentView==='attendance'&&w.attendanceView==='sheet'&&
    !!d.querySelector('[data-sheet-student]'));
  /* Student -> stats -> Back */
  const stuBtn=d.querySelector('[data-sheet-student]');
  stuBtn.click(); await tick(80);
  t('Sheet student opens stats',w.openPopupName==='student-stats');
  w.handleAndroidBack(); await tick(60);
  t('stats Back returns Sheet',!w.openPopupName&&w.attendanceView==='sheet');

  /* Defect 70: no mystery Today calendar icon (Attendance tab
     is the Calendar route); ellipsis stays. Back home. */
  w.showView('mark'); await tick(40);
  t('70 Today top no calendar icon, ellipsis kept',
    !d.querySelector('#todayAttendanceBtn')&&
    !!d.querySelector('#markMoreBtn')&&
    d.querySelector('#markMoreBtn').hidden===false&&
    !html.includes('todayAttendanceBtn'));
  d.querySelector('[data-view="attendance"]').click(); await tick(40);
  d.querySelector('#attendanceViewBtn').click();
  d.querySelector('[data-attendance-view="calendar"]').click(); await tick(80);
  t('Attendance tab Calendar route',w.currentView==='attendance'&&w.attendanceView==='calendar');
  w.handleAndroidBack(); await tick(40);
  t('Attendance Back goes Today',w.currentView==='mark');

  /* More -> Subjects entry Subjects segment; Lectures explicit today; Back More */
  w.showView('more'); await tick(40);
  d.querySelector('[data-popup="subjects"]').click(); await tick(80);
  t('More Subjects popup Subjects segment',
    w.openPopupName==='subjects'&&w.subjectsSegment==='subjects');
  d.querySelector('[data-subjects-segment="timetable"]').click(); await tick(60);
  t('Lectures explicit today weekday',
    w.subjectsSegment==='timetable'&&w.timetableDay===new Date().getDay());
  w.handleAndroidBack(); await tick(60);
  t('Subjects Back returns More',!w.openPopupName&&w.currentView==='more');
  d.querySelector('[data-popup="subjects"]').click(); await tick(60);
  t('Subjects re-entry resets segment',w.subjectsSegment==='subjects');
  w.handleAndroidBack(); await tick(40);

  /* Subject shortcut Sheet filtered; Back subject exact */
  const subject=w.semesterSubjects()[0];
  w.subjectSummaryModal(subject,null); await tick(80);
  const viewBtn=d.querySelector('[data-view-attendance-subject]');
  t('subject View attendance row',!!viewBtn);
  viewBtn.click(); await tick(80);
  t('subject shortcut Sheet filtered',
    w.openPopupName==='past-lectures'&&w.attendanceView==='sheet'&&
    d.querySelector('#historySubject').value===subject.id);
  w.handleAndroidBack(); await tick(60);
  t('subject shortcut Back exact',w.openPopupName==='subject-stats');
  w.handleAndroidBack(); await tick(40);

  /* Student shortcut Sheet filtered; Back student exact */
  const student=w.semesterStudents()[0];
  w.openStudentStats(student.id,null); await tick(80);
  const sView=d.querySelector('[data-view-attendance-student]');
  t('student View attendance row',!!sView);
  sView.click(); await tick(80);
  t('student shortcut Sheet filtered',
    w.openPopupName==='past-lectures'&&w.sheetStudentId===student.id&&
    w.sheetData().rows.length===1);
  w.handleAndroidBack(); await tick(60);
  t('student shortcut Back exact',w.openPopupName==='student-stats');
  w.handleAndroidBack(); await tick(40);
  w.sheetStudentId='';

  /* Search aliases */
  w.showView('more'); await tick(40);
  const labels=w.MORE_SEARCH_INDEX.map(e=>e.label);
  t('search aliases present',
    ['Attendance','Attendance calendar','Attendance sheet','Subjects','Lectures']
      .every(l=>labels.includes(l)));
  const sheetEntry=w.MORE_SEARCH_INDEX.find(e=>e.label==='Attendance sheet');
  w.openMoreSearchResult(sheetEntry,d.querySelector('#moreSearch')); await tick(60);
  t('search Sheet opens Attendance Sheet',
    w.currentView==='attendance'&&w.attendanceView==='sheet');

  /* Future scheduled distinct + academic marker (synthetic timetable/calendar) */
  const sem=w.selectedSemester();
  const tomorrow=w.isoAddDays(w.todayISO(),1);
  const wd=new Date(tomorrow+'T12:00:00').getDay();
  sem.calendar={commence:w.isoAddDays(w.todayISO(),-30),midStart:'',resume:'',
    teachingEnd:w.isoAddDays(w.todayISO(),60),finalStart:'',semesterEnd:'',
    breaks:[{id:'qa-break',from:tomorrow,to:tomorrow,label:'QA break'}]};
  w.state.timetable.push({id:'qa-slot',semesterId:sem.id,subjectId:subject.id,
    day:wd,start:'09:00',end:'10:00',instructor:subject.instructor});
  w.calendarSelected=tomorrow; w.calendarCursor=tomorrow;
  w.setAttendanceView('calendar',{keepCalendar:true}); await tick(60);
  t('academic break marker',d.querySelector('#viewerCalendarPane').textContent.includes('QA break'));
  sem.calendar.breaks=[];
  w.renderAttendanceCalendar(); await tick(40);
  t('future scheduled distinct',
    d.querySelector('#viewerCalendarPane').textContent.includes('Scheduled'));
  /* Archived read-only: viewer still renders, scheduled suppressed */
  const archived=w.state.semesters.find(s=>s.archived);
  if(archived){
    w.state.selectedSemesterId=archived.id;
    w.renderAttendanceViewer(); await tick(60);
    t('archived viewer renders read-only',w.isReadOnly()&&
      d.querySelector('#viewerCalendarPane').textContent.length>0);
    w.state.selectedSemesterId=sem.id; w.renderAttendanceViewer();
  }else t('archived viewer renders read-only',false,'no archived fixture');

  /* Spark polish: compact subject filter picker + labelled toolbar. */
  w.showView('attendance',null,null,{keepViewer:true});
  w.setAttendanceView('list',{keepScroll:true}); await tick(80);
  t('viewer toolbar labels current view/group',
    d.querySelector('#attendanceViewLabel').textContent==='List'&&
    d.querySelector('#historySortLabel').textContent==='Date'&&
    d.querySelector('#historySortBtn').getAttribute('aria-label')==='Group attendance by Date');
  d.querySelector('#historySubject').click(); await tick(100);
  const pickerSheet=d.querySelector('.picker-sheet');
  const pickerList=d.querySelector('.picker-list.pick-list');
  const selectedRow=d.querySelector('.pick-row[aria-checked="true"]');
  const cancelBtn=d.querySelector('#pickerCancel');
  t('subject picker compact select sheet + search, no duplicate subtitle',
    pickerSheet.classList.contains('picker-select-sheet')&&
    !!d.querySelector('#pickerSearch')&&
    !d.querySelector('.picker-sub')&&
    w.getComputedStyle(pickerSheet).maxHeight!=='none'&&
    w.getComputedStyle(pickerList).overflowY==='auto',
    'no-sub maxH='+
    w.getComputedStyle(pickerSheet).maxHeight+' overflowY='+
    w.getComputedStyle(pickerList).overflowY);
  t('selected picker row check only, no grey band',
    !!selectedRow&&
    w.getComputedStyle(selectedRow).backgroundColor==='rgba(0, 0, 0, 0)'&&
    w.getComputedStyle(selectedRow.querySelector('.pick-radio')).color!=='rgba(0, 0, 0, 0)');
  t('picker Cancel standard 50px grouped action',
    w.getComputedStyle(cancelBtn).height==='50px'&&
    w.getComputedStyle(cancelBtn).position==='static');
  const pickerSearch=d.querySelector('#pickerSearch');
  pickerSearch.value='subject 07';
  pickerSearch.dispatchEvent(new w.Event('input',{bubbles:true}));
  await tick(40);
  t('picker search narrows subject list',
    d.querySelectorAll('.pick-row').length>0&&
    d.querySelectorAll('.pick-row').length<12&&
    pickerList.textContent.toLowerCase().includes('subject 07'));
  cancelBtn.click(); await tick(80);
  t('picker Cancel closes, filter unchanged',
    !w.pickerSheetOpen()&&d.querySelector('#historySubject').value==='all');

  /* Spark polish: bare header +, centred popup header, segment swipe. */
  w.showView('more'); await tick(40);
  d.querySelector('[data-popup="subjects"]').click(); await tick(80);
  const addBtn=d.querySelector('#subjectsAddBtn');
  const addStyle=w.getComputedStyle(addBtn);
  t('Subjects header + bare 44px no tile',
    !addBtn.hidden&&addStyle.backgroundColor==='rgba(0, 0, 0, 0)'&&
    addStyle.borderTopWidth==='0px'&&addStyle.width==='44px'&&
    addStyle.height==='44px',
    addStyle.backgroundColor+'/'+addStyle.borderTopWidth+'/'+
    addStyle.width+'x'+addStyle.height);
  const head=d.querySelector('#popup-subjects .popup-head-inner');
  const headStyle=w.getComputedStyle(head);
  t('popup header 1fr auto 1fr centred zones',
    head.children.length===3&&
    head.querySelector(':scope > .popup-head-actions')&&
    head.querySelector('.popup-head-actions #subjectsAddBtn')&&
    headStyle.display==='grid'&&headStyle.alignItems==='center',
    'children='+head.children.length+' display='+headStyle.display+
    ' align='+headStyle.alignItems);
  t('all popup headers normalized to 3 zones',
    [...d.querySelectorAll('.popup-head-inner')].every(h=>
      h.children.length===3&&h.querySelector(':scope > .popup-head-actions')));
  function touch(target,type,x,y,ts){
    const e=new w.Event(type,{bubbles:true,cancelable:true});
    const point={identifier:1,clientX:x,clientY:y};
    e.touches=type==='touchend'||type==='touchcancel'?[]:[point];
    e.changedTouches=[point];
    Object.defineProperty(e,'timeStamp',{value:ts});
    target.dispatchEvent(e);
  }
  function swipe(target,x1,y1,x2,y2){
    const base=Date.now();
    touch(target,'touchstart',x1,y1,base);
    touch(target,'touchmove',(x1+x2)/2,(y1+y2)/2,base+40);
    touch(target,'touchend',x2,y2,base+80);
  }
  const subjectsPopup=d.querySelector('#popup-subjects');
  t('Subjects segment starts Subjects',w.subjectsSegment==='subjects');
  swipe(subjectsPopup.querySelector('.subjects-segment'),220,200,160,204);
  await tick(60);
  t('swipe left Subjects -> Lectures',w.subjectsSegment==='timetable');
  swipe(subjectsPopup.querySelector('#timetablePane'),140,220,205,224);
  await tick(60);
  t('swipe right Lectures -> Subjects',w.subjectsSegment==='subjects');
  swipe(subjectsPopup.querySelector('#subjectsPane'),200,180,204,260);
  await tick(40);
  t('vertical drag does not switch segment',w.subjectsSegment==='subjects');
  swipe(subjectsPopup.querySelector('#subjectsPane'),8,200,90,204);
  await tick(40);
  t('edge swipe reserved, no segment switch',w.subjectsSegment==='subjects');
  const subjectSearch=d.querySelector('#subjectSearch');
  subjectSearch.focus();
  swipe(subjectSearch,220,200,150,204);
  await tick(40);
  t('focused search drag does not switch segment',
    w.subjectsSegment==='subjects');
  subjectSearch.blur();
  w.handleAndroidBack(); await tick(60);
  t('Subjects Back returns More exact',!w.openPopupName&&w.currentView==='more');
  swipe(d.querySelector('#view-more'),140,240,215,244);
  await tick(80);
  t('root main-tab swipe still switches More -> Attendance',
    w.currentView==='attendance');


  /* Spark polish defects 11-13: toolbar wrap, compact grouped
     filters, two-line long values, Clear only when date-filtered. */
  w.showView('attendance',null,null,{keepViewer:true});
  w.setAttendanceView('list',{keepScroll:true}); await tick(60);
  const toolbar=d.querySelector('.viewer-toolbar');
  const toolbarStyle=w.getComputedStyle(toolbar);
  t('viewer toolbar wraps, actions never clip Group label (31)',
    toolbarStyle.flexWrap==='wrap'&&
    w.getComputedStyle(d.querySelector('#historyCount')).minWidth==='0px'&&
    w.getComputedStyle(d.querySelector('#historySortBtn')).flexShrink==='0'&&
    w.getComputedStyle(d.querySelector('#historySortLabel')).overflow==='visible'&&
    w.getComputedStyle(d.querySelector('#historySortLabel')).whiteSpace==='nowrap'&&
    d.querySelector('#historySortLabel').textContent.length>1,
    toolbarStyle.flexWrap);
  const filterGroup=d.querySelector('#viewerFilterSheet .viewer-filter-group');
  t('Attendance filters one grouped inset surface',
    !!filterGroup&&
    [...filterGroup.children].map(x=>x.id||x.className).join(',')===
      'historySubject,sheetSubject,viewer-date-row'&&
    !d.querySelector('.viewer-filter-grid')&&
    filterGroup.querySelectorAll('.viewer-date-fields .picker-field').length===2);
  const longSubject=[...w.semesterSubjects()].sort((a,b)=>
    w.subjectNameText(b).length-w.subjectNameText(a).length)[0];
  d.querySelector('#historySubject').value=longSubject.id;
  w.renderAttendanceViewer(); await tick(40);
  const subjectValue=d.querySelector('#historySubject .pf-value');
  const subjectStyle=w.getComputedStyle(subjectValue);
  t('long subject value clamps two lines, full value accessible',
    subjectValue.textContent===w.subjectNameText(longSubject)&&
    (subjectStyle.webkitLineClamp==='2'||subjectStyle.lineClamp==='2')&&
    d.querySelector('#historySubject').getAttribute('aria-label')
      .includes(w.subjectNameText(longSubject))&&
    d.querySelector('#historySubject').title===w.subjectNameText(longSubject),
    subjectStyle.webkitLineClamp+'/'+subjectStyle.lineClamp);
  d.querySelector('#historySubject').value='all';
  w.viewerFrom=''; w.viewerTo=''; w.renderAttendanceViewer();
  t('date Clear hidden when unfiltered',
    d.querySelector('#viewerClearDates').hidden===true&&
    d.querySelector('#viewerFrom .pf-value').textContent==='From'&&
    d.querySelector('#viewerTo .pf-value').textContent==='To');
  w.viewerFrom='2026-08-01'; w.renderAttendanceViewer();
  t('date Clear shown only when date-filtered',
    d.querySelector('#viewerClearDates').hidden===false);
  await tick(350); /* let the main-tab swipe click-suppression window expire */
  d.querySelector('#viewerClearDates').click();
  const datesCleared=await waitFor(()=>
    w.viewerFrom===''&&w.viewerTo===''&&
    d.querySelector('#viewerClearDates').hidden===true);
  t('date Clear resets range and hides',datesCleared,
    'from='+w.viewerFrom+' to='+w.viewerTo+
    ' hidden='+d.querySelector('#viewerClearDates').hidden);
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(40);
  t('Sheet sort/filter in Options sheet, not permanent rows (37)',
    !!d.querySelector('#sheetOptionsSheet #sheetSort')&&
    !!d.querySelector('#sheetOptionsSheet #sheetFilter')&&
    d.querySelector('#sheetOptionsSheet').hidden===true&&
    !!d.querySelector('.sheet-topbar #sheetOptionsBtn'));
  w.setAttendanceView('calendar',{keepScroll:true}); await tick(40);
  t('Calendar shares compact Attendance filters',
    w.attendanceView==='calendar'&&!!filterGroup&&
    d.querySelector('#viewerFilterSheet .viewer-filter-group')===filterGroup);
  w.setAttendanceView('list',{keepScroll:true}); await tick(40);


  /* Spark defects 14-18: Sheet scroll/density/defaults (serious
     core View blocker) + 19-23 compact Calendar. */
  w.showView('attendance',null,null,{keepViewer:true});
  d.querySelector('#historySubject').value='all';
  w.viewerFrom=''; w.viewerTo=''; w.sheetSort='roll'; w.sheetFilter='all';
  w.sheetStudentId=''; w.sheetScrollLeft=0; w.sheetScrollTop=0;
  const sheetT0=Date.now();
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(60);
  const sheetRenderMs=Date.now()-sheetT0;
  const scroller=d.querySelector('#sheetScroll');
  t('Sheet Sort/Filter defaults Roll / All students, never Choose',
    d.querySelector('#sheetSort .pf-value').textContent==='Roll'&&
    d.querySelector('#sheetFilter .pf-value').textContent==='All students'&&
    d.querySelector('#sheetSort').value==='roll'&&
    d.querySelector('#sheetFilter').value==='all');
  t('52 Sheet date header date only, time in aria',
    (()=>{const h=[...d.querySelectorAll('.sheet-date-head')]
      .find(x=>x.style.display!=='none'&&x.textContent.trim());
      return !!h&&!/Applications|Discrete|Calculus|AM|PM/.test(h.textContent)&&
        h.title.length>3&&h.getAttribute('aria-label').includes(h.title.split(' · ')[0]);})(),
    [...d.querySelectorAll('.sheet-date-head')]
      .find(x=>x.style.display!=='none')?.textContent);
  t('Sheet scroller pan-x pan-y, full-height, compact header',
    w.getComputedStyle(scroller).touchAction==='pan-x pan-y'&&
    w.getComputedStyle(scroller).maxHeight==='none'&&
    w.getComputedStyle(scroller).flexGrow==='1'&&
    w.getComputedStyle(d.querySelector('.sheet-table thead th')).height==='44px',
    w.getComputedStyle(scroller).touchAction+' minH='+
    w.getComputedStyle(scroller).minHeight);
  t('46 Sheet native render fast, subject-scope cells',
    sheetRenderMs<2000&&d.querySelectorAll('.sheet-cell-btn').length<6000&&!d.querySelector('.sheet-pool-row'),
    sheetRenderMs+'ms cells='+d.querySelectorAll('.sheet-cell-btn').length);
  /* Scroll: same scroller node survives, window follows, no rebuild. */
  const scrollT0=Date.now();
  for(let i=1;i<=30;i++){
    scroller.scrollLeft=i*56; scroller.scrollTop=i*44;
    scroller.dispatchEvent(new w.Event('scroll'));
    await tick(20);
  }
  const scrollMs=Date.now()-scrollT0;
  t('46 Sheet native scroll no re-render/recycling',
    d.querySelector('#sheetScroll')===scroller&&
    d.querySelectorAll('.sheet-cell-btn').length<6000&&
    !html.includes('buildSheetPool'),
    'cells='+d.querySelectorAll('.sheet-cell-btn').length);
  console.log('METRIC sheet first render '+sheetRenderMs+'ms, '+
    '30 scroll steps '+scrollMs+'ms, cells '+
    d.querySelectorAll('.sheet-cell-btn').length);
  /* Cached data: repeat sheetData is same object until inputs change. */
  t('sheetData cached between scroll renders',
    w.sheetData()===w.sheetData());
  /* Horizontal drag on Sheet must not switch tab. */
  w.sheetScrollLeft=0; w.sheetScrollTop=0; w.renderAttendanceSheet();
  swipe(scroller,220,300,120,304); await tick(60);
  t('horizontal drag on Sheet does not switch tab',
    w.currentView==='attendance'&&w.attendanceView==='sheet');
  /* Calendar compact header/cells/empty. */
  w.setAttendanceView('calendar',{keepCalendar:true}); await tick(60);
  const calToolbar=d.querySelector('.calendar-toolbar');
  const calTitle=calToolbar.querySelector('h3');
  t('Calendar one-line month title, Today separate, month-only',
    w.getComputedStyle(calTitle).whiteSpace==='nowrap'&&
    w.getComputedStyle(calTitle).overflow==='hidden'&&
    w.getComputedStyle(calToolbar.querySelector('[data-calendar-today]')).whiteSpace==='nowrap'&&
    !calToolbar.querySelector('.calendar-mode'),
    calTitle.textContent);
  const dayCell=d.querySelector('.calendar-day');
  t('Calendar day cells borderless dots, no word-break meta',
    w.getComputedStyle(dayCell).borderTopWidth==='0px'&&
    parseInt(w.getComputedStyle(dayCell).minHeight)<=48&&
    !d.querySelector('.calendar-day-meta')&&
    d.querySelectorAll('.calendar-dot').length>0);
  t('Calendar filters compact while calendar showing',
    d.querySelector('#attendanceViewerRoot').dataset.viewerMode==='calendar');
  w.calendarSelected='2026-01-05'; w.calendarCursor='2026-01-05';
  w.renderAttendanceCalendar(); await tick(40);
  const emptyRow=d.querySelector('.calendar-empty-row');
  t('Calendar empty day compact row, no giant card',
    !!emptyRow&&emptyRow.textContent.trim()==='No lectures on this day.'&&
    !d.querySelector('#viewerCalendarPane .viewer-empty'));
  w.setAttendanceView('list',{keepScroll:true}); await tick(40);


  /* Calendar month-only + grouped day lectures. */
  w.setAttendanceView('calendar',{keepCalendar:true});
  w.calendarCursor='2026-12-28'; w.calendarSelected='2026-12-25';
  w.renderAttendanceCalendar(); await tick(40);
  const monthTitle=d.querySelector('.calendar-toolbar h3').textContent;
  t('month title one-line December 2026, no Week mode',
    monthTitle==='December 2026'&&
    w.getComputedStyle(d.querySelector('.calendar-toolbar h3')).whiteSpace==='nowrap'&&
    !d.querySelector('[data-calendar-mode]'),monthTitle);
  const dayBtn=d.querySelector('[data-calendar-date="2026-12-17"]');
  if(dayBtn){ dayBtn.click(); await tick(40); }
  t('tap day grouped lectures detail',
    w.calendarSelected==='2026-12-17'&&
    d.querySelector('.calendar-detail h3').textContent.includes('17')&&
    d.querySelectorAll('.calendar-row').length>0);
  t('no duplicate Scheduled only copy',
    !d.querySelector('#viewerCalendarPane').textContent.includes('Scheduled only'));
  /* Filter sheet: defaults hidden, active subtitle only */
  w.setAttendanceView('list',{keepScroll:true}); await tick(40);
  t('filter sheet hidden by default, compact Filter bar permanent',
    d.querySelector('#viewerFilterSheet').hidden===true&&
    !!d.querySelector('#viewerFilterBtn')&&
    d.querySelector('#viewerActiveFilters').hidden===true);
  d.querySelector('#viewerFilterBtn').click(); await tick(40);
  t('Filter button opens sheet with grouped rows + Apply/Clear',
    d.querySelector('#viewerFilterSheet').hidden===false&&
    !!d.querySelector('#viewerFilterSheet #historySubject')&&
    !!d.querySelector('#viewerFilterApply')&&
    !!d.querySelector('#viewerFilterClear'));
  const fsubj=w.semesterSubjects()[0];
  d.querySelector('#historySubject').value=fsubj.id;
  w.renderAttendanceViewer(); await tick(40);
  t('active filter subtitle shows subject only when non-default',
    d.querySelector('#viewerActiveFilters').hidden===false&&
    d.querySelector('#viewerActiveFilters').textContent.includes(w.subjectNameText(fsubj)));
  d.querySelector('#viewerFilterClear').click(); await tick(40);
  t('filter Clear resets subject + subtitle hides',
    d.querySelector('#historySubject').value==='all'&&
    d.querySelector('#viewerActiveFilters').hidden===true);
  d.querySelector('#viewerFilterApply').click(); await tick(40);
  t('filter Apply closes sheet',
    d.querySelector('#viewerFilterSheet').hidden===true);
  /* Perf: List windowed, inactive viewer DOM destroyed */
  const listRows=d.querySelectorAll('[data-history-lecture]').length;
  t('List windowed to 24 rows with Show more',
    listRows>0&&listRows<=24&&!!d.querySelector('[data-history-more]'),
    'rows='+listRows);
  d.querySelector('[data-history-more]').click(); await tick(40);
  t('Show more expands List window',
    d.querySelectorAll('[data-history-lecture]').length>listRows);
  w.setAttendanceView('calendar',{keepCalendar:true}); await tick(40);
  t('55 inactive List DOM retained cached hidden in Calendar',
    d.querySelectorAll('[data-history-lecture]').length>0&&
    d.querySelector('#viewerListPane').hidden===true&&
    w.attendanceListCacheValid());
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(40);
  t('inactive Calendar DOM destroyed in Sheet',
    d.querySelectorAll('.calendar-day').length===0&&
    d.querySelectorAll('.sheet-cell-btn').length>0);
  w.setAttendanceView('list',{keepScroll:true}); await tick(40);
  t('inactive Sheet DOM destroyed in List',
    d.querySelectorAll('.sheet-cell-btn').length===0);
  console.log('METRIC viewer nodes list='+
    d.querySelectorAll('*').length+' listRows='+
    d.querySelectorAll('[data-history-lecture]').length);
  /* Grammar: timetable empty state preposition */
  t('grammar No lectures on <day>.',
    html.includes("'No lectures on '+dayName+'.'")&&
    !html.includes("'No lectures '+dayName"));


  /* Spark video defects 31-40. */
  w.showView('attendance',null,null,{keepViewer:true});
  d.querySelector('#historySubject').value='all';
  w.viewerInstructor='all'; w.viewerFrom=''; w.viewerTo='';
  w.sheetSort='roll'; w.sheetFilter='all'; w.sheetShowPct=true;
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(60);
  t('35 one contextual search in Sheet',
    w.getComputedStyle(d.querySelector('.viewer-controls .past-search-field')).display==='none'&&
    !!d.querySelector('.sheet-topbar #sheetStudentSearch')&&
    d.querySelectorAll('#attendanceViewerRoot input[type="search"]').length===2);
  t('37 immersive Sheet compact topbar + context + full-height scroller',
    d.body.classList.contains('sheet-immersive')&&
    !!d.querySelector('.sheet-topbar #sheetOptionsBtn')&&
    !!d.querySelector('.sheet-topbar #sheetExportBtn')&&
    !!d.querySelector('.sheet-topbar #sheetFilterBtn')&&
    w.getComputedStyle(d.querySelector('.viewer-filter-bar')).display==='none'&&
    !d.querySelector('#sheetContext').textContent.includes('All subjects')&&
    w.getComputedStyle(d.querySelector('#sheetScroll')).flexGrow==='1'&&
    w.getComputedStyle(d.querySelector('#sheetScroll')).touchAction==='pan-x pan-y',
    d.querySelector('#sheetContext').textContent);
  t('51 Attendance % end only, never sticky right',
    w.getComputedStyle(d.querySelector('tbody .sheet-pct')).position==='static'&&
    [...d.querySelectorAll('.sheet-table thead th')].at(-1).textContent==='%'&&
    [...d.querySelectorAll('tbody .sheet-pct')].some(x=>/%|—/.test(x.textContent)));
  d.querySelector('#sheetOptionsBtn').click(); await tick(30);
  t('34/37 Options opens Sort/Filter, All students one line',
    d.querySelector('#sheetOptionsSheet').hidden===false&&
    d.querySelector('#sheetFilter .pf-value').textContent==='All students'&&
    w.getComputedStyle(d.querySelector('#sheetFilter .pf-value')).whiteSpace==='nowrap');
  d.querySelector('#sheetPctToggle').click(); await tick(90);
  const pctHidden=w.sheetShowPct===false&&
    !d.querySelector('thead .sheet-pct');
  d.querySelector('#sheetPctToggle').click(); await tick(90);
  t('51 % toggle hides/restores end column',
    pctHidden&&w.sheetShowPct===true&&
    !!d.querySelector('thead .sheet-pct'));
  d.querySelector('#sheetOptionsClose').click(); await tick(30);
  /* Dropdown check visible (36). */
  d.querySelector('#attendanceViewBtn').click(); await tick(30);
  const checkedBtn=d.querySelector('[data-attendance-view="sheet"]');
  const checkSvg=checkedBtn.querySelector('.sort-check');
  t('36 dropdown selected Sheet check visible',
    checkedBtn.getAttribute('aria-checked')==='true'&&
    w.getComputedStyle(checkSvg).visibility==='visible'&&
    w.getComputedStyle(checkSvg).opacity==='1',
    w.getComputedStyle(checkSvg).visibility+'/'+
    w.getComputedStyle(checkSvg).opacity);
  d.querySelector('[data-attendance-view="list"]').click(); await tick(40);
  t('32/40 List one pane, no enter/transform residue, one search',
    w.attendanceView==='list'&&
    [...d.querySelectorAll('.view')].every(v=>!v.style.transform)&&
    d.querySelectorAll('#viewerListPane [data-history-lecture]').length>0&&
    d.querySelectorAll('.sheet-cell-btn').length===0&&
    w.getComputedStyle(d.querySelector('.viewer-controls .past-search-field')).display!=='none',
    w.attendanceView+' enter='+!!d.querySelector('.view.page-enter-next,.view.page-enter-prev')+
    ' transforms='+[...d.querySelectorAll('.view')].map(v=>v.style.transform).join(',')+
    ' rows='+d.querySelectorAll('#viewerListPane [data-history-lecture]').length+
    ' cells='+d.querySelectorAll('.sheet-cell-btn').length+
    ' search='+w.getComputedStyle(d.querySelector('.viewer-controls .past-search-field')).display);
  /* Instructor redundancy (39): single-instructor subject locks. */
  const oneSub=w.semesterSubjects().find(sub=>{
    const names=new Set([w.norm(sub.instructor)]);
    w.semesterLectures().filter(l=>l.subjectId===sub.id)
      .forEach(l=>names.add(w.norm(l.instructor)));
    return names.size===1&&[...names][0];
  });
  d.querySelector('#historySubject').value=oneSub.id;
  w.renderAttendanceViewer(); await tick(40);
  t('41/42 no Semester/Instructor rows in Attendance filter',
    !d.querySelector('#historySemester')&&
    !d.querySelector('#viewerInstructor')&&
    [...d.querySelector('.viewer-filter-group').children]
      .map(x=>x.id||x.className).join(',')==='historySubject,sheetSubject,viewer-date-row');
  t('42 subject one instructor derived, context only, no subtitle duplicate',
    w.viewerInstructor===w.norm(oneSub.instructor)&&
    !d.querySelector('#viewerActiveFilters').textContent.includes(oneSub.instructor),
    w.viewerInstructor+'/'+d.querySelector('#viewerActiveFilters').textContent);
  d.querySelector('#historySubject').value='all';
  w.renderAttendanceViewer(); await tick(40);
  t('42 All subjects no instructor narrowing',
    w.viewerInstructor==='all'&&!d.querySelector('#viewerInstructor'));
  /* Archived semester context explicit, no semester picker. */
  const archivedSem=w.state.semesters.find(x=>x.archived);
  if(archivedSem){
    w.switchSemester(archivedSem.id); await tick(60);
    t('41 archived banner explicit read-only in Attendance',
      d.querySelector('#historySemesterNote').textContent.includes('Archived')&&
      /read-only/i.test(d.querySelector('#historySemesterNote').textContent)&&
      !d.querySelector('#historySemester'),
      d.querySelector('#historySemesterNote').textContent.trim());
    w.switchSemester(w.state.currentSemesterId); await tick(60);
  }
  /* 43 smooth roll: enter class + spring animation, then cleanup. */
  w.showView('students'); await tick(30);
  const rollView=d.querySelector('#view-students');
  const rollAnim=w.getComputedStyle(rollView).animationName;
  await tick(260);
  t('45 tab instant opaque swap, no ghost animation/residue',
    rollAnim==='none'&&
    !rollView.classList.contains('page-enter-next')&&
    !rollView.classList.contains('page-enter-prev')&&
    !rollView.style.transform&&!rollView.style.willChange,
    rollAnim);
  w.showView('attendance',null,null,{keepViewer:true}); await tick(260);
  w.setAttendanceView('list',{keepScroll:true}); await tick(260);
  w.setAttendanceView('sheet',{keepScroll:true});
  const paneRoll=d.querySelector('#viewerSheetPane');
  const paneAnim=w.getComputedStyle(paneRoll).animationName;
  await tick(260);
  t('45 viewer pane instant swap List->Sheet, no ghost',
    paneAnim==='none'&&
    !paneRoll.classList.contains('viewer-pane-roll-next')&&
    !paneRoll.style.transform,paneAnim);
  d.querySelector('#viewerFilterBtn').click(); await tick(30);
  const filterAnim=w.getComputedStyle(
    d.querySelector('#viewerFilterSheet .viewer-filter-sheet')).animationName;
  d.querySelector('#viewerFilterApply').click(); await tick(30);
  t('43/64 filter sheet instant in Sheet, subject+dates only',
    filterAnim==='none'&&
    !d.querySelector('#historySemester')&&
    !d.querySelector('#viewerInstructor'),filterAnim);
  t('43 reduced-motion rule present',
    html.includes('@media(prefers-reduced-motion:reduce)')&&
    html.includes('.viewer-pane-roll-next'));
  /* Sheet pool identity / no duplicates / opaque (32-33). */
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(60);
  const poolScroller=d.querySelector('#sheetScroll');
  const poolTable=d.querySelector('#sheetTable');
  const poolRow=d.querySelector('.sheet-table tbody tr');
  const poolCell=d.querySelector('.sheet-table tbody .sheet-cell-btn');
  const poolT0=Date.now();
  for(let i=1;i<=30;i++){
    poolScroller.scrollLeft=i*58; poolScroller.scrollTop=i*44;
    poolScroller.dispatchEvent(new w.Event('scroll'));
  }
  const poolMs=Date.now()-poolT0;
  const visibleStudentIds=[...d.querySelectorAll('[data-sheet-student]')]
    .filter(x=>x.closest('tr').style.display!=='none')
    .map(x=>x.dataset.sheetStudent);
  t('46 Sheet native nodes stable on scroll, no duplicate students',
    d.querySelector('#sheetScroll')===poolScroller&&
    d.querySelector('#sheetTable')===poolTable&&
    d.querySelector('.sheet-table tbody tr')===poolRow&&
    d.querySelector('.sheet-table tbody .sheet-cell-btn')===poolCell&&
    new Set(visibleStudentIds).size===visibleStudentIds.length&&
    d.querySelectorAll('.sheet-cell-btn').length<6000,
    'pool30='+poolMs+'ms sameScroller='+(d.querySelector('#sheetScroll')===poolScroller)+' sameTable='+(d.querySelector('#sheetTable')===poolTable)+' sameRow='+(d.querySelector('.sheet-table tbody tr')===poolRow)+' sameCell='+(d.querySelector('.sheet-table tbody .sheet-cell-btn')===poolCell)+' dup='+(visibleStudentIds.length-new Set(visibleStudentIds).size)+' cells='+
    d.querySelectorAll('.sheet-cell-btn').length);
  console.log('METRIC sheet native 30 scroll events '+poolMs+'ms, cells '+
    d.querySelectorAll('.sheet-cell-btn').length+', DOM nodes '+
    d.querySelectorAll('*').length);
  t('46/49/77 Sheet opaque sticky, NO containment/content-visibility on matrix',
    w.getComputedStyle(poolScroller).contain==='none'&&
    w.getComputedStyle(poolTable).contain==='none'&&
    w.getComputedStyle(poolTable).tableLayout==='fixed'&&
    w.getComputedStyle(poolRow).contentVisibility==='visible'&&
    w.getComputedStyle(d.querySelector('thead .sheet-name')).position==='sticky'&&
    w.getComputedStyle(d.querySelector('tbody .sheet-pct')).position==='static'&&
    w.getComputedStyle(d.querySelector('thead .sheet-total-head')).width==='52px'&&
    html.includes('.sheet-table tbody tr{content-visibility:visible!important'));
  w.sheetScrollLeft=0; w.sheetScrollTop=0; w.renderAttendanceSheet();
  w.showView('students'); await tick(40);
  const studentsOnly=[...d.querySelectorAll('.view.active')]
    .map(v=>v.id).join(',');
  w.showView('attendance',null,null,{keepViewer:true}); await tick(280);
  t('32 tab swap single active view, no ghost classes/transforms',
    studentsOnly==='view-students'&&
    [...d.querySelectorAll('.view.active')].length===1&&
    !d.querySelector('.view.page-enter-next,.view.page-enter-prev')&&
    [...d.querySelectorAll('.view')].every(v=>!v.style.transform&&!v.style.animation));

  /* Defect 55: rapid leave retains cached List, destroys Sheet */
  w.showView('attendance');
  const cachedFirstRow=d.querySelector('[data-history-lecture]');
  const cachedRows=d.querySelectorAll('[data-history-lecture]').length;
  w.showView('more');
  t('55 rapid leave retains cached List, Sheet DOM destroyed',
    w.currentView==='more'&&!!cachedFirstRow&&cachedRows>0&&
    d.querySelector('[data-history-lecture]')===cachedFirstRow&&
    d.querySelectorAll('.sheet-cell-btn').length===0&&
    !d.querySelector('.viewer-skeleton-row')&&
    !d.querySelector('#attendanceViewerRoot').hasAttribute('aria-busy'),
    'rows='+cachedRows+' nodes='+d.querySelectorAll('*').length);
  w.showView('attendance');
  t('55 rapid return instant same cached rows',
    d.querySelector('[data-history-lecture]')===cachedFirstRow&&
    d.querySelectorAll('[data-history-lecture]').length===cachedRows&&
    !d.querySelector('.viewer-skeleton-row'));
  t('55 nav pill geometry cache + passive rAF swipe path present',
    html.includes('navPillGeoCache')&&
    html.includes("document.addEventListener('touchmove'")&&
    html.includes('{passive:true}')&&
    html.includes('requestAnimationFrame(function(){ paintDrag(s); })')&&
    html.includes('historyComputedCache')&&
    html.includes('warmAttendanceListCache')&&
    !html.includes('viewer-skeleton'));

  /* Defects 45-50 architecture. */
  w.showView('attendance',null,null,{keepViewer:true});
  w.sheetStudentId=''; w.sheetSubjectId='';
  d.querySelector('#historySubject').value='all';
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(60);
  t('53 Sheet subject-required defaults, List All untouched',
    !!w.sheetSubjectId&&d.querySelector('#sheetSubject').value===w.sheetSubjectId&&
    d.querySelector('#historySubject').value==='all'&&
    !!d.querySelector('#sheetTable')&&
    d.querySelectorAll('.sheet-table tbody tr').length===w.sheetData().rows.length,
    'subject='+w.sheetSubjectId+' rows='+
    d.querySelectorAll('.sheet-table tbody tr').length+'/'+w.sheetData().rows.length);
  const nativeScroller=d.querySelector('#sheetScroll');
  const nativeFirstCell=d.querySelector('.sheet-table tbody .sheet-cell-btn');
  nativeScroller.scrollLeft=600; nativeScroller.scrollTop=900;
  nativeScroller.dispatchEvent(new w.Event('scroll')); await tick(40);
  t('46 scroll does not recycle/rebuild native table',
    d.querySelector('#sheetScroll')===nativeScroller&&
    d.querySelector('.sheet-table tbody .sheet-cell-btn')===nativeFirstCell&&
    !html.includes('buildSheetPool')&&!html.includes('sheet-pool'));
  t('53 Sheet picker mandatory, no All subjects option',
    d.querySelector('#sheetSubject').options.length>0&&
    ![...d.querySelector('#sheetSubject').options].some(o=>o.value==='all')&&
    w.getComputedStyle(d.querySelector('#historySubject')).display==='none'&&
    w.getComputedStyle(d.querySelector('#sheetSubject')).display!=='none');
  const otherSub=w.semesterSubjects().find(x=>x.id!==w.sheetSubjectId);
  d.querySelector('#sheetSubject').value=otherSub.id;
  d.querySelector('#sheetSubject').dispatchEvent(new w.Event('change',{bubbles:true}));
  await tick(60);
  t('53 Sheet subject picker switches one-subject table',
    w.sheetSubjectId===otherSub.id&&!!d.querySelector('#sheetTable')&&
    d.querySelector('#sheetContext').textContent.includes(w.subjectNameText(otherSub))&&
    /lecture/.test(d.querySelector('#sheetContext').textContent));
  t('47 search icon-expand collapsed, no clipped field',
    !!d.querySelector('#sheetSearchToggle')&&
    w.getComputedStyle(d.querySelector('.sheet-search-field')).display==='none');
  d.querySelector('#sheetSearchToggle').click(); await tick(30);
  t('47 search expands full topbar field',
    d.querySelector('#sheetTopbar').classList.contains('search-open')&&
    w.getComputedStyle(d.querySelector('.sheet-search-field')).display!=='none');
  d.querySelector('#sheetSearchToggle').click(); await tick(30);
  d.querySelector('#sheetOptionsBtn').click(); await tick(30);
  const optSheet=d.querySelector('#sheetOptionsSheet');
  t('48 options sheet above nav, safe max-height',
    optSheet.hidden===false&&
    parseInt(w.getComputedStyle(optSheet).zIndex)>=220&&
    w.getComputedStyle(optSheet.querySelector('.viewer-filter-sheet')).maxHeight!=='none',
    'z='+w.getComputedStyle(optSheet).zIndex);
  d.querySelector('#sheetOptionsClose').click(); await tick(30);
  w.setAttendanceView('list',{keepScroll:true}); await tick(40);
  const activeSub=d.querySelector('#viewerActiveFilters');
  t('50 filter subtitle wraps, never clipped',
    w.getComputedStyle(activeSub).whiteSpace==='normal'&&
    w.getComputedStyle(activeSub).overflow==='visible',
    w.getComputedStyle(activeSub).whiteSpace+'/'+w.getComputedStyle(activeSub).overflow);
  /* Student all-subjects month pagination. */
  const stu2=w.semesterStudents()[0];
  w.openAttendanceViewer('sheet',null,{subjectId:'all',studentId:stu2.id,inPopup:true});
  await tick(80);
  t('53 student Sheet one mandatory subject, one row',
    !!d.querySelector('#sheetTable')&&!!w.sheetSubjectId&&
    w.sheetData().rows.length===1&&
    w.sheetData().lectures.every(l=>l.subjectId===w.sheetSubjectId),
    d.querySelector('#sheetContext').textContent);
  w.handleAndroidBack(); await tick(60);
  w.sheetStudentId=''; w.sheetMonth='';
  console.log('METRIC native sheet rows '+
    d.querySelectorAll('.sheet-table tbody tr').length+' cells '+
    d.querySelectorAll('.sheet-cell-btn').length+' DOM nodes '+
    d.querySelectorAll('*').length);

  /* Sheet full-page immersive + Back exact origin. */
  w.showView('attendance',null,null,{keepViewer:true});
  w.setAttendanceView('calendar',{keepCalendar:true}); await tick(40);
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(60);
  t('full-page Sheet hides nav/title, compact top, table fills',
    d.body.classList.contains('sheet-immersive')&&
    w.getComputedStyle(d.querySelector('.bottomnav')).display==='none'&&
    w.getComputedStyle(d.querySelector('#viewerSheetPane')).position==='fixed'&&
    !!d.querySelector('#sheetBackBtn')&&
    !!d.querySelector('#sheetSubjectTop')&&
    d.querySelector('#sheetSubjectTop').value===w.sheetSubjectId&&
    !!d.querySelector('#sheetDatesBtn')&&
    !!d.querySelector('#sheetExportBtn')&&
    w.getComputedStyle(d.querySelector('#sheetHost')).flexGrow==='1',
    'pane='+w.getComputedStyle(d.querySelector('#viewerSheetPane')).position);
  /* Defects 56-62: toolbar, density, options, context, parent. */
  const subjTop=d.querySelector('#sheetSubjectTop');
  t('56 toolbar icon-only, subject picker labelled compact value paints',
    ['#sheetDatesBtn','#sheetFilterBtn','#sheetOptionsBtn','#sheetExportBtn']
      .every(sel=>w.getComputedStyle(d.querySelector(sel+' span')).display==='none'&&
        !!d.querySelector(sel).getAttribute('aria-label'))&&
    subjTop.querySelector('.pf-label').textContent==='Subject'&&
    subjTop.querySelector('.pf-value').textContent.length>0&&
    subjTop.querySelector('.pf-value').textContent!=='Choose'&&
    w.getComputedStyle(subjTop.querySelector('.pf-value')).color!=='transparent',
    'subject='+subjTop.querySelector('.pf-value').textContent);
  t('57 Sheet density Name112 date52 row44 header44',
    w.getComputedStyle(d.querySelector('.sheet-table .sheet-name')).width==='112px'&&
    w.getComputedStyle(d.querySelector('.sheet-table .sheet-date-head')).width==='52px'&&
    w.getComputedStyle(d.querySelector('.sheet-table tbody td')).height==='44px'&&
    w.getComputedStyle(d.querySelector('.sheet-table thead th')).height==='44px');
  t('62 Sheet context zero-height, text kept for SR/title',
    w.getComputedStyle(d.querySelector('#sheetContext')).height==='1px'&&
    d.querySelector('#sheetContext').textContent.length>0);
  const optT0=Date.now();
  d.querySelector('#sheetOptionsBtn').click();
  const optOpenMs=Date.now()-optT0;
  t('58/59 options opens instant, Attendance % label nowrap',
    d.querySelector('#sheetOptionsSheet').hidden===false&&
    optOpenMs<200&&
    w.getComputedStyle(d.querySelector('#sheetPctToggle .pf-label')).whiteSpace==='nowrap'&&
    w.getComputedStyle(d.querySelector('#sheetPctToggle .pf-value')).whiteSpace==='nowrap'&&
    w.getComputedStyle(d.querySelector('#sheetOptionsSheet')).animationName==='none',
    'openMs='+optOpenMs);
  const cellBefore=d.querySelector('.sheet-cell-btn');
  const pctT0=Date.now();
  d.querySelector('#sheetPctToggle').click();
  const pctTapMs=Date.now()-pctT0;
  t('59 % tap non-blocking, rebuild deferred off tap',
    pctTapMs<200&&d.querySelector('.sheet-cell-btn')===cellBefore&&
    d.querySelector('#sheetPctToggle .pf-value').textContent==='Hidden',
    'tapMs='+pctTapMs);
  await tick(120);
  t('59 deferred Sheet rebuild lands after frame',
    !d.querySelector('thead .sheet-pct')&&
    d.querySelector('.sheet-cell-btn')!==cellBefore);
  d.querySelector('#sheetPctToggle').click(); await tick(120);
  d.querySelector('#sheetOptionsClose').click(); await tick(30);
  console.log('METRIC defect59 options open '+optOpenMs+'ms pct tap '+
    pctTapMs+'ms cells '+d.querySelectorAll('.sheet-cell-btn').length);
  t('61 Attendance parent icon + short Sheet label',
    w.parentDisplayName('Attendance')==='Sheet'&&
    !!d.querySelector('#headerBackIcon')&&
    html.includes('parent-icon'));
  const recentStu=w.semesterStudents()[0];
  w.currentStudentStatsId=recentStu.id; w.renderStudentStats();
  const recentRow=d.querySelector('.student-lecture-open');
  t('60 recent lecture rows grouped grid spacing',
    !!recentRow&&
    w.getComputedStyle(recentRow).display==='grid'&&
    parseInt(w.getComputedStyle(recentRow).columnGap)>=8&&
    !!recentRow.querySelector('.student-lecture-date')&&
    !!recentRow.querySelector('.title')&&
    !!recentRow.querySelector('.student-lecture-status'),
    recentRow?w.getComputedStyle(recentRow).gridTemplateColumns:'none');
  w.setAttendanceView('calendar',{keepCalendar:true}); await tick(60);
  const calRow=d.querySelector('.calendar-row');
  t('65 Calendar bottom clearance + title wrap, state no overlap',
    parseInt(w.getComputedStyle(d.querySelector('#viewerCalendarPane')).paddingBottom)>=96&&
    parseInt(w.getComputedStyle(d.querySelector('#viewerListPane')).paddingBottom)>=96&&
    html.includes('padding-bottom:calc(var(--chrome-bottom) + var(--bottom-pad) + 96px)')&&
    (!calRow||(w.getComputedStyle(calRow.querySelector('.calendar-row-title')).whiteSpace==='normal'&&
      w.getComputedStyle(calRow.querySelector('.calendar-row-state')).flexShrink==='0')),
    w.getComputedStyle(d.querySelector('#viewerCalendarPane')).paddingBottom);
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(60);
  /* Defects 63/64: every Sheet button responsive. */
  const fT0=Date.now();
  d.querySelector('#sheetFilterBtn').click();
  t('63 Sheet Filter opens Subject+From-To sheet instant',
    d.querySelector('#viewerFilterSheet').hidden===false&&
    !d.querySelector('.viewer-controls #viewerFilterSheet')&&
    !!d.querySelector('#viewerFilterSheet #sheetSubject')&&
    !!d.querySelector('#viewerFilterSheet #viewerFrom')&&
    !!d.querySelector('#viewerFilterSheet #viewerTo')&&
    Date.now()-fT0<200,'openMs='+(Date.now()-fT0));
  const subjBefore=w.sheetSubjectId;
  d.querySelector('#viewerFilterClear').click(); await tick(120);
  t('63 Clear dates only, mandatory subject kept, no freeze',
    w.sheetSubjectId===subjBefore&&!w.viewerFrom&&!w.viewerTo&&
    d.querySelectorAll('.sheet-cell-btn').length>0);
    t('66-68 compact filter, paired Clear/Apply, subject clamp',
    !!d.querySelector('.viewer-filter-actions #viewerFilterClear')&&
    !!d.querySelector('.viewer-filter-actions #viewerFilterApply')&&
    w.getComputedStyle(d.querySelector('.viewer-filter-actions')).display==='grid'&&
    w.getComputedStyle(d.querySelector('#sheetSubject .pf-value')).lineHeight!=='normal');
d.querySelector('#viewerFilterApply').click(); await tick(30);
  t('63 Apply closes filter sheet',
    d.querySelector('#viewerFilterSheet').hidden===true);
  d.querySelector('#sheetDatesBtn').click(); await tick(30);
  const datesOpen=d.querySelector('#viewerFilterSheet').hidden===false;
  d.querySelector('#viewerFilterApply').click(); await tick(30);
  d.querySelector('#sheetSearchToggle').click(); await tick(30);
  const searchOpen=d.querySelector('#sheetTopbar').classList.contains('search-open');
  d.querySelector('#sheetSearchToggle').click(); await tick(30);
  d.querySelector('#sheetOptionsBtn').click(); await tick(30);
  const optOpen=d.querySelector('#sheetOptionsSheet').hidden===false;
  d.querySelector('#sheetOptionsClose').click(); await tick(30);
  d.querySelector('#sheetSubjectTop').click(); await tick(60);
  const pickerOpen=!!d.querySelector('.picker-backdrop:not([hidden])');
  if(w.closePickerSheet)w.closePickerSheet(); await tick(60);
  d.querySelector('#sheetExportBtn').click(); await tick(60);
  const exportOpen=w.openPopupName==='export';
  if(w.closePopup)w.closePopup({all:true,restoreFocus:false}); await tick(60);
  t('64 dates/search/options/subject/export buttons respond',
    datesOpen&&searchOpen&&optOpen&&pickerOpen&&exportOpen,
    [datesOpen,searchOpen,optOpen,pickerOpen,exportOpen].join(','));
  t('64 cells plain td, no button matrix',
    d.querySelector('.sheet-cell-btn').tagName==='TD'&&
    d.querySelectorAll('button.sheet-cell-btn').length===0);
  d.querySelector('[data-sheet-student]').click(); await tick(60);
  const stuOpen=!!d.querySelector('#popup-student-stats.open, .popup-page.open');
  if(w.closePopup)w.closePopup({all:true,restoreFocus:false}); await tick(60);
  w.showView('attendance',null,null,{keepViewer:true});
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(60);
  d.querySelector('[data-sheet-lecture]').click(); await tick(60);
  const cellOpen=w.currentView==='mark';
  w.showView('attendance',null,null,{keepViewer:true});
  w.setAttendanceView('calendar',{keepScroll:true}); await tick(40);
  w.setAttendanceView('sheet',{keepScroll:true}); await tick(60);
  t('64 student + cell taps respond',stuOpen&&cellOpen,
    stuOpen+','+cellOpen);
  d.querySelector('#sheetBackBtn').click(); await tick(60);
  t('full-page Sheet Back exact Calendar origin',
    w.attendanceView==='calendar'&&!d.body.classList.contains('sheet-immersive'));
  w.setAttendanceView('list',{keepScroll:true}); await tick(40);
  /* Defect 69: Sheet tap freeze. Idle prewarm after Attendance
     entry, detached DOM cache, latest-20 default + Show all,
     chunked cache-miss render, plain td cells. */
  w.showView('attendance',null,null,{keepViewer:true});
  w.setAttendanceView('list',{keepScroll:true}); await tick(40);
  w.viewerFrom=''; w.viewerTo=''; w.sheetSort='roll';
  w.sheetFilter='all'; w.sheetStudentId=''; w.sheetScope='latest';
  w.sheetShowPct=true; d.querySelector('#sheetStudentSearch').value='';
  w.ensureSheetSubject(true);
  w.sheetDomCache.length=0;
  const prewarmT0=Date.now();
  w.scheduleSheetPrewarm();
  const prewarmed=await waitFor(()=>w.sheetDomCache.length===1&&
    w.sheetDomCache[0].complete,5000);
  const prewarmMs=Date.now()-prewarmT0;
  const prewarmEntry=w.sheetDomCache[0];
  t('69 idle prewarm after Attendance entry, detached complete',
    prewarmed&&w.attendanceView==='list'&&
    d.querySelectorAll('.sheet-cell-btn').length===0&&
    prewarmEntry.rowsRendered===prewarmEntry.totalRows&&
    w.sheetPerf.prewarms>0,
    'prewarmMs='+prewarmMs+' rows='+(prewarmEntry&&prewarmEntry.rowsRendered));
  const hitsBefore=w.sheetPerf.cacheHits;
  const tapT0=Date.now();
  w.setAttendanceView('sheet',{keepScroll:true});
  const tapMs=Date.now()-tapT0;
  const tapRows=d.querySelectorAll('.sheet-table tbody tr').length;
  const tapCells=d.querySelectorAll('.sheet-cell-btn').length;
  const latestTable=d.querySelector('#sheetTable');
  t('69 Sheet tap cache swap instant topbar/first rows, latest 20',
    tapMs<200&&w.sheetPerf.cacheHits===hitsBefore+1&&
    !!d.querySelector('#sheetTopbar')&&tapRows===prewarmEntry.totalRows&&
    d.querySelectorAll('.sheet-date-head').length===20&&
    tapCells===tapRows*20&&
    d.querySelector('.sheet-scope-bar').textContent.includes('Latest 20 of')&&
    !!d.querySelector('[data-sheet-scope="all"]'),
    'tapMs='+tapMs+' rows='+tapRows+' cells='+tapCells+
    ' firstRowsMs='+w.sheetPerf.lastFirstRowsMs);
  t('69 cells plain td, no role/tabindex matrix',
    [...d.querySelectorAll('.sheet-cell-btn')].every(c=>
      c.tagName==='TD'&&!c.hasAttribute('role')&&
      !c.hasAttribute('tabindex')));
  console.log('METRIC defect69 prewarm '+prewarmMs+'ms tap-to-first-rows '+
    tapMs+'ms rows '+tapRows+' cells '+tapCells+' maxChunk '+
    w.sheetPerf.maxChunkMs+'ms chunks '+w.sheetPerf.chunks);
  /* Leave + return: same table node from detached cache. */
  w.setAttendanceView('list',{keepScroll:true}); await tick(30);
  const detachedOk=d.querySelectorAll('.sheet-cell-btn').length===0;
  w.setAttendanceView('sheet',{keepScroll:true});
  t('69 leave/return same cached table node, no rebuild',
    detachedOk&&d.querySelector('#sheetTable')===latestTable&&
    d.querySelectorAll('.sheet-table tbody tr').length===tapRows);
  /* Defects 71-77: Show all renders complete rows in one
     insert, never partial chunk paint. */
  const expandT0=Date.now();
  d.querySelector('[data-sheet-scope="all"]').click();
  const expandMs=Date.now()-expandT0;
  const expandFirstRows=d.querySelectorAll('.sheet-table tbody tr').length;
  const expandHeads=d.querySelectorAll('.sheet-date-head').length;
  t('71-77 Show all complete rows synchronously, all cells',
    expandHeads>20&&expandFirstRows===tapRows&&
    d.querySelectorAll('.sheet-cell-btn').length===tapRows*expandHeads&&
    d.querySelector('.sheet-scope-bar').textContent.includes('All '),
    'expandMs='+expandMs+' rows='+expandFirstRows+' heads='+expandHeads);
  const expandDone=true;
  t('71-77 Show all complete, no partial rows',
    expandDone&&
    [...d.querySelectorAll('.sheet-table tbody tr')].every(tr=>
      tr.children.length===expandHeads+5));
  console.log('METRIC defect69 expand first-rows '+expandMs+'ms firstChunkRows '+
    expandFirstRows+' complete cells '+
    d.querySelectorAll('.sheet-cell-btn').length+' maxChunk '+
    w.sheetPerf.maxChunkMs+'ms');
  /* Latest 20 again: LRU cache hit, complete synchronously. */
  d.querySelector('[data-sheet-scope="latest"]').click();
  t('69 Latest 20 cache hit complete instantly, LRU<=2',
    d.querySelector('#sheetTable')===latestTable&&
    d.querySelectorAll('.sheet-table tbody tr').length===tapRows&&
    d.querySelectorAll('.sheet-cell-btn').length===tapRows*20&&
    w.sheetDomCache.length<=2,
    'cache='+w.sheetDomCache.length);
  /* Defect 99: latest-20 columns, FULL subject totals/%/colour.
     Oracle = sheetData row (same countedStatus as Excel and
     Warnings); visible-cell recount must differ for some row
     in this fixture or the test proves nothing. */
  {
    const oracle=w.sheetData();
    const domRows=[...d.querySelectorAll('.sheet-table tbody tr')];
    let differs=0, mismatch='';
    domRows.forEach((tr,i)=>{
      const r=oracle.rows[i];
      const totals=[...tr.querySelectorAll('.sheet-total')]
        .map(td=>td.textContent.trim());
      const pctTd=tr.querySelector('.sheet-pct');
      const vis=[...tr.querySelectorAll('.sheet-cell-btn')]
        .map(td=>td.textContent.trim());
      const visP=vis.filter(v=>v==='P').length;
      if(visP!==r.present) differs++;
      const want=[String(r.present),String(r.absent),
        String(r.medical),w.pctText(r.pct)];
      if(JSON.stringify(totals)!==JSON.stringify(want))
        mismatch+=' row'+i+' dom='+totals+' want='+want;
      const wantCls=r.below?'is-red':r.warning?'is-amber':'';
      if(wantCls&&!pctTd.classList.contains(wantCls))
        mismatch+=' row'+i+' class want '+wantCls;
      if(!wantCls&&(pctTd.classList.contains('is-red')||
        pctTd.classList.contains('is-amber')))
        mismatch+=' row'+i+' unexpected colour';
    });
    t('99 Sheet totals/%/colour full subject, columns latest 20',
      d.querySelectorAll('.sheet-date-head').length===20&&
      differs>0&&!mismatch&&
      d.querySelector('.sheet-scope-bar').textContent
        .includes('Totals: full subject')&&
      d.querySelector('.sheet-total-head').getAttribute('aria-label')
        .includes('full subject'),
      'differs='+differs+mismatch.slice(0,160));
  }
  /* Defects 96-98: one sticky stack, menus close on scroll. */
  {
    const stack=d.querySelector('.viewer-sticky-stack');
    const cs=w.getComputedStyle(stack);
    w.setAttendanceView('list',{keepScroll:true}); await tick(30);
    d.querySelector('#attendanceViewBtn').click();
    const menuOpen=!d.querySelector('#attendanceViewMenu').hidden;
    d.dispatchEvent(new w.Event('scroll',{bubbles:true}));
    const closedAfterScroll=d.querySelector('#attendanceViewMenu').hidden&&
      d.querySelector('#attendanceViewBtn')
        .getAttribute('aria-expanded')==='false';
    d.querySelector('#historySortBtn').click();
    const sortOpen=!d.querySelector('#historySortMenu').hidden;
    d.dispatchEvent(new w.Event('scroll',{bubbles:true}));
    stack.classList.add('search-host-active');
    const csActive=w.getComputedStyle(stack);
    stack.classList.remove('search-host-active');
    t('96-98 sticky stack opaque, dropdowns close on scroll',
      !!stack&&stack.contains(d.querySelector('.viewer-toolbar'))&&
      stack.contains(d.querySelector('.viewer-controls'))&&
      cs.position==='static'&&
      html.includes('.viewer-sticky-stack.search-host-active{')&&
      menuOpen&&closedAfterScroll&&sortOpen&&
      d.querySelector('#historySortMenu').hidden,
      'pos='+cs.position+' z='+cs.zIndex+' menu='+menuOpen+
      '/'+closedAfterScroll+' sort='+sortOpen);
    t('98 group heads in-flow in Attendance tab',
      [...d.querySelectorAll('#view-attendance .history-group-head')]
        .every(h=>w.getComputedStyle(h).position==='static'));
    w.setAttendanceView('sheet',{keepScroll:true}); await tick(30);
  }
  /* Minor: truncated backup is damaged, not too-large. */
  t('minor truncated backup wording code damaged',
    w.__cabackup.parse('{"magic":"x","payload":{"data":').code==='damaged'&&
    w.backupRejectionTitle('damaged')===
      'Backup file is damaged or incomplete.'&&
    w.backupRejectionTitle('too-large')
      .includes('too large'));
  /* Defects 71-77 cache miss: complete latest-20 rows in one
     insert (bounded scope), names + every date cell present. */
  w.setAttendanceView('list',{keepScroll:true}); await tick(30);
  w.sheetDomCache.length=0;
  const missT0=Date.now();
  w.setAttendanceView('sheet',{keepScroll:true});
  const missMs=Date.now()-missT0;
  const missFirstRows=d.querySelectorAll('.sheet-table tbody tr').length;
  t('71-77 cache miss complete rows, no partial paint',
    missFirstRows===tapRows&&!!d.querySelector('#sheetTopbar')&&
    d.querySelectorAll('.sheet-cell-btn').length===tapRows*20,
    'missMs='+missMs+' rows='+missFirstRows);
  const missDone=true;
  t('71-77 cache miss complete entry',
    missDone&&w.sheetDomCache[0].complete===true&&
    w.sheetDomCache[0].rowsRendered===tapRows);
  console.log('METRIC defect69 cache-miss tap-to-first-rows '+missMs+
    'ms firstChunkRows '+missFirstRows+' maxChunk '+
    w.sheetPerf.maxChunkMs+'ms completeMs '+w.sheetPerf.lastCompleteMs);

  /* Defects 71-77 DOM geometry: explicit colgroup, every row
     name + all date cells + totals/% at end, short subject,
     one search icon, opaque instant pickers. jsdom has no
     layout engine, so geometry = col widths + computed style
     + exact cell counts/order per row. */
  const geoHeads=d.querySelectorAll('.sheet-date-head').length;
  const geoRows=[...d.querySelectorAll('.sheet-table tbody tr')];
  const geoCols=[...d.querySelectorAll('#sheetTable colgroup col')];
  t('71/72/73 every row: visible name, all date cells, totals+% end',
    geoRows.length===tapRows&&geoHeads===20&&
    geoRows.every(tr=>tr.children.length===geoHeads+5&&
      tr.children[0].classList.contains('sheet-name')&&
      tr.children[0].querySelector('.sheet-student-name').textContent.trim().length>0&&
      tr.children[0].querySelector('.sheet-student-roll').textContent.trim().length>0&&
      [...tr.children].slice(1,1+geoHeads).every(c=>
        c.classList.contains('sheet-cell-btn')&&c.hasAttribute('data-sheet-lecture'))&&
      [...tr.children].slice(1+geoHeads,4+geoHeads).every(c=>
        c.classList.contains('sheet-total'))&&
      tr.children[4+geoHeads].classList.contains('sheet-pct')),
    'rows='+geoRows.length+' heads='+geoHeads);
  t('77 fixed layout explicit col widths sum to table width',
    geoCols.length===geoHeads+5&&
    geoCols[0].className==='sheet-col-name'&&
    geoCols[0].style.width==='112px'&&
    geoCols.slice(1).every(c=>c.style.width==='52px')&&
    d.querySelector('#sheetTable').style.width===
      (112+(geoHeads+4)*52)+'px'&&
    w.getComputedStyle(d.querySelector('#sheetTable')).tableLayout==='fixed'&&
    w.getComputedStyle(geoRows[0]).height==='44px'&&
    w.getComputedStyle(geoRows[0]).contentVisibility==='visible',
    'cols='+geoCols.length+' tableW='+d.querySelector('#sheetTable').style.width);
  const geoSubj=d.querySelector('#sheetSubjectTop');
  const geoFull=w.subjectNameText(w.subjectById(w.sheetSubjectId));
  t('74 subject short label paints, full name title/aria, Dates dup hidden',
    geoSubj.querySelector('.pf-value').textContent===
      w.sheetSubjectShortLabel(geoFull)&&
    geoSubj.querySelector('.pf-value').textContent.length>1&&
    !geoSubj.querySelector('.pf-value').textContent.endsWith('...')&&
    geoSubj.title===geoFull&&
    geoSubj.getAttribute('aria-label')==='Subject, '+geoFull&&
    w.getComputedStyle(d.querySelector('#sheetDatesBtn')).display==='none',
    'label='+geoSubj.querySelector('.pf-value').textContent+' full='+geoFull);
  d.querySelector('#sheetSearchToggle').click(); await tick(30);
  const searchToggle=d.querySelector('#sheetSearchToggle');
  t('75 search open one magnifier (input), toggle becomes close X',
    d.querySelector('#sheetTopbar').classList.contains('search-open')&&
    w.getComputedStyle(searchToggle.querySelector('.sheet-search-open-icon')).display==='none'&&
    w.getComputedStyle(searchToggle.querySelector('.sheet-search-close')).display!=='none'&&
    searchToggle.getAttribute('aria-label')==='Close student search');
  searchToggle.click(); await tick(30);
  d.querySelector('#sheetSubjectTop').click(); await tick(60);
  const geoPicker=d.querySelector('.picker-backdrop:not([hidden]) .picker-sheet');
  t('76 picker opaque instant, no ghost transition/transform',
    !!geoPicker&&
    w.getComputedStyle(geoPicker).opacity==='1'&&
    w.getComputedStyle(geoPicker).animationName==='none'&&
    w.getComputedStyle(geoPicker).transitionProperty==='none'&&
    w.getComputedStyle(geoPicker).transform==='none',
    geoPicker?w.getComputedStyle(geoPicker).transitionProperty:'no picker');
  if(w.closePickerSheet)w.closePickerSheet(); await tick(60);
  d.querySelector('#sheetOptionsBtn').click(); await tick(30);
  const geoOpt=d.querySelector('#sheetOptionsSheet .viewer-filter-sheet');
  t('76 options sheet opaque instant',
    d.querySelector('#sheetOptionsSheet').hidden===false&&
    w.getComputedStyle(geoOpt).opacity==='1'&&
    w.getComputedStyle(geoOpt).animationName==='none'&&
    w.getComputedStyle(geoOpt).transform==='none');
  d.querySelector('#sheetOptionsClose').click(); await tick(30);
  console.log('METRIC defects71-77 rows '+geoRows.length+' heads '+
    geoHeads+' cells '+d.querySelectorAll('.sheet-cell-btn').length+
    ' subjectLabel '+geoSubj.querySelector('.pf-value').textContent);

  /* Defects 78-84: real table display (Chromium-proven root
     cause was td.sheet-cell-btn computing display:flex from the
     old button era, stacking every date cell in column one with
     880px rows). jsdom has no layout, so assert computed display
     for every table part + the final override text. */
  const tbl=d.querySelector('#sheetTable');
  const cs78=el=>w.getComputedStyle(el).display;
  t('78-82 table parts compute real table display, no flex cells',
    cs78(tbl)==='table'&&
    cs78(tbl.querySelector('thead'))==='table-header-group'&&
    cs78(tbl.querySelector('tbody'))==='table-row-group'&&
    cs78(geoRows[0])==='table-row'&&
    [...geoRows[0].children].every(c=>cs78(c)==='table-cell')&&
    [...tbl.querySelectorAll('thead th')].every(c=>cs78(c)==='table-cell')&&
    html.includes('.sheet-table td.sheet-cell-btn{display:table-cell!important'),
    'cell='+cs78(geoRows[0].children[1])+' rowH='+
    w.getComputedStyle(geoRows[0]).height);
  t('84 native scroll: no transform/will-change on scroller/matrix',
    w.getComputedStyle(d.querySelector('#sheetScroll')).transform==='none'&&
    w.getComputedStyle(tbl).transform==='none'&&
    html.includes('scroll-behavior:auto!important'));
  d.querySelector('#sheetSubjectTop').click(); await tick(120);
  const compactPicker=d.querySelector('.picker-sheet');
  t('83 subject picker compact, no search/keyboard autofocus',
    compactPicker.classList.contains('picker-compact-subject')&&
    !d.querySelector('#pickerSearch')&&
    d.activeElement.tagName!=='INPUT'&&
    html.includes('picker-compact-subject')&&
    html.includes('focusSheet(current)'),
    'active='+(d.activeElement.className||d.activeElement.tagName)+
    ' maxH='+w.getComputedStyle(compactPicker).maxHeight);
  if(w.closePickerSheet)w.closePickerSheet(); await tick(60);
  d.querySelector('#sheetOptionsBtn').click(); await tick(30);
  t('83 options opaque compact above matrix, below picker',
    w.getComputedStyle(d.querySelector('#sheetOptionsSheet')).zIndex==='220'&&
    w.getComputedStyle(d.querySelector(
      '#sheetOptionsSheet .viewer-filter-sheet')).opacity==='1');
  d.querySelector('#sheetOptionsClose').click(); await tick(30);
  /* Defects 88-90: Sheet subject picker bottom-anchored small
     sheet (not floating middle), standard Cancel, list scrolls
     clear of footer; Filter/Options same bottom anchoring. */
  d.querySelector('#sheetSubjectTop').click(); await tick(120);
  const picker88=d.querySelector('.picker-backdrop:not([hidden])');
  const pickerSheet88=picker88.querySelector('.picker-sheet');
  const pickerList88=pickerSheet88.querySelector('.picker-list');
  const pickerCancel88=pickerSheet88.querySelector('#pickerCancel');
  t('88 subject picker bottom-anchored 55dvh safe-area sheet',
    d.body.classList.contains('sheet-immersive')&&
    w.getComputedStyle(picker88).alignItems==='flex-end'&&
    w.getComputedStyle(picker88).paddingBottom==='0px'&&
    w.getComputedStyle(picker88).position==='fixed'&&
    w.getComputedStyle(picker88).backgroundColor==='rgba(0, 0, 0, 0.48)'&&
    w.getComputedStyle(pickerSheet88).marginBottom==='0px'&&
    parseFloat(w.getComputedStyle(pickerSheet88).maxHeight)<=460&&
    html.includes('max-height:min(55dvh,460px)!important')&&
    html.includes('body.sheet-immersive .picker-backdrop'),
    'align='+w.getComputedStyle(picker88).alignItems+
    ' padB='+w.getComputedStyle(picker88).paddingBottom+
    ' maxH='+w.getComputedStyle(pickerSheet88).maxHeight);
  t('89-90 compact rows, Cancel 50, list flex-scrolls clear footer',
    w.getComputedStyle(pickerList88.querySelector('.pick-row')).minHeight==='48px'&&
    w.getComputedStyle(pickerCancel88).height==='50px'&&
    w.getComputedStyle(pickerCancel88).minHeight==='50px'&&
    w.getComputedStyle(pickerCancel88).maxHeight==='50px'&&
    w.getComputedStyle(pickerList88).flexGrow==='1'&&
    w.getComputedStyle(pickerList88).overflowY==='auto'&&
    w.getComputedStyle(pickerList88).maxHeight==='none',
    'row='+w.getComputedStyle(pickerList88.querySelector('.pick-row')).minHeight+
    ' cancel='+w.getComputedStyle(pickerCancel88).height+
    ' listFlex='+w.getComputedStyle(pickerList88).flexGrow);
  if(w.closePickerSheet)w.closePickerSheet(); await tick(60);
  d.querySelector('#sheetFilterBtn').click(); await tick(30);
  const filter88=d.querySelector('#viewerFilterSheet');
  const filterSheet88=filter88.querySelector('.viewer-filter-sheet');
  d.querySelector('#sheetOptionsBtn').click(); await tick(30);
  const options88=d.querySelector('#sheetOptionsSheet');
  const optionsSheet88=options88.querySelector('.viewer-filter-sheet');
  t('88 Filter/Options bottom-anchored in immersive Sheet',
    w.getComputedStyle(filter88).alignItems==='flex-end'&&
    w.getComputedStyle(filter88).paddingBottom==='0px'&&
    w.getComputedStyle(filter88).position==='fixed'&&
    w.getComputedStyle(filter88).backgroundColor==='rgba(0, 0, 0, 0.48)'&&
    w.getComputedStyle(filterSheet88).marginBottom==='0px'&&
    parseFloat(w.getComputedStyle(filterSheet88).maxHeight)<=460&&
    w.getComputedStyle(options88).alignItems==='flex-end'&&
    w.getComputedStyle(options88).paddingBottom==='0px'&&
    w.getComputedStyle(options88).position==='fixed'&&
    w.getComputedStyle(options88).backgroundColor==='rgba(0, 0, 0, 0.48)'&&
    w.getComputedStyle(optionsSheet88).marginBottom==='0px'&&
    parseFloat(w.getComputedStyle(optionsSheet88).maxHeight)<=460,
    'filterPad='+w.getComputedStyle(filter88).paddingBottom+
    ' optionsPad='+w.getComputedStyle(options88).paddingBottom);
  d.querySelector('#sheetOptionsClose').click(); await tick(30);
  d.querySelector('#viewerFilterApply').click(); await tick(30);
  /* Defects 85-87: student stats grouped list. */
  w.currentStudentStatsId=recentStu.id; w.renderStudentStats();
  const rr85=d.querySelector('.student-lecture-open');
  const grp85=rr85.closest('.student-stats-group');
  const lastAbsentRow=[...d.querySelectorAll('.insight-row')]
    .find(r=>r.textContent.includes('Last absent'));
  t('85 recent rows one grouped container, no button outline',
    !!grp85&&w.getComputedStyle(rr85).borderTopWidth==='0px'&&
    w.getComputedStyle(grp85).overflow==='hidden'&&
    w.getComputedStyle(rr85.closest('.list-item')).borderTopWidth==='0px',
    'btnBorder='+w.getComputedStyle(rr85).borderTopWidth);
  t('86 recent subject/date left, status right',
    w.getComputedStyle(rr85).textAlign==='left'&&
    w.getComputedStyle(rr85.querySelector('.title')).textAlign==='left'&&
    w.getComputedStyle(rr85.querySelector('.student-lecture-date')).textAlign==='left'&&
    w.getComputedStyle(rr85.querySelector('.student-lecture-status')).textAlign==='right');
  t('87 Last absent stacked label/value left wrap',
    !!lastAbsentRow&&
    lastAbsentRow.classList.contains('insight-row-stacked')&&
    w.getComputedStyle(lastAbsentRow).flexDirection==='column'&&
    w.getComputedStyle(lastAbsentRow.querySelector('.insight-value')).textAlign==='left'&&
    w.getComputedStyle(lastAbsentRow.querySelector('.insight-value')).maxWidth==='100%',
    lastAbsentRow?lastAbsentRow.textContent.trim().slice(0,60):'none');

  /* Process restore: Attendance Sheet exact */
  w.showView('attendance',null,null,{keepViewer:true});
  w.setAttendanceView('sheet',{keepScroll:true});
  w.persistUiState(); await tick(40);
  const dump={};
  for(let i=0;i<w.localStorage.length;i++){
    const k=w.localStorage.key(i);dump[k]=w.localStorage.getItem(k);
  }
  /* Simulate recents restore signal */
  const b=boot(Object.assign({},dump,{}));
  /* jsdom boot is cold without native signal: must land Today */
  await tick(700);
  t('cold reboot lands Today',b.window.currentView==='mark');
  t('reboot no errors',b.errors.length===0,b.errors.slice(0,3).join(' | '));

  console.log('\n=== '+pass+' passed, '+fail+' failed ===');
  if(failures.length)console.log('FAILURES:\n- '+failures.join('\n- '));
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2);});
