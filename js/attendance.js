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
  if (dateInput && dateInput.value) currentAttendanceDate = dateInput.value;

  const sessionSelect = document.getElementById('att-session-select');
  if (sessionSelect && !sessionSelect.value) {
    sessionSelect.value = currentAttendanceSession;
  }
  if (sessionSelect && sessionSelect.value) currentAttendanceSession = sessionSelect.value;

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
  let hadirCount = 0, tidakHadirCount = 0;
  activeStudents.forEach(s => {
    const status = normalizeAttendanceStatusLabel(sessionRecord.records[s.id]);
    if (status === 'Hadir') hadirCount++;
    else if (status === 'Tidak Hadir') tidakHadirCount++;
  });

  const hEl = document.getElementById('att-stat-hadir');
  if (hEl) hEl.textContent = hadirCount;
  const thEl = document.getElementById('att-stat-tidak-hadir');
  if (thEl) thEl.textContent = tidakHadirCount;

  if (typeof renderAttendanceCoachBanner === 'function') renderAttendanceCoachBanner();
  if (typeof renderAttendanceWeeklySchedule === 'function') renderAttendanceWeeklySchedule();

  if (activeStudents.length === 0) {
    container.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:32px;color:var(--slate-500);background:#fff;border-radius:12px;border:1px solid #e2e8f0;">
        Belum ada data murid aktif untuk sesi latihan.
      </div>
    `;
    return;
  }

  const canCancel = typeof isAdminRole === "function" ? isAdminRole() : false;
  const esc = typeof escapeHtml === "function" ? escapeHtml : (v) => String(v == null ? "" : v);
  container.innerHTML = activeStudents.map(s => {
    const displayName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.name) : s.name;
    const displaySchedule = s.schedule ? (typeof formatIndonesianSchedule === 'function' ? formatIndonesianSchedule(s.schedule) : s.schedule) : '-';
    const currentStatus = normalizeAttendanceStatusLabel(sessionRecord.records[s.id]);
    const isMarked = currentStatus !== 'Belum Diabsen';
    const cardStateClass = currentStatus === 'Hadir'
      ? 'is-hadir'
      : (currentStatus === 'Tidak Hadir' ? 'is-tidak-hadir' : 'is-unmarked');
    const escId = esc(s.id);
    return `
      <div class="attendance-card ${cardStateClass}">
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
            <span style="font-size:0.75rem;font-weight:700;color:#0284c7;">${escId}</span>
            <span class="badge badge-package" style="font-size:0.7rem;">${esc(s.pkg)}</span>
          </div>
          <div style="font-size:1rem;font-weight:700;color:var(--navy-950);">${esc(displayName)}</div>
          <div style="font-size:0.78rem;color:var(--slate-500);margin-top:2px;">Jadwal: ${esc(displaySchedule)}</div>
        </div>

        <div style="margin-top:10px;">
          <div style="font-size:0.75rem;color:var(--slate-600);margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
            <span>Status Kehadiran:</span>
            <strong style="color:${getStatusColor(currentStatus)}">${esc(currentStatus)}</strong>
          </div>
          <div class="attendance-status-btns">
            <button type="button" class="att-btn att-btn-hadir ${currentStatus === 'Hadir' ? 'active-hadir' : ''}" data-student-id="${escId}" onclick="setAttendanceStatus(this.getAttribute('data-student-id'), 'Hadir')" aria-pressed="${currentStatus === 'Hadir'}">
              ✓ Hadir
            </button>
            <button type="button" class="att-btn att-btn-tidak-hadir ${currentStatus === 'Tidak Hadir' ? 'active-tidak-hadir' : ''}" data-student-id="${escId}" onclick="setAttendanceStatus(this.getAttribute('data-student-id'), 'Tidak Hadir')" aria-pressed="${currentStatus === 'Tidak Hadir'}">
              ✕ Tidak Hadir
            </button>
          </div>
          ${canCancel && isMarked ? `
            <button type="button" class="att-cancel-btn admin-only" data-student-id="${escId}" onclick="cancelStudentAttendance(this.getAttribute('data-student-id'))" title="Batalkan status absen murid ini">
              ↺ Batalkan Absen (Salah Pencet)
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function normalizeAttendanceStatusLabel(status) {
  if (status === 'Hadir') return 'Hadir';
  if (status === 'Tidak Hadir' || status === 'Izin' || status === 'Sakit' || status === 'Alpa') {
    return 'Tidak Hadir';
  }
  return 'Belum Diabsen';
}

function getStatusColor(status) {
  switch (normalizeAttendanceStatusLabel(status)) {
    case 'Hadir': return '#059669';
    case 'Tidak Hadir': return '#dc2626';
    default: return '#64748b';
  }
}

function setAttendanceStatus(studentId, status) {
  if (typeof getCurrentUserRole === "function" && !getCurrentUserRole()) return false;
  if (status !== 'Hadir' && status !== 'Tidak Hadir') return false;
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
  session.updatedAt = Date.now();
  saveState({ attendanceSession: session });
  renderAttendance();
  if (typeof renderCoachMonitorPanel === "function") renderCoachMonitorPanel();
  return true;
}

function cancelStudentAttendance(studentId) {
  if (typeof isAdminRole === "function" && !isAdminRole()) {
    showToast("Hanya Admin yang dapat membatalkan absensi murid.", "error");
    return false;
  }

  const session = appState.attendance.find(a => a.date === currentAttendanceDate && a.session === currentAttendanceSession);
  if (!session || !session.records || !session.records[studentId]) {
    return false;
  }

  delete session.records[studentId];
  if (Object.keys(session.records).length === 0) {
    appState.attendance = appState.attendance.filter(a => a !== session);
  }

  saveState();
  renderAttendance();
  if (typeof renderCoachMonitorPanel === "function") renderCoachMonitorPanel();
  showToast("Absen murid dibatalkan (dikembalikan ke Belum Diabsen).", "info");
  return true;
}

function cancelAllSessionAttendance() {
  if (typeof isAdminRole === "function" && !isAdminRole()) {
    showToast("Hanya Admin yang dapat membatalkan sesi absensi.", "error");
    return false;
  }

  const session = appState.attendance.find(a => a.date === currentAttendanceDate && a.session === currentAttendanceSession);
  if (!session || !session.records || Object.keys(session.records).length === 0) {
    showToast("Belum ada data absensi pada sesi dan tanggal ini.", "info");
    return false;
  }

  const dateLabel = typeof formatDateIndo === "function" ? formatDateIndo(currentAttendanceDate) : currentAttendanceDate;
  if (!confirm(`Batalkan & hapus seluruh absensi pada sesi ${currentAttendanceSession} (${dateLabel})?`)) {
    return false;
  }

  appState.attendance = appState.attendance.filter(a => !(a.date === currentAttendanceDate && a.session === currentAttendanceSession));
  saveState();
  renderAttendance();
  if (typeof renderCoachMonitorPanel === "function") renderCoachMonitorPanel();
  showToast(`Seluruh absensi sesi ${currentAttendanceSession} telah dibatalkan.`, "info");
  return true;
}

function markAllPresent() {
  if (typeof getCurrentUserRole === "function" && !getCurrentUserRole()) return false;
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
  session.updatedAt = Date.now();

  saveState({ attendanceSession: session });
  showToast(`Semua murid aktif ditandai HADIR untuk sesi ${currentAttendanceSession}!`, "success");
  renderAttendance();
  if (typeof renderCoachMonitorPanel === "function") renderCoachMonitorPanel();
  return true;
}

function onAttendanceFilterChange() {
  const d = document.getElementById('att-date-input');
  if (d && d.value) currentAttendanceDate = d.value;
  const s = document.getElementById('att-session-select');
  if (s && s.value) currentAttendanceSession = s.value;
  renderAttendance();
}
