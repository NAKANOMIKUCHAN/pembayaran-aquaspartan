/**
 * Aqua Spartan Swimming Club - High-Definition Receipt & Member Card Canvas Engine
 * Official Signature Rendering, Print & Image Export
 */

let activeReceiptPaymentId = null;
let activeMemberCardStudentId = null;
let cachedReceiptLogoImg = null;
let cachedReceiptSigImg = null;
let cachedReceiptLogoSrc = '';
let cachedReceiptSigSrc = '';

function loadCanvasImage(primarySrc, fallbackSrc, callback) {
  const img = new Image();
  let triedFallback = false;
  img.onload = () => callback(img);
  img.onerror = () => {
    if (!triedFallback && fallbackSrc && img.src !== fallbackSrc) {
      triedFallback = true;
      img.src = fallbackSrc;
      return;
    }
    callback(null);
  };
  img.src = primarySrc || fallbackSrc || '';
}

function preloadReceiptAssets(settings) {
  const defaultLogo = getClubLogoSrc();
  const logoSrc = getClubLogoSrc(settings && settings.logo);
  const sigSrc = typeof getReceiptSignatureSrc === 'function' ? getReceiptSignatureSrc() : 'assets/signature.png';

  if (!cachedReceiptLogoImg || cachedReceiptLogoSrc !== logoSrc) {
    loadCanvasImage(logoSrc, defaultLogo, (img) => {
      cachedReceiptLogoImg = img;
      cachedReceiptLogoSrc = logoSrc;
    });
  }
  if (!cachedReceiptSigImg || cachedReceiptSigSrc !== sigSrc) {
    loadCanvasImage(sigSrc, 'assets/signature.png', (img) => {
      cachedReceiptSigImg = img;
      cachedReceiptSigSrc = sigSrc;
    });
  }
}

function prepareReceiptAssetsAndRun(settings, callback) {
  const defaultLogo = getClubLogoSrc();
  const logoSrc = getClubLogoSrc(settings && settings.logo);
  const sigSrc = typeof getReceiptSignatureSrc === 'function' ? getReceiptSignatureSrc() : 'assets/signature.png';

  const logoReady = Boolean(cachedReceiptLogoImg && cachedReceiptLogoSrc === logoSrc);
  const sigReady = Boolean(cachedReceiptSigImg && cachedReceiptSigSrc === sigSrc);
  if (logoReady && sigReady) {
    callback(cachedReceiptLogoImg, cachedReceiptSigImg);
    return;
  }

  let loadedLogo = logoReady ? cachedReceiptLogoImg : null;
  let loadedSig = sigReady ? cachedReceiptSigImg : null;
  let pendingAssets = (logoReady ? 0 : 1) + (sigReady ? 0 : 1);

  const done = () => {
    pendingAssets -= 1;
    if (pendingAssets <= 0) callback(loadedLogo, loadedSig);
  };

  if (!logoReady) {
    loadCanvasImage(logoSrc, defaultLogo, (img) => {
      loadedLogo = img;
      cachedReceiptLogoImg = img;
      cachedReceiptLogoSrc = logoSrc;
      done();
    });
  }
  if (!sigReady) {
    loadCanvasImage(sigSrc, 'assets/signature.png', (img) => {
      loadedSig = img;
      cachedReceiptSigImg = img;
      cachedReceiptSigSrc = sigSrc;
      done();
    });
  }
}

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

  // Target WA preview inside modal
  const waTargetEl = document.getElementById('rec-wa-target-info');
  if (waTargetEl) {
    const cleanWa = (typeof formatPhoneForWA === 'function' && student) ? formatPhoneForWA(student.phone) : '';
    if (cleanWa) {
      waTargetEl.textContent = `📱 Tujuan WA: ${student.parent || student.name} (${student.phone}) — Kirim langsung tanpa simpan file di perangkat`;
      waTargetEl.className = 'receipt-wa-target has-phone';
    } else {
      waTargetEl.textContent = '⚠️ Nomor WA murid/wali belum diisi. Lengkapi nomor di Data Murid untuk kirim langsung.';
      waTargetEl.className = 'receipt-wa-target no-phone';
    }
  }

  // Set official transparent signature image
  const sigImgEl = document.getElementById('rec-signature-img');
  if (sigImgEl) {
    const primarySig = typeof getReceiptSignatureSrc === 'function' ? getReceiptSignatureSrc() : 'assets/signature.png';
    sigImgEl.onerror = () => {
      if (sigImgEl.src && !sigImgEl.src.endsWith('assets/signature.png')) {
        sigImgEl.src = 'assets/signature.png';
      } else {
        sigImgEl.style.display = 'none';
      }
    };
    sigImgEl.style.display = 'block';
    sigImgEl.src = primarySig;
  }

  preloadReceiptAssets(settings);
  openModal('receipt-modal');
}

