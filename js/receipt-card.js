/**
 * Aqua Spartan Swimming Club - High-Definition Receipt & Member Card Canvas Engine
 * Offline QR Code Rendering, Print & Image Export
 */

let activeReceiptPaymentId = null;
let activeMemberCardStudentId = null;

// OPEN RECEIPT MODAL
function openReceiptModal(paymentId) {
  const p = appState.payments.find(x => x.id === paymentId);
  if (!p) return;

  activeReceiptPaymentId = paymentId;
  const student = appState.students.find(s => s.id === p.studentId);
  const settings = appState.settings;

  // Set modal text contents
  document.getElementById('rec-club-name').textContent = settings.clubName.toUpperCase();
  document.getElementById('rec-club-address').textContent = settings.address;
  document.getElementById('rec-club-phone').textContent = settings.phone;
  document.getElementById('rec-id').textContent = p.id;
  document.getElementById('rec-date').textContent = formatDateIndo(p.date);
  document.getElementById('rec-student-name').textContent = student ? student.name : p.studentId;
  document.getElementById('rec-student-id').textContent = student ? `${student.id} (${student.pkg})` : p.studentId;
  document.getElementById('rec-student-parent').textContent = student ? `${student.parent || '-'} (${student.phone || '-'})` : '-';
  document.getElementById('rec-month').textContent = formatMonthLabel(p.month);
  document.getElementById('rec-method').textContent = p.method || 'Tunai';
  document.getElementById('rec-note').textContent = p.note || 'SPP Bulanan Lunas';
  document.getElementById('rec-amount').textContent = formatRupiah(p.amount);
  document.getElementById('rec-terbilang').textContent = terbilangRupiah(p.amount);
  document.getElementById('rec-admin-name').textContent = settings.adminName || "Kasir / Admin Klub";

  // Generate QR Code on Modal Canvas
  const qrCanvas = document.getElementById('receipt-qr-canvas');
  if (qrCanvas && window.QRCode) {
    const qrData = `VERIFIED: ${settings.clubName} | ${p.id} | ${student ? student.name : p.studentId} | ${formatRupiah(p.amount)} | ${p.month}`;
    QRCode.drawToCanvas(qrCanvas, qrData, { size: 84, margin: 1 });
  }

  openModal('receipt-modal');
}

// PRINT RECEIPT
function printReceipt() {
  window.print();
}

