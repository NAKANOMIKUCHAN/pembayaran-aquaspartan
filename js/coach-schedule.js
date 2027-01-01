/**
 * Aqua Spartan Swimming Club - Weekly Coach Schedule (Senin - Minggu)
 * Manages the Monday to Sunday (including Minggu Pagi & Minggu Sore) class-by-class
 * coach roster, filtering, Admin editing, Excel export, and multi-view rendering.
 */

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
      { className: 'Pro 1', coaches: ['Kak Indra'] },
      { className: 'Pro 2', coaches: ['Kak Raka'] },
      { className: 'Pro 3', coaches: ['Kak Sambas'] },
      { className: 'Semi Pro 1', coaches: ['Kak Leo'] },
      { className: 'Semi Pro 2', coaches: ['Kak Ayub'] },
      { className: 'Kelas Master', coaches: ['Kak Yaqi'] }
    ]
  },
  {
    key: 'selasa',
    dayIndex: 2,
    dayName: 'Selasa',
    title: 'Hari Selasa',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Raudah', 'Kak Valdi', 'Kak Ghoits'] },
      { className: 'Pro 1', coaches: ['Kak Indra'] },
      { className: 'Pro 2', coaches: ['Kak Raka'] },
      { className: 'Pro 3', coaches: ['Kak Sambas'] },
      { className: 'Kelas Master', coaches: ['Kak Yaqi'] }
    ]
  },
  {
    key: 'rabu',
    dayIndex: 3,
    dayName: 'Rabu',
    title: 'Hari Rabu',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Ara'] },
      { className: 'Pro 1', coaches: ['Kak Indra'] },
      { className: 'Pro 2', coaches: ['Kak Raka'] },
      { className: 'Pro 3', coaches: ['Kak Sambas'] },
      { className: 'Semi Pro 1', coaches: ['Kak Leo'] },
      { className: 'Semi Pro 2', coaches: ['Kak Ayub'] }
    ]
  },
  {
    key: 'kamis',
    dayIndex: 4,
    dayName: 'Kamis',
    title: 'Hari Kamis',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Raudah', 'Kak Valdi', 'Kak Ghoits'] },
      { className: 'Semi Pro 1', coaches: ['Kak Leo'] },
      { className: 'Semi Pro 2', coaches: ['Kak Ayub'] },
      { className: 'Pro 1', coaches: ['Kak Indra'] },
      { className: 'Pro 2', coaches: ['Kak Raka'] },
      { className: 'Pro 3', coaches: ['Kak Sambas'] }
    ]
  },
  {
    key: 'jumat',
    dayIndex: 5,
    dayName: 'Jumat',
    title: 'Hari Jumat',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Ayub', 'Kak Aqshal', 'Kak Ara'] },
      { className: 'Semi Pro', coaches: ['Kak Leo', 'Kak Ayub'] },
      { className: 'Pro 1', coaches: ['Kak Indra'] },
      { className: 'Pro 2', coaches: ['Kak Raka'] },
      { className: 'Pro 3', coaches: ['Kak Sambas'] }
    ]
  },
  {
    key: 'sabtu',
    dayIndex: 6,
    dayName: 'Sabtu',
    title: 'Hari Sabtu',
    sessionPeriod: 'all',
    groups: [
      { className: 'Dasar', coaches: ['Kak Kaffa', 'Kak Aqshal', 'Kak Dimas', 'Kak Ara'] },
      { className: 'Semi Pro 1', coaches: ['Kak Leo'] },
      { className: 'Semi Pro 2', coaches: ['Kak Ayub'] },
      { className: 'Pro 1', coaches: ['Kak Indra'] },
      { className: 'Pro 2', coaches: ['Kak Raka'] },
      { className: 'Pro 3', coaches: ['Kak Sambas'] }
    ]
  },
  {
    key: 'minggu_pagi',
    dayIndex: 0,
    dayName: 'Minggu Pagi',
    title: 'Hari Minggu Pagi',
    sessionPeriod: 'pagi',
    groups: [
      { className: 'Dasar', coaches: ['Kak Aqshal', 'Kak Nizam', 'Kak Naya', 'Kak Ara'] }
    ]
  },
  {
    key: 'minggu_sore',
    dayIndex: 0,
    dayName: 'Minggu Sore',
    title: 'Hari Minggu Sore',
    sessionPeriod: 'sore',
    groups: [
      { className: 'Dasar', coaches: ['Kak Yaqi', 'Kak Raka', 'Kak Ayub', 'Kak Kaffa', 'Kak Dimas'] }
    ]
  }
];

let coachScheduleDayFilter = 'all';
let coachScheduleSelectedCoach = '';
let coachScheduleSearchText = '';
let editingCoachScheduleDayKey = '';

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

