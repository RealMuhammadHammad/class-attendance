#!/usr/bin/env node
/* Permanent anti-regression gate. Spark installed v3.0.2 over
   v2.9.9-beta data successfully; this gate exists so that never
   silently breaks again. It does NOT duplicate the big suites: it
   pins the cross-cutting contracts (golden migration shapes, exact
   counts/Excel totals, PIN/recovery preservation, updater hostile
   states, permission/cert/version/hash, frozen surface, screenshot
   baseline manifest, defect registry) and, with --suites, invokes
   every existing suite and enforces pass-count floors so a deleted
   or renamed regression turns the gate red.
 *
 * Modes:
 *   node regression-gate.js            fast gate (no suite spawns)
 *   node regression-gate.js --suites   fast gate + all JS suites
 *                                      + native policy checks
 *   node regression-gate.js --release  --suites + release blockers
 *                                      (screenshot baselines must be
 *                                      captured/recorded, native
 *                                      checks must have run)
 *   --touches <file.json>              validate a frozen-surface
 *                                      touch declaration (see
 *                                      docs/REGRESSION_GATE.md)
 *
 * Synthetic data only. No secrets, no network, no publishing. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {spawnSync} = require('child_process');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const RELEASE = args.includes('--release');
const SUITES = RELEASE || args.includes('--suites');
const touchesIdx = args.indexOf('--touches');
const TOUCHES_FILE = touchesIdx >= 0 ? args[touchesIdx + 1] : null;

let pass = 0, fail = 0, warn = 0;
const failures = [], warnings = [];
function t(name, cond, detail) {
  if (cond) { pass++; console.log('PASS', name); }
  else {
    fail++; failures.push(name + (detail ? ' :: ' + detail : ''));
    console.log('FAIL', name, detail || '');
  }
}
function w(name, detail) {
  warn++; warnings.push(name + (detail ? ' :: ' + detail : ''));
  console.log('WARN', name, detail || '');
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

const html = read('app/src/main/assets/index.html');
/* Split-single-file branch: web-src parts must join to the exact
   committed asset, or source and shipped page have drifted. */
{
  const r = spawnSync('python3',
    [path.join(ROOT, 'tools/assemble-web.py'), '--check'],
    {encoding: 'utf8'});
  t('web-src parts assemble byte-identical to asset',
    r.status === 0, (r.stderr || r.stdout || '').trim());
}
const manifest = read('app/src/main/AndroidManifest.xml');
const policy = read('app/src/main/java/com/spark/crattendance/UpdatePolicy.java');
const manager = read('app/src/main/java/com/spark/crattendance/UpdateManager.java');
const mainJava = read('app/src/main/java/com/spark/crattendance/MainActivity.java');
const ci = read('.github/workflows/ci.yml');
const pkg = JSON.parse(read('qa/package.json'));
const gateDoc = exists('docs/REGRESSION_GATE.md')
  ? read('docs/REGRESSION_GATE.md') : '';
const releaseDoc = read('docs/RELEASE_PROCESS.md');
const updateJson = JSON.parse(read('release/update.json'));

/* ---------- extract real app functions (same pattern as suites) ---------- */
let acorn;
try { acorn = require('acorn'); }
catch (e) { acorn = require('/tmp/jsdom-qa/node_modules/acorn'); }
const fnMap = {};
for (const block of [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(m => m[1])) {
  let ast;
  try { ast = acorn.parse(block, {ecmaVersion: 2022}); }
  catch (e) { console.log('PARSE FAIL', e.message); process.exit(2); }
  for (const n of ast.body)
    if (n.type === 'FunctionDeclaration')
      fnMap[n.id.name] = block.slice(n.start, n.end);
}
const WANTED = ['uid', 'esc', 'todayISO', 'fmtDate', 'fmtTime',
  'naturalCmp', 'norm', 'cleanRollPrefix', 'rollPrefix', 'prefInt',
  'prefSettings', 'rollDigits', 'attendanceRules',
  'isBelowEligibility', 'isWarningLevel', 'padRollNumber',
  'normalizeRoll', 'rollCmp', 'rollMatches', 'rollNumberPart',
  'shortRoll', 'defaultState', 'migrateState', 'eligibleOnDate',
  'rawStatusIn', 'statusIn', 'derivedCandidate', 'nameRollAt',
  'studentsByN', 'cleanNumList', 'compactState', 'compactLecture',
  'lectureLists', 'trimLecture', 'assignStudentNumbers',
  'studentById', 'subjectById', 'cleanText', 'cleanName', 'xmlEsc',
  'sheetStudents', 'buildSheetXML', 'attendanceSummary', 'pctText',
  'hasLetter', 'validStateShape', 'isSafeId', 'sanitizeIds',
  'coerceStateTypes', 'simpleHash', 'stateCounts', 'stateHasData',
  'countedStatus', 'lectureMedical', 'lectureCounts',
  'medicalLeaveOn', 'teacherKey', 'sanitiseTeachers',
  'mergeTeachers', 'seedTeachers', 'plural', 'isRealDateStr',
  'validateBackupData', 'validateJsonTextCaps',
  'validateJsonTextCapsReason', 'validateParsedJsonCaps',
  'parseBackupFileText', 'buildBackupObject', 'wrapBackupObject',
  'preserveEditPin', 'stripPinSecrets', 'deepCopy', 'isLegacyFormat',
  'normalizeAcademicCalendar', 'semesterStudents',
  'activeStudents', 'selectedSemester', 'semesterLectures',
  'chrono', 'inRange', 'exportableLecture',
  'studentAttendanceData', 'warningRows', 'absencesLeft',
  'presentsToRecover', 'timeToMinutes', 'lectureRangeMinutes',
  'rangeLabel'];
const missingFns = WANTED.filter(n => !fnMap[n]);
t('gate: every extracted app function still exists',
  missingFns.length === 0, missingFns.join(','));
let src = '';
const pm = html.match(/var PREF_DEFAULTS=\{[^}]+\};/);
if (pm) src += pm[0] + '\n';
const cf = html.match(/var CAL_FIELDS=\[[\s\S]*?\];/);
if (cf) src += cf[0] + '\n';
const cl = html.match(/var CAL_LABELS=\{[\s\S]*?\};/);
if (cl) src += cl[0] + '\n';
src += "var BACKUP_MAGIC='CLASS-ATTENDANCE-BACKUP';" +
  'var BACKUP_FORMAT_VERSION=1;\n';