// PRINT RECEIPT
function printReceipt() {
  window.print();
}

function buildReceiptCanvasElement(p, student, settings, loadedLogo, loadedSig) {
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

  if (loadedLogo) {
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.drawImage(loadedLogo, 380, 210, 340, 340);
    ctx.restore();
    ctx.drawImage(loadedLogo, 50, 48, 86, 86);
  }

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

  // Signatures & Stamp (without QR / barcode)
  const botY = startY + 115;

  // Official Stamp LUNAS
  ctx.save();
  ctx.translate(155, botY + 52);
  ctx.rotate(-8 * Math.PI / 180);
  ctx.strokeStyle = "#059669";
  ctx.lineWidth = 3;
  ctx.strokeRect(-84, -28, 168, 56);
  ctx.fillStyle = "#059669";
  ctx.font = "bold 21px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("LUNAS", 0, -2);
  ctx.font = "bold 11px sans-serif";
  ctx.fillText("AQUA SPARTAN CLUB", 0, 17);
  ctx.restore();

  ctx.fillStyle = "#64748b";
  ctx.font = "12px sans-serif";
  ctx.fillText("Dokumen ini adalah bukti pembayaran sah resmi klub.", 60, botY + 120);

  // Cashier Signature + Signature Image
  const sigCenterX = canvas.width - 175;
  ctx.textAlign = "center";
  ctx.fillStyle = "#475569";
  ctx.font = "13px sans-serif";
  ctx.fillText("Petugas / Kasir Klub,", sigCenterX, botY + 8);

  if (loadedSig && loadedSig.naturalWidth > 0) {
    const sigH = 88;
    const sigAspect = loadedSig.naturalWidth / (loadedSig.naturalHeight || 1);
    const sigW = Math.round(sigH * sigAspect);
    ctx.drawImage(loadedSig, sigCenterX - (sigW / 2), botY + 12, sigW, sigH);
  }

  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 100, botY + 102);
  ctx.lineTo(sigCenterX + 100, botY + 102);
  ctx.stroke();

  ctx.fillStyle = "#06152d";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText(settings.adminName || "Admin Klub Renang", sigCenterX, botY + 122);
  ctx.textAlign = "left";

  return canvas;
}

function generateReceiptPngBlob(paymentId) {
  return new Promise((resolve) => {
    const p = appState.payments.find(x => x.id === paymentId);
    if (!p) {
      resolve(null);
      return;
    }
    const student = appState.students.find(s => s.id === p.studentId);
    const settings = appState.settings;
    const fileName = `Kuitansi_${p.id}_${student ? student.name.replace(/\s+/g, '_') : 'Murid'}.png`;

    prepareReceiptAssetsAndRun(settings, (loadedLogo, loadedSig) => {
      const canvas = buildReceiptCanvasElement(p, student, settings, loadedLogo, loadedSig);
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => resolve({ blob, canvas, fileName, payment: p, student }), 'image/png');
      } else {
        resolve({ blob: null, canvas, fileName, payment: p, student });
      }
    });
  });
}

// DIRECT SEND TO WA WITHOUT DOWNLOADING FILE
function sendReceiptDirectWAFromModal() {
  if (!activeReceiptPaymentId) return false;
  if (typeof sendWhatsAppReceipt === 'function') {
    return sendWhatsAppReceipt(activeReceiptPaymentId);
  }
  return false;
}

