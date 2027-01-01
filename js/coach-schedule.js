/**
 * Aqua Spartan Swimming Club - Weekly Coach Schedule (Senin - Minggu)
 * Manages the Monday to Sunday (including Minggu Pagi & Minggu Sore) class-by-class
 * coach roster, 8-student class capacity limit, filtering, Admin editing, Excel export,
 * and multi-view rendering.
 */

const MAX_CLASS_STUDENTS = 8;
const CLASS_FULL_MESSAGE = 'Kelas ini sudah penuh';

const WEEKLY_COACH_DAY_ORDER = [
  { key: 'senin',       dayIndex: 1, dayName: 'Senin',       title: 'Hari Senin',       sessionPeriod: 'all' },
  { key: 'selasa',      dayIndex: 2, dayName: 'Selasa',      title: 'Hari Selasa',      sessionPeriod: 'all' },
  { key: 'rabu',        dayIndex: 3, dayName: 'Rabu',        title: 'Hari Rabu',        sessionPeriod: 'all' },
  { key: 'kamis',       dayIndex: 4, dayName: 'Kamis',       title: 'Hari Kamis',       sessionPeriod: 'all' },
  { key: 'jumat',       dayIndex: 5, dayName: 'Jumat',       title: 'Hari Jumat',       sessionPeriod: 'all' },
  { key: 'sabtu',       dayIndex: 6, dayName: 'Sabtu',       title: 'Hari Sabtu',       sessionPeriod: 'all' },
  { key: 'minggu_pagi', dayIndex: 0, dayName: 'Minggu Pagi', title: 'Hari Minggu Pagi', sessionPeriod: 'pagi' },
  { key: 'minggu_sore', dayIndex: 0, dayName: 'Minggu Sore', title: 'Hari Minggu Sore', sessionPeriod: 'sore' }
];

