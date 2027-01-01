/**
 * Aqua Spartan Swimming Club - Student Management Module
 */

function renderStudents() {
  const tbody = document.getElementById('students-tbody');
  if (!tbody) return;

  const searchQuery = (document.getElementById('search-student-input')?.value || '').toLowerCase().trim();
  const pkgFilter = document.getElementById('filter-student-pkg')?.value || 'all';
  const statusFilter = document.getElementById('filter-student-status')?.value || 'all';

  const filtered = appState.students.filter(s => {
    const matchSearch = s.name.toLowerCase().includes(searchQuery) ||
                        s.id.toLowerCase().includes(searchQuery) ||
                        (s.parent && s.parent.toLowerCase().includes(searchQuery)) ||
                        (s.phone && s.phone.includes(searchQuery));
    const matchPkg = (pkgFilter === 'all') || (s.pkg === pkgFilter);
    const matchStatus = (statusFilter === 'all') || (s.status === statusFilter);
    return matchSearch && matchPkg && matchStatus;
  });

  // Update counter stats
  const totalCountEl = document.getElementById('stat-student-count');
  if (totalCountEl) totalCountEl.textContent = appState.students.length;

  const activeCountEl = document.getElementById('stat-student-active');
  if (activeCountEl) {
    activeCountEl.textContent = appState.students.filter(s => s.status === 'Aktif').length;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center;padding:36px;color:var(--slate-500);">
          <div style="font-size:2rem;margin-bottom:8px;">🔍</div>
          <p style="font-weight:600;">Tidak ada data murid yang sesuai kriteria pencarian.</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map((s, index) => {
    const displayName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.name) : s.name;
    const displayParent = s.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.parent) : s.parent) : '-';
    const displaySchedule = s.schedule ? (typeof formatIndonesianSchedule === 'function' ? formatIndonesianSchedule(s.schedule) : s.schedule) : 'Sesuai Jadwal';
    const initials = displayName.split(' ').filter(Boolean).map(n => n[0]).slice(0, 2).join('').toUpperCase();
    const isPaid = isStudentPaidForMonth(s.id, appState.activeMonth);
    const escId = escapeStudentHtml(s.id);
    const statusBadgeClass = s.status === 'Aktif' ? 'badge-active' : s.status === 'Cuti' ? 'badge-leave' : 'badge-inactive';
    const enrolledSlots = typeof getStudentEnrolledSlotsSummary === 'function'
      ? getStudentEnrolledSlotsSummary(s.id, s.name)
      : [];
    const slotPillsHtml = enrolledSlots.length > 0
      ? `<div class="cs-student-table-slots">${enrolledSlots.map(sl => `<span class="cs-student-slot-pill">${escapeStudentHtml(sl.dayName)}: ${escapeStudentHtml(sl.className)}</span>`).join('')}</div>`
      : '';

    return `
      <tr>
        <td style="font-weight:700;color:var(--navy-900);white-space:nowrap;">${escId}</td>
        <td>
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:36px;height:36px;border-radius:50%;background:#e0f2fe;color:#0284c7;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:0.85rem;border:1px solid #bae6fd;">
              ${escapeStudentHtml(initials)}
            </div>
            <div>
              <div style="font-weight:700;color:var(--navy-950);">${escapeStudentHtml(displayName)}</div>
              <div style="font-size:0.75rem;color:var(--slate-500);">${escapeStudentHtml(s.gender || 'Atlet')} • ${escapeStudentHtml(s.age || '-')}</div>
            </div>
          </div>
        </td>
        <td>
          <div style="font-weight:600;">${escapeStudentHtml(displayParent)}</div>
          <div style="font-size:0.78rem;color:var(--slate-500);">${escapeStudentHtml(s.phone || '-')}</div>
        </td>
        <td>
          <span class="badge badge-package">${escapeStudentHtml(s.pkg)}</span>
          <div style="font-size:0.75rem;color:var(--slate-500);margin-top:4px;">${escapeStudentHtml(displaySchedule)}</div>
          ${slotPillsHtml}
        </td>
        <td style="font-weight:700;color:var(--navy-900);">${escapeStudentHtml(formatRupiah(s.fee))}</td>
        <td>
          <span class="badge ${statusBadgeClass}">
            ${escapeStudentHtml(s.status)}
          </span>
        </td>
        <td>
          <span class="badge ${isPaid ? 'badge-paid' : 'badge-unpaid'}">
            ${isPaid ? '✓ Lunas' : '✕ Belum Bayar'}
          </span>
        </td>
        <td>
          <div class="table-actions">
            <button class="btn btn-sm btn-outline" title="Kartu Anggota Digital" data-student-id="${escId}" onclick="openMemberCardModal(this.getAttribute('data-student-id'))">
              🪪 Kartu
            </button>
            <button class="btn btn-sm ${isPaid ? 'btn-outline' : 'btn-accent'}" title="Bayar SPP" data-student-id="${escId}" onclick="openPaymentForStudent(this.getAttribute('data-student-id'))">
              💳 Bayar
            </button>
            <button class="btn btn-sm btn-whatsapp" title="Hubungi Orang Tua di WhatsApp" data-student-id="${escId}" onclick="sendWhatsAppDirect(this.getAttribute('data-student-id'))">
              📲 WA
            </button>
            <button class="btn btn-sm btn-outline" title="Edit Data Murid" data-student-id="${escId}" onclick="openEditStudentModal(this.getAttribute('data-student-id'))">
              ✏️
            </button>
            <button class="btn btn-sm btn-danger-outline" title="Hapus Murid" data-student-id="${escId}" onclick="confirmDeleteStudent(this.getAttribute('data-student-id'))">
              🗑️
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// Check if student has paid for specified month
function isStudentPaidForMonth(studentId, yearMonth) {
  return appState.payments.some(p => p.studentId === studentId && p.month === yearMonth);
}

// Student Modal Management
function openAddStudentModal() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const form = document.getElementById('student-form');
  if (form) form.reset();

  document.getElementById('student-modal-title').innerHTML = '🏊 Tambah Murid / Atlet Baru';
  document.getElementById('student-edit-id').value = '';

  // Generate next Student ID safely across synced devices
  const maxNum = appState.students.reduce((max, s) => {
    const m = /^AS-(\d+)$/i.exec(String(s.id || '').trim());
    return m ? Math.max(max, parseInt(m[1], 10)) : max;
  }, 0);
  const nextNumber = Math.max(appState.students.length, maxNum) + 1;
  document.getElementById('input-student-id').value = `AS-${String(nextNumber).padStart(3, '0')}`;

  // Default fee based on first package
  const pkgSelect = document.getElementById('input-student-pkg');
  if (pkgSelect && pkgSelect.options.length > 0) {
    onPackageChange();
  }

  if (typeof renderStudentModalClassPlacementSelector === 'function') {
    renderStudentModalClassPlacementSelector('', '');
  }

  openModal('student-modal');
}

function openEditStudentModal(studentId) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const student = appState.students.find(s => s.id === studentId);
  if (!student) return;

  document.getElementById('student-modal-title').innerHTML = '✏️ Edit Data Murid';
  document.getElementById('student-edit-id').value = student.id;
  document.getElementById('input-student-id').value = student.id;
  document.getElementById('input-student-name').value = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name;
  document.getElementById('input-student-gender').value = student.gender || 'Laki-laki';
  document.getElementById('input-student-birthdate').value = student.birthDate || '';
  document.getElementById('input-student-age').value = student.age || '';
  document.getElementById('input-student-parent').value = student.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.parent) : student.parent) : '';
  document.getElementById('input-student-phone').value = student.phone || '';
  document.getElementById('input-student-pkg').value = student.pkg;
  document.getElementById('input-student-schedule').value = student.schedule ? (typeof formatIndonesianSchedule === 'function' ? formatIndonesianSchedule(student.schedule) : student.schedule) : '';
  document.getElementById('input-student-fee').value = student.fee;
  document.getElementById('input-student-status').value = student.status || 'Aktif';
  document.getElementById('input-student-notes').value = student.notes || '';

  if (typeof renderStudentModalClassPlacementSelector === 'function') {
    renderStudentModalClassPlacementSelector(student.id, student.name);
  }

  openModal('student-modal');
}

function onPackageChange() {
  const pkgSelect = document.getElementById('input-student-pkg');
  const feeInput = document.getElementById('input-student-fee');
  if (!pkgSelect || !feeInput) return;

  const selectedPkgName = pkgSelect.value;
  const pkgData = appState.packages.find(p => p.name === selectedPkgName);
  if (pkgData) {
    feeInput.value = pkgData.fee;
  }
}

function onBirthDateChange() {
  const bdateInput = document.getElementById('input-student-birthdate');
  const ageInput = document.getElementById('input-student-age');
  if (!bdateInput || !ageInput || !bdateInput.value) return;

  const dob = new Date(bdateInput.value);
  const diffMs = Date.now() - dob.getTime();
  const ageDate = new Date(diffMs);
  const ageYears = Math.abs(ageDate.getUTCFullYear() - 1970);
  if (!isNaN(ageYears) && ageYears >= 0 && ageYears < 100) {
    ageInput.value = `${ageYears} Tahun`;
  }
}

function handleSaveStudent(event) {
  event.preventDefault();
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;

  const editId = document.getElementById('student-edit-id').value.trim();
  const id = document.getElementById('input-student-id').value.trim();
  const rawName = document.getElementById('input-student-name').value.trim();
  const name = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(rawName) : rawName;
  const gender = document.getElementById('input-student-gender').value;
  const birthDate = document.getElementById('input-student-birthdate').value;
  const age = document.getElementById('input-student-age').value.trim();
  const rawParent = document.getElementById('input-student-parent').value.trim();
  const parent = rawParent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(rawParent) : rawParent) : '';
  const phone = document.getElementById('input-student-phone').value.trim();
  const pkg = document.getElementById('input-student-pkg').value;
  const rawSchedule = document.getElementById('input-student-schedule').value.trim();
  const schedule = rawSchedule ? (typeof formatIndonesianSchedule === 'function' ? formatIndonesianSchedule(rawSchedule) : rawSchedule) : '';
  const fee = parseInt(document.getElementById('input-student-fee').value, 10) || 0;
  const status = document.getElementById('input-student-status').value;
  const notes = document.getElementById('input-student-notes').value.trim();

  if (!id || !name) {
    showToast("ID Murid dan Nama Lengkap wajib diisi!", "error");
    return;
  }

  if (editId) {
    if (editId !== id && appState.students.some(s => s.id === id)) {
      showToast(`ID Murid ${id} sudah digunakan! Harap ganti dengan ID lain.`, "error");
      return;
    }
    if (typeof syncStudentPlacementFromModal === 'function') {
      const placementRes = syncStudentPlacementFromModal(id, name, editId);
      if (!placementRes.ok) {
        showToast(placementRes.error || "Kelas ini sudah penuh!", "error");
        return;
      }
    }
    // Update existing student
    const idx = appState.students.findIndex(s => s.id === editId);
    if (idx !== -1) {
      if (editId !== id) {
        appState.payments.forEach(p => {
          if (p && p.studentId === editId) p.studentId = id;
        });
        if (Array.isArray(appState.attendance)) {
          appState.attendance.forEach(sess => {
            if (sess && sess.records && Object.prototype.hasOwnProperty.call(sess.records, editId)) {
              sess.records[id] = sess.records[editId];
              delete sess.records[editId];
            }
          });
        }
      }
      appState.students[idx] = {
        ...appState.students[idx],
        id, name, gender, birthDate, age, parent, phone, pkg, schedule, fee, status, notes
      };
      if (typeof sortStudentsByIdAsc === 'function') {
        sortStudentsByIdAsc(appState.students);
      }
      showToast(`Data murid ${name} berhasil diperbarui!`, "success");
    }
  } else {
    // Check ID unique
    if (appState.students.some(s => s.id === id)) {
      showToast(`ID Murid ${id} sudah digunakan! Harap ganti dengan ID lain.`, "error");
      return;
    }
    if (typeof syncStudentPlacementFromModal === 'function') {
      const placementRes = syncStudentPlacementFromModal(id, name, '');
      if (!placementRes.ok) {
        showToast(placementRes.error || "Kelas ini sudah penuh!", "error");
        return;
      }
    }
    // Add new student
    appState.students.push({
      id, name, gender, birthDate, age, parent, phone, pkg, schedule, fee, status, notes
    });
    if (typeof sortStudentsByIdAsc === 'function') {
      sortStudentsByIdAsc(appState.students);
    }
    showToast(`Murid baru ${name} berhasil didaftarkan!`, "success");
  }

  saveState();
  closeModal('student-modal');
  renderStudents();
  renderDashboard();
  renderPayments();
  if (typeof renderAttendance === 'function') renderAttendance();
  if (typeof renderReports === 'function') renderReports();
  if (typeof renderAllCoachScheduleViews === 'function') renderAllCoachScheduleViews();
}

function confirmDeleteStudent(studentId) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const student = appState.students.find(s => s.id === studentId);
  if (!student) return;

  const displayName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name;
  if (confirm(`Apakah Anda yakin ingin menghapus murid "${displayName}" (${student.id})?\nCatatan: Semua data riwayat pembayaran murid ini tetap tersimpan.`)) {
    appState.students = appState.students.filter(s => s.id !== studentId);
    if (typeof removeStudentFromAllScheduleClasses === 'function') {
      removeStudentFromAllScheduleClasses(studentId);
    }
    saveState();
    showToast(`Murid ${displayName} telah dihapus.`, "info");
    renderStudents();
    renderDashboard();
    renderPayments();
    if (typeof renderAttendance === 'function') renderAttendance();
    if (typeof renderReports === 'function') renderReports();
    if (typeof renderAllCoachScheduleViews === 'function') renderAllCoachScheduleViews();
  }
}

// ============================================================================
// BULK & SPACED/RANDOM STUDENT ID MANAGER
// ============================================================================
const BULK_ID_ROLLBACK_KEY = 'AQUA_SPARTAN_ID_ROLLBACK_v1';
let bulkIdDraftMap = {};

function escapeStudentHtml(val) {
  return String(val == null ? '' : val).replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function formatAsStudentId(num) {
  const n = Math.max(1, parseInt(num, 10) || 1);
  return n >= 1000 ? `AS-${n}` : `AS-${String(n).padStart(3, '0')}`;
}

function hasValidBulkRollback() {
  try {
    const raw = localStorage.getItem(BULK_ID_ROLLBACK_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.reversePairs) && parsed.reversePairs.length > 0;
  } catch (e) {
    return false;
  }
}

function openBulkStudentIdModal() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  bulkIdDraftMap = {};
  (appState.students || []).forEach(s => {
    if (s && s.id) bulkIdDraftMap[s.id] = s.id;
  });

  const searchEl = document.getElementById('bulk-id-search');
  if (searchEl) searchEl.value = '';

  const rollbackBtn = document.getElementById('bulk-id-rollback-btn');
  if (rollbackBtn) {
    rollbackBtn.style.display = hasValidBulkRollback() ? '' : 'none';
  }

  renderBulkStudentIdRows();
  openModal('bulk-id-modal');
}

function resetBulkStudentIdDraft() {
  bulkIdDraftMap = {};
  (appState.students || []).forEach(s => {
    if (s && s.id) bulkIdDraftMap[s.id] = s.id;
  });
  renderBulkStudentIdRows();
  showToast("Draft dikembalikan ke ID saat ini.", "info");
}

/**
 * Generates irregular/spaced AS-XXX IDs preserving AS-001..003, skipping AS-004 so
 * the 4th active student starts at AS-005, maintaining 30 -> 32 gap, and keeping sibling phones grouped.
 */
function generateSpacedRandomStudentIds() {
  const students = Array.isArray(appState.students) ? [...appState.students] : [];
  if (students.length === 0) return;

  if (typeof sortStudentsByIdAsc === 'function') {
    sortStudentsByIdAsc(students);
  }

  const active = students.filter(s => s && s.status === 'Aktif');
  const others = students.filter(s => s && s.status !== 'Aktif');
  const nextDraft = {};

  let prevNum = 0;
  let prevPhone = '';
  let clusterRemaining = 3;

  active.forEach((s, idx) => {
    const cleanPhone = String(s.phone || '').replace(/\D/g, '');
    const sameSiblingPhone = idx >= 6 && cleanPhone.length >= 8 && cleanPhone === prevPhone;

    let assignedNum;
    if (idx === 0) {
      assignedNum = 1;
    } else if (idx === 1) {
      assignedNum = 2;
    } else if (idx === 2) {
      assignedNum = 3;
    } else if (idx === 3) {
      assignedNum = 5;
    } else if (idx === 4) {
      assignedNum = 6;
    } else if (idx === 5) {
      assignedNum = 7;
      clusterRemaining = 2 + Math.floor(Math.random() * 3);
    } else if (sameSiblingPhone) {
      assignedNum = prevNum + 1;
    } else if (clusterRemaining <= 0) {
      const gap = 1 + Math.floor(Math.random() * 2);
      assignedNum = prevNum + 1 + gap;
      clusterRemaining = 2 + Math.floor(Math.random() * 4);
    } else {
      assignedNum = prevNum + 1;
      clusterRemaining--;
    }

    if (idx >= 6 && !sameSiblingPhone && prevNum < 30 && assignedNum > 30) {
      assignedNum = 30;
    }
    if (idx >= 6 && assignedNum === 31) {
      assignedNum = 32;
    }

    nextDraft[s.id] = formatAsStudentId(assignedNum);
    prevNum = assignedNum;
    prevPhone = cleanPhone;
  });

  others.forEach((s, idx) => {
    const cleanPhone = String(s.phone || '').replace(/\D/g, '');
    const sameSiblingPhone = idx > 0 && cleanPhone.length >= 8 && cleanPhone === prevPhone;
    const gap = idx === 0 ? 2 : (sameSiblingPhone ? 0 : (Math.random() < 0.35 ? 1 : 0));
    let assignedNum = prevNum + 1 + gap;
    if (assignedNum === 31) assignedNum = 32;
    nextDraft[s.id] = formatAsStudentId(assignedNum);
    prevNum = assignedNum;
    prevPhone = cleanPhone;
  });

  bulkIdDraftMap = nextDraft;
  renderBulkStudentIdRows();
  showToast("Pratinjau ID acak/bercelah siap! Cek daftar lalu klik Simpan.", "info");
}

function getBulkIdValidation() {
  const students = Array.isArray(appState.students) ? appState.students : [];
  const counts = {};
  const pairs = [];
  const emptyOrigIds = new Set();
  let changedCount = 0;

  students.forEach(s => {
    if (!s || !s.id) return;
    const oldId = String(s.id).trim();
    const rawNew = Object.prototype.hasOwnProperty.call(bulkIdDraftMap, oldId) ? bulkIdDraftMap[oldId] : oldId;
    const newId = String(rawNew || '').trim();
    pairs.push({ oldId, newId });
    if (newId !== oldId) changedCount++;
    if (!newId) {
      emptyOrigIds.add(oldId);
    } else {
      counts[newId] = (counts[newId] || 0) + 1;
    }
  });

  const duplicateIds = new Set(Object.keys(counts).filter(id => counts[id] > 1));
  return { pairs, changedCount, duplicateIds, emptyOrigIds };
}

function updateBulkIdValidationUI() {
  const { changedCount, duplicateIds, emptyOrigIds } = getBulkIdValidation();
  const tbody = document.getElementById('bulk-id-tbody');
  if (tbody) {
    tbody.querySelectorAll('tr[data-orig-id]').forEach(row => {
      const origId = row.getAttribute('data-orig-id') || '';
      const input = row.querySelector('input[data-bulk-input]');
      const badge = row.querySelector('[data-bulk-badge]');
      if (!input) return;
      const val = input.value.trim();
      const isEmpty = !val;
      const isDup = !isEmpty && duplicateIds.has(val);
      const isChanged = !isEmpty && val !== origId;
      input.style.borderColor = (isEmpty || isDup) ? '#ef4444' : (isChanged ? '#0284c7' : '');
      input.style.background = (isEmpty || isDup) ? '#fef2f2' : (isChanged ? '#f0f9ff' : '');
      if (badge) {
        if (isEmpty) {
          badge.innerHTML = '<span style="color:#dc2626;font-size:0.72rem;font-weight:700;">Kosong!</span>';
        } else if (isDup) {
          badge.innerHTML = '<span style="color:#dc2626;font-size:0.72rem;font-weight:700;">Duplikat!</span>';
        } else if (isChanged) {
          badge.innerHTML = '<span style="color:#0284c7;font-size:0.72rem;font-weight:700;">Diubah</span>';
        } else {
          badge.innerHTML = '';
        }
      }
    });
  }

  const summaryEl = document.getElementById('bulk-id-summary');
  const saveBtn = document.getElementById('bulk-id-save-btn');
  const hasError = duplicateIds.size > 0 || emptyOrigIds.size > 0;
  if (summaryEl) {
    if (emptyOrigIds.size > 0) {
      summaryEl.style.color = '#dc2626';
      summaryEl.textContent = `⚠️ Ada ${emptyOrigIds.size} ID yang masih kosong.`;
    } else if (duplicateIds.size > 0) {
      summaryEl.style.color = '#dc2626';
      summaryEl.textContent = `⚠️ Ada ID ganda: ${Array.from(duplicateIds).slice(0, 4).join(', ')}`;
    } else {
      summaryEl.style.color = changedCount > 0 ? '#0369a1' : '#64748b';
      summaryEl.textContent = changedCount > 0
        ? `✓ ${changedCount} murid akan diubah ID-nya • Tidak ada bentrok`
        : 'Belum ada perubahan ID';
    }
  }
  if (saveBtn) {
    saveBtn.disabled = hasError;
  }
}

function onBulkIdInputChange(origId, value) {
  bulkIdDraftMap[origId] = String(value || '').trim();
  updateBulkIdValidationUI();
}

function shiftBulkIdDraftFrom(startOrigId, delta = 1) {
  const students = Array.isArray(appState.students) ? [...appState.students] : [];
  if (typeof sortStudentsByIdAsc === 'function') {
    sortStudentsByIdAsc(students);
  }
  const startIdx = students.findIndex(s => s && s.id === startOrigId);
  if (startIdx === -1) return;

  const startVal = Object.prototype.hasOwnProperty.call(bulkIdDraftMap, startOrigId) ? bulkIdDraftMap[startOrigId] : startOrigId;
  const thresholdNum = typeof parseStudentIdNumber === 'function' ? parseStudentIdNumber(startVal) : 0;

  students.forEach((s, idx) => {
    if (!s || !s.id) return;
    const curDraft = String(Object.prototype.hasOwnProperty.call(bulkIdDraftMap, s.id) ? bulkIdDraftMap[s.id] : s.id).trim();
    const curNum = typeof parseStudentIdNumber === 'function' ? parseStudentIdNumber(curDraft) : Number.MAX_SAFE_INTEGER;
    if (idx >= startIdx || (curNum >= thresholdNum && curNum < Number.MAX_SAFE_INTEGER)) {
      if (curNum < Number.MAX_SAFE_INTEGER) {
        bulkIdDraftMap[s.id] = formatAsStudentId(Math.max(1, curNum + delta));
      }
    }
  });

  renderBulkStudentIdRows();
}

function renderBulkStudentIdRows() {
  const tbody = document.getElementById('bulk-id-tbody');
  if (!tbody) return;

  const q = (document.getElementById('bulk-id-search')?.value || '').toLowerCase().trim();
  const students = Array.isArray(appState.students) ? appState.students : [];
  const filtered = students.filter(s => {
    if (!s) return false;
    if (!q) return true;
    const draft = String(Object.prototype.hasOwnProperty.call(bulkIdDraftMap, s.id) ? bulkIdDraftMap[s.id] : s.id);
    return s.id.toLowerCase().includes(q) ||
           draft.toLowerCase().includes(q) ||
           (s.name && s.name.toLowerCase().includes(q));
  });

  tbody.innerHTML = filtered.map(s => {
    const draftVal = Object.prototype.hasOwnProperty.call(bulkIdDraftMap, s.id) ? bulkIdDraftMap[s.id] : s.id;
    const displayName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.name) : s.name;
    const statusClass = s.status === 'Aktif' ? 'badge-active' : s.status === 'Cuti' ? 'badge-leave' : 'badge-inactive';
    const escOrig = escapeStudentHtml(s.id);
    const escDraft = escapeStudentHtml(draftVal);
    return `
      <tr data-orig-id="${escOrig}">
        <td style="font-weight:700;color:var(--slate-600);white-space:nowrap;">${escOrig}</td>
        <td>
          <div style="font-weight:700;color:var(--navy-950);">${escapeStudentHtml(displayName)}</div>
          <span class="badge ${statusClass}" style="font-size:0.68rem;margin-top:2px;">${escapeStudentHtml(s.status || 'Aktif')}</span>
        </td>
        <td>
          <div style="display:flex;align-items:center;gap:6px;">
            <input type="text" class="input-control" data-bulk-input="1"
              value="${escDraft}"
              data-student-id="${escOrig}"
              style="width:110px;padding:6px 8px;font-weight:700;"
              oninput="onBulkIdInputChange(this.getAttribute('data-student-id'), this.value)" />
            <span data-bulk-badge="1"></span>
          </div>
        </td>
        <td>
          <button type="button" class="btn btn-sm btn-outline" data-shift-id="${escOrig}" onclick="shiftBulkIdDraftFrom(this.getAttribute('data-shift-id'), 1)" title="Geser +1 mulai murid ini ke bawah">+1 ↓</button>
        </td>
      </tr>
    `;
  }).join('');

  updateBulkIdValidationUI();
}

/**
 * Atomically applies an array of { oldId, newId } mappings across students, payments, and attendance
 * in a single collision-free pass (safe even for cyclic shifts like AS-004->AS-005 and AS-005->AS-006).
 */
function applyStudentIdRemapping(stateObj, idPairs) {
  if (!stateObj || !Array.isArray(stateObj.students) || !Array.isArray(idPairs)) {
    throw new Error("Data murid tidak valid.");
  }

  const idMap = {};
  const oldIdsSet = new Set();
  const newIdsSet = new Set();
  let changed = 0;

  idPairs.forEach(({ oldId, newId }) => {
    const cleanOld = String(oldId || '').trim();
    const cleanNew = String(newId || '').trim();
    if (!cleanOld || !cleanNew) {
      throw new Error("Semua ID murid wajib diisi.");
    }
    if (newIdsSet.has(cleanNew)) {
      throw new Error(`ID Murid ${cleanNew} duplikat.`);
    }
    oldIdsSet.add(cleanOld);
    newIdsSet.add(cleanNew);
    idMap[cleanOld] = cleanNew;
    if (cleanOld !== cleanNew) changed++;
  });

  if (changed === 0) return 0;

  stateObj.students.forEach(s => {
    if (!s || !s.id) return;
    const oldId = String(s.id).trim();
    if (Object.prototype.hasOwnProperty.call(idMap, oldId)) {
      s.id = idMap[oldId];
    }
  });

  if (Array.isArray(stateObj.payments)) {
    stateObj.payments.forEach(p => {
      if (!p || typeof p !== 'object') return;
      const pid = String(p.studentId || '').trim();
      if (!pid) return;
      if (Object.prototype.hasOwnProperty.call(idMap, pid)) {
        p.studentId = idMap[pid];
      } else if (!oldIdsSet.has(pid) && newIdsSet.has(pid)) {
        p.studentId = `${pid} (Arsip)`;
      }
    });
  }

  if (Array.isArray(stateObj.attendance)) {
    stateObj.attendance.forEach(sess => {
      if (!sess || !sess.records || typeof sess.records !== 'object') return;
      const nextRecords = {};
      Object.entries(sess.records).forEach(([recKey, recVal]) => {
        if (Object.prototype.hasOwnProperty.call(idMap, recKey)) {
          nextRecords[idMap[recKey]] = recVal;
        } else if (!newIdsSet.has(recKey)) {
          nextRecords[recKey] = recVal;
        }
      });
      sess.records = nextRecords;
    });
  }

  if (stateObj.settings && Array.isArray(stateObj.settings.weeklyCoachSchedule)) {
    stateObj.settings.weeklyCoachSchedule.forEach(day => {
      if (!day || !Array.isArray(day.groups)) return;
      day.groups.forEach(g => {
        if (!g || !Array.isArray(g.students)) return;
        g.students.forEach(item => {
          if (item && typeof item === 'object' && item.studentId && Object.prototype.hasOwnProperty.call(idMap, item.studentId)) {
            item.studentId = idMap[item.studentId];
          }
        });
      });
    });
  }

  if (typeof sortStudentsByIdAsc === 'function') {
    sortStudentsByIdAsc(stateObj.students);
  }
  return changed;
}

function refreshAllViewsAfterBulkId() {
  renderStudents();
  renderDashboard();
  renderPayments();
  if (typeof renderAttendance === 'function') renderAttendance();
  if (typeof renderReports === 'function') renderReports();
  if (typeof renderAllCoachScheduleViews === 'function') renderAllCoachScheduleViews();
}

function applyBulkStudentIds() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const { pairs, changedCount, duplicateIds, emptyOrigIds } = getBulkIdValidation();
  if (emptyOrigIds.size > 0 || duplicateIds.size > 0) {
    showToast("Perbaiki dulu ID yang kosong atau ganda sebelum menyimpan.", "error");
    return;
  }
  if (changedCount === 0) {
    showToast("Belum ada perubahan ID untuk disimpan.", "info");
    return;
  }
  if (!confirm(`Terapkan perubahan ID untuk ${changedCount} murid sekarang?\n\nRiwayat pembayaran dan absensi tiap murid otomatis ikut dipindahkan ke ID barunya.`)) {
    return;
  }

  const autoBackup = document.getElementById('bulk-id-auto-backup');
  if (autoBackup && autoBackup.checked && typeof backupDatabaseJSON === 'function') {
    backupDatabaseJSON();
  }

  try {
    const applied = applyStudentIdRemapping(appState, pairs);
    try {
      const reversePairs = pairs.map(({ oldId, newId }) => ({ oldId: newId, newId: oldId }));
      localStorage.setItem(BULK_ID_ROLLBACK_KEY, JSON.stringify({
        savedAt: Date.now(),
        reversePairs
      }));
    } catch (e) {}
    saveState();
    refreshAllViewsAfterBulkId();
    closeModal('bulk-id-modal');
    showToast(`Berhasil memperbarui ${applied} ID murid beserta riwayat bayar & absensi!`, "success");
  } catch (err) {
    showToast(err.message || "Gagal memperbarui ID murid.", "error");
  }
}

function rollbackLastBulkStudentIds() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  try {
    const raw = localStorage.getItem(BULK_ID_ROLLBACK_KEY);
    if (!raw) {
      showToast("Tidak ada riwayat perubahan ID terakhir untuk dikembalikan.", "info");
      return;
    }
    const parsed = JSON.parse(raw);
    const reversePairs = Array.isArray(parsed && parsed.reversePairs) ? parsed.reversePairs : [];
    if (reversePairs.length === 0) {
      showToast("Data rollback tidak valid.", "error");
      return;
    }
    const currentIdSet = new Set((appState.students || []).map(s => String(s && s.id || '').trim()));
    const matchesCurrent = reversePairs.length === (appState.students || []).length &&
      reversePairs.every(p => currentIdSet.has(p.oldId));
    if (!matchesCurrent) {
      showToast("Daftar murid sudah berubah sejak ubah ID terakhir, rollback dibatalkan.", "error");
      return;
    }
    if (!confirm("Kembalikan seluruh ID murid ke kondisi sebelum perubahan massal terakhir?")) {
      return;
    }
    applyStudentIdRemapping(appState, reversePairs);
    localStorage.removeItem(BULK_ID_ROLLBACK_KEY);
    saveState();
    refreshAllViewsAfterBulkId();
    closeModal('bulk-id-modal');
    showToast("ID murid dikembalikan ke kondisi sebelum perubahan terakhir.", "info");
  } catch (err) {
    showToast(err.message || "Gagal mengembalikan ID sebelumnya.", "error");
  }
}