src += 'function colLetter(n){var s=\'\';n++;while(n>0){' +
  'var m=(n-1)%26;s=String.fromCharCode(65+m)+s;' +
  'n=Math.floor((n-1)/26);}return s;}\n';
for (const n of WANTED) if (fnMap[n]) src += fnMap[n] + '\n';
global.window = global;
global.state = null;
eval(src + ';global.__f={' +
  WANTED.filter(n => fnMap[n]).join(',') + '};');
const F = global.__f;
const G = require('./fixtures/golden-fixtures');
const S = require('./synthetic-fixtures');
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- 1. Golden shapes: install-over migration ---------- */
/* v2.9.9-beta on-device state -> current migration (the exact
   install-over Spark proved on his phone, now pinned forever). */
const beta = F.migrateState(clone(G.betaV299State()));
t('golden beta v2.9.9 shape: counts preserved 1/4/2/5',
  eq(F.stateCounts(beta),
    {semesters: 1, students: 4, subjects: 2, lectures: 5}),
  JSON.stringify(F.stateCounts(beta)));
t('golden beta: schema stamped v3, timetable+teachers preserved',
  beta.version === 3 && beta.timetable.length === 2 &&
  beta.teachers.length === 2);
t('golden beta: edit PIN + recovery question survive install-over',
  beta.settings.pinHash === G.FAKE_PIN.pinHash &&
  beta.settings.pinSalt === G.FAKE_PIN.pinSalt &&
  beta.settings.pinRecoveryQuestion ===
    G.FAKE_PIN.pinRecoveryQuestion &&
  beta.settings.pinRecoveryAnswerHash ===
    G.FAKE_PIN.pinRecoveryAnswerHash);
t('golden beta: nextStudentN/seq preserved (no number reuse)',
  beta.settings.nextStudentN === 5 && beta.settings.seq >= 100);
t('golden beta: migration idempotent (second pass same counts/PIN)',
  (() => {
    const again = F.migrateState(clone(beta));
    return eq(F.stateCounts(again), F.stateCounts(beta)) &&
      again.settings.pinHash === G.FAKE_PIN.pinHash &&
      again.lectures.every((l, i) =>
        eq(l.absent || [], beta.lectures[i].absent || []));
  })());

/* Schema v2 backup (full-roster records, L/V/M marks). */
const v2parsed = F.parseBackupFileText(
  JSON.stringify(G.schemaV2Backup()));
t('golden schema-v2 .cabackup: wrapper accepted', v2parsed.ok,
  v2parsed.code || '');
const v2 = F.migrateState(clone(G.schemaV2Data()));
t('golden schema-v2: counts 1/3/1/2, records/roster compacted away',
  eq(F.stateCounts(v2),
    {semesters: 1, students: 3, subjects: 1, lectures: 2}) &&
  v2.lectures.every(l => !l.records && !l.roster));
t('golden schema-v2: L->present V->absent M->medical exact',
  eq(v2.lectures[0].absent, [2]) &&
  eq(v2.lectures[0].medical, [3]) &&
  eq(v2.lectures[1].absent, [2]) &&
  !(v2.lectures[1].medical || []).length,
  JSON.stringify(v2.lectures.map(l =>
    ({a: l.absent, m: l.medical}))));

/* Legacy pre-semester state + app-open-lock recovery fields. */
const legacy = F.migrateState(clone(G.legacyV1State()));
t('golden legacy v1: one semester created, students attached',
  legacy.semesters.length === 1 &&
  legacy.currentSemesterId === legacy.semesters[0].id &&
  legacy.students.every(s =>
    s.semesterId === legacy.semesters[0].id && s.personId));
t('golden legacy v1: archived->inactive, active kept',
  legacy.students[0].status === 'active' &&
  legacy.students[1].status === 'inactive');
t('golden legacy v1: subject.slots harvested into timetable',
  legacy.timetable.length === 1 &&
  legacy.timetable[0].subjectId === 'sub1' &&
  legacy.timetable[0].day === 3 &&
  !legacy.subjects[0].slots);
