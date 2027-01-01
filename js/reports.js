/**
 * Aqua Spartan Swimming Club - Reports & Executive Dashboard Engine
 */

function renderDashboard() {
  const activeStudents = appState.students.filter(s => s.status === 'Aktif');
  const monthPayments = appState.payments.filter(p => p.month === appState.activeMonth);

  const totalActive = activeStudents.length;
  const totalIncome = monthPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  // Count how many active students have paid for this month
  let paidCount = 0;
  activeStudents.forEach(s => {
    if (monthPayments.some(p => p.studentId === s.id)) {
      paidCount++;
    }
  });
  const unpaidCount = Math.max(0, totalActive - paidCount);
  const collectionRate = totalActive > 0 ? Math.round((paidCount / totalActive) * 100) : 0;

  // Potential monthly income if 100% paid
  const potentialIncome = activeStudents.reduce((sum, s) => sum + (Number(s.fee) || 0), 0);

  // Update UI Elements
  const elActive = document.getElementById('stat-total-students');
  if (elActive) elActive.textContent = totalActive;

  const elIncome = document.getElementById('stat-month-income');
  if (elIncome) elIncome.textContent = formatRupiah(totalIncome);

  const elPaid = document.getElementById('stat-paid-count');
  if (elPaid) elPaid.textContent = `${paidCount} Murid`;

  const elUnpaid = document.getElementById('stat-unpaid-count');
  if (elUnpaid) elUnpaid.textContent = `${unpaidCount} Murid`;

  const elRate = document.getElementById('stat-collection-rate');
  if (elRate) elRate.textContent = `${collectionRate}%`;

  const elRateBar = document.getElementById('stat-collection-bar');
  if (elRateBar) elRateBar.style.width = `${collectionRate}%`;

  const elTarget = document.getElementById('stat-potential-income');
  if (elTarget) elTarget.textContent = `Target: ${formatRupiah(potentialIncome)}`;

  renderDashboardBillingTable(activeStudents, monthPayments);
  if (typeof renderDashboardCoachScheduleSummary === 'function') {
    renderDashboardCoachScheduleSummary();
  }
}

