#!/usr/bin/env node
/* Updater UI/state regressions. Synthetic native bridge only; no
   network, no student data, no real backup contents. */
'use strict';
const fs=require('fs'), path=require('path');
let JSDOM;
try{ ({JSDOM}=require('jsdom')); }
catch(e){ ({JSDOM}=require('/tmp/jsdom-qa/node_modules/jsdom')); }
const root=path.join(__dirname,'..');
const asset=process.argv[2]||path.join(root,'app/src/main/assets/index.html');
const html=fs.readFileSync(asset,'utf8');
const manifest=fs.readFileSync(path.join(root,'app/src/main/AndroidManifest.xml'),'utf8');
const mainJava=fs.readFileSync(path.join(root,
  'app/src/main/java/com/spark/crattendance/MainActivity.java'),'utf8');
const manager=fs.readFileSync(path.join(root,
  'app/src/main/java/com/spark/crattendance/UpdateManager.java'),'utf8');
const policy=fs.readFileSync(path.join(root,
  'app/src/main/java/com/spark/crattendance/UpdatePolicy.java'),'utf8');
let pass=0,fail=0; const failures=[];
function t(name,cond,detail){
  if(cond){pass++;console.log('PASS',name);}
  else{fail++;failures.push(name+(detail?' :: '+detail:''));console.log('FAIL',name,detail||'');}
}
const tick=ms=>new Promise(r=>setTimeout(r,ms));
function baseState(over){
  return Object.assign({
    currentVersion:'3.0.10',currentVersionCode:101,status:'up-to-date',error:'',
    lastCheckedAt:Date.now(),firstStartDone:true,normalAlerts:true,
    allowMobileDownload:false,laterUntil:0,alertVisible:false,dotVisible:false,
    blocked:false,backupVerified:false,
    hasBackupFolder:true,installPermissionNeeded:false,available:null,
    downloadedBytes:0,progress:0,whatsNewVersion:'',whatsNewNotes:[]
  },over||{});
}
function available(over){
  return Object.assign({
    versionName:'3.0.2',versionCode:94,apkName:'Class-Attendance-v3.0.2.apk',
    sizeBytes:650000,sha256:'a'.repeat(64),minSdk:21,crucial:false,
    notes:['Safer <script>alert(1)</script> update','Faster marking']
  },over||{});
}
function boot(initialState,opts){
  opts=opts||{}; const failMethods=opts.fail||{};
  const errors=[],calls=[];
  let state=JSON.parse(JSON.stringify(initialState));
  const bridge={
    isRestoreLaunch(){return false;},
    getUpdateState(){calls.push(['getUpdateState']);return JSON.stringify(state);},
    checkForUpdate(){calls.push(['checkForUpdate']);},
    downloadUpdate(){calls.push(['downloadUpdate']);},
    cancelUpdateDownload(){calls.push(['cancelUpdateDownload']);},
    laterUpdate(){calls.push(['laterUpdate']);
      if(failMethods.laterUpdate)throw new Error('bridge fail');},
    setNormalUpdateAlerts(v){calls.push(['setNormalUpdateAlerts',v]);
      if(failMethods.setNormalUpdateAlerts)throw new Error('bridge fail');},
    setMobileUpdateDownloads(v){calls.push(['setMobileUpdateDownloads',v]);
      if(failMethods.setMobileUpdateDownloads)throw new Error('bridge fail');},
    completeFirstStart(a,b,c){calls.push(['completeFirstStart',a,b,c]);
      if(failMethods.completeFirstStart)throw new Error('bridge fail');},
    requestUpdateNotifications(){calls.push(['requestUpdateNotifications']);},
    markWhatsNewSeen(){calls.push(['markWhatsNewSeen']);},
    installUpdate(text,name){
      calls.push(['installUpdate',name,text.length]);
      return state.hasBackupFolder?'backup-started':'no-folder';
    },
    openUnknownAppsSettings(){calls.push(['openUnknownAppsSettings']);},
    hasBackupFolder(){return !!state.hasBackupFolder;},
    chooseBackupFolder(){calls.push(['chooseBackupFolder']);},
    chooseBackupFolderDirect(){calls.push(['chooseBackupFolderDirect']);},
    canSaveToDownloads(){return true;},
    haptic(){return true;}
  };
  const dom=new JSDOM(html,{url:'http://localhost/',
    runScripts:'dangerously',pretendToBeVisual:true,beforeParse(window){
      window.AndroidBridge=bridge;
      window.addEventListener('error',e=>errors.push(String(e.message||e.error)));
      window.matchMedia=window.matchMedia||(q=>({matches:false,media:q,
        addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}));
      if(!window.ResizeObserver)window.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
      if(!window.IntersectionObserver)window.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
      if(!window.HTMLElement.prototype.scrollIntoView)
        window.HTMLElement.prototype.scrollIntoView=function(){};
      if(!window.URL.createObjectURL)window.URL.createObjectURL=()=>'blob:qa';
      if(!window.URL.revokeObjectURL)window.URL.revokeObjectURL=()=>{};
    }});
  return {dom,window:dom.window,errors,calls,failMethods,
    setState(next){state=JSON.parse(JSON.stringify(next));
      dom.window.__updateState(JSON.stringify(state));}};
}