t('golden legacy v1: PIN kept as edit PIN, recovery* dropped, ' +
  'notice pending',
  legacy.settings.pinHash === G.FAKE_PIN.pinHash &&
  !Object.keys(legacy.settings).some(k => /^recovery/.test(k)) &&
  legacy.settings.editPinNoticePending === true);

/* Two-question legacy recovery + precedence + orphan drop. */
const twoQ = F.migrateState(clone(G.twoQuestionState()));
t('golden two-question recovery: complete set kept whole',
  !!twoQ.settings.pinRecoveryQ1 && !!twoQ.settings.pinRecoveryQ2 &&
  !twoQ.settings.pinRecoveryQuestion);
const bothQ = G.twoQuestionState();
Object.assign(bothQ.settings, {pinRecoveryQuestion: 'New?',
  pinRecoveryAnswerHash: 'synthetic-new-hash',
  pinRecoveryAnswerSalt: 'synthetic-new-salt'});
const bothMig = F.migrateState(clone(bothQ));
t('golden recovery precedence: new one-question wins, legacy deleted',
  bothMig.settings.pinRecoveryQuestion === 'New?' &&
  !bothMig.settings.pinRecoveryQ1 &&
  !bothMig.settings.pinRecoveryA1Hash);
const orphan = G.betaV299State();
orphan.settings.pinHash = null;
const orphanMig = F.migrateState(clone(orphan));
t('golden recovery without PIN: dropped, never half-trusted',
  !orphanMig.settings.pinRecoveryQuestion &&
  !orphanMig.settings.pinRecoveryAnswerHash);
const empty = F.migrateState(clone(G.emptyState()));
t('golden empty first-run: no invented records',
  eq(F.stateCounts(empty),
    {semesters: 0, students: 0, subjects: 0, lectures: 0}) ||
  (empty.students.length === 0 && empty.subjects.length === 0 &&
   empty.lectures.length === 0));

/* Future schema must be refused by load/restore paths (source
   contract; migrateState itself is the repair path). */
t('golden future schema: load/restore refuse version>3 in source',
  html.includes('version>3') &&
  html.includes('future-schema') &&
  html.includes('future-format'));

/* ---------- 2. Backup wrapper: exact + hostile ---------- */
const bk = G.cabackup(G.betaV299State(), 3);
const bkParsed = F.parseBackupFileText(JSON.stringify(bk));
t('backup golden .cabackup: parses, counts 1/4/2/5',
  bkParsed.ok && eq(F.stateCounts(
    F.migrateState(clone(bkParsed.backup.data))),
    {semesters: 1, students: 4, subjects: 2, lectures: 5}));
t('backup golden: PIN/recovery never in file settings',
  eq(Object.keys(bk.payload.data.settings).sort(),
    ['eligibilityPct', 'haptics', 'minLectures', 'nextStudentN',
     'rollDigits', 'rollPrefix', 'seq', 'warningPct']) &&
  !JSON.stringify(bk).includes(G.FAKE_PIN.pinHash));
const tampered = clone(bk);
tampered.payload.data.students.pop();
t('backup hostile: tampered payload refused (checksum)',
  F.parseBackupFileText(JSON.stringify(tampered)).code ===
    'checksum');
t('backup hostile: bare payload without wrapper refused',
  !F.parseBackupFileText(JSON.stringify(bk.payload)).ok);
const badMagic = clone(bk); badMagic.magic = 'OTHER';
t('backup hostile: wrong magic refused',
  !F.parseBackupFileText(JSON.stringify(badMagic)).ok);
const futureFmt = clone(bk); futureFmt.formatVersion = 99;
t('backup hostile: future formatVersion refused',
  F.parseBackupFileText(JSON.stringify(futureFmt)).code ===
    'future-format' ||
  !F.parseBackupFileText(JSON.stringify(futureFmt)).ok);
const badCounts = clone(bk);
badCounts.counts = {semesters: 1, students: 99, subjects: 2,
  lectures: 5};
badCounts.checksum = F.simpleHash(JSON.stringify(badCounts.payload));
t('backup hostile: counts disagreeing with records refused',
  !F.parseBackupFileText(JSON.stringify(badCounts)).ok);
t('backup hostile: deep-nesting JSON caps refuse before parse',
  !F.validateJsonTextCaps('['.repeat(40) + ']'.repeat(40)));
const dupState = clone(G.betaV299State());
dupState.students.push(clone(dupState.students[0]));
t('backup hostile: duplicate student refused by validation',
  F.validateBackupData(dupState, {}).ok === false);
const badDate = clone(G.betaV299State());
badDate.lectures[0].date = '2026-02-30';
const badDateVerdict = F.validateBackupData(badDate, {});
t('backup hostile: impossible lecture date refused with category',
  badDateVerdict.ok === false &&
  badDateVerdict.code === 'invalid-date' &&
  badDateVerdict.category === 'lecture');

/* buildBackupObject from live state: same contract, no PIN leak. */
global.state = F.migrateState(clone(G.betaV299State()));
const built = F.buildBackupObject();
t('backup builder: schema v3, exact counts, no PIN/recovery leak',
  built.version === 3 && built.schemaVersion === 3 &&
  eq(built.counts,
    {semesters: 1, students: 4, subjects: 2, lectures: 5}) &&
  !JSON.stringify(built).includes(G.FAKE_PIN.pinHash) &&
  !JSON.stringify(built).includes('pinRecovery'));
