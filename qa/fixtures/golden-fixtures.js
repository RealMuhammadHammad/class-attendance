'use strict';
/* Deterministic SYNTHETIC golden datasets for the regression gate.
   Generated in memory only — never written to the repository, never
   real student/teacher records. Labels are generic placeholders
   (Student 001, Subject 01, Instructor 01) and every PIN/recovery
   value below is a fake placeholder hash, not a credential.

   Each shape mirrors a data/backup form a shipped build could have
   written, so install-over migration is proven against the shapes
   users actually carry forward:
     betaV299State   v2.9.9-beta on-device state (schema v3 compact,
                     edit PIN + one recovery question set)
     schemaV2Backup  pre-update / older backup payload (schema v2,
                     full-roster records + roster, L/V marks)
     legacyV1State   pre-semester state (no semesters array, legacy
                     app-open-lock recovery* fields, subject.slots)
     twoQuestionState complete legacy two-question recovery set
     emptyState      first-run empty state
   Expected counts/totals live in qa/regression-gate.js, computed by
   hand from the construction below — change one, change both. */

const {simpleHash} = require('../synthetic-fixtures');

const FAKE_PIN = {
  pinHash: 'synthetic-pin-hash-not-a-credential',
  pinSalt: 'synthetic-pin-salt',
  pinRecoveryQuestion: 'Synthetic question?',
  pinRecoveryAnswerHash: 'synthetic-answer-hash-not-a-credential',
  pinRecoveryAnswerSalt: 'synthetic-answer-salt',
  pinRecoveryFails: 0, pinRecoveryUntil: 0,
  pinRecoveryPromptDismissed: false
};

function student(n, semesterId, roll, extra) {
  return Object.assign({
    id: 'stu' + n, n, personId: 'person' + n, semesterId,
    roll: '2026-SE-' + roll,
    name: 'Student ' + String(n).padStart(3, '0'),
    status: 'active', joinedDate: '', leftDate: '',
    history: [], medicalLeaves: [], addedSeq: 1
  }, extra || {});
}

/* v2.9.9-beta shape: schema v3 compact lectures (absent lists only).
   4 students, 2 subjects, 5 lectures (4 held + 1 cancelled).
   Subject 01 held lectures: absent [2], [], [2,4] -> student 2 is
   1/3 present, student 4 is 2/3, students 1+3 are 3/3.
   Subject 02: 1 held (absent [1]) + 1 cancelled. */
function betaV299State() {
  return {
    version: 3,
    semesters: [{id: 'sem1', name: 'Semester 1',
      startDate: '2026-08-03', endDate: '', archived: false,
      createdAt: 1}],
    currentSemesterId: 'sem1', selectedSemesterId: 'sem1',
    students: [student(1, 'sem1', 401), student(2, 'sem1', 402),
      student(3, 'sem1', 403), student(4, 'sem1', 404)],
    subjects: [
      {id: 'sub1', semesterId: 'sem1', name: 'Subject 01',
        instructor: 'Instructor 01', archived: false},
      {id: 'sub2', semesterId: 'sem1', name: 'Subject 02',
        instructor: 'Instructor 02', archived: false}],
    lectures: [
      {id: 'lec1', semesterId: 'sem1', subjectId: 'sub1',
        subjectName: 'Subject 01', instructor: 'Instructor 01',
        date: '2026-09-01', time: '09:00', endTime: '10:00',
        status: 'held', absent: [2], marked: true,
        createdAt: 1, createdSeq: 1, finalisedAt: 1, topic: ''},
      {id: 'lec2', semesterId: 'sem1', subjectId: 'sub1',
        subjectName: 'Subject 01', instructor: 'Instructor 01',
        date: '2026-09-02', time: '09:00', endTime: '10:00',
        status: 'held', absent: [], marked: true,
        createdAt: 2, createdSeq: 2, finalisedAt: 2, topic: ''},
      {id: 'lec3', semesterId: 'sem1', subjectId: 'sub1',
        subjectName: 'Subject 01', instructor: 'Instructor 01',
        date: '2026-09-03', time: '09:00', endTime: '10:00',
        status: 'held', absent: [2, 4], marked: true,
        createdAt: 3, createdSeq: 3, finalisedAt: 3, topic: ''},
      {id: 'lec4', semesterId: 'sem1', subjectId: 'sub2',
        subjectName: 'Subject 02', instructor: 'Instructor 02',
        date: '2026-09-01', time: '11:00', endTime: '12:00',
        status: 'held', absent: [1], marked: true,
        createdAt: 4, createdSeq: 4, finalisedAt: 4, topic: ''},
      {id: 'lec5', semesterId: 'sem1', subjectId: 'sub2',
        subjectName: 'Subject 02', instructor: 'Instructor 02',
        date: '2026-09-08', time: '11:00', endTime: '12:00',
        status: 'cancelled', cancelReason: 'Holiday', absent: [],
        marked: true, createdAt: 5, createdSeq: 5, finalisedAt: 5,
        topic: ''}],
    timetable: [
      {id: 'tt1', semesterId: 'sem1', subjectId: 'sub1',
        subjectName: 'Subject 01', day: 1, start: '09:00',
        end: '10:00'},
      {id: 'tt2', semesterId: 'sem1', subjectId: 'sub2',
        subjectName: 'Subject 02', day: 2, start: '11:00',
        end: '12:00'}],
    skipped: [], undoOps: [], changeLog: [],
    teachers: [{name: 'Instructor 01', uses: 3, lastUsedAt: 3},
      {name: 'Instructor 02', uses: 2, lastUsedAt: 5}],
    settings: Object.assign({
      rollPrefix: '2026-SE-', rollDigits: 3, eligibilityPct: 75,
      warningPct: 80, minLectures: 5, haptics: true,
      nextStudentN: 5, seq: 100, lastBackupAt: null,
      lastSubjectId: 'sub1', editPinNoticeSeen: true,
      editPinNoticePending: false, lockFails: 0, lockUntil: null
    }, FAKE_PIN)
  };
}