(async()=>{
  /* Source/native contract. */
  const perms=[...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)]
    .map(m=>m[1]).sort();
  t('manifest stable 3.0.10 code106 install-over',manifest.includes('android:versionCode="106"')&&
    manifest.includes('android:versionName="3.0.10"'));
  t('manifest permission allowlist exact',JSON.stringify(perms)===JSON.stringify([
    'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.INTERNET',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.RECEIVE_BOOT_COMPLETED',
    'android.permission.REQUEST_INSTALL_PACKAGES'].sort()),perms.join(','));
  t('manifest job/boot/action/providers',manifest.includes('.UpdateJobService')&&
    manifest.includes('android.permission.BIND_JOB_SERVICE')&&
    manifest.includes('.UpdateBootReceiver')&&manifest.includes('BOOT_COMPLETED')&&
    manifest.includes('MY_PACKAGE_REPLACED')&&manifest.includes('.UpdateActionReceiver')&&
    manifest.includes('com.spark.crattendance.updates'));
  t('CSP blocks page network',html.includes("connect-src 'none'")&&
    html.includes("default-src 'none'")&&html.includes("form-action 'none'"));
  t('WebView intercept/settings hardening',mainJava.includes('shouldInterceptRequest')&&
    mainJava.includes('setMixedContentMode')&&mainJava.includes('setAllowContentAccess(false)')&&
    mainJava.includes('setAllowFileAccessFromFileURLs(false)')&&
    mainJava.includes('setAllowUniversalAccessFromFileURLs(false)')&&
    mainJava.includes('onReceivedSslError')&&mainJava.includes('handler.cancel()'));
  t('native daily persisted job + soon job',manager.includes('setPeriodic(UpdatePolicy.DAY_MS')&&
    manager.includes('setPersisted(true)')&&manager.includes('ONE_OFF_JOB_ID')&&
    manager.includes('setOverrideDeadline'));
  t('native verification + delete bad file',manager.includes('verifyApk')&&
    (manager+policy).includes('PINNED_CERT_SHA256')&&(manager+policy).includes('permissionsAllowed')&&
    manager.includes('part.delete()')&&manager.includes('done.delete()'));
  t('native backup gate before installer',manager.includes('backupGateSatisfied()')&&
    mainJava.includes('writeBackupToDestination')&&
    mainJava.indexOf('writeBackupToDestination')<mainJava.indexOf('updateManager.installReady('));
  t('policy cert pin present',policy.includes(
    '65b5e5de416caf813ed2ffadd47545e826b2b17d54995ecfce0a31e1ed0f90fc'));
  t('no page fetch/XHR/beacon',!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(html));

  const a=boot(baseState()); await tick(800);
  const w=a.window,d=w.document;
  t('boot no errors',a.errors.length===0,a.errors.slice(0,3).join(' | '));
  t('version 3.0.10 everywhere basic',w.APP_VERSION==='3.0.10'&&
    d.querySelector('#updatesSub').textContent.includes('3.0.10'));
  t('up-to-date no banner/dots',d.querySelector('#updateBanner').hidden&&
    d.querySelector('#updatesDot').hidden&&d.querySelector('#moreUpdateDot').hidden);
  w.openPopup('updates',null); await tick(60);
  const upText=d.querySelector('#updatesBody').textContent;
  t('item28 Updates: no STABLE UPDATES, one up-to-date, no footer',
    !/stable updates/i.test(upText)&&
    (upText.match(/Class Attendance is up to date/g)||[]).length===1&&
    !upText.includes('Current version')&&!upText.includes('Last checked')&&
    !upText.includes('Core attendance works')&&
    !d.querySelector('#updatesBody .update-note')&&
    !!d.querySelector('#updateCheckBtn'),upText);
  t('item36 subtitle/nav clearance + focus outline contracts',
    html.includes('#popup-updates .popup-body{padding-bottom:calc(var(--chrome-bottom)')&&
    html.includes('.menu-row,.update-banner{scroll-margin-bottom:calc(var(--chrome-bottom)')&&
    html.includes('.updates-page :focus-visible')&&
    html.includes('outline-offset:-3px'));
  w.closePopup(); await tick(60);

  /* Normal available: banner, dots, row, Updates, escaped notes. */
  a.setState(baseState({status:'available',alertVisible:true,dotVisible:true,
    available:available()}));
  await tick(30);
  t('normal banner visible with Later',!d.querySelector('#updateBanner').hidden&&
    d.querySelector('#updateBanner').textContent.includes('version 3.0.2')&&
    !!d.querySelector('#updateBannerLater'));
  t('normal dots + row subtitle',!d.querySelector('#updatesDot').hidden&&
    !d.querySelector('#moreUpdateDot').hidden&&
    d.querySelector('#updatesSub').textContent.includes('3.0.2'));
  d.querySelector('#updateBannerView').click(); await tick(80);
  t('Updates page opens status/available/size/notes',w.openPopupName==='updates'&&
    d.querySelector('#updatesBody').textContent.includes('Update available')&&
    !d.querySelector('#updatesBody').textContent.includes('Current version')&&
    d.querySelector('#updatesBody').textContent.includes('3.0.2')&&
    d.querySelector('#updatesBody').textContent.includes('635 KB'));
  t('release notes escaped',!d.querySelector('#updatesBody script')&&
    d.querySelector('#updatesBody').textContent.includes('<script>alert(1)</script>'));
  t('item28 clean switch labels/values',
    d.querySelector('#updateNormalAlerts')
      .textContent.includes('Update alerts')&&
      d.querySelector('#updateNormalAlerts')
      .textContent.includes('Crucial updates are always checked')&&
    d.querySelector('#updateMobileDownloads')
      .textContent.includes('Wi-Fi downloads automatically')&&
    d.querySelector('#updatesBody').textContent.includes('Required')&&
    html.includes('.update-row-value{flex:none;margin-left:auto'));
  d.querySelector('#updateDownloadBtn').click();
  t('download bridge called',a.calls.some(c=>c[0]==='downloadUpdate'));
  d.querySelector('#updateLaterBtn').click(); await tick(30);
  t('Later hides banner/dots and calls bridge',d.querySelector('#updateBanner').hidden&&
    d.querySelector('#updatesDot').hidden&&a.calls.some(c=>c[0]==='laterUpdate'));
  d.querySelector('#updateCheckBtn').click();
  t('Check now bridge called',a.calls.some(c=>c[0]==='checkForUpdate'));
  d.querySelector('#updateNormalAlerts').click();
  d.querySelector('#updateMobileDownloads').click();
  t('settings bridges called',a.calls.some(c=>c[0]==='setNormalUpdateAlerts'&&c[1]===false)&&
    a.calls.some(c=>c[0]==='setMobileUpdateDownloads'&&c[1]===true));

  /* Downloading progress/cancel, awaiting mobile, paused resume. */
  a.setState(baseState({status:'downloading',alertVisible:true,dotVisible:true,
    available:available(),downloadedBytes:325000,progress:50}));
  await tick(30);
  t('downloading progress + cancel',d.querySelector('#updateProgressText')
    .textContent.includes('50%')&&!!d.querySelector('#updateCancelBtn'));
  d.querySelector('#updateCancelBtn').click();
  t('cancel bridge called',a.calls.some(c=>c[0]==='cancelUpdateDownload'));
  a.setState(baseState({status:'awaiting-mobile',alertVisible:true,dotVisible:true,
    available:available()}));
  await tick(30);
  t('mobile asks before download',d.querySelector('#updateDownloadBtn')
    .textContent.includes('mobile data'));
  a.setState(baseState({status:'paused',error:'download-interrupted',
    alertVisible:true,dotVisible:true,available:available(),
    downloadedBytes:100000,progress:15}));
  await tick(30);
  t('paused resume state',d.querySelector('#updateDownloadBtn')
    .textContent.includes('Resume')&&
    d.querySelector('#updatesBody').textContent.includes('resume'));

  /* Ready install: backup text generated, no student fixture needed. */
  a.setState(baseState({status:'ready',alertVisible:true,dotVisible:true,
    available:available(),downloadedBytes:650000,progress:100,
    hasBackupFolder:true}));
  await tick(30);
  t('ready back up and install',d.querySelector('#updateInstallBtn')
    .textContent.includes('Back up and install'));
  const beforeInstall=a.calls.length;
  d.querySelector('#updateInstallBtn').click(); await tick(30);
  const installCall=a.calls.slice(beforeInstall).find(c=>c[0]==='installUpdate');
  t('install bridge receives backup file',!!installCall&&
    /\.cabackup$/.test(installCall[1])&&installCall[2]>100,
    JSON.stringify(installCall));
  a.setState(baseState({status:'backup-required',error:'no-folder',
    alertVisible:true,dotVisible:true,available:available(),
    downloadedBytes:650000,progress:100,hasBackupFolder:false}));
  await tick(30);
  t('no folder blocks with choose folder',!!d.querySelector('#updateChooseFolderBtn')&&
    d.querySelector('#updatesBody').textContent.includes('Choose a backup folder'));
  t('item35 Install uses verified Downloads fallback without folder',
    !d.querySelector('#updateInstallBtn').disabled&&
    d.querySelector('#updateInstallBtn').getAttribute('aria-describedby')==='updateBackupHint');
  a.setState(baseState({status:'install-permission',alertVisible:true,dotVisible:true,
    available:available(),downloadedBytes:650000,progress:100,
    installPermissionNeeded:true}));
  await tick(30);
  t('busy/roaming plain copy',html.includes("'busy':'Another update step")&&html.includes("'roaming':'Download paused"));
  t('install permission state',!!d.querySelector('#updateAllowInstallBtn')&&
    d.querySelector('#updatesBody').textContent.includes('Allow installs'));
  d.querySelector('#updateAllowInstallBtn').click();
  t('install settings bridge called',a.calls.some(c=>c[0]==='openUnknownAppsSettings'));
  a.setState(baseState({status:'error',error:'verification-failed',
    alertVisible:true,dotVisible:true,available:available()}));
  await tick(30);
  t('verification failure copy + retry',d.querySelector('#updatesBody')
    .textContent.includes('did not pass safety checks')&&
    !!d.querySelector('#updateDownloadBtn'));

  /* Defect 100: crucial never blocks marking (Spark decision).
     Day 0/3/10 look the same: banner+dots stay, no Later/skip,
     marking/viewing/backup/export all keep working. */
  for(const dayLabel of ['day0','day3','day10']){
    a.setState(baseState({status:'available',alertVisible:true,dotVisible:true,
      blocked:false,available:available({crucial:true})}));
    await tick(30);
    t('100 crucial '+dayLabel+' banner+dots persist no Later',
      !d.querySelector('#updateBanner').hidden&&
      d.querySelector('#updateBanner').textContent.includes('Crucial update')&&
      d.querySelector('#updateBanner').textContent.includes('Attendance keeps working')&&
      !d.querySelector('#updateBannerLater')&&
      !d.querySelector('#updateLaterBtn')&&
      !d.querySelector('#moreUpdateDot').hidden&&
      !d.querySelector('#updateBlock'));
  }
  /* Marking works under crucial: synthetic class, draft then tap. */
  w.state.semesters=[{id:'sem1',name:'Semester 1'}];
  w.state.currentSemesterId='sem1'; w.state.selectedSemesterId='sem1';
  w.state.subjects=[{id:'sub1',semesterId:'sem1',name:'Maths',instructor:''}];
  w.state.students=[{id:'stu1',semesterId:'sem1',name:'Test One',
    roll:'2026-SE-001',status:'active',n:1},
    {id:'stu2',semesterId:'sem1',name:'Test Two',
    roll:'2026-SE-002',status:'active',n:2}];
  w.state.lectures=[];
  if(w.openPopupName)w.closePopup({all:true});
  w.createLecture('sub1',w.todayISO(),'09:00'); await tick(60);
  t('95 untouched roster under crucial records nothing',
    w.state.lectures.length===0&&!!w.draftLecture&&
    d.querySelector('#counterBar').textContent.includes('Not recorded yet'));
  w.setStatus(w.lectureById(w.currentLectureId),'stu2','A'); await tick(60);
  t('100 marking a lecture works under crucial',
    w.state.lectures.length===1&&
    w.state.lectures[0].absent.length===1);
  w.closeLecture(); await tick(40);
  w.showView('attendance'); await tick(60);
  t('100 viewing attendance works under crucial',
    w.currentView==='attendance');
  const backupFile=w.prepareBackupFile();
  t('100 backup preparation works under crucial',
    !!backupFile&&/\.cabackup$/.test(backupFile.filename)&&
    backupFile.text.length>100);
  w.openPopup('export',null); await tick(60);
  t('100 export opens under crucial',w.openPopupName==='export');
  w.closePopup({all:true}); await tick(40);
  w.openPopup('backup',null); await tick(60);
  t('100 backup opens under crucial',w.openPopupName==='backup');
  w.closePopup({all:true}); await tick(40);
  t('100 no block wording in page',
    !html.includes('updateBlock')&&!html.includes('pause marking')&&
    !html.includes('crucial can pause')&&
    html.includes('crucial never blocks marking'));
  /* Item 32/33: crucial wording in download/ready + clamp. */
  a.setState(baseState({status:'downloading',alertVisible:true,dotVisible:true,
    available:available({crucial:true}),
    downloadedBytes:9999999,progress:140}));
  await tick(40);
  t('100 crucial wording during download, no countdown',
    d.querySelector('#updateBanner').textContent.includes('Attendance keeps working')&&
    !d.querySelector('#updateBanner').textContent.includes('Update within'));
  t('item33 progress clamped in banner/bar/text',
    d.querySelector('#updateBanner').textContent.includes('100%')&&
    !d.querySelector('#updateBanner').textContent.includes('140%')&&
    d.querySelector('#updateProgressBar').getAttribute('aria-valuenow')==='100'&&
    d.querySelector('#updateProgressFill').style.width==='100%'&&
    d.querySelector('#updateProgressText').textContent.includes('635 KB of 635 KB'));
  a.setState(baseState({status:'ready',alertVisible:true,dotVisible:true,
    available:available({crucial:true}),
    downloadedBytes:650000,progress:100,hasBackupFolder:true}));
  await tick(40);
  t('100 crucial ready back up and install still offered',
    d.querySelector('#updateBanner').textContent.includes('Ready to install')&&
    !!d.querySelector('#updateInstallBtn'));
  a.setState(baseState({status:'downloading',alertVisible:true,dotVisible:true,
    available:available(),downloadedBytes:-5,progress:-20}));
  await tick(40);
  t('item33 negative progress clamped to zero',
    d.querySelector('#updateProgressBar').getAttribute('aria-valuenow')==='0'&&
    d.querySelector('#updateProgressText').textContent.includes('0 B of'));

  /* Item 31: Later + switch rollback on bridge failure. */
  w.openPopup('updates',null); await tick(60);
  a.setState(baseState({status:'available',alertVisible:true,dotVisible:true,
    available:available()}));
  await tick(40);
  a.failMethods.laterUpdate=true;
  d.querySelector('#updateLaterBtn').click(); await tick(40);
  t('item31 Later rolls back on bridge failure',
    !d.querySelector('#updateBanner').hidden&&
    !d.querySelector('#updatesDot').hidden&&!!d.querySelector('#updateLaterBtn'));
  a.failMethods.laterUpdate=false;
  a.failMethods.setNormalUpdateAlerts=true;
  const alertsBefore=d.querySelector('#updateNormalAlerts').getAttribute('aria-checked');
  d.querySelector('#updateNormalAlerts').click(); await tick(60);
  t('item31 switch rolls back on bridge failure',
    d.querySelector('#updateNormalAlerts').getAttribute('aria-checked')===alertsBefore);
  a.failMethods.setNormalUpdateAlerts=false;
  t('item34 focus restored to switch after rebuild',
    d.activeElement&&d.activeElement.id==='updateNormalAlerts',
    d.activeElement&&d.activeElement.id);

  /* Item 29: student stats calm empty state, then partial. */
  w.state.semesters=[{id:'sem1',name:'Semester 1'}];
  w.state.currentSemesterId='sem1'; w.state.selectedSemesterId='sem1';
  w.state.subjects=[
    {id:'sub1',semesterId:'sem1',name:'Maths',instructor:''},
    {id:'sub2',semesterId:'sem1',name:'Physics',instructor:''}];
  w.state.students=[{id:'stu1',semesterId:'sem1',name:'Test Student',
    roll:'2026-SE-001',status:'active',n:1}];
  w.state.lectures=[];
  w.openStudentStats('stu1',null); await tick(80);
  const emptyText=d.querySelector('#studentStatsBody').textContent;
  t('item29 one calm empty state until first marked lecture',
    (emptyText.match(/No lectures yet/g)||[]).length===1&&
    emptyText.includes('Attendance appears after the first marked lecture')&&
    !emptyText.includes('Atelligance')&&!emptyText.includes('Recent lectures')&&
    d.querySelectorAll('#studentStatsBody .ss-bar').length===0,emptyText);
  w.state.lectures=[{id:'lec1',semesterId:'sem1',subjectId:'sub1',
    subjectName:'Maths',instructor:'',
    date:new Date(Date.now()-86400000).toISOString().slice(0,10),time:'09:00',
    absent:[],marked:true,createdAt:1,createdSeq:1}];
  w.renderStudentStats(); await tick(40);
  const partialText=d.querySelector('#studentStatsBody').textContent;
  t('item29 partial: no repeated excluded text, no empty bar',
    !partialText.includes('No lectures yet · excluded')&&
    (partialText.match(/have no lectures yet and are excluded/g)||[]).length===1&&
    d.querySelectorAll('#studentStatsBody .ss-subj-row.is-empty .ss-bar').length===0&&
    d.querySelectorAll('#studentStatsBody .ss-bar').length===1,partialText);
  w.closePopup({all:true}); await tick(60);

  /* Item 27: first-start small card in a fresh boot. */
  const b=boot(baseState({firstStartDone:false}));
  await tick(1500);
  const bw=b.window,bd=bw.document;
  t('item27 first-start small popup card, not full page',
    bd.querySelector('#modalBackdrop').classList.contains('open')&&
    bd.querySelector('#modalBackdrop').classList.contains('first-start-open')&&
    bd.querySelector('#modalBox').classList.contains('first-start-card')&&
    html.includes('#modalBox.first-start-card{width:min(100%,360px)'));
  t('item27 logo/one line/3 tiny rows/details More>Updates',
    !!bd.querySelector('.first-start-logo svg')&&
    bd.querySelector('#modalBox').textContent.includes('Mark. Export. Defend the record.')&&
    bd.querySelectorAll('.first-start-row').length===3&&
    bd.querySelector('#modalBox').textContent.includes('Details: More → Updates')&&
    !bd.querySelector('#firstStartNormal')&&!bd.querySelector('#firstStartMobile'));
  bd.querySelector('#firstStartAllow').click(); await tick(60);
  t('item27 Allow notifications completes first start',
    b.calls.some(c=>c[0]==='completeFirstStart'&&c[1]===true&&c[2]===false&&c[3]===true)&&
    !bd.querySelector('#modalBackdrop').classList.contains('open'),
    JSON.stringify(b.calls));
  t('first-start boot no errors',b.errors.length===0,b.errors.slice(0,3).join(' | '));

  const b2=boot(baseState({firstStartDone:false}));
  await tick(1500);
  b2.window.document.querySelector('#firstStartNotNow').click();
  await tick(60);
  t('94 Not now normal checks off, no notifications, unblocked',
    b2.calls.some(c=>c[0]==='completeFirstStart'&&c[1]===false&&c[3]===false)&&
    !b2.window.document.querySelector('#modalBackdrop').classList.contains('open'));

  const b2b=boot(baseState({firstStartDone:false}));
  await tick(1500);
  const bd2=b2b.window.document;
  bd2.querySelector('#modalBackdrop').dispatchEvent(
    new b2b.window.MouseEvent('click',{bubbles:true}));
  await tick(60);
  t('94 backdrop tap normal checks off, never a trap',
    b2b.calls.some(c=>c[0]==='completeFirstStart'&&c[1]===false&&c[3]===false)&&
    !bd2.querySelector('#modalBackdrop').classList.contains('open'));

  const b3=boot(baseState({firstStartDone:false}),
    {fail:{completeFirstStart:true}});
  await tick(1500);
  b3.window.document.querySelector('#firstStartAllow').click();
  await tick(80);
  t('item31 first-start rolls back + card returns on bridge failure',
    b3.window.document.querySelector('#modalBackdrop').classList.contains('open')&&
    !!b3.window.document.querySelector('#firstStartAllow'));
  b3.failMethods.completeFirstStart=false;
  b3.window.document.querySelector('#firstStartNotNow').click();
  await tick(60);
  t('item31 first-start retry succeeds after rollback',
    !b3.window.document.querySelector('#modalBackdrop').classList.contains('open'));

  /* What's new after update. */
  const c=boot(baseState({whatsNewVersion:'3.0.10',
    whatsNewNotes:['Stable <b>updates</b> are here']}));
  await tick(1500);
  const cd=c.window.document;
  t('whats new sheet shown escaped',cd.querySelector('#modalBox')
    .textContent.includes('What’s new')&&
    cd.querySelector('#modalBox').textContent.includes('<b>updates</b>')&&
    !cd.querySelector('#modalBox b'));
  cd.querySelector('#updateWhatsNewDone').click(); await tick(50);
  t('whats new marked seen',c.calls.some(x=>x[0]==='markWhatsNewSeen'));
  t('whats new boot no errors',c.errors.length===0,c.errors.slice(0,3).join(' | '));

  console.log('\n=== UPDATER '+pass+' passed, '+fail+' failed ===');
  if(failures.length)console.log('FAILURES:\n- '+failures.join('\n- '));
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2);});
