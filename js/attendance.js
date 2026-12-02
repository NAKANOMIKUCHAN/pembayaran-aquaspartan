/**
 * Aqua Spartan Swimming Club - Attendance & Training Session Tracker
 */

let currentAttendanceDate = (typeof getLocalDateStr === "function") ? getLocalDateStr() : new Date().toISOString().slice(0, 10);
let currentAttendanceSession = "Sore 16.00";

function renderAttendance() {
  const container = document.getElementById('attendance-cards-container');
  if (!container) return;

  const dateInput = document.getElementById('att-date-input');
  if (dateInput && !dateInput.value) {
    dateInput.value = currentAttendanceDate;
  }
  if (dateInput) currentAttendanceDate = dateInput.value;

  const sessionSelect = document.getElementById('att-session-select');
  if (sessionSelect) currentAttendanceSession = sessionSelect.value;

  // Find or create session record
  const activeCoach = (typeof getActiveCoachName === "function" && getActiveCoachName()) || appState.settings.adminName || "Coach";
  let sessionRecord = appState.attendance.find(a => a.date === currentAttendanceDate && a.session === currentAttendanceSession);
  if (!sessionRecord) {
    sessionRecord = {
      date: currentAttendanceDate,
      session: currentAttendanceSession,
      coach: activeCoach,
      records: {}
    };
  }

  const activeStudents = appState.students.filter(s => s.status === 'Aktif');

  // Summary counts
  let hadirCount = 0, izinCount = 0, sakitCount = 0, alpaCount = 0;
  activeStudents.forEach(s => {
    const status = sessionRecord.records[s.id];
    if (status === 'Hadir') hadirCount++;
    else if (status === 'Izin') izinCount++;
    else if (status === 'Sakit') sakitCount++;
    else if (status === 'Alpa') alpaCount++;
  });

  const hEl = document.getElementById('att-stat-hadir');
  if (hEl) hEl.textContent = hadirCount;
  const iEl = document.getElementById('att-stat-izin');
  if (iEl) iEl.textContent = izinCount;
  const sEl = document.getElementById('att-stat-sakit');
  if (sEl) sEl.textContent = sakitCount;
  const aEl = document.getElementById('att-stat-alpa');
  if (aEl) aEl.textContent = alpaCount;

  if (activeStudents.length === 0) {
    container.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:32px;color:var(--slate-500);background:#fff;border-radius:12px;border:1px solid #e2e8f0;">
        Belum ada data murid aktif untuk sesi latihan.
      </div>
    `;
    return;
  }

  container.innerHTML = activeStudents.map(s => {
    const currentStatus = sessionRecord.records[s.id] || 'Belum Diabsen';
    return `
      <div class="attendance-card">
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
            <span style="font-size:0.75rem;font-weight:700;color:#0284c7;">${s.id}</span>
            <span class="badge badge-package" style="font-size:0.7rem;">${s.pkg}</span>
          </div>
          <div style="font-size:1rem;font-weight:700;color:var(--navy-950);">${s.name}</div>
          <div style="font-size:0.78rem;color:var(--slate-500);margin-top:2px;">Jadwal: ${s.schedule || '-'}</div>
        </div>

        <div style="margin-top:10px;">
          <div style="font-size:0.75rem;color:var(--slate-600);margin-bottom:6px;display:flex;justify-content:space-between;">
            <span>Status Kehadiran:</span>
            <strong style="color:${getStatusColor(currentStatus)}">${currentStatus}</strong>
          </div>
          <div class="attendance-status-btns">
            <button class="att-btn ${currentStatus === 'Hadir' ? 'active-hadir' : ''}" onclick="setAttendanceStatus('${s.id}', 'Hadir')">
              ✓ Hadir
            </button>
            <button class="att-btn ${currentStatus === 'Izin' ? 'active-izin' : ''}" onclick="setAttendanceStatus('${s.id}', 'Izin')">
              📝 Izin
            </button>
            <button class="att-btn ${currentStatus === 'Sakit' ? 'active-sakit' : ''}" onclick="setAttendanceStatus('${s.id}', 'Sakit')">
              💊 Sakit
            </button>
            <button class="att-btn ${currentStatus === 'Alpa' ? 'active-alpa' : ''}" onclick="setAttendanceStatus('${s.id}', 'Alpa')">
              ✕ Alpa
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function getStatusColor(status) {
  switch (status) {
    case 'Hadir': return '#059669';
    case 'Izin': return '#d97706';
    case 'Sakit': return '#0284c7';
    case 'Alpa': return '#dc2626';
    default: return '#64748b';
  }
}

function setAttendanceStatus(studentId, status) {
  const activeCoach = (typeof getActiveCoachName === "function" && getActiveCoachName()) || appState.settings.adminName || "Coach";
  let session = appState.attendance.find(a => a.date === currentAttendanceDate && a.session === currentAttendanceSession);
  if (!session) {
    session = {
      date: currentAttendanceDate,
      session: currentAttendanceSession,
      coach: activeCoach,
      records: {}
    };
    appState.attendance.push(session);
  } else {
    session.coach = activeCoach;
  }

  session.records[studentId] = status;
  saveState();
  renderAttendance();
}

function markAllPresent() {
  const activeCoach = (typeof getActiveCoachName === "function" && getActiveCoachName()) || appState.settings.adminName || "Coach";
  let session = appState.attendance.find(a => a.date === currentAttendanceDate && a.session === currentAttendanceSession);
  if (!session) {
    session = {
      date: currentAttendanceDate,
      session: currentAttendanceSession,
      coach: activeCoach,
      records: {}
    };
    appState.attendance.push(session);
  } else {
    session.coach = activeCoach;
  }

  const activeStudents = appState.students.filter(s => s.status === 'Aktif');
  activeStudents.forEach(s => {
    session.records[s.id] = 'Hadir';
  });

  saveState();
  showToast(`Semua murid aktif ditandai HADIR untuk sesi ${currentAttendanceSession}!`, "success");
  renderAttendance();
}

function onAttendanceFilterChange() {
  const d = document.getElementById('att-date-input');
  if (d) currentAttendanceDate = d.value;
  const s = document.getElementById('att-session-select');
  if (s) currentAttendanceSession = s.value;
  renderAttendance();
}