/* Wrap a state as a .cabackup file object exactly as the app does:
   payload {app, version, schemaVersion, exportedAt, counts,
   checksum, data} inside {magic, format, formatVersion, app,
   exportedAt, counts, checksum, payload}. PIN/recovery are stripped
   from the payload settings, as buildBackupObject does. */
function cabackup(state, schemaVersion) {
  const data = JSON.parse(JSON.stringify(state));
  const keep = ['rollPrefix', 'rollDigits', 'eligibilityPct',
    'warningPct', 'minLectures', 'nextStudentN', 'seq', 'haptics'];
  const settings = {};
  keep.forEach(k => { settings[k] = data.settings[k]; });
  data.settings = settings;
  const counts = {
    semesters: data.semesters.length,
    students: data.students.length,
    subjects: data.subjects.length,
    lectures: data.lectures.length
  };
  const payload = {
    app: 'cr-attendance', version: schemaVersion,
    schemaVersion,
    exportedAt: '2026-12-26T00:00:00.000Z',
    counts, checksum: simpleHash(JSON.stringify(data)), data
  };
  return {
    magic: 'CLASS-ATTENDANCE-BACKUP', format: 'cabackup',
    formatVersion: 1, app: 'cr-attendance',
    exportedAt: payload.exportedAt, counts,
    checksum: simpleHash(JSON.stringify(payload)), payload
  };
}

/* Schema v2 backup payload data: full-roster lectures carrying
   records {studentId: P|A|M|L|V} + roster snapshots. L must become
   present, V absent, M medical. 3 students, 1 subject, 2 lectures:
   lecA: P, A, M  lecB: L, V, P. */
function schemaV2Data() {
  const roster = {};
  [1, 2, 3].forEach(n => {
    roster['stu' + n] = {roll: '2026-SE-' + (400 + n),
      name: 'Student 00' + n};
  });
  return {
    version: 2,
    semesters: [{id: 'sem1', name: 'Semester 1',
      startDate: '2026-08-03', endDate: '', archived: false,
      createdAt: 1}],
    currentSemesterId: 'sem1', selectedSemesterId: 'sem1',
    students: [student(1, 'sem1', 401), student(2, 'sem1', 402),
      student(3, 'sem1', 403)],
    subjects: [{id: 'sub1', semesterId: 'sem1', name: 'Subject 01',
      instructor: 'Instructor 01', archived: false}],
    lectures: [
      {id: 'lecA', semesterId: 'sem1', subjectId: 'sub1',
        subjectName: 'Subject 01', instructor: 'Instructor 01',
        date: '2026-09-01', time: '09:00', status: 'held',
        records: {stu1: 'P', stu2: 'A', stu3: 'M'},
        roster: JSON.parse(JSON.stringify(roster)),
        marked: true, createdSeq: 1},
      {id: 'lecB', semesterId: 'sem1', subjectId: 'sub1',
        subjectName: 'Subject 01', instructor: 'Instructor 01',
        date: '2026-09-02', time: '09:00', status: 'held',
        records: {stu1: 'L', stu2: 'V', stu3: 'P'},
        roster: JSON.parse(JSON.stringify(roster)),
        marked: true, createdSeq: 2}],
    timetable: [], skipped: [], undoOps: [], changeLog: [],
    teachers: [],
    settings: {rollPrefix: '2026-SE-', rollDigits: 3,
      eligibilityPct: 75, warningPct: 80, minLectures: 5,
      nextStudentN: 4, seq: 50, haptics: true}
  };
}