// DOWNLOAD HD RECEIPT PNG
function downloadReceiptPNG() {
  const p = appState.payments.find(x => x.id === activeReceiptPaymentId);
  if (!p) return;
  const student = appState.students.find(s => s.id === p.studentId);
  const settings = appState.settings;

  const canvas = document.createElement('canvas');
  canvas.width = 1100;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer border & subtle decorative frame
  ctx.strokeStyle = "#06152d";
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  ctx.strokeStyle = "#0284c7";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

  // Load logo
  const logoImg = new Image();
  logoImg.onload = () => {
    // Watermark in background center
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.drawImage(logoImg, 380, 210, 340, 340);
    ctx.restore();

    // Top Header Logo
    ctx.drawImage(logoImg, 50, 48, 86, 86);

    // Header Titles
    ctx.fillStyle = "#06152d";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(settings.clubName.toUpperCase(), 154, 82);

    ctx.fillStyle = "#475569";
    ctx.font = "14px sans-serif";
    ctx.fillText(settings.address + " • Telp/WA: " + settings.phone, 154, 108);

    ctx.fillStyle = "#0284c7";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText("BUKTI PEMBAYARAN RESMI SPP RENANG (OFFICIAL RECEIPT)", 154, 128);

    // Header divider line
    ctx.strokeStyle = "#06152d";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(50, 150);
    ctx.lineTo(canvas.width - 50, 150);
    ctx.stroke();

    // Receipt Meta Badge Right
    ctx.fillStyle = "#0284c7";
    ctx.font = "bold 20px monospace";
    ctx.textAlign = "right";
    ctx.fillText(p.id, canvas.width - 50, 84);

    ctx.fillStyle = "#64748b";
    ctx.font = "13px sans-serif";
    ctx.fillText("Tanggal: " + formatDateIndo(p.date), canvas.width - 50, 108);
    ctx.textAlign = "left";

    // Table of Details
    const rows = [
      ["Telah Diterima Dari", ": " + (student ? student.name : p.studentId)],
      ["No. Induk / Paket", ": " + (student ? `${student.id} • ${student.pkg}` : p.studentId)],
      ["Orang Tua / No. HP", ": " + (student ? `${student.parent || '-'} (${student.phone || '-'})` : '-')],
      ["Untuk Pembayaran", ": SPP Les Renang Bulan " + formatMonthLabel(p.month)],
      ["Metode Pembayaran", ": " + (p.method || 'Tunai')],
      ["Catatan Transaksi", ": " + (p.note || 'SPP Bulanan Lunas')]
    ];

    let startY = 195;
    ctx.font = "15px sans-serif";

    rows.forEach(([label, val]) => {
      ctx.fillStyle = "#475569";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText(label, 60, startY);

      ctx.fillStyle = "#06152d";
      ctx.font = "15px sans-serif";
      ctx.fillText(val, 260, startY);

      // Light dotted line
      ctx.strokeStyle = "#f1f5f9";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(60, startY + 12);
      ctx.lineTo(canvas.width - 60, startY + 12);
      ctx.stroke();

      startY += 38;
    });

    // Total Amount Box
    ctx.fillStyle = "#f0fdf4";
    ctx.fillRect(50, startY + 10, canvas.width - 100, 75);
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2;
    ctx.strokeRect(50, startY + 10, canvas.width - 100, 75);

    ctx.fillStyle = "#047857";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText("TOTAL PEMBAYARAN:", 74, startY + 45);

    ctx.fillStyle = "#065f46";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(formatRupiah(p.amount), 250, startY + 48);

    ctx.font = "italic 13px sans-serif";
    ctx.fillStyle = "#047857";
    ctx.fillText("Terbilang: " + terbilangRupiah(p.amount), 74, startY + 72);

    // Signatures and QR Code
    const botY = startY + 120;

    // QR Code
    const tempQr = document.createElement('canvas');
    const qrData = `VERIFIED: ${settings.clubName} | ${p.id} | ${student ? student.name : p.studentId} | ${formatRupiah(p.amount)} | ${p.month}`;
    QRCode.drawToCanvas(tempQr, qrData, { size: 90, margin: 1 });
    ctx.drawImage(tempQr, 60, botY);

    ctx.fillStyle = "#475569";
    ctx.font = "11px sans-serif";
    ctx.fillText("Scan QR untuk verifikasi", 165, botY + 35);
    ctx.fillText("keaslian kuitansi pembayaran", 165, botY + 52);

    // Official Stamp LUNAS
    ctx.save();
    ctx.translate(620, botY + 40);
    ctx.rotate(-8 * Math.PI / 180);
    ctx.strokeStyle = "#059669";
    ctx.lineWidth = 3;
    ctx.strokeRect(-80, -26, 160, 52);
    ctx.fillStyle = "#059669";
    ctx.font = "bold 20px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LUNAS", 0, -2);
    ctx.font = "bold 11px sans-serif";
    ctx.fillText("AQUA SPARTAN CLUB", 0, 16);
    ctx.restore();

    // Cashier Signature
    ctx.textAlign = "center";
    ctx.fillStyle = "#475569";
    ctx.font = "13px sans-serif";
    ctx.fillText("Kasir / Petugas Klub,", canvas.width - 150, botY + 10);

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(canvas.width - 240, botY + 80);
    ctx.lineTo(canvas.width - 60, botY + 80);
    ctx.stroke();

    ctx.fillStyle = "#06152d";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(settings.adminName || "Admin Klub Renang", canvas.width - 150, botY + 100);

    // Trigger Download
    const link = document.createElement('a');
    link.download = `Kuitansi_${p.id}_${student ? student.name.replace(/\s+/g, '_') : 'Murid'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast("Kuitansi resmi berhasil diunduh (HD PNG)!", "success");
  };

  logoImg.onerror = () => {
    const fallback = getClubLogoSrc();
    if (logoImg.src !== fallback) logoImg.src = fallback;
  };
  logoImg.src = getClubLogoSrc(settings.logo);
}

// OPEN MEMBER CARD MODAL
function openMemberCardModal(studentId) {
  const student = appState.students.find(s => s.id === studentId);
  if (!student) return;

  activeMemberCardStudentId = studentId;
  const settings = appState.settings;

  document.getElementById('mc-club-name').textContent = settings.clubName.toUpperCase();
  document.getElementById('mc-id').textContent = student.id;
  document.getElementById('mc-name').textContent = student.name;
  document.getElementById('mc-pkg').textContent = student.pkg;
  document.getElementById('mc-parent').textContent = `${student.parent || '-'} (${student.phone || '-'})`;
  document.getElementById('mc-schedule').textContent = student.schedule || 'Sesuai Jadwal Klub';

  // QR on Card
  const qrCanvas = document.getElementById('card-qr-canvas');
  if (qrCanvas && window.QRCode) {
    const qrData = `MEMBER: ${settings.clubName} | ${student.id} | ${student.name} | ${student.pkg}`;
    QRCode.drawToCanvas(qrCanvas, qrData, { size: 90, margin: 1 });
  }

  openModal('card-modal');
}

// DOWNLOAD HD MEMBER CARD PNG
function downloadMemberCardPNG() {
  const student = appState.students.find(s => s.id === activeMemberCardStudentId);
  if (!student) return;
  const settings = appState.settings;

  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 620;
  const ctx = canvas.getContext('2d');

  // Background luxury gradient
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, "#030a17");
  grad.addColorStop(0.45, "#082147");
  grad.addColorStop(1, "#0284c7");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer border with cyan glow
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  // Decorative wavy lines / aquatic lines
  ctx.strokeStyle = "rgba(56, 189, 248, 0.15)";
  ctx.lineWidth = 2;
  for (let w = 0; w < 4; w++) {
    ctx.beginPath();
    ctx.moveTo(0, 240 + w * 40);
    ctx.bezierCurveTo(300, 200 + w * 40, 600, 320 + w * 40, 1000, 260 + w * 40);
    ctx.stroke();
  }

  const logoImg = new Image();
  logoImg.onload = () => {
    // Watermark logo
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.drawImage(logoImg, 360, 120, 380, 380);
    ctx.restore();

    // Top left club logo
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(52, 48, 88, 88);
    ctx.drawImage(logoImg, 56, 52, 80, 80);

    // Header meta
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("OFFICIAL ATHLETIC MEMBER CARD", 160, 78);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(settings.clubName.toUpperCase(), 160, 114);

    // Top right badge
    ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
    ctx.fillRect(canvas.width - 200, 52, 140, 34);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(canvas.width - 200, 52, 140, 34);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SWIMMER", canvas.width - 130, 74);
    ctx.textAlign = "left";

    // Divider
    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(52, 156);
    ctx.lineTo(canvas.width - 52, 156);
    ctx.stroke();

    // Student Info
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 16px monospace";
    ctx.fillText("NO. INDUK: " + student.id, 56, 200);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(student.name.toUpperCase(), 56, 250);

    // Category Pill
    ctx.fillStyle = "#f59e0b";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("KATEGORI / PAKET: " + student.pkg.toUpperCase(), 56, 290);

    // Details Grid
    const details = [
      ["Usia & Gender", (student.age || '-') + " • " + (student.gender || '-')],
      ["Orang Tua / Wali", student.parent || '-'],
      ["Kontak Darurat / WA", student.phone || '-'],
      ["Jadwal Latihan", student.schedule || 'Sesuai Jadwal Klub']
    ];

    let detY = 345;
    details.forEach(([lbl, val]) => {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "14px sans-serif";
      ctx.fillText(lbl, 56, detY);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(val, 240, detY);

      detY += 34;
    });

    // QR Code Box Right
    const tempQr = document.createElement('canvas');
    const qrData = `MEMBER: ${settings.clubName} | ${student.id} | ${student.name} | ${student.pkg}`;
    QRCode.drawToCanvas(tempQr, qrData, { size: 140, margin: 1 });

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(canvas.width - 230, 230, 164, 164);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.strokeRect(canvas.width - 230, 230, 164, 164);
    ctx.drawImage(tempQr, canvas.width - 218, 242, 140, 140);

    ctx.fillStyle = "#bae6fd";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("VERIFIED ATHLETE", canvas.width - 148, 418);
    ctx.fillText(student.id, canvas.width - 148, 436);
    ctx.textAlign = "left";

    // Footer bottom
    ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
    ctx.font = "12px sans-serif";
    ctx.fillText(settings.address + " • " + settings.phone, 56, canvas.height - 35);

    // Trigger download
    const link = document.createElement('a');
    link.download = `Kartu_Anggota_${student.id}_${student.name.replace(/\s+/g, '_')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast("Kartu Anggota Digital berhasil diunduh (HD PNG)!", "success");
  };

  logoImg.onerror = () => {
    const fallback = getClubLogoSrc();
    if (logoImg.src !== fallback) logoImg.src = fallback;
  };
  logoImg.src = getClubLogoSrc(settings.logo);
}