function renderDashboardBillingTable(activeStudents, monthPayments) {
  const tbody = document.getElementById('dashboard-billing-tbody');
  if (!tbody) return;

  const filterStatus = document.getElementById('dash-filter-status')?.value || 'all';
  const searchQuery = (document.getElementById('dash-search-input')?.value || '').toLowerCase().trim();

  const list = activeStudents.filter(s => {
    const isPaid = monthPayments.some(p => p.studentId === s.id);
    const matchStatus = (filterStatus === 'all') ||
                        (filterStatus === 'paid' && isPaid) ||
                        (filterStatus === 'unpaid' && !isPaid);
    const matchSearch = s.name.toLowerCase().includes(searchQuery) ||
                        s.id.toLowerCase().includes(searchQuery) ||
                        (s.parent && s.parent.toLowerCase().includes(searchQuery));
    return matchStatus && matchSearch;
  });

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center;padding:28px;color:var(--slate-500);">
          Tidak ada data murid yang sesuai kriteria filter.
        </td>
      </tr>
    `;
    return;
  }

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
  tbody.innerHTML = list.map(s => {
    const payment = monthPayments.find(p => p.studentId === s.id);
    const isPaid = !!payment;
    const displayName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.name) : s.name;
    const displayParent = s.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.parent) : s.parent) : '-';
    const displaySchedule = s.schedule ? (typeof formatIndonesianSchedule === 'function' ? formatIndonesianSchedule(s.schedule) : s.schedule) : '-';
    const escStudentId = esc(s.id);
    const escPaymentId = payment ? esc(payment.id) : '';

    return `
      <tr>
        <td style="font-weight:700;color:var(--navy-900);white-space:nowrap;">${escStudentId}</td>
        <td>
          <div style="font-weight:700;color:var(--navy-950);">${esc(displayName)}</div>
          <div style="font-size:0.75rem;color:var(--slate-500);">${esc(displayParent)} • ${esc(s.phone || '-')}</div>
        </td>
        <td>
          <span class="badge badge-package">${esc(s.pkg)}</span>
        </td>
        <td>${esc(displaySchedule)}</td>
        <td style="font-weight:700;color:var(--navy-900);">${esc(formatRupiah(s.fee))}</td>
        <td>
          <span class="badge ${isPaid ? 'badge-paid' : 'badge-unpaid'}">
            ${isPaid ? '✓ Lunas' : '✕ Belum Bayar'}
          </span>
          ${isPaid ? `<div style="font-size:0.72rem;color:var(--slate-500);margin-top:2px;">${escPaymentId}</div>` : ''}
        </td>
        <td>
          <div class="table-actions">
            ${isPaid ? `
              <button class="btn btn-sm btn-outline" title="Cetak Kuitansi" data-payment-id="${escPaymentId}" onclick="openReceiptModal(this.getAttribute('data-payment-id'))">
                📄 Kuitansi
              </button>
              <button class="btn btn-sm btn-whatsapp" title="Kirim Kuitansi PDF via WhatsApp" data-payment-id="${escPaymentId}" onclick="sendReceiptPdfToWhatsApp(this.getAttribute('data-payment-id'))">
                📄 Kirim PDF WA
              </button>
            ` : `
              <button class="btn btn-sm btn-accent" title="Catat Pembayaran SPP" data-student-id="${escStudentId}" onclick="openPaymentForStudent(this.getAttribute('data-student-id'))">
                💳 Bayar Sekarang
              </button>
              <button class="btn btn-sm btn-whatsapp" title="Kirim Pengingat Tagihan SPP ke WA" data-student-id="${escStudentId}" onclick="sendWhatsAppReminder(this.getAttribute('data-student-id'))">
                📲 Kirim Tagihan
              </button>
            `}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// FINANCIAL REPORTS TAB & REVENUE CHART
function renderReports() {
  renderRevenueChart();
  renderPackageBreakdown();
  renderPaymentMethodBreakdown();
  renderMonthlyTransactionsTable();
}

function renderRevenueChart() {
  const canvas = document.getElementById('revenue-chart-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.parentElement.clientWidth || 700;
  const height = 280;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  ctx.scale(dpr, dpr);

  // Calculate past 6 months
  const months = [];
  const [currYr, currMo] = appState.activeMonth.split("-").map(Number);
  for (let i = 5; i >= 0; i--) {
    let y = currYr;
    let m = currMo - i;
    while (m <= 0) { m += 12; y--; }
    months.push(`${y}-${String(m).padStart(2, '0')}`);
  }

  const totals = months.map(ym => {
    return appState.payments
      .filter(p => p.month === ym)
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  });

  const maxVal = Math.max(...totals, 1000000) * 1.15;
  const isCompact = width < 460;
  const padLeft = isCompact ? 50 : 70;
  const padRight = isCompact ? 12 : 30;
  const padTop = 30;
  const padBottom = isCompact ? 48 : 45;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  // Background grid
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#64748b';
  ctx.font = isCompact ? '10px sans-serif' : '11px sans-serif';

  const gridSteps = 4;
  for (let g = 0; g <= gridSteps; g++) {
    const yVal = (maxVal / gridSteps) * g;
    const yPos = padTop + chartH - (g / gridSteps) * chartH;

    ctx.beginPath();
    ctx.moveTo(padLeft, yPos);
    ctx.lineTo(width - padRight, yPos);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillText((yVal / 1000000).toFixed(1) + ' Jt', padLeft - 8, yPos + 4);
  }

  // Draw Bars
  const barWidth = Math.min(chartW / months.length * 0.45, 52);
  const colWidth = chartW / months.length;

  months.forEach((ym, idx) => {
    const val = totals[idx];
    const barH = (val / maxVal) * chartH;
    const x = padLeft + (idx * colWidth) + (colWidth - barWidth) / 2;
    const y = padTop + chartH - barH;

    // Gradient bar
    const isCurrent = (ym === appState.activeMonth);
    const grad = ctx.createLinearGradient(0, y, 0, padTop + chartH);
    if (isCurrent) {
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(1, '#0c4a6e');
    } else {
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(1, '#0284c7');
    }

    ctx.fillStyle = grad;
    roundRect(ctx, x, y, barWidth, barH, 6);
    ctx.fill();

    // Value on top of bar
    if (val > 0) {
      ctx.fillStyle = isCurrent ? '#0369a1' : '#475569';
      ctx.font = isCompact ? 'bold 10px sans-serif' : 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText((val / 1000).toLocaleString('id-ID') + 'k', x + barWidth / 2, y - 6);
    }

    // Label on bottom
    const moShort = formatMonthLabel(ym).split(' ')[0].slice(0, 3);
    const yrShort = ym.slice(2, 4);
    ctx.fillStyle = isCurrent ? '#0f172a' : '#64748b';
    ctx.font = isCurrent ? (isCompact ? 'bold 10px sans-serif' : 'bold 11px sans-serif') : (isCompact ? '10px sans-serif' : '11px sans-serif');
    ctx.textAlign = 'center';
    if (isCompact) {
      ctx.fillText(moShort, x + barWidth / 2, height - padBottom + 16);
      ctx.fillText("'" + yrShort, x + barWidth / 2, height - padBottom + 28);
    } else {
      ctx.fillText(moShort + ' ' + yrShort, x + barWidth / 2, height - padBottom + 18);
    }
  });
}

function roundRect(ctx, x, y, width, height, radius) {
  if (height < 2) height = 2;
  if (width < 2 * radius) radius = width / 2;
  if (height < 2 * radius) radius = height / 2;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, 0);
  ctx.arcTo(x, y + height, x, y, 0);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function renderPackageBreakdown() {
  const container = document.getElementById('package-breakdown-list');
  if (!container) return;

  const pkgMap = {};
  appState.packages.forEach(p => {
    pkgMap[p.name] = { count: 0, totalFee: 0 };
  });

  appState.students.filter(s => s.status === 'Aktif').forEach(s => {
    if (!pkgMap[s.pkg]) pkgMap[s.pkg] = { count: 0, totalFee: 0 };
    pkgMap[s.pkg].count++;
    pkgMap[s.pkg].totalFee += Number(s.fee) || 0;
  });

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
  container.innerHTML = Object.entries(pkgMap).map(([name, data]) => {
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;margin-bottom:8px;">
        <div>
          <div style="font-weight:700;color:var(--navy-950);">${esc(name)}</div>
          <div style="font-size:0.78rem;color:var(--slate-500);">${esc(data.count)} Murid Aktif</div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:800;color:#0284c7;">${esc(formatRupiah(data.totalFee))}</div>
          <div style="font-size:0.72rem;color:var(--slate-500);">/ bulan</div>
        </div>
      </div>
    `;
  }).join('');
}

function renderPaymentMethodBreakdown() {
  const container = document.getElementById('payment-method-breakdown-list');
  if (!container) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
  const monthPayments = appState.payments.filter(p => p.month === appState.activeMonth);
  if (monthPayments.length === 0) {
    container.innerHTML = `<div style="font-size:0.84rem;color:var(--slate-500);padding:8px 0;">Belum ada pemasukan yang tercatat di bulan ${esc(formatMonthLabel(appState.activeMonth))}.</div>`;
    return;
  }

  const byMethod = new Map();
  monthPayments.forEach(p => {
    const key = String(p.method || 'Tunai').trim() || 'Tunai';
    const curr = byMethod.get(key) || { count: 0, total: 0 };
    curr.count += 1;
    curr.total += Number(p.amount) || 0;
    byMethod.set(key, curr);
  });

  const sorted = Array.from(byMethod.entries()).sort((a, b) => b[1].total - a[1].total);
  container.innerHTML = sorted.map(([methodName, data]) => {
    const meta = typeof getPaymentMethodMeta === 'function'
      ? getPaymentMethodMeta(methodName)
      : { icon: '💳', badgeClass: 'pay-badge-bank' };
    return `
      <div class="method-breakdown-item">
        <div class="method-breakdown-head">
          <span class="pay-method-badge ${esc(meta.badgeClass)}">${esc(meta.icon)} ${esc(methodName)}</span>
          <span style="font-size:0.76rem;color:var(--slate-500);">${esc(data.count)} transaksi</span>
        </div>
        <div class="method-breakdown-total">${esc(formatRupiah(data.total))}</div>
      </div>
    `;
  }).join('');
}

function renderMonthlyTransactionsTable() {
  const tbody = document.getElementById('report-monthly-tbody');
  if (!tbody) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
  const monthPayments = appState.payments.filter(p => p.month === appState.activeMonth);
  if (monthPayments.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center;padding:24px;color:var(--slate-500);">
          Belum ada pemasukan yang tercatat di bulan ${esc(formatMonthLabel(appState.activeMonth))}.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = monthPayments.map((p, idx) => {
    const student = appState.students.find(s => s.id === p.studentId);
    const stuName = student ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name) : p.studentId;
    const methodText = p.method || 'Tunai';
    const meta = typeof getPaymentMethodMeta === 'function'
      ? getPaymentMethodMeta(methodText)
      : { icon: '💳', badgeClass: 'pay-badge-bank' };
    return `
      <tr>
        <td>${idx + 1}</td>
        <td style="font-weight:700;color:#0284c7;">${esc(p.id)}</td>
        <td>${esc(formatDateIndo(p.date))}</td>
        <td style="font-weight:600;">${esc(stuName)} (${esc(p.studentId)})</td>
        <td><span class="pay-method-badge ${esc(meta.badgeClass)}">${esc(meta.icon)} ${esc(methodText)}</span></td>
        <td style="font-weight:800;color:var(--emerald-600);">${esc(formatRupiah(p.amount))}</td>
      </tr>
    `;
  }).join('');
}

// =========================================================================
// EXCEL (.XLSX) EXPORT ENGINE FOR REPORTS CENTER
// =========================================================================
function getReportExportDateTag() {
  if (typeof getLocalDateStr === 'function') return getLocalDateStr();
  return new Date().toISOString().slice(0, 10);
}

function getExportClubName() {
  return (appState.settings && appState.settings.clubName) || 'Aqua Spartan Swimming Club';
}

function buildMonthlyBillingSheetSpec() {
  const activeStudents = appState.students.filter(s => s.status === 'Aktif');
  const monthPayments = appState.payments.filter(p => p.month === appState.activeMonth);
  const periodLabel = typeof formatMonthLabel === 'function' ? formatMonthLabel(appState.activeMonth) : appState.activeMonth;

  let paidCount = 0;
  const rows = activeStudents.map(s => {
    const pay = monthPayments.find(p => p.studentId === s.id);
    const isPaid = !!pay;
    if (isPaid) paidCount++;
    const stuName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.name) : s.name;
    const stuParent = s.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.parent) : s.parent) : '';
    return [
      String(s.id || ''),
      stuName,
      stuParent || '-',
      String(s.phone || '-'),
      String(s.pkg || '-'),
      Number(s.fee) || 0,
      isPaid ? 'LUNAS' : 'BELUM BAYAR',
      pay ? String(pay.id || '-') : '-',
      pay ? String(pay.date || '-') : '-',
      pay ? (Number(pay.amount) || 0) : 0,
      pay ? String(pay.method || '-') : '-'
    ];
  });

  const unpaidCount = Math.max(0, activeStudents.length - paidCount);
  return {
    name: `Rekap SPP ${appState.activeMonth}`,
    title: `REKAP PEMBAYARAN SPP — ${getExportClubName().toUpperCase()}`,
    subtitle: `Periode: ${periodLabel} • Total Murid Aktif: ${activeStudents.length} (Lunas: ${paidCount}, Belum Bayar: ${unpaidCount}) • Diekspor: ${new Date().toLocaleString('id-ID')}`,
    totalLabelCol: 1,
    columns: [
      { header: 'ID Murid', type: 'text', align: 'center', width: 12 },
      { header: 'Nama Lengkap', type: 'text', width: 24 },
      { header: 'Orang Tua / Wali', type: 'text', width: 22 },
      { header: 'No. WhatsApp', type: 'text', width: 16 },
      { header: 'Paket', type: 'text', width: 18 },
      { header: 'Tarif SPP', type: 'currency', sumTotal: true, width: 16 },
      { header: 'Status Pembayaran', type: 'status', width: 18 },
      { header: 'No. Kuitansi', type: 'text', align: 'center', width: 18 },
      { header: 'Tanggal Bayar', type: 'text', align: 'center', width: 15 },
      { header: 'Nominal Terbayar', type: 'currency', sumTotal: true, width: 18 },
      { header: 'Metode Bayar', type: 'text', align: 'center', width: 26 }
    ],
    rows
  };
}

function buildPaymentsSheetSpec() {
  const sorted = [...appState.payments].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const rows = sorted.map((p, idx) => {
    const stu = appState.students.find(s => s.id === p.studentId);
    const stuName = stu
      ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(stu.name) : stu.name)
      : p.studentId;
    return [
      idx + 1,
      String(p.id || ''),
      String(p.studentId || ''),
      stuName,
      String(p.month || ''),
      String(p.date || ''),
      Number(p.amount) || 0,
      String(p.method || ''),
      String(p.note || '')
    ];
  });

  return {
    name: 'Riwayat Pembayaran',
    title: `RIWAYAT TRANSAKSI PEMBAYARAN SPP — ${getExportClubName().toUpperCase()}`,
    subtitle: `Total Transaksi: ${rows.length} • Diekspor: ${new Date().toLocaleString('id-ID')}`,
    totalLabelCol: 3,
    columns: [
      { header: 'No', type: 'int', width: 7 },
      { header: 'No. Kuitansi', type: 'text', align: 'center', width: 18 },
      { header: 'ID Murid', type: 'text', align: 'center', width: 12 },
      { header: 'Nama Murid', type: 'text', width: 24 },
      { header: 'Bulan Tagihan', type: 'text', align: 'center', width: 15 },
      { header: 'Tanggal Bayar', type: 'text', align: 'center', width: 15 },
      { header: 'Nominal', type: 'currency', sumTotal: true, width: 17 },
      { header: 'Metode', type: 'text', align: 'center', width: 26 },
      { header: 'Catatan', type: 'text', width: 28 }
    ],
    rows
  };
}

function buildStudentsSheetSpec() {
  const rows = appState.students.map(s => {
    const stuName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.name) : s.name;
    const stuParent = s.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.parent) : s.parent) : '';
    const stuSchedule = s.schedule ? (typeof formatIndonesianSchedule === 'function' ? formatIndonesianSchedule(s.schedule) : s.schedule) : '';
    const ageVal = (s.age !== undefined && s.age !== null && s.age !== '' && Number.isFinite(Number(s.age))) ? Number(s.age) : '';
    return [
      String(s.id || ''),
      stuName,
      String(s.gender || '-'),
      ageVal,
      stuParent || '-',
      String(s.phone || '-'),
      String(s.pkg || '-'),
      stuSchedule || '-',
      Number(s.fee) || 0,
      String(s.status || 'Aktif'),
      String(s.notes || '')
    ];
  });

  const activeCount = appState.students.filter(s => s.status === 'Aktif').length;
  return {
    name: 'Master Data Murid',
    title: `MASTER DATA MURID / ATLET — ${getExportClubName().toUpperCase()}`,
    subtitle: `Total Murid: ${rows.length} (Aktif: ${activeCount}) • Diekspor: ${new Date().toLocaleString('id-ID')}`,
    totalLabelCol: 1,
    columns: [
      { header: 'ID Murid', type: 'text', align: 'center', width: 12 },
      { header: 'Nama Lengkap', type: 'text', width: 24 },
      { header: 'Jenis Kelamin', type: 'text', align: 'center', width: 14 },
      { header: 'Usia', type: 'int', width: 8 },
      { header: 'Nama Orang Tua', type: 'text', width: 22 },
      { header: 'No. WhatsApp', type: 'text', width: 16 },
      { header: 'Paket', type: 'text', width: 18 },
      { header: 'Jadwal Latihan', type: 'text', width: 22 },
      { header: 'Tarif SPP', type: 'currency', sumTotal: true, width: 16 },
      { header: 'Status', type: 'status', width: 13 },
      { header: 'Catatan', type: 'text', width: 28 }
    ],
    rows
  };
}

function buildAttendanceSheetSpec() {
  const sessions = [...(Array.isArray(appState.attendance) ? appState.attendance : [])]
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(a.session || '').localeCompare(String(b.session || '')));

  const rows = [];
  let hadirTotal = 0;
  sessions.forEach(sess => {
    const records = (sess && sess.records && typeof sess.records === 'object') ? sess.records : {};
    Object.entries(records).forEach(([studentId, rawStatus]) => {
      const stu = appState.students.find(s => s.id === studentId);
      const stuName = stu
        ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(stu.name) : stu.name)
        : studentId;
      const statusLabel = typeof normalizeAttendanceStatusLabel === 'function'
        ? normalizeAttendanceStatusLabel(rawStatus)
        : String(rawStatus || '-');
      if (statusLabel === 'Hadir') hadirTotal++;
      rows.push([
        String(sess.date || ''),
        String(sess.session || ''),
        String(sess.coach || '-'),
        String(studentId || ''),
        stuName,
        stu ? String(stu.pkg || '-') : '-',
        statusLabel
      ]);
    });
  });

  return {
    name: 'Rekap Absensi',
    title: `REKAP ABSENSI LATIHAN — ${getExportClubName().toUpperCase()}`,
    subtitle: `Total Sesi: ${sessions.length} • Total Catatan Kehadiran: ${rows.length} (Hadir: ${hadirTotal}) • Diekspor: ${new Date().toLocaleString('id-ID')}`,
    columns: [
      { header: 'Tanggal', type: 'text', align: 'center', width: 14 },
      { header: 'Sesi Latihan', type: 'text', align: 'center', width: 16 },
      { header: 'Pelatih', type: 'text', width: 20 },
      { header: 'ID Murid', type: 'text', align: 'center', width: 12 },
      { header: 'Nama Murid', type: 'text', width: 24 },
      { header: 'Paket', type: 'text', width: 18 },
      { header: 'Status Kehadiran', type: 'status', width: 18 }
    ],
    rows
  };
}

function runExcelExport(sheets, filename, successMsg) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  if (typeof downloadWorkbookXlsx !== 'function') {
    showToast('Modul export Excel belum dimuat. Muat ulang halaman.', 'error');
    return false;
  }
  downloadWorkbookXlsx(sheets, filename);
  showToast(successMsg, 'success');
  return true;
}

function exportAllReportsExcel() {
  const sheets = [
    buildMonthlyBillingSheetSpec(),
    buildPaymentsSheetSpec(),
    buildStudentsSheetSpec(),
    buildAttendanceSheetSpec()
  ];
  return runExcelExport(
    sheets,
    `Laporan_Lengkap_Aqua_Spartan_${appState.activeMonth || getReportExportDateTag()}.xlsx`,
    'Semua laporan (4 sheet) berhasil diexport ke 1 file Excel (.xlsx)!'
  );
}

function exportStudentsExcel() {
  return runExcelExport(
    [buildStudentsSheetSpec()],
    `Data_Murid_Aqua_Spartan_${getReportExportDateTag()}.xlsx`,
    'Data Murid berhasil diexport ke Excel (.xlsx)!'
  );
}

function exportPaymentsExcel() {
  return runExcelExport(
    [buildPaymentsSheetSpec()],
    `Data_Pembayaran_Aqua_Spartan_${getReportExportDateTag()}.xlsx`,
    'Data Pembayaran berhasil diexport ke Excel (.xlsx)!'
  );
}

function exportMonthlyBillingExcel() {
  return runExcelExport(
    [buildMonthlyBillingSheetSpec()],
    `Rekap_SPP_${appState.activeMonth || getReportExportDateTag()}_Aqua_Spartan.xlsx`,
    'Rekap SPP Bulanan berhasil diexport ke Excel (.xlsx)!'
  );
}

function exportAttendanceExcel() {
  return runExcelExport(
    [buildAttendanceSheetSpec()],
    `Rekap_Absensi_Aqua_Spartan_${getReportExportDateTag()}.xlsx`,
    'Rekap Absensi Latihan berhasil diexport ke Excel (.xlsx)!'
  );
}

// Backward-compatible aliases routed to Excel (.xlsx)
function exportStudentsCSV() {
  return exportStudentsExcel();
}

function exportPaymentsCSV() {
  return exportPaymentsExcel();
}

function exportMonthlyBillingCSV() {
  return exportMonthlyBillingExcel();
}