function schemaV2Backup() {
  const data = schemaV2Data();
  const counts = {semesters: 1, students: 3, subjects: 1,
    lectures: 2};
  const payload = {app: 'cr-attendance', version: 2,
    schemaVersion: 2, exportedAt: '2026-12-26T00:00:00.000Z',
    counts, checksum: simpleHash(JSON.stringify(data)), data};
  return {magic: 'CLASS-ATTENDANCE-BACKUP', format: 'cabackup',
    formatVersion: 1, app: 'cr-attendance',
    exportedAt: payload.exportedAt, counts,
    checksum: simpleHash(JSON.stringify(payload)), payload};
}

/* Legacy pre-semester state: no semesters, students without
   personId/status, subject carrying its own slots, and the old
   app-open-lock recovery* fields beside the PIN. Migration must
   create one semester, harvest the slot, keep the PIN as the edit
   PIN, and drop every legacy recovery* field. */
function legacyV1State() {
  return {
    version: 1,
    students: [
      {id: 'stu1', roll: '2026-SE-401', name: 'Student 001'},
      {id: 'stu2', roll: '2026-SE-402', name: 'Student 002',
        archived: true}],
    subjects: [{id: 'sub1', name: 'Subject 01',
      instructor: 'Instructor 01',
      slots: [{day: 3, start: '09:00', end: '10:00'}]}],
    lectures: [{id: 'lec1', subjectId: 'sub1',
      subjectName: 'Subject 01', date: '2026-09-02',
      time: '09:00', absent: [2], marked: true}],
    settings: {
      rollPrefix: '2026-SE-', nextStudentN: 3, seq: 10,
      pinHash: FAKE_PIN.pinHash, pinSalt: FAKE_PIN.pinSalt,
      recoveryQuestion: 'Legacy synthetic question?',
      recoveryHash: 'synthetic-legacy-hash-not-a-credential',
      recoverySalt: 'synthetic-legacy-salt'
    }
  };
}

/* Complete legacy two-question recovery set beside a PIN: kept
   whole until the user chooses one question; a complete new
   one-question set wins and the legacy hashes are deleted. */
function twoQuestionState() {
  const st = betaV299State();
  delete st.settings.pinRecoveryQuestion;
  delete st.settings.pinRecoveryAnswerHash;
  delete st.settings.pinRecoveryAnswerSalt;
  Object.assign(st.settings, {
    pinRecoveryQ1: 'Synthetic question one?',
    pinRecoveryA1Hash: 'synthetic-a1-hash-not-a-credential',
    pinRecoveryA1Salt: 'synthetic-a1-salt',
    pinRecoveryQ2: 'Synthetic question two?',
    pinRecoveryA2Hash: 'synthetic-a2-hash-not-a-credential',
    pinRecoveryA2Salt: 'synthetic-a2-salt'
  });
  return st;
}

function emptyState() {
  return {version: 3, semesters: [], currentSemesterId: null,
    selectedSemesterId: null, students: [], subjects: [],
    lectures: [], timetable: [], skipped: [], undoOps: [],
    changeLog: [], teachers: [],
    settings: {rollPrefix: '2026-SE-', rollDigits: 3,
      eligibilityPct: 75, warningPct: 80, minLectures: 5,
      nextStudentN: 1, seq: 0, haptics: true,
      pinHash: null, pinSalt: null}};
}

module.exports = {FAKE_PIN, betaV299State, cabackup, schemaV2Data,
  schemaV2Backup, legacyV1State, twoQuestionState, emptyState};
