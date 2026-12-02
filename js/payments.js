/**
 * Aqua Spartan Swimming Club - SPP Payment & Billing Module
 */

function renderPayments() {
  const tbody = document.getElementById('payments-tbody');
  if (!tbody) return;

  const searchQuery = (document.getElementById('search-payment-input')?.value || '').toLowerCase().trim();
  const monthFilter = document.getElementById('filter-payment-month')?.value || 'all';
  const methodFilter = document.getElementById('filter-payment-method')?.value || 'all';

  const filtered = appState.payments.filter(p => {
    const student = appState.students.find(s => s.id === p.studentId);
    const stuName = student ? student.name.toLowerCase() : '';
    const matchSearch = p.id.toLowerCase().includes(searchQuery) ||
                        p.studentId.toLowerCase().includes(searchQuery) ||
                        stuName.includes(searchQuery) ||
                        (p.note && p.note.toLowerCase().includes(searchQuery));
    const matchMonth = (monthFilter === 'all') || (p.month === monthFilter);
    const matchMethod = (methodFilter === 'all') || (p.method === methodFilter);
    return matchSearch && matchMonth && matchMethod;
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
    const stuName = student ? student.name : p.studentId;
    const stuPkg = student ? student.pkg : '-';

    return `
      <tr>
        <td style="font-weight:700;color:#0284c7;">${p.id}</td>
        <td>
          <div style="font-weight:600;">${formatDateIndo(p.date)}</div>
          <div style="font-size:0.75rem;color:var(--slate-500);">Bulan: ${formatMonthLabel(p.month)}</div>
        </td>
        <td>
          <div style="font-weight:700;color:var(--navy-950);">${stuName}</div>
          <div style="font-size:0.75rem;color:var(--slate-500);">${p.studentId} • <span class="badge badge-package" style="font-size:0.7rem;padding:2px 6px;">${stuPkg}</span></div>
        </td>
        <td style="font-weight:800;color:var(--emerald-600);">${formatRupiah(p.amount)}</td>
        <td>
          <span style="font-size:0.8rem;font-weight:600;background:var(--slate-100);padding:3px 8px;border-radius:4px;border:1px solid var(--slate-300);">
            ${p.method || 'Tunai'}
          </span>
        </td>
        <td style="font-size:0.8rem;color:var(--slate-600);">${p.note || '-'}</td>
        <td>
          <span class="badge badge-paid">✓ Lunas</span>
        </td>
        <td>
          <div class="table-actions">
            <button class="btn btn-sm btn-primary" title="Cetak Kuitansi Resmi" onclick="openReceiptModal('${p.id}')">
              📄 Kuitansi
            </button>
            <button class="btn btn-sm btn-whatsapp" title="Kirim Bukti Pembayaran via WhatsApp" onclick="sendWhatsAppReceipt('${p.id}')">
              📲 Bukti WA
            </button>
            <button class="btn btn-sm btn-danger-outline" title="Batalkan / Hapus Transaksi" onclick="confirmDeletePayment('${p.id}')">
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
  const form = document.getElementById('payment-form');
  if (form) form.reset();

  // Populate student select options
  const stuSelect = document.getElementById('input-payment-student');
  if (stuSelect) {
    const activeStudents = appState.students.filter(s => s.status === 'Aktif');
    stuSelect.innerHTML = `
      <option value="">-- Pilih Murid / Atlet --</option>
      ${activeStudents.map(s => {
        const isPaid = isStudentPaidForMonth(s.id, appState.activeMonth);
        return `<option value="${s.id}" data-fee="${s.fee}">${s.id} - ${s.name} (${s.pkg}) ${isPaid ? '[Sudah Bayar]' : '[Belum Bayar]'}</option>`;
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
  document.getElementById('input-payment-month').value = appState.activeMonth;

  openModal('payment-modal');
}

function openPaymentForStudent(studentId) {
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

  const id = document.getElementById('input-payment-id').value.trim();
  const studentId = document.getElementById('input-payment-student').value;
  const month = document.getElementById('input-payment-month').value;
  const date = document.getElementById('input-payment-date').value;
  const amount = parseInt(document.getElementById('input-payment-amount').value, 10) || 0;
  const method = document.getElementById('input-payment-method').value;
  const note = document.getElementById('input-payment-note').value.trim();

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
