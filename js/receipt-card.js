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

  const displayStudentName = student
    ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name)
    : p.studentId;
  const displayParentName = student && student.parent
    ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.parent) : student.parent)
    : '-';

  // Set modal text contents
  document.getElementById('rec-club-name').textContent = settings.clubName.toUpperCase();
  document.getElementById('rec-club-address').textContent = settings.address;
  document.getElementById('rec-club-phone').textContent = settings.phone;
  document.getElementById('rec-id').textContent = p.id;
  document.getElementById('rec-date').textContent = formatDateIndo(p.date);
  document.getElementById('rec-student-name').textContent = displayStudentName;
  document.getElementById('rec-student-id').textContent = student ? `${student.id} (${student.pkg})` : p.studentId;
  document.getElementById('rec-student-parent').textContent = student ? `${displayParentName} (${student.phone || '-'})` : '-';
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
      waTargetEl.textContent = `📱 Tujuan WA: ${displayParentName !== '-' ? displayParentName : displayStudentName} (${student.phone}) — Kuitansi dikirim hanya sebagai dokumen PDF Resmi (tanpa tulisan)`;
      waTargetEl.className = 'receipt-wa-target has-phone';
    } else {
      waTargetEl.textContent = '⚠️ Nomor WA murid/wali belum diisi. Lengkapi nomor di Data Murid untuk mengirim Kuitansi PDF.';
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

function buildReceiptCanvasElement(p, student, settings, loadedLogo, loadedSig, scale = 1.5) {
  const baseW = 1100;
  const baseH = 760;
  const s = Number(scale) > 0 ? Number(scale) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(baseW * s);
  canvas.height = Math.round(baseH * s);
  const ctx = canvas.getContext('2d');
  if (s !== 1 && typeof ctx.scale === 'function') {
    ctx.scale(s, s);
  }

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, baseW, baseH);

  // Outer border & subtle decorative frame
  ctx.strokeStyle = "#06152d";
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, baseW - 40, baseH - 40);

  ctx.strokeStyle = "#0284c7";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, baseW - 56, baseH - 56);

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
  ctx.lineTo(baseW - 50, 150);
  ctx.stroke();

  // Receipt Meta Badge Right
  ctx.fillStyle = "#0284c7";
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "right";
  ctx.fillText(p.id, baseW - 50, 84);

  ctx.fillStyle = "#64748b";
  ctx.font = "13px sans-serif";
  ctx.fillText("Tanggal: " + formatDateIndo(p.date), baseW - 50, 108);
  ctx.textAlign = "left";

  const displayStudentName = student
    ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name)
    : p.studentId;
  const displayParentName = student && student.parent
    ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.parent) : student.parent)
    : '-';

  // Table of Details
  const rows = [
    ["Telah Diterima Dari", ": " + displayStudentName],
    ["No. Induk / Paket", ": " + (student ? `${student.id} • ${student.pkg}` : p.studentId)],
    ["Orang Tua / No. HP", ": " + (student ? `${displayParentName} (${student.phone || '-'})` : '-')],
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
    ctx.lineTo(baseW - 60, startY + 12);
    ctx.stroke();

    startY += 38;
  });

  // Total Amount Box
  ctx.fillStyle = "#f0fdf4";
  ctx.fillRect(50, startY + 10, baseW - 100, 75);
  ctx.strokeStyle = "#10b981";
  ctx.lineWidth = 2;
  ctx.strokeRect(50, startY + 10, baseW - 100, 75);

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
  const sigCenterX = baseW - 175;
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

function asciiToPdfBytes(str) {
  const arr = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    arr[i] = str.charCodeAt(i) & 0xff;
  }
  return arr;
}

function base64ToBinaryBytes(b64) {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  return asciiToPdfBytes(b64);
}

