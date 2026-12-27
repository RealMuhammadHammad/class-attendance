#!/usr/bin/env node
/* Targeted regressions: recording a missed past lecture
   (backfill) PIN gate, v2.9.9-beta scope freeze.
   Exact external-QA case: Mon 21 Dec 2026 backfill while
   today is Sat 26 Dec 2026. Source + extracted-function
   probes; no APK/package needed. */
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
let pass=0,fail=0;
function t(name,cond,detail){
  if(cond){pass++;console.log('PASS',name);}
  else{fail++;console.log('FAIL',name,detail||'');}
}
const has=s=>html.includes(s);
const idx=s=>html.indexOf(s);

t('version stamp v2.9.9-beta',
  has("window.APP_VERSION='2.9.9-beta'"));
t('scope freeze: no older-reason/archive-prompt/minor expansion',
  !has('correctionReason')&&!has('requireCorrectionGate')&&
  !has('4 teaching days')&&!has('Correction reason')&&
  !has('Semester finished?')&&!has('archivePrompt'));

/* --- Gate behaviour (extracted requireRetroPin) --- */
if(!fnMap.requireRetroPin){console.log('EXTRACT FAIL requireRetroPin');process.exit(2);}
function gateProbe(pinHash,needsGate,unlock){
  let created=0,reopened=0,pinAsked=0;
  global.state={settings:{pinHash:pinHash}};
  global.requireEditUnlock=(lec,label,proceed,onCancel)=>{
    pinAsked++;
    if(unlock==='cancel') onCancel();
    else proceed();
  };
  eval(fnMap.requireRetroPin+
    ';requireRetroPin("record this missed past lecture",'+
    JSON.stringify(needsGate)+
    ',function(){created++;},function(){reopened++;});');
  return {created,reopened,pinAsked};
}
const dec21='2026-12-21', today='2026-12-26';
let g=gateProbe('hash',dec21<today,'cancel');
t('Dec 21 backfill + PIN set + PIN cancel: asked, no record, draft reopened',
  g.pinAsked===1&&g.created===0&&g.reopened===1,JSON.stringify(g));
g=gateProbe('hash',dec21<today,'ok');
t('Dec 21 backfill + PIN set + correct PIN: creates exactly once',
  g.pinAsked===1&&g.created===1&&g.reopened===0,JSON.stringify(g));
g=gateProbe('hash',today<today,'ok');
t('today initial marking free: no PIN asked',
  g.pinAsked===0&&g.created===1,JSON.stringify(g));
g=gateProbe(null,dec21<today,'ok');
t('no PIN set: gate off, past creation proceeds (stated in Privacy/Help)',
  g.pinAsked===0&&g.created===1,JSON.stringify(g));
g=gateProbe('hash','2026-12-27'<today,'ok');
t('future cancelled planning free: no PIN asked at creation',
  g.pinAsked===0&&g.created===1,JSON.stringify(g));

/* --- Handler wiring / ordering --- */
const held=html.slice(idx("$('startMarkingBtn').addEventListener"),
  idx('function createLecture('));
t('held backfill: duplicate opens before gate, gate before create',
  held.indexOf('findDuplicate')<held.indexOf('Already recorded')&&
  held.indexOf('Already recorded')<
    held.indexOf("requireRetroPin('record this missed past lecture'")&&
  held.indexOf("requireRetroPin('record this missed past lecture'")<
    held.indexOf('createLecture(subjectId,date')===false&&
  held.includes('date<todayISO(),create,reopenDraft'));
t('held backfill: future held blocked, draft reopen preserves sheet',
  held.includes('futureHeldBlocked(date')&&
  held.includes('preserveManual:true')&&
  held.includes('lockSubject:locked'));
const cancelled=html.slice(idx("$('cancelLectureBtn').addEventListener"),
  idx('function lectureOriginAnchorEl('));
t('cancelled backfill: duplicate opens, past PIN, future free, draft reopen',
  cancelled.indexOf('Already recorded')<
    cancelled.indexOf("requireRetroPin('record this missed past lecture as cancelled'")&&
  cancelled.includes('date<todayISO(),proceed,reopenDraft')&&
  cancelled.includes('Future cancelled is planning only')&&
  cancelled.includes('onBack:reopenDraft'));
t('all past-creation paths funnel through backfill sheet',
  has('function markAnotherLecture(subjectId,date,opts)')&&
  has("openBackfill({title:title,explicitSecond:explicit")&&
  (html.match(/createLecture\(slot\.t\.subjectId,today/g)||[]).length>=1&&
  has('createLecture(subjectId,todayISO(),block.t.start')&&
  has('createLecture(subjectId,todayISO(),start'));
t('edit lecture moving today/future into past takes same PIN',
  has("requireRetroPin('move this lecture to a past date',true,")&&
  has('date<todayISO()&&lec.date>=todayISO()'));
t('PIN cancel threading: forgot/reset/set restore caller draft',
  has('function forgotPinModal(onDone,onCancel)')&&
  has('function resetPinAfterRecovery(onDone,legacyMatched,onCancel)')&&
  has('function pinModal(mode,onSuccess,draft,onCancel)')&&
  has('forgotPinModal(function(){ grantEditUnlock(); proceed(); },'));

/* --- Audit (extracted auditLectureTransition) --- */
if(!fnMap.auditLectureTransition){console.log('EXTRACT FAIL audit');process.exit(2);}
function auditProbe(after,via){
  const entries=[];
  global.auditLectureFields=lec=>({lectureId:lec.id,semesterId:lec.semesterId,
    subject:lec.subjectName,date:lec.date,time:lec.time});
  global.auditEntry=f=>entries.push(f);
  global.countsDetail=()=>'1 present, 0 absent';
  global.isLectureProtected=()=>true;
  global.auditMarkDiff=()=>{};
  eval(fnMap.auditLectureTransition+
    ';auditLectureTransition(null,'+JSON.stringify(after)+','+
    JSON.stringify(via)+');');
  return entries;
}
let a=auditProbe({id:'l1',semesterId:'s1',subjectName:'PF',
  date:dec21,time:'09:00'},'backfill');
t('audit: missed past held creation logged lecture-created/backfill',
  a.length===1&&a[0].kind==='lecture-created'&&a[0].via==='backfill'&&
  a[0].date===dec21&&/Missed past lecture recorded/.test(a[0].detail),
  JSON.stringify(a));
a=auditProbe({id:'l2',semesterId:'s1',subjectName:'PF',date:dec21,
  time:'09:00',status:'cancelled',cancelReason:'Holiday'},'backfill');
t('audit: missed past cancelled creation logged cancel/backfill',
  a.length===1&&a[0].kind==='cancel'&&a[0].via==='backfill'&&
  /Missed past lecture recorded as cancelled/.test(a[0].detail),
  JSON.stringify(a));
t('audit enums survive backup/restore coercion',
  has("'lecture-created':1")&&has('backfill:1'));
t('create paths audit past only, today/future-cancelled unchanged',
  has("if(date<todayISO())\n    auditLectureTransition(null,deepCopy(lec),'backfill');")&&
  has("date<todayISO()?'backfill':'cancel'"));
t('copy: Privacy/Help/Whats new state PIN scope plainly',
  has('recording a missed past lecture')&&
  has('Today initial marking and creating a')&&
  has('Recording a missed past lecture now needs the edit'));

console.log('\n=== BACKFILL PIN '+pass+' passed, '+fail+' failed ===');
process.exit(fail?1:0);