function parseCoachNamesInput(rawInput) {
  if (Array.isArray(rawInput)) {
    return rawInput.map(formatScheduleCoachName).filter(Boolean);
  }
  return String(rawInput || '')
    .split(/[\n,;]+/)
    .map(formatScheduleCoachName)
    .filter(Boolean);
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
        if (!className && coaches.length === 0) return null;
        return { className, coaches };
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
    const coachTextMatch = q ? coaches.some(c => c.toLowerCase().includes(q)) : true;
    const coachChipMatch = coachSel ? coaches.some(c => c.toLowerCase() === coachSel) : true;
    if (coachSel && !coachChipMatch) return false;
    if (q) return classMatch || coachTextMatch || day.title.toLowerCase().includes(q);
    return true;
  });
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
  (day.groups || []).forEach(g => (g.coaches || []).forEach(c => totalCoachesSet.add(c)));

  const todayBadge = isTodayPrimary
    ? `<span class="cs-today-pill">HARI INI</span>`
    : (isTodayAny ? `<span class="cs-today-pill cs-today-pill-soft">HARI INI</span>` : '');

  const editBtn = canEdit
    ? `<button type="button" class="btn btn-sm btn-outline cs-edit-btn admin-only" data-day-key="${esc(day.key)}" onclick="openEditCoachScheduleModal(this.getAttribute('data-day-key'))" title="Edit Jadwal ${esc(day.title)}">✏️ Edit</button>`
    : '';

  const groupsHtml = (day.groups && day.groups.length > 0)
    ? day.groups.map(g => {
        const badgeVariant = getScheduleClassBadgeVariant(g.className);
        const coaches = g.coaches || [];
        const coachesHtml = coaches.length > 0
          ? coaches.map(c => {
              const cLow = c.toLowerCase();
              const isMatch = (coachSelLower && cLow === coachSelLower) || (searchLower && cLow.includes(searchLower));
              return `<span class="cs-coach-pill ${isMatch ? 'is-highlighted' : ''}">${esc(c)}</span>`;
            }).join('')
          : `<span class="cs-coach-empty">Belum ada pelatih</span>`;

        const rowClassMatch = searchLower && g.className.toLowerCase().includes(searchLower);
        return `
          <div class="cs-group-row ${rowClassMatch ? 'is-highlighted' : ''}">
            <div class="cs-group-class">
              <span class="cs-class-badge ${badgeVariant}">${esc(g.className)}</span>
            </div>
            <div class="cs-group-coaches">
              ${coachesHtml}
            </div>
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
            <span class="cs-count-meta">${day.groups.length} Kelas • ${totalCoachesSet.size} Pelatih</span>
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
        .map(g => `<strong>${esc(g.className)}</strong>: ${esc((g.coaches || []).join(', ') || '-')}`)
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
  const searchEl = document.getElementById('coach-schedule-search');
  if (searchEl) searchEl.value = '';
  renderCoachSchedulePage();
}

function renderAttendanceCoachBanner() {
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
      return `
        <span class="cs-inline-item">
          <span class="cs-class-badge ${variant}">${esc(g.className)}</span>
          <strong>${esc(coachesText)}</strong>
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
        .map(g => `${esc(g.className)} (${esc((g.coaches || []).join(', ') || '-')})`)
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
}

// =========================================================================
// ADMIN EDITOR MODAL FOR WEEKLY COACH SCHEDULE
// =========================================================================
function buildCoachScheduleEditorRow(className = '', coaches = []) {
  const esc = escapeScheduleHtml;
  const coachesStr = Array.isArray(coaches) ? coaches.join(', ') : String(coaches || '');
  const row = document.createElement('div');
  row.className = 'cs-editor-row';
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
      day.groups.forEach(g => {
        rowsContainer.appendChild(buildCoachScheduleEditorRow(g.className, g.coaches));
      });
    } else {
      rowsContainer.appendChild(buildCoachScheduleEditorRow('Dasar', []));
    }
  }

  if (typeof openModal === 'function') openModal('coach-schedule-edit-modal');
  return true;
}

function addCoachScheduleEditorRow() {
  const rowsContainer = document.getElementById('cs-edit-rows-container');
  if (!rowsContainer) return;
  const row = buildCoachScheduleEditorRow('', []);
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
    nextGroups.push({
      className: formatScheduleClassLabel(classRaw),
      coaches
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
  if (typeof closeModal === 'function') closeModal('coach-schedule-edit-modal');
  if (typeof showToast === 'function') {
    showToast(`Jadwal ${schedule[idx].title} berhasil diperbarui!`, 'success');
  }
  return true;
}

function resetWeeklyCoachScheduleToDefault() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  if (!confirm('Kembalikan seluruh jadwal pelatih Senin sampai Minggu (termasuk Minggu Pagi & Sore) ke daftar awal?')) {
    return false;
  }
  if (!appState.settings || typeof appState.settings !== 'object') {
    appState.settings = {};
  }
  appState.settings.weeklyCoachSchedule = getDefaultWeeklyCoachSchedule();
  if (typeof saveState === 'function') saveState();
  renderAllCoachScheduleViews();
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
      rows.push([day.title, '-', '-', 0]);
      return;
    }
    day.groups.forEach(g => {
      const coaches = g.coaches || [];
      rows.push([
        day.title,
        g.className,
        coaches.join(', ') || '-',
        coaches.length
      ]);
    });
  });

  const clubName = (typeof appState !== 'undefined' && appState.settings && appState.settings.clubName)
    ? appState.settings.clubName
    : 'Aqua Spartan Swimming Club';

  return {
    name: 'Jadwal Pelatih',
    title: `JADWAL PELATIH MINGGUAN (SENIN - MINGGU) — ${clubName.toUpperCase()}`,
    subtitle: `Total Hari/Sesi: ${schedule.length} • Diekspor: ${new Date().toLocaleString('id-ID')}`,
    columns: [
      { header: 'Hari / Sesi', type: 'text', width: 22 },
      { header: 'Kelas / Kelompok', type: 'text', width: 18 },
      { header: 'Nama Pelatih', type: 'text', width: 42 },
      { header: 'Jumlah Pelatih', type: 'int', width: 16 }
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
    showToast('Jadwal Pelatih Senin–Minggu berhasil diexport ke Excel (.xlsx)!', 'success');
  }
  return true;
}