// Pure-JS PDF 1.4 binary builder embedding the high-DPI JPEG receipt onto an A5 landscape page
function buildPdfBytesFromCanvas(canvas) {
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const b64Part = (jpegDataUrl && jpegDataUrl.includes(',')) ? jpegDataUrl.split(',')[1] : '';
  const imgBytes = base64ToBinaryBytes(b64Part);

  const imgW = canvas.width || 1650;
  const imgH = canvas.height || 1140;
  const pageW = 595.28;
  const pageH = Number((pageW * (imgH / imgW)).toFixed(2));
  const contentStream = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`;

  const chunks = [];
  let offset = 0;
  const offsets = [0];

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushStr = (s) => pushBytes(asciiToPdfBytes(s));

  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  offsets.push(offset);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  offsets.push(offset);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  offsets.push(offset);
  pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);

  offsets.push(offset);
  pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`);
  pushBytes(imgBytes);
  pushStr("\nendstream\nendobj\n");

  offsets.push(offset);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`);

  const xrefOffset = offset;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    pushStr(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const pdfBytes = new Uint8Array(offset);
  let writePos = 0;
  chunks.forEach(chunk => {
    pdfBytes.set(chunk, writePos);
    writePos += chunk.length;
  });
  return pdfBytes;
}

function generateReceiptPdfBlob(paymentId) {
  return new Promise((resolve) => {
    const p = appState.payments.find(x => x.id === paymentId);
    if (!p) {
      resolve(null);
      return;
    }
    const student = appState.students.find(s => s.id === p.studentId);
    const settings = appState.settings;
    const cleanStudentName = student ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name) : '';
    const fileName = `Kuitansi_${p.id}_${cleanStudentName ? cleanStudentName.replace(/\s+/g, '_') : 'Murid'}.pdf`;

    prepareReceiptAssetsAndRun(settings, (loadedLogo, loadedSig) => {
      const canvas = buildReceiptCanvasElement(p, student, settings, loadedLogo, loadedSig, 1.5);
      const pdfBytes = buildPdfBytesFromCanvas(canvas);
      const blob = typeof Blob !== 'undefined'
        ? new Blob([pdfBytes], { type: 'application/pdf' })
        : { size: pdfBytes.length, type: 'application/pdf', bytes: pdfBytes };
      resolve({ blob, pdfBytes, canvas, fileName, payment: p, student });
    });
  });
}

let lastDesktopReceiptPdfInfo = null;

function uint8ArrayToBase64(bytes) {
  if (!bytes || !bytes.length || typeof btoa !== 'function') return '';
  let bin = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    bin += String.fromCharCode.apply(null, slice);
  }
  return btoa(bin);
}

function triggerFileBlobDownload(blob, pdfBytes, fileName) {
  const link = document.createElement('a');
  link.download = fileName;
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof Blob !== 'undefined' && blob instanceof Blob) {
    const objUrl = URL.createObjectURL(blob);
    link.href = objUrl;
    link.click();
    if (typeof URL.revokeObjectURL === 'function') {
      setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    }
  } else {
    link.href = 'data:application/pdf;base64,' + uint8ArrayToBase64(pdfBytes);
    link.click();
  }
}

function openReceiptDesktopWaGuide(result, payload) {
  const { blob, pdfBytes, fileName, payment: p, student } = result;
  const cleanWaUrl = payload && payload.phone ? `https://wa.me/${payload.phone}` : '';
  const displayStudentName = student
    ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name)
    : p.studentId;
  const displayParentName = student && student.parent
    ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.parent) : student.parent)
    : '';
  lastDesktopReceiptPdfInfo = {
    blob,
    pdfBytes,
    fileName,
    waUrl: cleanWaUrl,
    phone: payload ? payload.phone : '',
    rawPhone: payload ? payload.rawPhone : '',
    studentName: displayStudentName,
    parentName: displayParentName || displayStudentName,
    paymentId: p.id
  };

  const modal = document.getElementById('receipt-desktop-wa-modal');
  if (!modal) {
    if (cleanWaUrl) {
      window.open(cleanWaUrl, '_blank');
      showToast(`File PDF ${fileName} diunduh. Lampirkan PDF tersebut di chat WA (tanpa teks).`, "info");
    } else {
      showToast(`Kuitansi ${fileName} diunduh (PDF). Lengkapi No. WA murid untuk membuka chat WA.`, "info");
    }
    return;
  }

  const fileEl = document.getElementById('desktop-wa-pdf-filename');
  const targetEl = document.getElementById('desktop-wa-target-label');
  const openBtn = document.getElementById('desktop-wa-open-btn');
  const noPhoneNote = document.getElementById('desktop-wa-no-phone-note');

  if (fileEl) fileEl.textContent = fileName;
  if (targetEl) {
    targetEl.textContent = cleanWaUrl
      ? `${lastDesktopReceiptPdfInfo.parentName} (${lastDesktopReceiptPdfInfo.rawPhone})`
      : 'Nomor WA murid/wali belum diisi';
  }
  if (openBtn) {
    openBtn.style.display = cleanWaUrl ? 'inline-flex' : 'none';
  }
  if (noPhoneNote) {
    noPhoneNote.style.display = cleanWaUrl ? 'none' : 'block';
  }

  openModal('receipt-desktop-wa-modal');
}

function openDesktopWaEmptyChat() {
  if (!lastDesktopReceiptPdfInfo || !lastDesktopReceiptPdfInfo.waUrl) {
    showToast("Nomor WhatsApp murid belum diisi. Lengkapi di Data Murid terlebih dahulu.", "error");
    return false;
  }
  window.open(lastDesktopReceiptPdfInfo.waUrl, '_blank');
  showToast(`Chat WA (${lastDesktopReceiptPdfInfo.rawPhone}) dibuka kosong tanpa tulisan — tinggal lampirkan ${lastDesktopReceiptPdfInfo.fileName}.`, "success");
  return true;
}

function redownloadDesktopReceiptPdf() {
  if (!lastDesktopReceiptPdfInfo) return false;
  const { blob, pdfBytes, fileName } = lastDesktopReceiptPdfInfo;
  triggerFileBlobDownload(blob, pdfBytes, fileName);
  showToast(`Mengunduh ulang ${fileName}...`, "info");
  return true;
}

