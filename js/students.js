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

    return `
      <tr>
        <td style="font-weight:700;color:var(--navy-900);white-space:nowrap;">${s.id}</td>
        <td>
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:36px;height:36px;border-radius:50%;background:#e0f2fe;color:#0284c7;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:0.85rem;border:1px solid #bae6fd;">
              ${initials}
            </div>
            <div>
              <div style="font-weight:700;color:var(--navy-950);">${displayName}</div>
              <div style="font-size:0.75rem;color:var(--slate-500);">${s.gender || 'Atlet'} • ${s.age || '-'}</div>
            </div>
          </div>
        </td>
        <td>
          <div style="font-weight:600;">${displayParent}</div>
          <div style="font-size:0.78rem;color:var(--slate-500);">${s.phone || '-'}</div>
        </td>
        <td>
          <span class="badge badge-package">${s.pkg}</span>
          <div style="font-size:0.75rem;color:var(--slate-500);margin-top:4px;">${displaySchedule}</div>
        </td>
        <td style="font-weight:700;color:var(--navy-900);">${formatRupiah(s.fee)}</td>
        <td>
          <span class="badge ${s.status === 'Aktif' ? 'badge-active' : s.status === 'Cuti' ? 'badge-leave' : 'badge-inactive'}">
            ${s.status}
          </span>
        </td>
        <td>
          <span class="badge ${isPaid ? 'badge-paid' : 'badge-unpaid'}">
            ${isPaid ? '✓ Lunas' : '✕ Belum Bayar'}
          </span>
        </td>
        <td>
          <div class="table-actions">
            <button class="btn btn-sm btn-outline" title="Kartu Anggota Digital" onclick="openMemberCardModal('${s.id}')">
              🪪 Kartu
            </button>
            <button class="btn btn-sm ${isPaid ? 'btn-outline' : 'btn-accent'}" title="Bayar SPP" onclick="openPaymentForStudent('${s.id}')">
              💳 Bayar
            </button>
            <button class="btn btn-sm btn-whatsapp" title="Hubungi Orang Tua di WhatsApp" onclick="sendWhatsAppDirect('${s.id}')">
              📲 WA
            </button>
            <button class="btn btn-sm btn-outline" title="Edit Data Murid" onclick="openEditStudentModal('${s.id}')">
              ✏️
            </button>
            <button class="btn btn-sm btn-danger-outline" title="Hapus Murid" onclick="confirmDeleteStudent('${s.id}')">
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

  openModal('student-modal');
}

function openEditStudentModal(studentId) {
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
      if (typeof resequenceStudentsAndReferences === 'function') {
        resequenceStudentsAndReferences(appState);
      }
      showToast(`Data murid ${name} berhasil diperbarui!`, "success");
    }
  } else {
    // Check ID unique
    if (appState.students.some(s => s.id === id)) {
      showToast(`ID Murid ${id} sudah digunakan! Harap ganti dengan ID lain.`, "error");
      return;
    }
    // Add new student
    appState.students.push({
      id, name, gender, birthDate, age, parent, phone, pkg, schedule, fee, status, notes
    });
    if (typeof resequenceStudentsAndReferences === 'function') {
      resequenceStudentsAndReferences(appState);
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
}

function confirmDeleteStudent(studentId) {
  const student = appState.students.find(s => s.id === studentId);
  if (!student) return;

  const displayName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name;
  if (confirm(`Apakah Anda yakin ingin menghapus murid "${displayName}" (${student.id})?\nCatatan: Semua data riwayat pembayaran murid ini tetap tersimpan dan nomor urut murid lain akan dirapikan otomatis.`)) {
    appState.payments.forEach(p => {
      if (p && p.studentId === studentId) {
        p.studentId = `${student.id} • ${displayName} (Dihapus)`;
      }
    });
    if (Array.isArray(appState.attendance)) {
      appState.attendance.forEach(sess => {
        if (sess && sess.records && Object.prototype.hasOwnProperty.call(sess.records, studentId)) {
          delete sess.records[studentId];
        }
      });
    }
    appState.students = appState.students.filter(s => s.id !== studentId);
    if (typeof resequenceStudentsAndReferences === 'function') {
      resequenceStudentsAndReferences(appState);
    }
    saveState();
    showToast(`Murid ${displayName} telah dihapus & nomor urut dirapikan.`, "info");
    renderStudents();
    renderDashboard();
    renderPayments();
    if (typeof renderAttendance === 'function') renderAttendance();
    if (typeof renderReports === 'function') renderReports();
  }
}
