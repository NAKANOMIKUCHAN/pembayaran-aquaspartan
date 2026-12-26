/**
 * Aqua Spartan Swimming Club - SPP Payment & Billing Module
 */

function refreshPaymentMethodFilterOptions() {
  const filterSel = document.getElementById('filter-payment-method');
  if (!filterSel || typeof renderPaymentMethodSelectOptions !== 'function') return;
  const extraMethods = Array.isArray(appState.payments)
    ? appState.payments.map(p => p && p.method).filter(Boolean)
    : [];
  renderPaymentMethodSelectOptions(filterSel, {
    includeAll: true,
    allLabel: 'Semua Metode Bayar',
    includeGroupFilters: true,
    extraMethods
  });
}

function renderPayments() {
  const tbody = document.getElementById('payments-tbody');
  if (!tbody) return;

  refreshPaymentMethodFilterOptions();

  const monthSel = document.getElementById('filter-payment-month-num');
  const yearSel = document.getElementById('filter-payment-year');
  if (monthSel && monthSel.options.length === 0 && typeof populateMonthSelect === 'function') {
    populateMonthSelect(monthSel, true, 'Semua Bulan');
    monthSel.value = 'all';
  }
  if (yearSel && typeof populateYearSelect === 'function') {
    const prevYear = yearSel.value || 'all';
    populateYearSelect(yearSel, true, 'Semua Tahun');
    yearSel.value = Array.from(yearSel.options).some(o => o.value === prevYear) ? prevYear : 'all';
  }

  const searchQuery = (document.getElementById('search-payment-input')?.value || '').toLowerCase().trim();
  const monthFilter = monthSel?.value || 'all';
  const yearFilter = yearSel?.value || 'all';
  const methodFilter = document.getElementById('filter-payment-method')?.value || 'all';

  const filtered = appState.payments.filter(p => {
    const student = appState.students.find(s => s.id === p.studentId);
    const stuName = student ? student.name.toLowerCase() : '';
    const matchSearch = p.id.toLowerCase().includes(searchQuery) ||
                        p.studentId.toLowerCase().includes(searchQuery) ||
                        stuName.includes(searchQuery) ||
                        (p.note && p.note.toLowerCase().includes(searchQuery));
    const [pYear, pMonthNum] = String(p.month || '').split('-');
    const matchMonth = (monthFilter === 'all') || (pMonthNum === monthFilter);
    const matchYear = (yearFilter === 'all') || (pYear === yearFilter);
    const matchMethod = typeof matchesPaymentMethodFilter === 'function'
      ? matchesPaymentMethodFilter(p.method, methodFilter)
      : ((methodFilter === 'all') || (p.method === methodFilter));
    return matchSearch && matchMonth && matchYear && matchMethod;
  });

  // Sort by date newest first
  filtered.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));

  // Update summary metrics
  const totalCountEl = document.getElementById('stat-payment-count');
  if (totalCountEl) totalCountEl.textContent = filtered.length;

  const totalNominal = filtered.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const totalNominalEl = document.getElementById('stat-payment-total');
  if (totalNominalEl) totalNominalEl.textContent = formatRupiah(totalNominal);

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center;padding:36px;color:var(--slate-500);">
          <div style="font-size:2rem;margin-bottom:8px;">🧾</div>
          <p style="font-weight:600;">Belum ada catatan transaksi pembayaran yang cocok.</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(p => {
    const student = appState.students.find(s => s.id === p.studentId);
    const stuName = student ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name) : p.studentId;
    const stuPkg = student ? student.pkg : '-';
    const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
    const escPayId = esc(p.id);
    const methodText = p.method || 'Tunai';
    const methodMeta = typeof getPaymentMethodMeta === 'function'
      ? getPaymentMethodMeta(methodText)
      : { icon: '💳', badgeClass: 'pay-badge-bank' };

    return `
      <tr>
        <td style="font-weight:700;color:#0284c7;white-space:nowrap;">${escPayId}</td>
        <td>
          <div style="font-weight:600;">${esc(formatDateIndo(p.date))}</div>
          <div style="font-size:0.75rem;color:var(--slate-500);">Bulan: ${esc(formatMonthLabel(p.month))}</div>
        </td>
        <td>
          <div style="font-weight:700;color:var(--navy-950);">${esc(stuName)}</div>
          <div style="font-size:0.75rem;color:var(--slate-500);">${esc(p.studentId)} • <span class="badge badge-package" style="font-size:0.7rem;padding:2px 6px;">${esc(stuPkg)}</span></div>
        </td>
        <td style="font-weight:800;color:var(--emerald-600);">${esc(formatRupiah(p.amount))}</td>
        <td>
          <span class="pay-method-badge ${esc(methodMeta.badgeClass)}">
            ${esc(methodMeta.icon)} ${esc(methodText)}
          </span>
        </td>
        <td style="font-size:0.8rem;color:var(--slate-600);">${esc(p.note || '-')}</td>
        <td>
          <span class="badge badge-paid">✓ Lunas</span>
        </td>
        <td>
          <div class="table-actions">
            <button class="btn btn-sm btn-primary" title="Cetak Kuitansi Resmi" data-payment-id="${escPayId}" onclick="openReceiptModal(this.getAttribute('data-payment-id'))">
              📄 Kuitansi
            </button>
            <button class="btn btn-sm btn-whatsapp" title="Kirim Kuitansi PDF via WhatsApp" data-payment-id="${escPayId}" onclick="sendReceiptPdfToWhatsApp(this.getAttribute('data-payment-id'))">
              📄 Kirim PDF WA
            </button>
            <button class="btn btn-sm btn-danger-outline" title="Batalkan / Hapus Transaksi" data-payment-id="${escPayId}" onclick="confirmDeletePayment(this.getAttribute('data-payment-id'))">
              🗑️
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// Payment Modal Controller
function openNewPaymentModal() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const form = document.getElementById('payment-form');
  if (form) form.reset();

  // Populate student select options
  const stuSelect = document.getElementById('input-payment-student');
  if (stuSelect) {
    const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
    const activeStudents = appState.students.filter(s => s.status === 'Aktif');
    stuSelect.innerHTML = `
      <option value="">-- Pilih Murid / Atlet --</option>
      ${activeStudents.map(s => {
        const isPaid = isStudentPaidForMonth(s.id, appState.activeMonth);
        const displayName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(s.name) : s.name;
        return `<option value="${esc(s.id)}" data-fee="${esc(s.fee)}">${esc(s.id)} - ${esc(displayName)} (${esc(s.pkg)}) ${isPaid ? '[Sudah Bayar]' : '[Belum Bayar]'}</option>`;
      }).join('')}
    `;
  }

  // Generate next Invoice ID safely across synced devices
  const d = new Date();
  const year = d.getFullYear();
  const invRe = new RegExp(`^INV-${year}-(\\d+)$`, 'i');
  const maxNum = appState.payments.reduce((max, p) => {
    const m = invRe.exec(String(p.id || '').trim());
    return m ? Math.max(max, parseInt(m[1], 10)) : max;
  }, 0);
  const nextNum = Math.max(appState.payments.length, maxNum) + 1;
  document.getElementById('input-payment-id').value = `INV-${year}-${String(nextNum).padStart(3, '0')}`;
  document.getElementById('input-payment-date').value = d.toISOString().slice(0, 10);

  const [activeYr, activeMo] = (appState.activeMonth || getCurrentYearMonth()).split('-');
  const payMonthSel = document.getElementById('input-payment-month-num');
  const payYearSel = document.getElementById('input-payment-year');
  if (payMonthSel && typeof populateMonthSelect === 'function') {
    if (payMonthSel.options.length === 0) populateMonthSelect(payMonthSel, false);
    payMonthSel.value = activeMo;
  }
  if (payYearSel && typeof populateYearSelect === 'function') {
    populateYearSelect(payYearSel, false, '', [activeYr]);
    payYearSel.value = activeYr;
  }
  const hiddenPayMonth = document.getElementById('input-payment-month');
  if (hiddenPayMonth) hiddenPayMonth.value = `${activeYr}-${activeMo}`;

  const methodSel = document.getElementById('input-payment-method');
  if (methodSel && typeof renderPaymentMethodSelectOptions === 'function') {
    const extraMethods = Array.isArray(appState.payments)
      ? appState.payments.map(p => p && p.method).filter(Boolean)
      : [];
    renderPaymentMethodSelectOptions(methodSel, {
      includeCustom: true,
      extraMethods
    });
    methodSel.value = 'Tunai';
  }
  const customInput = document.getElementById('input-payment-method-custom');
  if (customInput) customInput.value = '';
  onPaymentMethodChange();

  openModal('payment-modal');
}

function onPaymentMethodChange() {
  const methodSel = document.getElementById('input-payment-method');
  const customWrap = document.getElementById('input-payment-method-custom-wrap');
  const hintEl = document.getElementById('payment-method-account-hint');
  if (!methodSel) return;

  const val = methodSel.value;
  const isCustom = val === '__custom__';
  if (customWrap) {
    customWrap.style.display = isCustom ? 'block' : 'none';
    if (isCustom) {
      const customInput = document.getElementById('input-payment-method-custom');
      if (customInput) setTimeout(() => customInput.focus(), 40);
    }
  }

  if (!hintEl) return;
  if (isCustom || typeof findConfiguredAccountsForMethod !== 'function') {
    hintEl.style.display = 'none';
    hintEl.textContent = '';
    return;
  }

  const { accounts, note } = findConfiguredAccountsForMethod(val, appState.settings);
  const parts = accounts.map(acc => {
    const holder = acc.accountName ? ` (a.n. ${acc.accountName})` : '';
    return `${acc.providerLabel}: ${acc.accountNumber}${holder}`;
  });
  if (note) parts.push(note);

  if (parts.length > 0) {
    hintEl.textContent = `ℹ️ Info Klub: ${parts.join(' • ')}`;
    hintEl.style.display = 'block';
  } else {
    hintEl.style.display = 'none';
    hintEl.textContent = '';
  }
}

function onPaymentPeriodPartChange() {
  const mo = document.getElementById('input-payment-month-num')?.value;
  const yr = document.getElementById('input-payment-year')?.value;
  const hiddenPayMonth = document.getElementById('input-payment-month');
  if (hiddenPayMonth && mo && yr) {
    hiddenPayMonth.value = `${yr}-${mo}`;
  }
}

function openPaymentForStudent(studentId) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  openNewPaymentModal();
  const stuSelect = document.getElementById('input-payment-student');
  if (stuSelect) {
    stuSelect.value = studentId;
    onPaymentStudentChange();
  }
}

function onPaymentStudentChange() {
  const stuSelect = document.getElementById('input-payment-student');
  const amountInput = document.getElementById('input-payment-amount');
  if (!stuSelect || !amountInput) return;

  const selectedOption = stuSelect.options[stuSelect.selectedIndex];
  if (selectedOption && selectedOption.dataset.fee) {
    amountInput.value = selectedOption.dataset.fee;
  }
}

function handleSavePayment(event) {
  event.preventDefault();
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;

  const id = document.getElementById('input-payment-id').value.trim();
  const studentId = document.getElementById('input-payment-student').value;
  const moPart = document.getElementById('input-payment-month-num')?.value;
  const yrPart = document.getElementById('input-payment-year')?.value;
  const month = (yrPart && moPart) ? `${yrPart}-${moPart}` : (document.getElementById('input-payment-month')?.value || '');
  const date = document.getElementById('input-payment-date').value;
  const amount = parseInt(document.getElementById('input-payment-amount').value, 10) || 0;
  const rawMethod = document.getElementById('input-payment-method').value;
  const customMethod = (document.getElementById('input-payment-method-custom')?.value || '').trim();
  const method = rawMethod === '__custom__' ? customMethod : rawMethod;
  const note = document.getElementById('input-payment-note').value.trim();

  if (rawMethod === '__custom__' && !customMethod) {
    showToast("Harap tulis nama bank atau e-wallet lainnya!", "error");
    document.getElementById('input-payment-method-custom')?.focus();
    return;
  }

  if (!id || !studentId || !month || !date || amount <= 0) {
    showToast("Harap lengkapi semua data pembayaran dengan benar!", "error");
    return;
  }

  // Check if invoice ID exists
  if (appState.payments.some(p => p.id === id)) {
    showToast(`No. Kuitansi ${id} sudah pernah dicatat!`, "error");
    return;
  }

  // Check if student already paid for this month
  const alreadyPaid = appState.payments.find(p => p.studentId === studentId && p.month === month);
  if (alreadyPaid) {
    if (!confirm(`Perhatian: Murid ini tercatat sudah pernah membayar untuk bulan ${formatMonthLabel(month)} (${alreadyPaid.id}).\nTetap lanjutkan pembayaran baru ini?`)) {
      return;
    }
  }

  const newPayment = {
    id,
    studentId,
    month,
    date,
    amount,
    method,
    note: note || "SPP Bulanan Lunas",
    createdAt: Date.now()
  };

  appState.payments.push(newPayment);
  saveState();

  closeModal('payment-modal');
  showToast(`Pembayaran ${id} berhasil dicatat!`, "success");

  renderPayments();
  renderDashboard();
  renderStudents();
  renderReports();

  // Ask to open receipt immediately
  setTimeout(() => {
    if (confirm("Pembayaran berhasil disimpan!\nApakah Anda ingin langsung membuka Kuitansi Resmi untuk dicetak/dikirim?")) {
      openReceiptModal(id);
    }
  }, 300);
}

function confirmDeletePayment(paymentId) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const p = appState.payments.find(x => x.id === paymentId);
  if (!p) return;

  if (confirm(`Apakah Anda yakin ingin membatalkan/menghapus transaksi ${p.id} sebesar ${formatRupiah(p.amount)}?`)) {
    appState.payments = appState.payments.filter(x => x.id !== paymentId);
    saveState();
    showToast(`Transaksi ${p.id} telah dihapus.`, "info");
    renderPayments();
    renderDashboard();
    renderStudents();
    renderReports();
  }
}