// SEND RECEIPT AS REAL PDF TO WHATSAPP (PDF ONLY — NO TEXT RECEIPT OR CAPTION)
async function sendReceiptPdfToWhatsApp(paymentId) {
  const targetId = paymentId || activeReceiptPaymentId;
  if (!targetId) return false;

  const payload = typeof getReceiptWhatsAppPayload === 'function'
    ? getReceiptWhatsAppPayload(targetId)
    : null;
  if (!payload) return false;

  const result = await generateReceiptPdfBlob(targetId);
  if (!result || !result.blob) return false;

  const { blob, pdfBytes, fileName, payment: p } = result;

  // 1. Optional WA Gateway API (auto sends pure PDF directly without text caption)
  if (
    payload.phone &&
    typeof latestWaGatewayConfig !== 'undefined' &&
    latestWaGatewayConfig &&
    latestWaGatewayConfig.enabled &&
    latestWaGatewayConfig.url &&
    typeof sendPdfViaWhatsAppGateway === 'function'
  ) {
    try {
      showToast(`Mengirim Kuitansi PDF (${fileName}) via WA Gateway...`, "info");
      await sendPdfViaWhatsAppGateway(payload.phone, "", blob, fileName, { paymentId: p.id });
      showToast(`✅ Kuitansi PDF (${fileName}) berhasil dikirim ke WA ${payload.rawPhone}!`, "success");
      return true;
    } catch (err) {
      showToast(`WA Gateway gagal (${err.message}). Beralih ke mode bagikan PDF...`, "error");
    }
  }

  // 2. Mobile Share Sheet (shares pure in-memory PDF file directly to WhatsApp without text)
  if (typeof File !== 'undefined' && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    try {
      const pdfFile = new File([blob], fileName, { type: 'application/pdf' });
      if (navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          files: [pdfFile]
        });
        showToast("Kuitansi PDF (tanpa tulisan) dibagikan langsung ke WhatsApp!", "success");
        return true;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return false;
    }
  }

  // 3. Desktop / Non-HTTPS Fallback (download PDF + guide admin to attach PDF without sending text)
  triggerFileBlobDownload(blob, pdfBytes, fileName);
  openReceiptDesktopWaGuide(result, payload);
  return true;
}

// DOWNLOAD OFFICIAL RECEIPT PDF MANUALLY
async function downloadReceiptPDF(paymentId) {
  const targetId = paymentId || activeReceiptPaymentId;
  if (!targetId) return false;
  const result = await generateReceiptPdfBlob(targetId);
  if (!result) return false;
  triggerFileBlobDownload(result.blob, result.pdfBytes, result.fileName);
  showToast(`Kuitansi resmi berhasil diunduh (${result.fileName})!`, "success");
  return true;
}

// DOWNLOAD HD RECEIPT PNG (optional helper kept for backwards compatibility)
function downloadReceiptPNG() {
  if (!activeReceiptPaymentId) return;
  const p = appState.payments.find(x => x.id === activeReceiptPaymentId);
  if (!p) return;
  const student = appState.students.find(s => s.id === p.studentId);
  const settings = appState.settings;
  const cleanStudentName = student ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name) : '';
  const fileName = `Kuitansi_${p.id}_${cleanStudentName ? cleanStudentName.replace(/\s+/g, '_') : 'Murid'}.png`;

  prepareReceiptAssetsAndRun(settings, (loadedLogo, loadedSig) => {
    const canvas = buildReceiptCanvasElement(p, student, settings, loadedLogo, loadedSig, 1);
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
  const displayName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name;
  const displayParent = student.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.parent) : student.parent) : '-';
  const displaySchedule = student.schedule ? (typeof formatIndonesianSchedule === 'function' ? formatIndonesianSchedule(student.schedule) : student.schedule) : 'Sesuai Jadwal Klub';

  document.getElementById('mc-club-name').textContent = settings.clubName.toUpperCase();
  document.getElementById('mc-id').textContent = student.id;
  document.getElementById('mc-name').textContent = displayName;
  document.getElementById('mc-pkg').textContent = student.pkg;
  document.getElementById('mc-parent').textContent = `${displayParent} (${student.phone || '-'})`;
  document.getElementById('mc-schedule').textContent = displaySchedule;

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

    const displayName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name;
    const displayParent = student.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.parent) : student.parent) : '-';
    const displaySchedule = student.schedule ? (typeof formatIndonesianSchedule === 'function' ? formatIndonesianSchedule(student.schedule) : student.schedule) : 'Sesuai Jadwal Klub';

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(displayName.toUpperCase(), 56, 250);

    // Category Pill
    ctx.fillStyle = "#f59e0b";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("KATEGORI / PAKET: " + student.pkg.toUpperCase(), 56, 290);

    // Details Grid
    const details = [
      ["Usia & Gender", (student.age || '-') + " • " + (student.gender || '-')],
      ["Orang Tua / Wali", displayParent],
      ["Kontak Darurat / WA", student.phone || '-'],
      ["Jadwal Latihan", displaySchedule]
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
    const cleanName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name;
    link.download = `Kartu_Anggota_${student.id}_${cleanName.replace(/\s+/g, '_')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast("Kartu Anggota Digital berhasil diunduh (HD PNG)!", "success");
  });
}