t('backup builder: wrapped file round-trips through parser',
  F.parseBackupFileText(
    JSON.stringify(F.wrapBackupObject(built))).ok);

/* Restore must never let a file replace this device PIN/recovery
   or reset the guessing throttle (hostile-file case). */
const deviceSettings = clone(G.betaV299State().settings);
const hostileTo = {pinHash: 'attacker-hash', pinSalt: 'x',
  pinRecoveryQuestion: 'evil?', pinRecoveryAnswerHash: 'evil',
  lockFails: 9999, lockUntil: Date.now() + 99999999,
  pinRecoveryFails: 9999,
  pinRecoveryUntil: Date.now() + 999999999};
F.preserveEditPin(deviceSettings, hostileTo);
t('restore hostile: device PIN/recovery overwrite file values',
  hostileTo.pinHash === G.FAKE_PIN.pinHash &&
  hostileTo.pinRecoveryQuestion ===
    G.FAKE_PIN.pinRecoveryQuestion);
t('restore hostile: throttle capped (lock 5m, recovery 1h, ' +
  'fails 100)',
  hostileTo.lockFails === 100 &&
  hostileTo.lockUntil - Date.now() <= 300000 &&
  hostileTo.pinRecoveryFails === 100 &&
  hostileTo.pinRecoveryUntil - Date.now() <= 3600000);

/* ---------- 3. Exact counts + Excel totals ---------- */
global.state = beta;
const sub1 = F.attendanceSummary(
  beta.lectures.filter(l => l.subjectId === 'sub1'), {});
t('counts beta Subject 01 exact present/absent/held per student',
  eq(sub1.map(r => [r.present, r.absent, r.held]),
    [[3, 0, 3], [1, 2, 3], [3, 0, 3], [2, 1, 3]]),
  JSON.stringify(sub1));
const sub2 = F.attendanceSummary(
  beta.lectures.filter(l => l.subjectId === 'sub2'), {});
t('counts beta Subject 02: cancelled excluded from denominator',
  eq(sub2.map(r => [r.present, r.absent, r.held]),
    [[0, 1, 1], [1, 0, 1], [1, 0, 1], [1, 0, 1]]));
const betaXml = F.buildSheetXML({title: 'Semester 1 - Subject 01',
  lectures: beta.lectures.filter(l => l.subjectId === 'sub1'),
  range: {}});
t('excel beta Subject 01 exact: 9 P cells, 3 A cells, A1:I8',
  (betaXml.match(/>P</g) || []).length === 9 &&
  (betaXml.match(/>A</g) || []).length === 3 &&
  betaXml.includes('ref="A1:I8"'));
global.state = v2;
const v2sum = F.attendanceSummary(v2.lectures, {});
t('counts schema-v2 exact incl. medical excluded from held',
  eq(v2sum.map(r => [r.present, r.absent, r.medical, r.held]),
    [[2, 0, 0, 2], [0, 2, 0, 2], [1, 0, 1, 1]]),
  JSON.stringify(v2sum));
const v2xml = F.buildSheetXML({title: 'T', lectures: v2.lectures,
  range: {}});
t('excel medical spelled "Medical leave", never bare M cell',
  v2xml.includes('Medical leave') && !/>M</.test(v2xml));

/* Existing synthetic fixtures: golden totals at scale. */
const av = S.allVarietiesFixture();
t('fixture all-varieties: wrapper parses, counts 2/160/13/385',
  F.parseBackupFileText(JSON.stringify(av)).ok &&
  eq(av.counts,
    {semesters: 2, students: 160, subjects: 13, lectures: 385}));
const avm = F.migrateState(clone(av.payload.data));
t('fixture all-varieties: migration preserves counts/timetable/' +
  'teachers',
  eq(F.stateCounts(avm), av.counts) &&
  avm.timetable.length === 13 && avm.teachers.length === 13);
global.state = avm;
function totals(sid) {
  const lecs = avm.lectures.filter(l => l.subjectId === sid);
  const rows = F.attendanceSummary(lecs, {});
  return {rows: rows.length,
    held: rows.reduce((a, r) => a + r.held, 0),
    present: rows.reduce((a, r) => a + r.present, 0),
    absent: rows.reduce((a, r) => a + r.absent, 0),
    below: rows.filter(r => r.below).length,
    xmlRows: (F.buildSheetXML({title: 'T', lectures: lecs,
      range: {}}).match(/<row/g) || []).length};
}
t('counts all-varieties Subject 01 golden totals',
  eq(totals('sub1'), {rows: 120, held: 4366, present: 3553,
    absent: 813, below: 25, xmlRows: 123}),
  JSON.stringify(totals('sub1')));
t('counts all-varieties Subject 03 golden totals',
  eq(totals('sub3'), {rows: 120, held: 4720, present: 4015,
    absent: 705, below: 21, xmlRows: 123}),
  JSON.stringify(totals('sub3')));
const ttFix = S.timetableFixture();
t('fixture timetable: parses, counts 1/60/9/0, 25 slots',
  F.parseBackupFileText(JSON.stringify(ttFix)).ok &&
  eq(ttFix.counts,
    {semesters: 1, students: 60, subjects: 9, lectures: 0}) &&
  ttFix.payload.data.timetable.length === 25);

