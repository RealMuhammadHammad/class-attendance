'use strict';
/* Deterministic synthetic QA data, generated in memory by tests.
   The repository intentionally contains no backup/data files and no
   student or teacher records. Labels below are generic placeholders
   created only while a test process is running. */

function simpleHash(str) {
  let h1 = 5381, h2 = 2166136261;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = ((h1 << 5) + h1 + c) >>> 0;
    h2 ^= c;
    h2 = Math.imul(h2, 16777619) >>> 0;
  }
  return ('0000000' + h1.toString(16)).slice(-8) +
    ('0000000' + h2.toString(16)).slice(-8);
}

function counts(data) {
  return {
    semesters: data.semesters.length,
    students: data.students.length,
    subjects: data.subjects.length,
    lectures: data.lectures.length
  };
}

function wrap(data) {
  const payload = {
    app: 'cr-attendance',
    version: 3,
    schemaVersion: 3,
    exportedAt: '2026-12-26T00:00:00.000Z',
    counts: counts(data),
    checksum: simpleHash(JSON.stringify(data)),
    data
  };
  return {
    magic: 'CLASS-ATTENDANCE-BACKUP',
    format: 'cabackup',
    formatVersion: 1,
    app: 'cr-attendance',
    exportedAt: payload.exportedAt,
    counts: payload.counts,
    checksum: simpleHash(JSON.stringify(payload)),
    payload
  };
}

function settings(nextStudentN, seq) {
  return {
    rollPrefix: '2026-SE-', rollDigits: 3, eligibilityPct: 75,
    warningPct: 80, minLectures: 5, haptics: true,
    nextStudentN, seq
  };
}

function student(n, semesterId, rollNumber, extra) {
  return Object.assign({
    id: 'stu' + n,
    n,
    personId: 'person' + n,
    semesterId,
    roll: '2026-SE-' + rollNumber,
    name: 'Student ' + String(n).padStart(3, '0'),
    status: 'active',
    joinedDate: '',
    leftDate: '',
    history: [],
    medicalLeaves: [],
    addedSeq: 1
  }, extra || {});
}

function subject(id, semesterId, number, extra) {
  return Object.assign({
    id,
    semesterId,
    name: 'Subject ' + String(number).padStart(2, '0'),
    fullName: '',
    instructor: 'Instructor ' + String(number).padStart(2, '0'),
    archived: false
  }, extra || {});
}

function timetableFixture() {
  const students = Array.from({length: 60}, (_, i) =>
    student(i + 1, 'sem1', 401 + i));
  const subjects = Array.from({length: 9}, (_, i) =>
    subject('sub' + (i + 1), 'sem1', i + 1));
  const timetable = [];
  for (let i = 0; i < 25; i++) {
    const sub = subjects[i % subjects.length];
    const hour = 8 + (i % 6);
    timetable.push({
      id: 'tt' + (i + 1), semesterId: 'sem1', subjectId: sub.id,
      subjectName: sub.name, day: 1 + (i % 4),
      start: String(hour).padStart(2, '0') + ':00',
      end: String(hour + 1).padStart(2, '0') + ':00'
    });
  }
  return wrap({
    version: 3,
    semesters: [{id: 'sem1', name: 'Semester 1', startDate: '2026-08-03',
      endDate: '', archived: false, createdAt: 1}],
    currentSemesterId: 'sem1', selectedSemesterId: 'sem1',
    students, subjects, lectures: [], timetable,
    skipped: [], undoOps: [], changeLog: [],
    teachers: subjects.map(s => s.instructor),
    settings: settings(61, 100)
  });
}