// SHARE / COPY RECEIPT IMAGE IN MEMORY WITHOUT SAVING TO STORAGE
async function shareReceiptImageWithoutSaving() {
  if (!activeReceiptPaymentId) return false;
  const payload = typeof getReceiptWhatsAppPayload === 'function'
    ? getReceiptWhatsAppPayload(activeReceiptPaymentId)
    : null;

  const result = await generateReceiptPngBlob(activeReceiptPaymentId);
  if (!result) return false;
  const { blob, fileName, payment: p } = result;
  const shareText = payload ? payload.message : `Bukti Pembayaran Resmi ${p.id}`;

  if (blob && typeof File !== 'undefined' && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    try {
      const pngFile = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare({ files: [pngFile] })) {
        await navigator.share({
          files: [pngFile],
          title: `Kuitansi ${p.id}`,
          text: shareText
        });
        showToast("Kuitansi dibagikan langsung tanpa disimpan ke memori perangkat!", "success");
        return true;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return false;
    }
  }

  // Desktop / non-ShareSheet fallback: copy image straight to clipboard in RAM + open target WA
  let copiedImage = false;
  if (blob && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copiedImage = true;
    } catch (e) {}
  }

  if (payload && payload.phone) {
    window.open(payload.waUrl, '_blank');
    showToast(
      copiedImage
        ? "Gambar kuitansi disalin ke clipboard (tanpa file download)! Tinggal tempel (Ctrl+V) di chat WA."
        : `Membuka chat WhatsApp tujuan (${payload.rawPhone}) tanpa menyimpan file.`,
      "success"
    );
    return true;
  }

  if (copiedImage) {
    showToast("Gambar kuitansi disalin ke clipboard (tanpa file download)! Lengkapi nomor WA murid agar bisa langsung membuka chat.", "info");
    return true;
  }

  showToast("Nomor WA murid belum terisi. Lengkapi di Data Murid untuk mengirim kuitansi langsung.", "error");
  return false;
}

// DOWNLOAD HD RECEIPT PNG (optional manual download)
function downloadReceiptPNG() {
  if (!activeReceiptPaymentId) return;
  const p = appState.payments.find(x => x.id === activeReceiptPaymentId);
  if (!p) return;
  const student = appState.students.find(s => s.id === p.studentId);
  const settings = appState.settings;
  const fileName = `Kuitansi_${p.id}_${student ? student.name.replace(/\s+/g, '_') : 'Murid'}.png`;

  prepareReceiptAssetsAndRun(settings, (loadedLogo, loadedSig) => {
    const canvas = buildReceiptCanvasElement(p, student, settings, loadedLogo, loadedSig);
    const link = document.createElement('a');
    link.download = fileName;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast("Kuitansi resmi berhasil diunduh (HD PNG)!", "success");
  });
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

  const statusIdEl = document.getElementById('mc-status-id');
  if (statusIdEl) statusIdEl.textContent = student.id;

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

  loadCanvasImage(getClubLogoSrc(settings.logo), getClubLogoSrc(), (loadedLogo) => {
    if (loadedLogo) {
      // Watermark logo
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.drawImage(loadedLogo, 360, 120, 380, 380);
      ctx.restore();

      // Top left club logo
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(52, 48, 88, 88);
      ctx.drawImage(loadedLogo, 56, 52, 80, 80);
    }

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

    // Verified Member Badge Right (without QR / barcode)
    ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
    ctx.fillRect(canvas.width - 252, 270, 194, 134);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
    ctx.lineWidth = 2;
    ctx.strokeRect(canvas.width - 252, 270, 194, 134);

    ctx.textAlign = "center";
    const panelCenterX = canvas.width - 155;
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("VERIFIED ATHLETE", panelCenterX, 308);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px monospace";
    ctx.fillText(student.id, panelCenterX, 344);

    ctx.fillStyle = "#10b981";
    ctx.fillRect(panelCenterX - 58, 362, 116, 26);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("AKTIF", panelCenterX, 380);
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
  });
}