/* ---------- 4. Permission / cert / version / hash ---------- */
const EXPECTED_PERMS = [
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.INTERNET',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.REQUEST_INSTALL_PACKAGES'].sort();
const manifestPerms = [...manifest.matchAll(
  /<uses-permission android:name="([^"]+)"/g)]
  .map(m => m[1]).sort();
t('permissions: manifest allowlist exact (5 updater only)',
  eq(manifestPerms, EXPECTED_PERMS), manifestPerms.join(','));
t('permissions: native policy allowlist matches manifest',
  EXPECTED_PERMS.every(p => policy.includes('"' + p + '"')) &&
  policy.includes('permissionsAllowed'));
t('permissions: no storage/contacts/location/camera/sms ever',
  !/READ_EXTERNAL|WRITE_EXTERNAL|READ_CONTACTS|ACCESS_FINE|CAMERA|SEND_SMS|RECORD_AUDIO/
    .test(manifest));
t('manifest: allowBackup false, cleartext false, min21 target34',
  manifest.includes('android:allowBackup="false"') &&
  manifest.includes('android:usesCleartextTraffic="false"') &&
  manifest.includes('android:minSdkVersion="21"') &&
  manifest.includes('android:targetSdkVersion="34"'));
const PINNED_CERT =
  '65b5e5de416caf813ed2ffadd47545e826b2b17d54995ecfce0a31e1ed0f90fc';
t('cert: pinned signing-cert SHA-256 unchanged in policy',
  policy.includes(PINNED_CERT) &&
  policy.includes('PINNED_CERT_SHA256.equals(certSha256)') &&
  policy.includes(
    'PINNED_CERT_SHA256.equals(installedCertSha256)'));
const manifestVersion = (manifest.match(
  /android:versionName="([^"]+)"/) || [])[1];
const manifestCode = Number((manifest.match(
  /android:versionCode="(\d+)"/) || [])[1]);
const assetVersion = (html.match(
  /window\.APP_VERSION='([^']+)'/) || [])[1];
t('version: manifest == asset APP_VERSION == update.json, stable',
  !!manifestVersion && manifestVersion === assetVersion &&
  manifestVersion === updateJson.versionName &&
  /^\d+\.\d+\.\d+$/.test(manifestVersion) &&
  !manifestVersion.includes('beta'),
  [manifestVersion, assetVersion, updateJson.versionName].join('/'));
t('version: versionCode monotonic floor 81, matches update.json',
  manifestCode >= 81 && manifestCode === updateJson.versionCode,
  manifestCode + '/' + updateJson.versionCode);
t('hash: update.json apk name/size/sha256 well-formed + consistent',
  updateJson.apk ===
    'Class-Attendance-v' + updateJson.versionName + '.apk' &&
  Number.isInteger(updateJson.sizeBytes) &&
  updateJson.sizeBytes > 100 * 1024 &&
  /^[0-9a-f]{64}$/.test(updateJson.sha256) &&
  updateJson.package === 'com.spark.crattendance' &&
  updateJson.channel === 'stable' &&
  updateJson.minSdk === 21 && updateJson.targetSdk === 34);
t('hash: build.sh default output name matches update.json apk',
  read('build.sh').includes('dist/' + updateJson.apk));

/* ---------- 5. Updater hostile-state contracts ---------- */
/* Behavioural hostile cases live in qa/updater-regressions.js and
   qa/native/UpdatePolicyCheck.java (invoked with --suites, floors
   below). Here: the source/policy contracts they rely on, so a
   refactor cannot quietly drop the guard the tests name. */
const hostileContracts = [
  ['updater hostile: beta/prerelease/draft rejected in policy',
    policy.includes('isStableVersion') &&
    policy.includes('isStableTag') &&
    policy.includes('if (draft || prerelease')],
  ['updater hostile: downgrade rejected (code must increase)',
    policy.includes('versionCode <= installedVersionCode')],
  ['updater hostile: metadata URL pinned to this repo over https',
    policy.includes('isMetadataUrl') &&
    policy.includes('"/RealMuhammadHammad/class-attendance"') &&
    policy.includes('https://api.github.com/repos')],
  ['updater hostile: asset URL pinned to repo release path',
    policy.includes('isReleaseAssetUrl') &&
    policy.includes('/releases/download/')],
  ['updater hostile: redirects only to GitHub signed-asset hosts',
    policy.includes('objects.githubusercontent.com') &&
    policy.includes('release-assets.githubusercontent.com') &&
    policy.includes('isRedirectUrl')],
  ['updater hostile: sha256/size/minSdk verified in metadata',
    policy.includes('isSha256(sha256)') &&
    policy.includes('MIN_APK_BYTES') &&
    policy.includes('MAX_APK_BYTES') &&
    policy.includes('minSdk >= EXPECTED_MIN_SDK')],
  ['updater hostile: archive package/version/perms/cert verified',
    policy.includes('archiveMatches') &&
    policy.includes('PACKAGE_NAME.equals(packageName)') &&
    policy.includes('permissionsAllowed(permissions)')],
  ['updater hostile: bad download deleted, never installed',
    manager.includes('verifyApk') &&
    manager.includes('part.delete()') &&
    manager.includes('done.delete()')],
  ['updater hostile: verified-backup gate before installer',
    manager.includes('backupGateSatisfied()') &&
    mainJava.includes('writeBackupToDestination') &&
    mainJava.indexOf('writeBackupToDestination') <
      mainJava.indexOf('updateManager.installReady(')],
  ['updater hostile: no network before first-start choice',
    policy.includes('networkAllowed') &&
    policy.includes('MODE_CRUCIAL_ONLY')],
  ['updater hostile: page cannot network (CSP + no fetch/XHR)',
    html.includes("connect-src 'none'") &&
    !/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(html)],
  ['updater hostile: WebView intercept + SSL cancel hardening',
    mainJava.includes('shouldInterceptRequest') &&
    mainJava.includes('onReceivedSslError') &&
    mainJava.includes('handler.cancel()')]
];
hostileContracts.forEach(([name, ok]) => t(name, ok));

