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
    return `
      <tr>
        <td>${idx + 1}</td>
        <td style="font-weight:700;color:#0284c7;">${esc(p.id)}</td>
        <td>${esc(formatDateIndo(p.date))}</td>
        <td style="font-weight:600;">${esc(stuName)} (${esc(p.studentId)})</td>
        <td>${esc(p.method)}</td>
        <td style="font-weight:800;color:var(--emerald-600);">${esc(formatRupiah(p.amount))}</td>
      </tr>
    `;
  }).join('');
}

// CSV EXPORT FUNCTIONS (with formula-injection sanitization)
function exportStudentsCSV() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const csvCell = typeof sanitizeCsvCell === 'function' ? sanitizeCsvCell : (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  let csv = "ID Murid,Nama Lengkap,Jenis Kelamin,Usia,Nama Orang Tua,No Telepon,Paket,Jadwal,Tarif SPP,Status,Catatan\n";
  appState.students.forEach(s => {
    const stuName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.name) : s.name;
    const stuParent = s.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.parent) : s.parent) : '';
    const stuSchedule = s.schedule ? (typeof formatIndonesianSchedule === 'function' ? formatIndonesianSchedule(s.schedule) : s.schedule) : '';
    csv += [
      csvCell(s.id),
      csvCell(stuName),
      csvCell(s.gender || ''),
      csvCell(s.age || ''),
      csvCell(stuParent),
      csvCell(s.phone || ''),
      csvCell(s.pkg),
      csvCell(stuSchedule),
      Number(s.fee) || 0,
      csvCell(s.status),
      csvCell(s.notes || '')
    ].join(',') + "\n";
  });
  downloadCSV(csv, `Data_Murid_Aqua_Spartan_${new Date().toISOString().slice(0, 10)}.csv`);
  showToast("Data Murid berhasil diexport ke CSV!", "success");
}

function exportPaymentsCSV() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const csvCell = typeof sanitizeCsvCell === 'function' ? sanitizeCsvCell : (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  let csv = "No Kuitansi,ID Murid,Nama Murid,Bulan Tagihan,Tanggal Bayar,Nominal,Metode,Catatan\n";
  appState.payments.forEach(p => {
    const stu = appState.students.find(s => s.id === p.studentId);
    const stuName = stu ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(stu.name) : stu.name) : p.studentId;
    csv += [
      csvCell(p.id),
      csvCell(p.studentId),
      csvCell(stuName),
      csvCell(p.month),
      csvCell(p.date),
      Number(p.amount) || 0,
      csvCell(p.method),
      csvCell(p.note || '')
    ].join(',') + "\n";
  });
  downloadCSV(csv, `Data_Pembayaran_Aqua_Spartan_${new Date().toISOString().slice(0, 10)}.csv`);
  showToast("Data Pembayaran berhasil diexport ke CSV!", "success");
}

function exportMonthlyBillingCSV() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const csvCell = typeof sanitizeCsvCell === 'function' ? sanitizeCsvCell : (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const activeStudents = appState.students.filter(s => s.status === 'Aktif');
  const monthPayments = appState.payments.filter(p => p.month === appState.activeMonth);

  let csv = `Rekap Pembayaran SPP Bulan ${formatMonthLabel(appState.activeMonth)}\n`;
  csv += "ID Murid,Nama Lengkap,Orang Tua,No WhatsApp,Paket,Tarif SPP,Status Pembayaran,No Kuitansi,Tanggal Bayar,Metode\n";

  activeStudents.forEach(s => {
    const pay = monthPayments.find(p => p.studentId === s.id);
    const isPaid = !!pay;
    const stuName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.name) : s.name;
    const stuParent = s.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.parent) : s.parent) : '';
    csv += [
      csvCell(s.id),
      csvCell(stuName),
      csvCell(stuParent),
      csvCell(s.phone || ''),
      csvCell(s.pkg),
      Number(s.fee) || 0,
      csvCell(isPaid ? 'LUNAS' : 'BELUM BAYAR'),
      csvCell(pay ? pay.id : '-'),
      csvCell(pay ? pay.date : '-'),
      csvCell(pay ? pay.method : '-')
    ].join(',') + "\n";
  });

  downloadCSV(csv, `Rekap_SPP_${appState.activeMonth}_Aqua_Spartan.csv`);
  showToast("Rekap SPP Bulanan berhasil diexport!", "success");
}

function downloadCSV(csvContent, filename) {
  const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