const DEFAULT_WEEKLY_COACH_SCHEDULE = [
  {
    key: 'senin',
    dayIndex: 1,
    dayName: 'Senin',
    title: 'Hari Senin',
    sessionPeriod: 'all',
    groups: [
      { className: 'Pro 1', coaches: ['Kak Indra'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 2', coaches: ['Kak Raka'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 3', coaches: ['Kak Sambas'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Semi Pro 1', coaches: ['Kak Leo'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Semi Pro 2', coaches: ['Kak Ayub'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Kelas Master', coaches: ['Kak Yaqi'], maxStudents: MAX_CLASS_STUDENTS, students: [] }
    ]
  },
  {
    key: 'selasa',
    dayIndex: 2,
    dayName: 'Selasa',
    title: 'Hari Selasa',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Raudah', 'Kak Valdi', 'Kak Ghoits'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 1', coaches: ['Kak Indra'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 2', coaches: ['Kak Raka'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 3', coaches: ['Kak Sambas'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Kelas Master', coaches: ['Kak Yaqi'], maxStudents: MAX_CLASS_STUDENTS, students: [] }
    ]
  },
  {
    key: 'rabu',
    dayIndex: 3,
    dayName: 'Rabu',
    title: 'Hari Rabu',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Ara'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 1', coaches: ['Kak Indra'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 2', coaches: ['Kak Raka'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 3', coaches: ['Kak Sambas'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Semi Pro 1', coaches: ['Kak Leo'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Semi Pro 2', coaches: ['Kak Ayub'], maxStudents: MAX_CLASS_STUDENTS, students: [] }
    ]
  },
  {
    key: 'kamis',
    dayIndex: 4,
    dayName: 'Kamis',
    title: 'Hari Kamis',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Raudah', 'Kak Valdi', 'Kak Ghoits'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Semi Pro 1', coaches: ['Kak Leo'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Semi Pro 2', coaches: ['Kak Ayub'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 1', coaches: ['Kak Indra'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 2', coaches: ['Kak Raka'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 3', coaches: ['Kak Sambas'], maxStudents: MAX_CLASS_STUDENTS, students: [] }
    ]
  },
  {
    key: 'jumat',
    dayIndex: 5,
    dayName: 'Jumat',
    title: 'Hari Jumat',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Ayub', 'Kak Aqshal', 'Kak Ara'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Semi Pro', coaches: ['Kak Leo', 'Kak Ayub'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 1', coaches: ['Kak Indra'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 2', coaches: ['Kak Raka'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 3', coaches: ['Kak Sambas'], maxStudents: MAX_CLASS_STUDENTS, students: [] }
    ]
  },
  {
    key: 'sabtu',
    dayIndex: 6,
    dayName: 'Sabtu',
    title: 'Hari Sabtu',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Kaffa', 'Kak Aqshal', 'Kak Dimas', 'Kak Ara'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Semi Pro 1', coaches: ['Kak Leo'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Semi Pro 2', coaches: ['Kak Ayub'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 1', coaches: ['Kak Indra'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 2', coaches: ['Kak Raka'], maxStudents: MAX_CLASS_STUDENTS, students: [] },
      { className: 'Pro 3', coaches: ['Kak Sambas'], maxStudents: MAX_CLASS_STUDENTS, students: [] }
    ]
  },
  {
    key: 'minggu_pagi',
    dayIndex: 0,
    dayName: 'Minggu Pagi',
    title: 'Hari Minggu Pagi',
    sessionPeriod: 'pagi',
    groups: [
      { className: 'Dasar', coaches: ['Kak Aqshal', 'Kak Nizam', 'Kak Naya', 'Kak Ara'], maxStudents: MAX_CLASS_STUDENTS, students: [] }
    ]
  },
  {
    key: 'minggu_sore',
    dayIndex: 0,
    dayName: 'Minggu Sore',
    title: 'Hari Minggu Sore',
    sessionPeriod: 'sore',
    groups: [
      { className: 'Dasar', coaches: ['Kak Yaqi', 'Kak Raka', 'Kak Ayub', 'Kak Kaffa', 'Kak Dimas'], maxStudents: MAX_CLASS_STUDENTS, students: [] }
    ]
  }
];

let coachScheduleDayFilter = 'all';
let coachScheduleSelectedCoach = '';
let coachScheduleSearchText = '';
let editingCoachScheduleDayKey = '';
let managingClassDayKey = '';
let managingClassGroupIdx = -1;

function escapeScheduleHtml(val) {
  if (typeof escapeHtml === 'function') return escapeHtml(val);
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toArraySafe(val) {
  if (Array.isArray(val)) return val.filter(item => item !== null && item !== undefined);
  if (val && typeof val === 'object') {
    return Object.keys(val)
      .sort((a, b) => Number(a) - Number(b))
      .map(k => val[k])
      .filter(item => item !== null && item !== undefined);
  }
  return [];
}

function formatScheduleClassLabel(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean) return 'Umum';
  const low = clean.toLowerCase();
  if (low === 'dasar') return 'Dasar';
  if (low === 'semi pro') return 'Semi Pro';
  if (/^semi\s*pro\s*(\d+)$/.test(low)) {
    return low.replace(/^semi\s*pro\s*(\d+)$/, 'Semi Pro $1');
  }
  if (/^pro\s*(\d+)$/.test(low)) {
    return low.replace(/^pro\s*(\d+)$/, 'Pro $1');
  }
  if (low === 'kelas master' || low === 'master') return 'Kelas Master';
  return clean.replace(/\b\w/g, ch => ch.toUpperCase());
}

function formatScheduleCoachName(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  if (typeof formatIndonesianProperName === 'function') {
    return formatIndonesianProperName(clean);
  }
  return clean.replace(/\b\w/g, ch => ch.toUpperCase());
}

function formatScheduleStudentName(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  if (typeof formatIndonesianProperName === 'function') {
    return formatIndonesianProperName(clean);
  }
  return clean.replace(/\b\w/g, ch => ch.toUpperCase());
}

function parseCoachNamesInput(rawInput) {
  if (Array.isArray(rawInput)) {
    return rawInput.map(formatScheduleCoachName).filter(Boolean);
  }
  return String(rawInput || '')
    .split(/[\n,;]+/)
    .map(formatScheduleCoachName)
    .filter(Boolean);
}

function normalizeClassStudentsList(rawStudents) {
  const list = toArraySafe(rawStudents);
  const seen = new Set();
  const normalized = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    let studentId = '';
    let name = '';

    if (typeof item === 'string') {
      const clean = item.trim();
      if (!clean) continue;
      if (/^AS-\d+/i.test(clean) && typeof appState !== 'undefined' && Array.isArray(appState.students)) {
        const matched = appState.students.find(s => String(s && s.id || '').toLowerCase() === clean.toLowerCase());
        if (matched) {
          studentId = matched.id;
          name = formatScheduleStudentName(matched.name);
        } else {
          name = formatScheduleStudentName(clean);
        }
      } else {
        name = formatScheduleStudentName(clean);
      }
    } else if (item && typeof item === 'object') {
      studentId = String(item.studentId || item.id || '').trim();
      name = formatScheduleStudentName(item.name || '');
    }

    if (!studentId && !name) continue;
    const dedupKey = studentId ? `id:${studentId.toLowerCase()}` : `name:${name.toLowerCase()}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    normalized.push({ studentId, name });
    if (normalized.length >= MAX_CLASS_STUDENTS) break;
  }

  return normalized;
}

function resolveEnrolledStudentEntry(entry) {
  const sid = String((entry && entry.studentId) || '').trim();
  const storedName = formatScheduleStudentName((entry && entry.name) || '');
  if (sid && typeof appState !== 'undefined' && Array.isArray(appState.students)) {
    const stu = appState.students.find(s => s && s.id === sid);
    if (stu) {
      return {
        studentId: stu.id,
        name: formatScheduleStudentName(stu.name),
        status: stu.status || 'Aktif',
        found: true
      };
    }
  }
  return {
    studentId: sid,
    name: storedName || sid || 'Murid',
    status: 'Aktif',
    found: false
  };
}

function getClassStudentCapacity(group) {
  const students = normalizeClassStudentsList(group && group.students);
  const maxStudents = MAX_CLASS_STUDENTS;
  const count = students.length;
  const isFull = count >= maxStudents;
  const remaining = Math.max(0, maxStudents - count);
  return {
    students,
    count,
    maxStudents,
    isFull,
    remaining,
    statusText: isFull ? CLASS_FULL_MESSAGE : `Tersedia ${remaining} slot`
  };
}

function getDefaultWeeklyCoachSchedule() {
  return JSON.parse(JSON.stringify(DEFAULT_WEEKLY_COACH_SCHEDULE));
}

function normalizeWeeklyCoachSchedule(raw) {
  const defaults = getDefaultWeeklyCoachSchedule();
  const rawList = toArraySafe(raw);
  if (rawList.length === 0) return defaults;

  const byKey = new Map();
  rawList.forEach(item => {
    if (!item || typeof item !== 'object') return;
    const key = String(item.key || '').trim().toLowerCase();
    if (key) byKey.set(key, item);
  });

  return defaults.map(defDay => {
    const found = byKey.get(defDay.key);
    if (!found) return defDay;

    const rawGroups = toArraySafe(found.groups);
    const normalizedGroups = rawGroups
      .map(g => {
        if (!g || typeof g !== 'object') return null;
        const className = formatScheduleClassLabel(g.className);
        const coaches = parseCoachNamesInput(toArraySafe(g.coaches));
        const students = normalizeClassStudentsList(g.students);
        if (!className && coaches.length === 0 && students.length === 0) return null;
        return {
          className,
          coaches,
          maxStudents: MAX_CLASS_STUDENTS,
          students
        };
      })
      .filter(Boolean);

    return {
      key: defDay.key,
      dayIndex: defDay.dayIndex,
      dayName: defDay.dayName,
      title: String(found.title || defDay.title).trim() || defDay.title,
      sessionPeriod: defDay.sessionPeriod,
      groups: normalizedGroups
    };
  });
}

function getWeeklyCoachSchedule() {
  const settings = (typeof appState !== 'undefined' && appState && appState.settings) ? appState.settings : null;
  if (!settings) return getDefaultWeeklyCoachSchedule();
  const normalized = normalizeWeeklyCoachSchedule(settings.weeklyCoachSchedule);
  if (!Array.isArray(settings.weeklyCoachSchedule) || settings.weeklyCoachSchedule.length === 0) {
    settings.weeklyCoachSchedule = normalized;
  }
  return normalized;
}

function parseLocalDateYmd(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  if (!m) return new Date();
  return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
}

function getTodayScheduleKeys(nowDate = new Date()) {
  const d = nowDate instanceof Date ? nowDate : new Date();
  const dayIdx = d.getDay();
  if (dayIdx === 0) {
    return d.getHours() < 13
      ? { primary: 'minggu_pagi', all: ['minggu_pagi', 'minggu_sore'] }
      : { primary: 'minggu_sore', all: ['minggu_pagi', 'minggu_sore'] };
  }
  const match = WEEKLY_COACH_DAY_ORDER.find(item => item.dayIndex === dayIdx);
  return {
    primary: match ? match.key : 'senin',
    all: match ? [match.key] : []
  };
}

function getScheduleEntriesForDateAndSession(dateStr, sessionLabel = '') {
  const schedule = getWeeklyCoachSchedule();
  const dt = dateStr ? parseLocalDateYmd(dateStr) : new Date();
  const dayIdx = dt.getDay();
  const lowSess = String(sessionLabel || '').toLowerCase();

  if (dayIdx === 0) {
    if (lowSess.includes('pagi')) {
      return schedule.filter(d => d.key === 'minggu_pagi');
    }
    if (lowSess.includes('sore')) {
      return schedule.filter(d => d.key === 'minggu_sore');
    }
    return schedule.filter(d => d.dayIndex === 0);
  }
  return schedule.filter(d => d.dayIndex === dayIdx);
}

function getScheduleClassBadgeVariant(className) {
  const low = String(className || '').toLowerCase();
  if (low.includes('master')) return 'cs-class-master';
  if (low.includes('semi')) return 'cs-class-semipro';
  if (low.includes('pro')) return 'cs-class-pro';
  if (low.includes('dasar')) return 'cs-class-dasar';
  return 'cs-class-other';
}

function getUniqueScheduledCoachesSummary(schedule) {
  const counts = new Map();
  (schedule || []).forEach(day => {
    const seenOnDay = new Set();
    (day.groups || []).forEach(g => {
      (g.coaches || []).forEach(c => {
        const key = String(c || '').trim();
        if (!key) return;
        if (!seenOnDay.has(key)) {
          seenOnDay.add(key);
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      });
    });
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id'))
    .map(([name, dayCount]) => ({ name, dayCount }));
}

function dayMatchesScheduleFilter(day, searchText, selectedCoach) {
  const q = String(searchText || '').trim().toLowerCase();
  const coachSel = String(selectedCoach || '').trim().toLowerCase();
  if (!q && !coachSel) return true;

  if (q && (day.title.toLowerCase().includes(q) || day.dayName.toLowerCase().includes(q))) {
    if (!coachSel) return true;
  }

  return (day.groups || []).some(g => {
    const classMatch = q ? g.className.toLowerCase().includes(q) : false;
    const coaches = g.coaches || [];
    const students = normalizeClassStudentsList(g.students).map(resolveEnrolledStudentEntry);
    const coachTextMatch = q ? coaches.some(c => c.toLowerCase().includes(q)) : true;
    const studentTextMatch = q ? students.some(st => st.name.toLowerCase().includes(q) || st.studentId.toLowerCase().includes(q)) : false;
    const coachChipMatch = coachSel ? coaches.some(c => c.toLowerCase() === coachSel) : true;
    if (coachSel && !coachChipMatch) return false;
    if (q) return classMatch || coachTextMatch || studentTextMatch || day.title.toLowerCase().includes(q);
    return true;
  });
}

function isStudentEnrolledInGroup(group, studentId, studentName = '') {
  const list = normalizeClassStudentsList(group && group.students);
  const cleanId = String(studentId || '').trim().toLowerCase();
  const cleanName = formatScheduleStudentName(studentName).toLowerCase();
  return list.some(item => {
    if (cleanId && item.studentId && item.studentId.toLowerCase() === cleanId) return true;
    if (cleanName && item.name && item.name.toLowerCase() === cleanName) return true;
    return false;
  });
}

function getStudentEnrolledSlotsSummary(studentId, studentName = '') {
  const schedule = getWeeklyCoachSchedule();
  const matches = [];
  schedule.forEach(day => {
    (day.groups || []).forEach((g, idx) => {
      if (isStudentEnrolledInGroup(g, studentId, studentName)) {
        matches.push({
          dayKey: day.key,
          dayName: day.dayName,
          dayTitle: day.title,
          groupIdx: idx,
          className: g.className
        });
      }
    });
  });
  return matches;
}

function buildScheduleDayCardHtml(day, options = {}) {
  const esc = escapeScheduleHtml;
  const todayInfo = options.todayInfo || getTodayScheduleKeys();
  const isTodayPrimary = todayInfo.primary === day.key;
  const isTodayAny = todayInfo.all.includes(day.key);
  const canEdit = Boolean(options.canEdit);
  const compact = Boolean(options.compact);
  const searchLower = String(options.searchText || '').trim().toLowerCase();
  const coachSelLower = String(options.selectedCoach || '').trim().toLowerCase();

  const totalCoachesSet = new Set();
  let totalEnrolledSlots = 0;
  (day.groups || []).forEach(g => {
    (g.coaches || []).forEach(c => totalCoachesSet.add(c));
    totalEnrolledSlots += getClassStudentCapacity(g).count;
  });

  const todayBadge = isTodayPrimary
    ? `<span class="cs-today-pill">HARI INI</span>`
    : (isTodayAny ? `<span class="cs-today-pill cs-today-pill-soft">HARI INI</span>` : '');

  const editBtn = canEdit
    ? `<button type="button" class="btn btn-sm btn-outline cs-edit-btn admin-only" data-day-key="${esc(day.key)}" onclick="openEditCoachScheduleModal(this.getAttribute('data-day-key'))" title="Edit Jadwal ${esc(day.title)}">✏️ Edit</button>`
    : '';

  const groupsHtml = (day.groups && day.groups.length > 0)
    ? day.groups.map((g, gIdx) => {
        const badgeVariant = getScheduleClassBadgeVariant(g.className);
        const coaches = g.coaches || [];
        const cap = getClassStudentCapacity(g);
        const coachesHtml = coaches.length > 0
          ? coaches.map(c => {
              const cLow = c.toLowerCase();
              const isMatch = (coachSelLower && cLow === coachSelLower) || (searchLower && cLow.includes(searchLower));
              return `<span class="cs-coach-pill ${isMatch ? 'is-highlighted' : ''}">${esc(c)}</span>`;
            }).join('')
          : `<span class="cs-coach-empty">Belum ada pelatih</span>`;

        const capBadgeClass = cap.isFull
          ? 'cs-cap-full'
          : (cap.count >= MAX_CLASS_STUDENTS - 1 ? 'cs-cap-warn' : 'cs-cap-open');
        const capLabel = `${cap.count}/${cap.maxStudents} Murid`;

        const enrolledList = cap.students.map(resolveEnrolledStudentEntry);
        const studentChipsHtml = enrolledList.length > 0
          ? enrolledList.map((st, sIdx) => {
              const stMatch = searchLower && (st.name.toLowerCase().includes(searchLower) || st.studentId.toLowerCase().includes(searchLower));
              const label = st.studentId ? `${st.studentId} • ${st.name}` : st.name;
              return `<span class="cs-student-chip ${stMatch ? 'is-highlighted' : ''}">${sIdx + 1}. ${esc(label)}</span>`;
            }).join('')
          : `<span class="cs-student-empty">Belum ada murid (0/${cap.maxStudents})</span>`;

        const fullNoticeHtml = cap.isFull
          ? `<div class="cs-class-full-alert" role="status">🚫 ${esc(CLASS_FULL_MESSAGE)} (${cap.count}/${cap.maxStudents})</div>`
          : '';

        const manageStudentsBtn = canEdit
          ? `<button type="button" class="btn btn-sm ${cap.isFull ? 'btn-outline' : 'btn-accent'} cs-manage-students-btn admin-only" data-day-key="${esc(day.key)}" data-group-idx="${gIdx}" onclick="openClassStudentsModal(this.getAttribute('data-day-key'), Number(this.getAttribute('data-group-idx')))" title="${cap.isFull ? esc(CLASS_FULL_MESSAGE + ' — lihat/keluarkan murid') : 'Tambah / kelola murid di kelas ini'}">${cap.isFull ? `👥 Penuh (${cap.count}/${cap.maxStudents})` : `👥 + Murid (${cap.count}/${cap.maxStudents})`}</button>`
          : '';

        const rowClassMatch = searchLower && g.className.toLowerCase().includes(searchLower);
        return `
          <div class="cs-group-row cs-group-row-block ${rowClassMatch ? 'is-highlighted' : ''} ${cap.isFull ? 'is-class-full' : ''}">
            <div class="cs-group-top">
              <div class="cs-group-class">
                <span class="cs-class-badge ${badgeVariant}">${esc(g.className)}</span>
                <span class="cs-cap-badge ${capBadgeClass}">${esc(capLabel)}</span>
              </div>
              <div class="cs-group-coaches">
                ${coachesHtml}
              </div>
            </div>
            <div class="cs-group-students-bar">
              <div class="cs-student-chips-list">
                ${studentChipsHtml}
              </div>
              ${manageStudentsBtn}
            </div>
            ${fullNoticeHtml}
          </div>
        `;
      }).join('')
    : `<div class="cs-empty-day">Belum ada kelas/pelatih terjadwal untuk hari ini.</div>`;

  return `
    <article class="cs-day-card ${isTodayPrimary ? 'is-today' : (isTodayAny ? 'is-today-secondary' : '')} ${compact ? 'is-compact' : ''}" data-day-key="${esc(day.key)}">
      <header class="cs-day-header">
        <div class="cs-day-title-wrap">
          <h3 class="cs-day-title">${esc(day.title)}</h3>
          <div class="cs-day-meta">
            ${todayBadge}
            <span class="cs-count-meta">${day.groups.length} Kelas • ${totalCoachesSet.size} Pelatih • ${totalEnrolledSlots}/${day.groups.length * MAX_CLASS_STUDENTS} Murid</span>
          </div>
        </div>
        ${editBtn}
      </header>
      <div class="cs-day-body">
        ${groupsHtml}
      </div>
    </article>
  `;
}

// =========================================================================
// PAGE RENDERERS (TAB JADWAL PELATIH, ABSENSI, MONITOR PELATIH, DASHBOARD)
// =========================================================================
function renderCoachSchedulePage() {
  if (typeof document === 'undefined' || !document) return;
  const grid = document.getElementById('coach-schedule-grid');
  if (!grid) return;

  const schedule = getWeeklyCoachSchedule();
  const todayInfo = getTodayScheduleKeys();
  const canEdit = typeof isAdminRole === 'function' ? isAdminRole() : false;
  const esc = escapeScheduleHtml;

  // Render Today's Banner on Jadwal Pelatih tab
  const todayBannerEl = document.getElementById('coach-schedule-today-banner');
  if (todayBannerEl) {
    const todayDays = schedule.filter(d => todayInfo.all.includes(d.key));
    const todayLines = todayDays.map(d => {
      const grpText = (d.groups || [])
        .map(g => {
          const cap = getClassStudentCapacity(g);
          const capText = cap.isFull ? `${cap.count}/${cap.maxStudents} • ${CLASS_FULL_MESSAGE}` : `${cap.count}/${cap.maxStudents}`;
          return `<strong>${esc(g.className)}</strong> (${esc(capText)}): ${esc((g.coaches || []).join(', ') || '-')}`;
        })
        .join(' &nbsp;|&nbsp; ');
      return `<div><span class="cs-today-pill" style="margin-right:6px;">${esc(d.title)}</span> ${grpText || 'Belum ada jadwal'}</div>`;
    }).join('');
    todayBannerEl.innerHTML = todayLines || 'Belum ada jadwal untuk hari ini.';
  }

  // Day filter pills
  const dayFilterBar = document.getElementById('coach-schedule-day-filters');
  if (dayFilterBar) {
    const pills = [
      { key: 'all', label: 'Semua (Senin–Minggu)' },
      { key: 'today', label: '⭐ Hari Ini' },
      ...schedule.map(d => ({ key: d.key, label: d.dayName }))
    ];
    dayFilterBar.innerHTML = pills.map(p => {
      const active = coachScheduleDayFilter === p.key ? 'active' : '';
      return `<button type="button" class="cs-filter-chip ${active}" data-day-filter="${esc(p.key)}" onclick="setCoachScheduleDayFilter(this.getAttribute('data-day-filter'))">${esc(p.label)}</button>`;
    }).join('');
  }

  // Coach quick-filter pills
  const coachChipsEl = document.getElementById('coach-schedule-coach-chips');
  if (coachChipsEl) {
    const coachStats = getUniqueScheduledCoachesSummary(schedule);
    const allBtn = `<button type="button" class="cs-coach-chip ${coachScheduleSelectedCoach === '' ? 'active' : ''}" onclick="setCoachScheduleSelectedCoach('')">Semua Pelatih (${coachStats.length})</button>`;
    const coachBtns = coachStats.map(c => {
      const isActive = coachScheduleSelectedCoach.toLowerCase() === c.name.toLowerCase();
      return `<button type="button" class="cs-coach-chip ${isActive ? 'active' : ''}" data-coach-name="${esc(c.name)}" onclick="setCoachScheduleSelectedCoach(this.getAttribute('data-coach-name'))">${esc(c.name)} <span class="cs-chip-count">${c.dayCount}</span></button>`;
    }).join('');
    coachChipsEl.innerHTML = allBtn + coachBtns;
  }

  // Filter days
  const filteredDays = schedule.filter(day => {
    if (coachScheduleDayFilter === 'today') {
      if (!todayInfo.all.includes(day.key)) return false;
    } else if (coachScheduleDayFilter !== 'all' && day.key !== coachScheduleDayFilter) {
      return false;
    }
    return dayMatchesScheduleFilter(day, coachScheduleSearchText, coachScheduleSelectedCoach);
  });

  if (filteredDays.length === 0) {
    grid.innerHTML = `
      <div class="cs-empty-state">
        <div style="font-size:2rem;margin-bottom:6px;">🗓️</div>
        <div style="font-weight:700;color:var(--navy-950);">Tidak ada jadwal yang cocok dengan filter pencarian.</div>
        <button type="button" class="btn btn-sm btn-outline" style="margin-top:10px;" onclick="resetCoachScheduleFilters()">🔄 Tampilkan Semua Hari</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filteredDays.map(day => buildScheduleDayCardHtml(day, {
    todayInfo,
    canEdit,
    searchText: coachScheduleSearchText,
    selectedCoach: coachScheduleSelectedCoach
  })).join('');
}

function setCoachScheduleDayFilter(dayKey) {
  coachScheduleDayFilter = dayKey || 'all';
  renderCoachSchedulePage();
}

function setCoachScheduleSelectedCoach(coachName) {
  const clean = String(coachName || '').trim();
  if (clean && coachScheduleSelectedCoach.toLowerCase() === clean.toLowerCase()) {
    coachScheduleSelectedCoach = '';
  } else {
    coachScheduleSelectedCoach = clean;
  }
  renderCoachSchedulePage();
}

function onCoachScheduleSearchInput(val) {
  coachScheduleSearchText = String(val || '');
  renderCoachSchedulePage();
}

function resetCoachScheduleFilters() {
  coachScheduleDayFilter = 'all';
  coachScheduleSelectedCoach = '';
  coachScheduleSearchText = '';
  const searchEl = (typeof document !== 'undefined' && document) ? document.getElementById('coach-schedule-search') : null;
  if (searchEl) searchEl.value = '';
  renderCoachSchedulePage();
}

function renderAttendanceCoachBanner() {
  if (typeof document === 'undefined' || !document) return;
  const banner = document.getElementById('attendance-selected-day-coaches');
  if (!banner) return;

  const dateVal = document.getElementById('att-date-input')?.value ||
    (typeof currentAttendanceDate !== 'undefined' ? currentAttendanceDate : '');
  const sessionVal = document.getElementById('att-session-select')?.value ||
    (typeof currentAttendanceSession !== 'undefined' ? currentAttendanceSession : '');

  const entries = getScheduleEntriesForDateAndSession(dateVal, sessionVal);
  const esc = escapeScheduleHtml;
  const dateLabel = (typeof formatDateIndo === 'function' && dateVal) ? formatDateIndo(dateVal) : (dateVal || 'Hari Ini');

  if (entries.length === 0) {
    banner.innerHTML = `<span style="color:var(--slate-500);">Belum ada jadwal pelatih untuk tanggal ${esc(dateLabel)}.</span>`;
    return;
  }

  banner.innerHTML = entries.map(day => {
    const groupsBadges = (day.groups || []).map(g => {
      const variant = getScheduleClassBadgeVariant(g.className);
      const coachesText = (g.coaches || []).join(', ') || '-';
      const cap = getClassStudentCapacity(g);
      const capChip = cap.isFull
        ? `<span class="cs-cap-badge cs-cap-full">${cap.count}/${cap.maxStudents} • ${esc(CLASS_FULL_MESSAGE)}</span>`
        : `<span class="cs-cap-badge cs-cap-open">${cap.count}/${cap.maxStudents}</span>`;
      return `
        <span class="cs-inline-item">
          <span class="cs-class-badge ${variant}">${esc(g.className)}</span>
          <strong>${esc(coachesText)}</strong>
          ${capChip}
        </span>
      `;
    }).join('');

    return `
      <div class="cs-att-banner-row">
        <div class="cs-att-banner-head">
          <span class="cs-today-pill">${esc(day.title)}</span>
          <span style="font-size:0.78rem;color:var(--slate-600);font-weight:600;">(${esc(dateLabel)}${sessionVal ? ` • ${esc(sessionVal)}` : ''})</span>
        </div>
        <div class="cs-att-banner-items">
          ${groupsBadges || '<span style="color:var(--slate-500);">Belum ada kelas terjadwal</span>'}
        </div>
      </div>
    `;
  }).join('');
}

function renderAttendanceWeeklySchedule() {
  if (typeof document === 'undefined' || !document) return;
  const grid = document.getElementById('attendance-weekly-schedule-grid');
  if (!grid) return;
  const schedule = getWeeklyCoachSchedule();
  const todayInfo = getTodayScheduleKeys();
  const canEdit = typeof isAdminRole === 'function' ? isAdminRole() : false;

  grid.innerHTML = schedule.map(day => buildScheduleDayCardHtml(day, {
    todayInfo,
    canEdit,
    compact: true
  })).join('');
}

function renderMonitorWeeklySchedule() {
  if (typeof document === 'undefined' || !document) return;
  const grid = document.getElementById('monitor-weekly-schedule-grid');
  if (!grid) return;
  const schedule = getWeeklyCoachSchedule();
  const todayInfo = getTodayScheduleKeys();
  const canEdit = typeof isAdminRole === 'function' ? isAdminRole() : false;

  grid.innerHTML = schedule.map(day => buildScheduleDayCardHtml(day, {
    todayInfo,
    canEdit,
    compact: true
  })).join('');
}

function renderDashboardCoachScheduleSummary() {
  if (typeof document === 'undefined' || !document) return;
  const titleEl = document.getElementById('dash-coach-schedule-today-title');
  const namesEl = document.getElementById('dash-coach-schedule-today-names');
  if (!titleEl && !namesEl) return;

  const schedule = getWeeklyCoachSchedule();
  const todayInfo = getTodayScheduleKeys();
  const todayDays = schedule.filter(d => todayInfo.all.includes(d.key));
  const esc = escapeScheduleHtml;

  if (titleEl) {
    const dayTitles = todayDays.map(d => d.dayName).join(' / ') || 'Hari Ini';
    titleEl.textContent = dayTitles;
  }
  if (namesEl) {
    if (todayDays.length === 0) {
      namesEl.textContent = 'Belum ada jadwal pelatih hari ini';
      return;
    }
    namesEl.innerHTML = todayDays.map(d => {
      const prefix = todayDays.length > 1 ? `<strong>${esc(d.dayName)}:</strong> ` : '';
      const line = (d.groups || [])
        .map(g => {
          const cap = getClassStudentCapacity(g);
          const capNote = cap.isFull ? ` [${cap.count}/${cap.maxStudents} - ${CLASS_FULL_MESSAGE}]` : ` [${cap.count}/${cap.maxStudents}]`;
          return `${esc(g.className)}${esc(capNote)} (${esc((g.coaches || []).join(', ') || '-')})`;
        })
        .join(' • ');
      return `<div>${prefix}${line || 'Belum ada kelas terjadwal'}</div>`;
    }).join('');
  }
}

function renderAllCoachScheduleViews() {
  renderCoachSchedulePage();
  renderAttendanceCoachBanner();
  renderAttendanceWeeklySchedule();
  renderMonitorWeeklySchedule();
  renderDashboardCoachScheduleSummary();
  if (typeof document !== 'undefined' && document && managingClassDayKey && managingClassGroupIdx >= 0) {
    const modal = document.getElementById('coach-class-students-modal');
    if (modal && modal.classList && modal.classList.contains('open')) {
      renderClassStudentsModalContent();
    }
  }
}

// =========================================================================
// CLASS STUDENT CAPACITY (MAX 8 PER CLASS) & ROSTER MANAGER
// =========================================================================
function findScheduleGroup(dayKey, groupIdx) {
  const schedule = getWeeklyCoachSchedule();
  const dayIdx = schedule.findIndex(d => d.key === dayKey);
  if (dayIdx === -1) return null;
  const day = schedule[dayIdx];
  const gIdx = Number(groupIdx);
  if (!Number.isInteger(gIdx) || gIdx < 0 || !day.groups || gIdx >= day.groups.length) return null;
  return { schedule, dayIdx, day, groupIdx: gIdx, group: day.groups[gIdx] };
}

function openClassStudentsModal(dayKey, groupIdx) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const found = findScheduleGroup(dayKey, groupIdx);
  if (!found) return false;

  managingClassDayKey = dayKey;
  managingClassGroupIdx = found.groupIdx;
  renderClassStudentsModalContent();

  if (typeof openModal === 'function') openModal('coach-class-students-modal');
  return true;
}

function renderClassStudentsModalContent() {
  if (typeof document === 'undefined' || !document) return;
  const found = findScheduleGroup(managingClassDayKey, managingClassGroupIdx);
  if (!found) return;

  const { day, group } = found;
  const cap = getClassStudentCapacity(group);
  const esc = escapeScheduleHtml;

  const titleEl = document.getElementById('ccs-modal-title');
  const subtitleEl = document.getElementById('ccs-modal-subtitle');
  const countBadgeEl = document.getElementById('ccs-count-badge');
  const barEl = document.getElementById('ccs-capacity-bar');
  const fullAlertEl = document.getElementById('ccs-full-alert');
  const pickerEl = document.getElementById('ccs-student-select');
  const addSelectedBtn = document.getElementById('ccs-add-selected-btn');
  const manualInputEl = document.getElementById('ccs-manual-student-name');
  const addManualBtn = document.getElementById('ccs-add-manual-btn');
  const listEl = document.getElementById('ccs-enrolled-list');

  if (titleEl) {
    titleEl.textContent = `👥 Murid Kelas ${group.className} — ${day.title}`;
  }
  if (subtitleEl) {
    const coachText = (group.coaches || []).join(', ') || '-';
    subtitleEl.textContent = `Pelatih: ${coachText} • Batas Maksimal: ${cap.maxStudents} Murid`;
  }
  if (countBadgeEl) {
    countBadgeEl.textContent = cap.isFull
      ? `${cap.count}/${cap.maxStudents} Murid (${CLASS_FULL_MESSAGE})`
      : `${cap.count}/${cap.maxStudents} Murid (Sisa ${cap.remaining} slot)`;
    countBadgeEl.className = `badge ${cap.isFull ? 'badge-unpaid' : 'badge-paid'}`;
  }
  if (barEl) {
    const pct = Math.min(100, Math.round((cap.count / cap.maxStudents) * 100));
    barEl.style.width = `${pct}%`;
    barEl.style.background = cap.isFull
      ? 'linear-gradient(90deg, #dc2626, #ef4444)'
      : 'linear-gradient(90deg, #0284c7, #10b981)';
  }
  if (fullAlertEl) {
    fullAlertEl.style.display = cap.isFull ? 'block' : 'none';
    fullAlertEl.textContent = `🚫 ${CLASS_FULL_MESSAGE} (${cap.count}/${cap.maxStudents} murid). Tidak dapat menambahkan murid lagi kecuali ada murid yang dikeluarkan terlebih dahulu.`;
  }

  if (pickerEl) {
    const allStudents = (typeof appState !== 'undefined' && Array.isArray(appState.students))
      ? appState.students.filter(s => s && s.status !== 'Nonaktif')
      : [];
    const availableStudents = allStudents.filter(s => !isStudentEnrolledInGroup(group, s.id, s.name));
    if (cap.isFull) {
      pickerEl.innerHTML = `<option value="">-- ${esc(CLASS_FULL_MESSAGE)} (${cap.count}/${cap.maxStudents}) --</option>`;
    } else if (availableStudents.length === 0) {
      pickerEl.innerHTML = `<option value="">-- Semua murid terdaftar sudah masuk / belum ada data murid --</option>`;
    } else {
      pickerEl.innerHTML = `<option value="">-- Pilih Murid dari Data Murid --</option>` + availableStudents.map(s => {
        const disp = formatScheduleStudentName(s.name);
        return `<option value="${esc(s.id)}">${esc(s.id)} - ${esc(disp)} (${esc(s.pkg || '-')})</option>`;
      }).join('');
    }
    pickerEl.disabled = cap.isFull;
  }

  if (addSelectedBtn) {
    addSelectedBtn.disabled = cap.isFull;
    addSelectedBtn.textContent = cap.isFull ? `🚫 ${CLASS_FULL_MESSAGE}` : '➕ Masukkan Murid';
  }
  if (manualInputEl) {
    manualInputEl.disabled = cap.isFull;
    if (cap.isFull) manualInputEl.value = '';
    manualInputEl.placeholder = cap.isFull
      ? `${CLASS_FULL_MESSAGE} (maks. ${cap.maxStudents} murid)`
      : 'Atau ketik nama murid langsung...';
  }
  if (addManualBtn) {
    addManualBtn.disabled = cap.isFull;
    addManualBtn.textContent = cap.isFull ? '🚫 Penuh' : '➕ Tambah';
  }

  if (listEl) {
    const enrolled = cap.students.map(resolveEnrolledStudentEntry);
    if (enrolled.length === 0) {
      listEl.innerHTML = `<div class="cs-empty-day" style="padding:14px;text-align:center;background:var(--slate-50);border-radius:8px;border:1px dashed var(--slate-300);">Belum ada murid di kelas ini (0/${cap.maxStudents}).</div>`;
    } else {
      listEl.innerHTML = enrolled.map((st, idx) => {
        const idTag = st.studentId ? `<span class="badge badge-package" style="font-size:0.7rem;">${esc(st.studentId)}</span>` : `<span class="badge badge-leave" style="font-size:0.7rem;">Manual</span>`;
        return `
          <div class="cs-enrolled-row">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="color:var(--navy-900);min-width:22px;">${idx + 1}.</strong>
              ${idTag}
              <strong style="color:var(--navy-950);">${esc(st.name)}</strong>
            </div>
            <button type="button" class="btn btn-sm btn-danger-outline" data-stu-idx="${idx}" onclick="removeStudentFromScheduleClass(${idx})" title="Keluarkan murid dari kelas ini">
              ✕ Keluarkan
            </button>
          </div>
        `;
      }).join('');
    }
  }
}

function addStudentToScheduleClass(dayKey, groupIdx, studentId = '', manualName = '') {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return { ok: false, reason: 'forbidden' };
  const found = findScheduleGroup(dayKey, groupIdx);
  if (!found) return { ok: false, reason: 'not_found' };

  const { schedule, group, day } = found;
  const cap = getClassStudentCapacity(group);
  if (cap.isFull) {
    if (typeof showToast === 'function') {
      showToast(`${CLASS_FULL_MESSAGE} (${day.title} - ${group.className}: ${cap.count}/${cap.maxStudents} murid).`, 'error');
    }
    return { ok: false, reason: 'full' };
  }

  let entrySid = String(studentId || '').trim();
  let entryName = formatScheduleStudentName(manualName);

  if (entrySid && typeof appState !== 'undefined' && Array.isArray(appState.students)) {
    const stu = appState.students.find(s => s && s.id === entrySid);
    if (stu) {
      entrySid = stu.id;
      entryName = formatScheduleStudentName(stu.name);
    }
  }

  if (!entrySid && !entryName) {
    if (typeof showToast === 'function') {
      showToast('Pilih murid atau ketik nama murid terlebih dahulu!', 'error');
    }
    return { ok: false, reason: 'empty' };
  }

  if (isStudentEnrolledInGroup(group, entrySid, entryName)) {
    if (typeof showToast === 'function') {
      showToast(`${entryName || entrySid} sudah terdaftar di kelas ${group.className} (${day.title}).`, 'info');
    }
    return { ok: false, reason: 'duplicate' };
  }

  const nextStudents = [...cap.students, { studentId: entrySid, name: entryName }];
  group.maxStudents = MAX_CLASS_STUDENTS;
  group.students = nextStudents;

  if (!appState.settings || typeof appState.settings !== 'object') {
    appState.settings = {};
  }
  appState.settings.weeklyCoachSchedule = schedule;

  if (typeof saveState === 'function') saveState();
  renderAllCoachScheduleViews();
  if (typeof renderStudents === 'function') renderStudents();

  if (nextStudents.length >= MAX_CLASS_STUDENTS && typeof showToast === 'function') {
    showToast(`${entryName} ditambahkan (${nextStudents.length}/${MAX_CLASS_STUDENTS}). ${CLASS_FULL_MESSAGE}!`, 'info');
  } else if (typeof showToast === 'function') {
    showToast(`${entryName} masuk ke ${day.title} - ${group.className} (${nextStudents.length}/${MAX_CLASS_STUDENTS}).`, 'success');
  }
  return { ok: true, count: nextStudents.length, isFull: nextStudents.length >= MAX_CLASS_STUDENTS };
}

function handleAddSelectedStudentToClass() {
  const sel = document.getElementById('ccs-student-select');
  const sid = sel ? sel.value : '';
  const res = addStudentToScheduleClass(managingClassDayKey, managingClassGroupIdx, sid, '');
  if (res.ok && sel) sel.value = '';
  renderClassStudentsModalContent();
}

function handleAddManualStudentToClass(event) {
  if (event) event.preventDefault();
  const input = document.getElementById('ccs-manual-student-name');
  const name = input ? input.value : '';
  const res = addStudentToScheduleClass(managingClassDayKey, managingClassGroupIdx, '', name);
  if (res.ok && input) input.value = '';
  renderClassStudentsModalContent();
}

function removeStudentFromScheduleClass(studentIdx) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const found = findScheduleGroup(managingClassDayKey, managingClassGroupIdx);
  if (!found) return false;

  const { schedule, group, day } = found;
  const cap = getClassStudentCapacity(group);
  const idx = Number(studentIdx);
  if (!Number.isInteger(idx) || idx < 0 || idx >= cap.students.length) return false;

  const removed = resolveEnrolledStudentEntry(cap.students[idx]);
  const nextStudents = cap.students.filter((_, i) => i !== idx);
  group.students = nextStudents;
  group.maxStudents = MAX_CLASS_STUDENTS;

  if (!appState.settings || typeof appState.settings !== 'object') {
    appState.settings = {};
  }
  appState.settings.weeklyCoachSchedule = schedule;

  if (typeof saveState === 'function') saveState();
  renderAllCoachScheduleViews();
  renderClassStudentsModalContent();
  if (typeof renderStudents === 'function') renderStudents();

  if (typeof showToast === 'function') {
    showToast(`${removed.name} dikeluarkan dari ${day.title} - ${group.className} (${nextStudents.length}/${MAX_CLASS_STUDENTS}).`, 'info');
  }
  return true;
}

/**
 * Renders checkboxes inside the Add/Edit Student modal so Admin can assign a student
 * to specific Monday-Sunday classes, with strict locking when a class has 8/8 students.
 */
function renderStudentModalClassPlacementSelector(editingStudentId = '', editingStudentName = '') {
  if (typeof document === 'undefined' || !document) return;
  const container = document.getElementById('student-modal-class-placement');
  if (!container) return;

  const schedule = getWeeklyCoachSchedule();
  const esc = escapeScheduleHtml;

  container.innerHTML = schedule.map(day => {
    const optionsHtml = (day.groups || []).map((g, gIdx) => {
      const cap = getClassStudentCapacity(g);
      const alreadyIn = editingStudentId
        ? isStudentEnrolledInGroup(g, editingStudentId, editingStudentName)
        : false;
      const lockedFull = cap.isFull && !alreadyIn;
      const slotValue = `${day.key}::${gIdx}`;
      const statusBadge = cap.isFull
        ? `<span class="cs-cap-badge cs-cap-full">${cap.count}/${cap.maxStudents} • ${esc(CLASS_FULL_MESSAGE)}</span>`
        : `<span class="cs-cap-badge cs-cap-open">${cap.count}/${cap.maxStudents}</span>`;

      return `
        <label class="cs-placement-option ${lockedFull ? 'is-full-locked' : ''} ${alreadyIn ? 'is-selected' : ''}">
          <input type="checkbox"
            class="cs-placement-checkbox"
            value="${esc(slotValue)}"
            data-day-label="${esc(day.dayName)}"
            data-class-name="${esc(g.className)}"
            ${alreadyIn ? 'checked' : ''}
            ${lockedFull ? 'disabled' : ''}
            onchange="onStudentModalClassPlacementChange(this)" />
          <span class="cs-placement-class">${esc(g.className)}</span>
          ${statusBadge}
        </label>
      `;
    }).join('');

    return `
      <div class="cs-placement-day-box">
        <div class="cs-placement-day-title">${esc(day.title)}</div>
        <div class="cs-placement-day-options">
          ${optionsHtml || '<span style="font-size:0.74rem;color:var(--slate-500);">Belum ada kelas</span>'}
        </div>
      </div>
    `;
  }).join('');
}

function onStudentModalClassPlacementChange(checkboxEl) {
  const label = checkboxEl?.closest('.cs-placement-option');
  if (label) {
    label.classList.toggle('is-selected', Boolean(checkboxEl.checked));
  }
}

function syncStudentModalCheckedClassesToScheduleText() {
  const checked = Array.from(document.querySelectorAll('#student-modal-class-placement .cs-placement-checkbox:checked'));
  const input = document.getElementById('input-student-schedule');
  if (!input) return;
  if (checked.length === 0) return;
  const parts = checked.map(cb => {
    const dLabel = cb.getAttribute('data-day-label') || '';
    const cName = cb.getAttribute('data-class-name') || '';
    return `${dLabel} (${cName})`;
  });
  input.value = parts.join(', ');
}

function syncStudentPlacementFromModal(studentId, studentName, prevStudentId = '') {
  const container = document.getElementById('student-modal-class-placement');
  if (!container) return { ok: true };

  const checkedSet = new Set(
    Array.from(container.querySelectorAll('.cs-placement-checkbox:checked')).map(cb => cb.value)
  );

  const schedule = getWeeklyCoachSchedule();
  const oldSid = String(prevStudentId || studentId || '').trim();

  // First pass: validate capacity for every newly selected slot
  for (let d = 0; d < schedule.length; d++) {
    const day = schedule[d];
    for (let gIdx = 0; gIdx < (day.groups || []).length; gIdx++) {
      const g = day.groups[gIdx];
      const slotVal = `${day.key}::${gIdx}`;
      if (!checkedSet.has(slotVal)) continue;

      const cap = getClassStudentCapacity(g);
      const alreadyIn = isStudentEnrolledInGroup(g, oldSid, studentName) || isStudentEnrolledInGroup(g, studentId, studentName);
      if (!alreadyIn && cap.isFull) {
        return {
          ok: false,
          error: `${day.title} (${g.className}): ${CLASS_FULL_MESSAGE} (maksimal ${MAX_CLASS_STUDENTS} murid).`
        };
      }
    }
  }

  // Second pass: apply membership updates cleanly
  let changed = false;
  for (let d = 0; d < schedule.length; d++) {
    const day = schedule[d];
    for (let gIdx = 0; gIdx < (day.groups || []).length; gIdx++) {
      const g = day.groups[gIdx];
      const slotVal = `${day.key}::${gIdx}`;
      const cap = getClassStudentCapacity(g);
      const shouldBeIn = checkedSet.has(slotVal);

      const filtered = cap.students.filter(item => {
        const sid = String(item.studentId || '').trim();
        const isMatch = (oldSid && sid && sid === oldSid) || (studentId && sid && sid === studentId);
        return !isMatch;
      });

      if (shouldBeIn) {
        filtered.push({
          studentId: String(studentId || '').trim(),
          name: formatScheduleStudentName(studentName)
        });
      }

      if (JSON.stringify(filtered) !== JSON.stringify(g.students || [])) {
        g.students = filtered.slice(0, MAX_CLASS_STUDENTS);
        g.maxStudents = MAX_CLASS_STUDENTS;
        changed = true;
      }
    }
  }

  if (changed) {
    if (!appState.settings || typeof appState.settings !== 'object') {
      appState.settings = {};
    }
    appState.settings.weeklyCoachSchedule = schedule;
  }
  return { ok: true, changed };
}

function removeStudentFromAllScheduleClasses(studentId) {
  const sid = String(studentId || '').trim();
  if (!sid) return false;
  const schedule = getWeeklyCoachSchedule();
  let changed = false;
  schedule.forEach(day => {
    (day.groups || []).forEach(g => {
      const before = normalizeClassStudentsList(g.students);
      const after = before.filter(item => String(item.studentId || '').trim() !== sid);
      if (after.length !== before.length) {
        g.students = after;
        changed = true;
      }
    });
  });
  if (changed && appState && appState.settings) {
    appState.settings.weeklyCoachSchedule = schedule;
  }
  return changed;
}

function remapStudentIdsInScheduleClasses(idMap) {
  if (!idMap || typeof idMap !== 'object') return false;
  const schedule = getWeeklyCoachSchedule();
  let changed = false;
  schedule.forEach(day => {
    (day.groups || []).forEach(g => {
      const list = normalizeClassStudentsList(g.students);
      list.forEach(item => {
        const oldId = String(item.studentId || '').trim();
        if (oldId && Object.prototype.hasOwnProperty.call(idMap, oldId)) {
          item.studentId = idMap[oldId];
          changed = true;
        }
      });
      g.students = list;
    });
  });
  if (changed && appState && appState.settings) {
    appState.settings.weeklyCoachSchedule = schedule;
  }
  return changed;
}

// =========================================================================
// ADMIN EDITOR MODAL FOR WEEKLY COACH SCHEDULE
// =========================================================================
function buildCoachScheduleEditorRow(className = '', coaches = [], origIdx = -1) {
  const esc = escapeScheduleHtml;
  const coachesStr = Array.isArray(coaches) ? coaches.join(', ') : String(coaches || '');
  const row = document.createElement('div');
  row.className = 'cs-editor-row';
  row.setAttribute('data-orig-idx', String(origIdx));
  row.innerHTML = `
    <div class="cs-editor-col-class">
      <label class="form-label">Kelas / Kelompok</label>
      <input type="text" class="input-control cs-edit-class-input" value="${esc(className)}" placeholder="Contoh: Dasar / Semi Pro 1 / Pro 1 / Kelas Master" required />
    </div>
    <div class="cs-editor-col-coaches">
      <label class="form-label">Nama Pelatih (pisahkan dengan koma)</label>
      <input type="text" class="input-control cs-edit-coaches-input" value="${esc(coachesStr)}" placeholder="Contoh: Kak Raudah, Kak Valdi, Kak Ghoits" required />
    </div>
    <div class="cs-editor-col-action">
      <button type="button" class="btn btn-sm btn-danger-outline" onclick="removeCoachScheduleEditorRow(this)" title="Hapus Baris Ini">🗑️</button>
    </div>
  `;
  return row;
}

function openEditCoachScheduleModal(dayKey) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const schedule = getWeeklyCoachSchedule();
  const day = schedule.find(d => d.key === dayKey);
  if (!day) return false;

  editingCoachScheduleDayKey = day.key;
  const titleEl = document.getElementById('cs-edit-modal-title');
  const dayInput = document.getElementById('cs-edit-day-title');
  const rowsContainer = document.getElementById('cs-edit-rows-container');

  if (titleEl) titleEl.textContent = `✏️ Edit Jadwal Pelatih — ${day.title}`;
  if (dayInput) dayInput.value = day.title;
  if (rowsContainer) {
    rowsContainer.innerHTML = '';
    if (day.groups && day.groups.length > 0) {
      day.groups.forEach((g, idx) => {
        rowsContainer.appendChild(buildCoachScheduleEditorRow(g.className, g.coaches, idx));
      });
    } else {
      rowsContainer.appendChild(buildCoachScheduleEditorRow('Dasar', [], -1));
    }
  }

  if (typeof openModal === 'function') openModal('coach-schedule-edit-modal');
  return true;
}

function addCoachScheduleEditorRow() {
  const rowsContainer = document.getElementById('cs-edit-rows-container');
  if (!rowsContainer) return;
  const row = buildCoachScheduleEditorRow('', [], -1);
  rowsContainer.appendChild(row);
  const input = row.querySelector('.cs-edit-class-input');
  if (input) input.focus();
}

function removeCoachScheduleEditorRow(btnEl) {
  const row = btnEl?.closest('.cs-editor-row');
  if (row) row.remove();
}

function handleSaveCoachScheduleDay(event) {
  if (event) event.preventDefault();
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  if (!editingCoachScheduleDayKey) return false;

  const schedule = getWeeklyCoachSchedule();
  const idx = schedule.findIndex(d => d.key === editingCoachScheduleDayKey);
  if (idx === -1) return false;

  const prevGroups = Array.isArray(schedule[idx].groups) ? schedule[idx].groups : [];
  const customTitle = (document.getElementById('cs-edit-day-title')?.value || '').trim();
  const rows = Array.from(document.querySelectorAll('#cs-edit-rows-container .cs-editor-row'));
  const nextGroups = [];

  for (let i = 0; i < rows.length; i++) {
    const classRaw = (rows[i].querySelector('.cs-edit-class-input')?.value || '').trim();
    const coachesRaw = (rows[i].querySelector('.cs-edit-coaches-input')?.value || '').trim();
    if (!classRaw && !coachesRaw) continue;
    if (!classRaw) {
      if (typeof showToast === 'function') showToast('Nama kelas tidak boleh kosong.', 'error');
      rows[i].querySelector('.cs-edit-class-input')?.focus();
      return false;
    }
    const coaches = parseCoachNamesInput(coachesRaw);
    if (coaches.length === 0) {
      if (typeof showToast === 'function') showToast(`Isi minimal 1 nama pelatih untuk kelas "${classRaw}".`, 'error');
      rows[i].querySelector('.cs-edit-coaches-input')?.focus();
      return false;
    }
    const origIdx = parseInt(rows[i].getAttribute('data-orig-idx'), 10);
    const prevGroup = (Number.isInteger(origIdx) && origIdx >= 0 && origIdx < prevGroups.length)
      ? prevGroups[origIdx]
      : null;

    nextGroups.push({
      className: formatScheduleClassLabel(classRaw),
      coaches,
      maxStudents: MAX_CLASS_STUDENTS,
      students: prevGroup ? normalizeClassStudentsList(prevGroup.students) : []
    });
  }

  schedule[idx] = Object.assign({}, schedule[idx], {
    title: customTitle || schedule[idx].title,
    groups: nextGroups
  });

  if (!appState.settings || typeof appState.settings !== 'object') {
    appState.settings = {};
  }
  appState.settings.weeklyCoachSchedule = schedule;

  if (typeof saveState === 'function') saveState();
  renderAllCoachScheduleViews();
  if (typeof renderStudents === 'function') renderStudents();
  if (typeof closeModal === 'function') closeModal('coach-schedule-edit-modal');
  if (typeof showToast === 'function') {
    showToast(`Jadwal ${schedule[idx].title} berhasil diperbarui!`, 'success');
  }
  return true;
}

function resetWeeklyCoachScheduleToDefault() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  if (!confirm('Kembalikan seluruh jadwal pelatih Senin sampai Minggu (termasuk Minggu Pagi & Sore) ke daftar awal?\nCatatan: Penempatan murid per kelas di jadwal ini akan dikosongkan ke 0/8.')) {
    return false;
  }
  if (!appState.settings || typeof appState.settings !== 'object') {
    appState.settings = {};
  }
  appState.settings.weeklyCoachSchedule = getDefaultWeeklyCoachSchedule();
  if (typeof saveState === 'function') saveState();
  renderAllCoachScheduleViews();
  if (typeof renderStudents === 'function') renderStudents();
  if (typeof showToast === 'function') {
    showToast('Jadwal pelatih Senin–Minggu dikembalikan ke daftar default.', 'info');
  }
  return true;
}

// =========================================================================
// EXCEL (.XLSX) EXPORT FOR WEEKLY COACH SCHEDULE
// =========================================================================
function buildCoachScheduleSheetSpec() {
  const schedule = getWeeklyCoachSchedule();
  const rows = [];
  schedule.forEach(day => {
    if (!day.groups || day.groups.length === 0) {
      rows.push([day.title, '-', '-', 0, 0, MAX_CLASS_STUDENTS, 'Tersedia', '-']);
      return;
    }
    day.groups.forEach(g => {
      const coaches = g.coaches || [];
      const cap = getClassStudentCapacity(g);
      const stuNames = cap.students.map(s => {
        const res = resolveEnrolledStudentEntry(s);
        return res.studentId ? `${res.studentId} ${res.name}` : res.name;
      }).join(', ');
      rows.push([
        day.title,
        g.className,
        coaches.join(', ') || '-',
        coaches.length,
        cap.count,
        cap.maxStudents,
        cap.isFull ? CLASS_FULL_MESSAGE : `Tersedia (${cap.remaining} slot)`,
        stuNames || '-'
      ]);
    });
  });

  const clubName = (typeof appState !== 'undefined' && appState.settings && appState.settings.clubName)
    ? appState.settings.clubName
    : 'Aqua Spartan Swimming Club';

  return {
    name: 'Jadwal Pelatih',
    title: `JADWAL PELATIH & KUOTA KELAS (MAKS ${MAX_CLASS_STUDENTS} MURID/KELAS) — ${clubName.toUpperCase()}`,
    subtitle: `Total Hari/Sesi: ${schedule.length} • Batas per Kelas: ${MAX_CLASS_STUDENTS} Murid • Diekspor: ${new Date().toLocaleString('id-ID')}`,
    columns: [
      { header: 'Hari / Sesi', type: 'text', width: 22 },
      { header: 'Kelas / Kelompok', type: 'text', width: 18 },
      { header: 'Nama Pelatih', type: 'text', width: 38 },
      { header: 'Jumlah Pelatih', type: 'int', width: 15 },
      { header: 'Jumlah Murid', type: 'int', width: 14 },
      { header: 'Batas Maksimal', type: 'int', width: 15 },
      { header: 'Status Kuota', type: 'text', align: 'center', width: 24 },
      { header: 'Daftar Murid', type: 'text', width: 40 }
    ],
    rows
  };
}

function exportCoachScheduleExcel() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  if (typeof downloadWorkbookXlsx !== 'function') {
    if (typeof showToast === 'function') {
      showToast('Modul export Excel belum dimuat. Muat ulang halaman.', 'error');
    }
    return false;
  }
  const dateTag = typeof getLocalDateStr === 'function' ? getLocalDateStr() : new Date().toISOString().slice(0, 10);
  downloadWorkbookXlsx([buildCoachScheduleSheetSpec()], `Jadwal_Pelatih_Senin_Minggu_${dateTag}.xlsx`);
  if (typeof showToast === 'function') {
    showToast('Jadwal Pelatih & Kuota Kelas berhasil diexport ke Excel (.xlsx)!', 'success');
  }
  return true;
}