/* Named hostile cases must still exist in the suites that prove
   them — renaming/deleting one turns this gate red even before
   the suite floors are checked. */
const updaterSuite = read('qa/updater-regressions.js');
const nativeCheck = read('qa/native/UpdatePolicyCheck.java');
['release notes escaped', 'no folder blocks with choose folder',
 'verification failure copy + retry',
 'banner+dots persist no Later',
 '100 marking a lecture works under crucial',
 '100 viewing attendance works under crucial',
 '100 backup preparation works under crucial',
 '100 export opens under crucial',
 'item27 first-start small popup card, not full page',
 'mobile asks before download',
 'ready back up and install'].forEach(name =>
  t('updater named case present: ' + name,
    updaterSuite.includes(name)));
['beta rejected', 'metadata prerelease rejected',
 'metadata downgrade rejected', 'metadata bad sha rejected',
 'archive extra permission rejected',
 'archive wrong cert rejected',
 'archive installed cert mismatch rejected',
 'redirect evil rejected', 'redirect userinfo rejected',
 '100 crucial alert always visible day 10',
 '96 archive targetSdk 35 accepted',
 '96 dangerous new permission refused'].forEach(name =>
  t('native policy named case present: ' + name,
    nativeCheck.includes('"' + name + '"')));

/* ---------- 6. Phone-defect registry + suite floors ---------- */
const SUITES_DEF = [
  {id: 'run-checks', file: 'qa/run-checks.js', floor: 380,
    namedFloor: 365},
  {id: 'final-v299', file: 'qa/final-v299.js', floor: 225,
    namedFloor: 232},
  {id: 'viewer', file: 'qa/viewer-regressions.js', floor: 179,
    namedFloor: 180},
  {id: 'updater', file: 'qa/updater-regressions.js', floor: 64,
    namedFloor: 63},
  {id: 'backfill', file: 'qa/backfill-pin-regressions.js',
    floor: 18, namedFloor: 18},
  {id: 'phone', file: 'qa/phone-defects-regressions.js',
    floor: 151, namedFloor: 151}
];
SUITES_DEF.forEach(s => {
  const body = read(s.file);
  const named = (body.match(/\bt\('/g) || []).length;
  t('suite floor (named tests in source): ' + s.id +
    ' >= ' + s.namedFloor, named >= s.namedFloor,
    'named=' + named);
});
const nativeNamed = (nativeCheck.match(/check\("/g) || []).length;
t('suite floor (named tests in source): native policy >= 54',
  nativeNamed >= 54, 'named=' + nativeNamed);

/* Every phone defect is a named regression requirement: each
   t('...') name in the phone suite must be listed in the defect
   registry doc, so adding a phone defect without registering it
   (or deleting one) fails here. */
const phoneSuite = read('qa/phone-defects-regressions.js');
const phoneNames = [...phoneSuite.matchAll(/\bt\('([^']+)'/g)]
  .map(m => m[1]);
const unregistered = phoneNames.filter(n => !gateDoc.includes(n));
t('phone defects: every named phone regression is registered ' +
  'in docs/REGRESSION_GATE.md (' + phoneNames.length + ' names)',
  unregistered.length === 0, unregistered.join(' | '));

/* Defect registry table: RG-01.. sequential, at least RG-36,
   items 27-36 named, each evidence substring present in its file. */
const registryRows = [...gateDoc.matchAll(
  /^\| (RG-\d+) \| ([^|]+) \| ([^|]+) \| `([^`]+)` \|$/gm)]
  .map(m => ({id: m[1], name: m[2].trim(),
    file: m[3].trim(), evidence: m[4]}));
t('registry: at least 36 named defect items',
  registryRows.length >= 36, 'rows=' + registryRows.length);
const idsOk = registryRows.every((r, i) =>
  r.id === 'RG-' + String(i + 1).padStart(2, '0'));
t('registry: ids sequential RG-01.. with no gaps/dupes', idsOk,
  registryRows.map(r => r.id).join(','));
for (let i = 27; i <= 36; i++) {
  const row = registryRows[i - 1];
  t('registry item ' + i + ' present and named' +
    (row ? ': ' + row.name : ''),
    !!row && row.name.length >= 8);
}
registryRows.forEach(r => {
  let ok = false;
  try { ok = read(r.file).includes(r.evidence); } catch (e) {}
  t('registry evidence live: ' + r.id + ' ' + r.name, ok,
    r.file + ' missing: ' + r.evidence);
});

/* ---------- 7. Screenshot / geometry baseline ---------- */
const baseline = JSON.parse(
  read('qa/fixtures/screenshot-baseline.json'));
const REQUIRED_SCREENS = ['today', 'roster-marking', 'students',
  'attendance-list', 'attendance-sheet', 'subjects-lectures',
  'more', 'updates'];
const REQUIRED_VARIANTS = ['empty', 'full', 'full-dark',
  'full-large-font'];
const entryIds = new Set(baseline.entries.map(e => e.id));
const missingEntries = [];
REQUIRED_SCREENS.forEach(s => REQUIRED_VARIANTS.forEach(v => {
  if (!entryIds.has(s + '--' + v)) missingEntries.push(s + '--' + v);
}));
t('screenshots: manifest covers key screens x ' +
  'empty/full/dark/large-font (' + baseline.entries.length +
  ' entries)', missingEntries.length === 0,
  missingEntries.join(','));
let pending = 0;
baseline.entries.forEach(e => {
  const filePath = path.join(ROOT, e.file);
  if (fs.existsSync(filePath)) {
    const buf = fs.readFileSync(filePath);
    const isPng = buf.length > 24 &&
      buf.slice(0, 8).equals(Buffer.from(
        [137, 80, 78, 71, 13, 10, 26, 10]));
    const width = isPng ? buf.readUInt32BE(16) : 0;
    const height = isPng ? buf.readUInt32BE(20) : 0;
    const sha = crypto.createHash('sha256').update(buf)
      .digest('hex');
    t('screenshot baseline recorded truthfully: ' + e.id,
      isPng && e.status === 'captured' &&
      e.sha256 === sha && e.width === width &&
      e.height === height && width > 0 && height > 0,
      'record sha256=' + sha + ' ' + width + 'x' + height +
      ' in the manifest from the real capture');
  } else if (e.status === 'captured') {
    t('screenshot baseline file present: ' + e.id, false,
      e.file + ' recorded captured but missing');
  } else {
    pending++;
    if (e.sha256 || e.width || e.height)
      t('screenshot baseline not faked: ' + e.id, false,
        'pending entry carries hash/dimensions');
  }
});
if (pending) {
  const msg = pending + '/' + baseline.entries.length +
    ' phone captures pending (synthetic dummy data only); ' +
    'hashes/dimensions are recorded from real captures, ' +
    'never invented';
  if (RELEASE)
    t('screenshots: baseline complete before publish', false, msg);
  else w('screenshots: baseline incomplete', msg);
} else {
  t('screenshots: baseline complete', true);
}
/* Geometry contracts that ARE automatable without a phone:
   design tokens + dark scheme + touch-target floors in source.
   Phone-only geometry (real layout, swipe, font scaling) stays
   in the screenshot baseline + phone drill — never claimed here. */
const geometryContracts = [
  ['geometry: dark colour scheme present',
    html.includes('@media (prefers-color-scheme:dark)') &&
    html.includes('content="#000000"')],
  ['geometry: grouped background token light/dark',
    html.includes('--bg:#f2f2f7') && html.includes('--bg:#000000')],
  ['geometry: button/field height tokens 50/52px',
    html.includes('--btn-h:50px') &&
    html.includes('--field-h:52px')],
  ['geometry: sheet header token 52px, title 17px',
    html.includes('--head-h:52px') &&
    html.includes('--head-title:17px')],
  ['geometry: 44px touch targets in roster/segmented contracts',
    phoneSuite.includes('44px target') &&
    phoneSuite.includes('44 slots')],
  ['geometry: paired buttons wrap, never clip (phone contract)',
    phoneSuite.includes(
      'paired: final contract wraps, min-width 0, ' +
      'no fixed height/ellipsis')]
];
geometryContracts.forEach(([name, ok]) => t(name, ok));

/* ---------- 8. Frozen surface ---------- */
/* Approved screens/flows/tokens/copy are locked/read-only unless
   planned. A builder touches only the planned defect/feature
   scope, lists every frozen area touched + why, and proves it
   with regression/screenshot diffs. Unplanned drive-by
   refactor/polish is forbidden and blocks release. */
t('frozen surface: rule declared in docs/REGRESSION_GATE.md',
  gateDoc.includes('## Frozen surface') &&
  /locked\/read-only\s+unless planned/i.test(gateDoc) &&
  /drive-by/i.test(gateDoc) &&
  /blocks release/i.test(gateDoc));
t('frozen surface: approved screens/flows/tokens/copy listed',
  /Approved screens/i.test(gateDoc) &&
  /Approved flows/i.test(gateDoc) &&
  /Approved tokens/i.test(gateDoc) &&
  /Approved copy/i.test(gateDoc));
t('frozen surface: touch declaration format documented',
  gateDoc.includes('--touches') &&
  gateDoc.includes('"area"') && gateDoc.includes('"why"') &&
  gateDoc.includes('"evidence"'));
t('frozen surface: release checklist requires touch list + ' +
  'diffs, drive-by blocks publish',
  /frozen/i.test(releaseDoc) &&
  /drive-by/i.test(releaseDoc) &&
  /blocks publish/i.test(releaseDoc));
if (TOUCHES_FILE) {
  let touches = null;
  try {
    touches = JSON.parse(fs.readFileSync(TOUCHES_FILE, 'utf8'));
  } catch (e) {}
  const list = touches && Array.isArray(touches.touches)
    ? touches.touches : null;
  t('frozen surface: touch declaration parses with touches[]',
    !!list);
  if (list) {
    list.forEach((entry, i) => {
      t('frozen surface touch ' + (i + 1) +
        ' lists area+why+evidence',
        !!entry && typeof entry.area === 'string' &&
        entry.area.length >= 3 &&
        typeof entry.why === 'string' && entry.why.length >= 8 &&
        typeof entry.evidence === 'string' &&
        entry.evidence.length >= 8,
        JSON.stringify(entry));
    });
    t('frozen surface: planned scope declared',
      typeof touches.plannedScope === 'string' &&
      touches.plannedScope.length >= 8);
  }
} else if (RELEASE) {
  w('frozen surface: no --touches declaration supplied; ' +
    'release checklist attestation still required');
}

/* ---------- 9. CI / package / release-checklist wiring ---------- */
t('wiring: qa/package.json exposes gate, gate:all, gate:release',
  pkg.scripts.gate === 'node regression-gate.js' &&
  pkg.scripts['gate:all'] === 'node regression-gate.js --suites' &&
  pkg.scripts['gate:release'] ===
    'node regression-gate.js --release');
t('wiring: CI runs gate:all (all suites + gate, floors enforced)',
  ci.includes('npm run gate:all'));
t('wiring: CI still builds unsigned APK + permission allowlist',
  ci.includes('bash build.sh') &&
  ci.includes('Verify updater permission allowlist') &&
  EXPECTED_PERMS.every(p => ci.includes(p)));
t('wiring: CI native policy checks step present',
  ci.includes('UpdatePolicyCheck'));
t('wiring: release checklist blocks publish on missing/red gate',
  /gate:release/.test(releaseDoc) &&
  /gate:all/.test(releaseDoc) &&
  /blocks publish/i.test(releaseDoc));
t('wiring: release checklist requires screenshot baseline + ' +
  'phone drill',
  /screenshot baseline/i.test(releaseDoc) &&
  /phone drill/i.test(releaseDoc));

/* ---------- 10. Suite invocation (--suites / --release) ---------- */
if (SUITES) {
  SUITES_DEF.forEach(s => {
    console.log('\n--- suite: ' + s.id + ' (' + s.file + ') ---');
    const r = spawnSync(process.execPath, [path.join(ROOT, s.file)],
      {cwd: path.join(ROOT, 'qa'), encoding: 'utf8',
       env: process.env, timeout: 600000,
       maxBuffer: 64 * 1024 * 1024});
    const out = (r.stdout || '') + (r.stderr || '');
    process.stdout.write(out);
    const m = out.match(/(\d+) passed, (\d+) failed/);
    const passed = m ? Number(m[1]) : -1;
    const failed = m ? Number(m[2]) : -1;
    t('suite green at/above floor: ' + s.id + ' (' + passed +
      ' passed, ' + failed + ' failed, floor ' + s.floor + ')',
      r.status === 0 && failed === 0 && passed >= s.floor,
      'exit=' + r.status);
  });
  const javac = spawnSync('javac', ['-version'],
    {encoding: 'utf8'});
  if (javac.status === 0) {
    const tmp = fs.mkdtempSync(
      path.join(require('os').tmpdir(), 'gate-policy-'));
    const compile = spawnSync('javac', ['-d', tmp,
      path.join(ROOT,
        'app/src/main/java/com/spark/crattendance/UpdatePolicy.java'),
      path.join(ROOT, 'qa/native/UpdatePolicyCheck.java')],
      {encoding: 'utf8'});
    if (compile.status !== 0) {
      t('suite green at/above floor: native policy', false,
        compile.stderr || 'javac failed');
    } else {
      const run = spawnSync('java',
        ['-cp', tmp, 'com.spark.crattendance.UpdatePolicyCheck'],
        {encoding: 'utf8'});
      process.stdout.write(run.stdout || '');
      const m = (run.stdout || '').match(
        /UPDATE POLICY (\d+) passed, (\d+) failed/);
      const passed = m ? Number(m[1]) : -1;
      const failed = m ? Number(m[2]) : -1;
      t('suite green at/above floor: native policy (' + passed +
        ' passed, ' + failed + ' failed, floor 54)',
        run.status === 0 && failed === 0 && passed >= 54,
        'exit=' + run.status);
    }
  } else if (RELEASE) {
    t('suite green at/above floor: native policy', false,
      'javac not available; native checks must run before publish');
  } else {
    w('native policy suite not run',
      'javac not available here; CI runs it, --release requires it');
  }
}

console.log('\n=== REGRESSION GATE ' + pass + ' passed, ' + fail +
  ' failed, ' + warn + ' warnings' +
  (RELEASE ? ' (release mode)' : SUITES ? ' (suites mode)' : '') +
  ' ===');
if (warnings.length)
  console.log('WARNINGS:\n- ' + warnings.join('\n- '));
if (failures.length)
  console.log('FAILURES:\n- ' + failures.join('\n- '));
process.exit(fail ? 1 : 0);