function isoDate(start, offset) {
  const d = new Date(start + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function allVarietiesFixture() {
  const students = [];
  for (let i = 0; i < 40; i++) {
    students.push(student(i + 1, 'sem0', 301 + i));
  }
  const sem1Rolls = [113].concat(
    Array.from({length: 119}, (_, i) => 410 + i));
  sem1Rolls.forEach((roll, i) => {
    const extra = {};
    if (i >= 114 && i < 118) extra.status = ['inactive', 'left', 'dropped', 'section'][i - 114];
    if (i === 118) extra.status = 'repeating';
    if (i >= 118) extra.joinedDate = '2027-01-01';
    if (i === 10) extra.medicalLeaves = [{id: 'med1', from: '2026-12-28', to: '2027-01-01', note: ''}];
    if (i === 11) extra.history = [{field: 'name', old: 'Student 052', new: 'Student 052', date: '2026-10-01'}];
    students.push(student(41 + i, 'sem1', roll, extra));
  });

  const subjects = [
    subject('subA1', 'sem0', 101),
    subject('subA2', 'sem0', 102)
  ].concat(Array.from({length: 11}, (_, i) =>
    subject('sub' + (i + 1), 'sem1', i + 1,
      i === 9 ? {archived: true} : null)));

  const timetable = [];
  subjects.forEach((sub, i) => {
    if (sub.id === 'sub11') return;
    const day = 1 + (i % 5);
    const hour = 8 + (i % 5);
    timetable.push({
      id: 'tt' + (i + 1), semesterId: sub.semesterId, subjectId: sub.id,
      subjectName: sub.name, day,
      start: String(hour).padStart(2, '0') + ':00',
      end: String(hour + 1).padStart(2, '0') + ':00'
    });
  });
  /* One deliberate overlap proves clash detection. */
  timetable.push({id: 'tt-clash', semesterId: 'sem1', subjectId: 'sub2',
    subjectName: 'Subject 02', day: timetable[2].day,
    start: timetable[2].start, end: timetable[2].end});

  const sem1Students = students.filter(s => s.semesterId === 'sem1');
  const archivedStudents = students.filter(s => s.semesterId === 'sem0');

  /* Present-count plan for the two subjects that create warnings.
     Subject 01: 25 below, 7 warning, 40 in 80-90, 46 in 90-100,
     2 with no eligible lectures. Subject 03 adds 20 other below
     students and 13 other warning students, for 45 + 20 overall. */
  const present01 = new Array(120).fill(35);
  const present03 = new Array(120).fill(38);
  for (let i = 3; i < 28; i++) present01[i] = 20;       /* 25 below */
  for (let i = 28; i < 48; i++) present03[i] = 20;      /* 20 below */
  for (let i = 48; i < 55; i++) present01[i] = 29;      /* 7 warning */
  for (let i = 55; i < 66; i++) present03[i] = 31;      /* 11 warning */
  present03[3] = 20; /* one multi-subject warning row */
  present03[1] = 30; /* roll 410: exactly 75% */
  present03[2] = 32; /* roll 411: exactly 80% */
  let band80 = 0;
  for (let i = 0; i < 118 && band80 < 40; i++) {
    if (present01[i] === 35) { present01[i] = 31; band80++; }
  }

  const lectures = [];
  let seq = 1000;
  function addLectures(sub, held, cancelled, presentCounts, startDate) {
    const roster = sub.semesterId === 'sem1' ? sem1Students : archivedStudents;
    for (let j = 0; j < held + cancelled; j++) {
      const isCancelled = j >= held;
      const absent = [];
      if (!isCancelled) {
        roster.forEach((stu, i) => {
          const present = presentCounts ? presentCounts[i] : held;
          if (j >= present) absent.push(stu.n);
        });
      }
      const lecture = {
        id: 'lec' + seq,
        semesterId: sub.semesterId,
        subjectId: sub.id,
        subjectName: sub.name,
        subjectFullName: '',
        instructor: sub.instructor,
        date: isoDate(startDate, j * 3),
        time: '09:00',
        endTime: '10:00',
        absent,
        marked: true,
        createdAt: seq,
        createdSeq: seq,
        finalisedAt: seq,
        topic: sub.semesterId === 'sem1' && j === 0 ? 'Midterm revision' : 'Topic ' + String((seq % 9) + 1)
      };
      if (isCancelled) lecture.status = 'cancelled';
      lectures.push(lecture);
      seq++;
    }
  }

  addLectures(subjects[0], 31, 3, null, '2026-02-02');
  addLectures(subjects[1], 31, 3, null, '2026-02-03');
  const plan = {
    sub1: [37, 4, present01], sub2: [21, 0, null],
    sub3: [40, 5, present03], sub4: [17, 3, null],
    sub5: [39, 2, null], sub6: [39, 2, null],
    sub7: [37, 3, null], sub8: [16, 4, null],
    sub9: [38, 2, null], sub10: [7, 1, null], sub11: [0, 0, null]
  };
  subjects.slice(2).forEach((sub, i) => {
    const p = plan[sub.id];
    addLectures(sub, p[0], p[1], p[2], isoDate('2026-08-03', i));
  });
  /* Calendar regression needs a recorded lecture on 17 Dec 2026. */
  const dec17 = lectures.find(l => l.semesterId === 'sem1' && !l.status);
  dec17.date = '2026-12-17';

  return wrap({
    version: 3,
    semesters: [
      {id: 'sem0', name: 'Archived Semester', startDate: '2026-02-02',
        endDate: '2026-06-30', archived: true, createdAt: 1},
      {id: 'sem1', name: 'Semester 1', startDate: '2026-08-03',
        endDate: '', archived: false, createdAt: 2}
    ],
    currentSemesterId: 'sem1', selectedSemesterId: 'sem1',
    students, subjects, lectures, timetable,
    skipped: [], undoOps: [], changeLog: [],
    teachers: [...new Set(subjects.map(s => s.instructor))],
    settings: settings(161, seq)
  });
}

module.exports = {timetableFixture, allVarietiesFixture, simpleHash};
