/**
 * Aqua Spartan Swimming Club - WhatsApp Messaging Engine
 * Formats customized messages with bank info, invoices, reminders
 */

function formatPhoneForWA(phone) {
  if (!phone) return "";
  let clean = phone.replace(/[^0-9]/g, "");
  if (clean.startsWith("0")) {
    clean = "62" + clean.slice(1);
  }
  return clean;
}

// 1. BILLING REMINDER (PENGINGAT TAGIHAN SPP)
function sendWhatsAppReminder(studentId) {
  const student = appState.students.find(s => s.id === studentId);
  if (!student) return;

  const phone = formatPhoneForWA(student.phone);
  if (!phone) {
    showToast("Nomor telepon/WhatsApp murid belum diisi!", "error");
    return;
  }

  const s = appState.settings;
  const monthName = formatMonthLabel(appState.activeMonth);

  const bankText = typeof formatOfficialPaymentChannelsText === 'function'
    ? formatOfficialPaymentChannelsText(s)
    : [
        s.bankBCA ? `• BCA: *${s.bankBCA}*` : '',
        s.bankMandiri ? `• Mandiri: *${s.bankMandiri}*` : '',
        s.bankBRI ? `• BRI: *${s.bankBRI}*` : '',
        s.qrisInfo ? `• ${s.qrisInfo}` : ''
      ].filter(Boolean).join('\n');

  const displayStudentName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name;
  const displayParentName = student.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.parent) : student.parent) : 'Orang Tua / Wali';

  const msg = 
`*PEMBERITAHUAN TAGIHAN SPP BULANAN*
*${s.clubName.toUpperCase()}*
----------------------------------------
Yth. *${displayParentName}*
Orang Tua dari ananda: *${displayStudentName}* (ID: ${student.id})
Paket Les: *${student.pkg}*

Bersama ini kami informasikan rincian tagihan iuran SPP les renang:
📅 *Bulan Tagihan:* ${monthName}
💰 *Nominal Tagihan:* *${formatRupiah(student.fee)}*

Pembayaran dapat dilakukan melalui rekening bank / e-wallet resmi klub:
${bankText}

Konfirmasi atau kirimkan bukti transfer ke nomor ini.
Terima kasih atas kepercayaannya bersama ${s.clubName}. Salam olahraga & sehat selalu! 🏊‍♂️✨`;

  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  showToast(`Membuka WhatsApp untuk mengirim tagihan ${displayStudentName}...`, "info");
}

// 2. PAYMENT RECEIPT CONFIRMATION (PDF ONLY — NO TEXT MESSAGE)
function getReceiptPdfShortCaption() {
  return "";
}

function getReceiptWhatsAppPayload(paymentId) {
  const p = appState.payments.find(x => x.id === paymentId);
  if (!p) return null;
  const student = appState.students.find(s => s.id === p.studentId);
  const phone = student ? formatPhoneForWA(student.phone) : "";

  return {
    payment: p,
    student,
    phone,
    rawPhone: student ? (student.phone || "") : "",
    message: "",
    waUrl: phone ? `https://wa.me/${phone}` : ""
  };
}

function sendWhatsAppReceipt(paymentId) {
  if (typeof sendReceiptPdfToWhatsApp === 'function') {
    return sendReceiptPdfToWhatsApp(paymentId);
  }
  showToast("Modul Kuitansi PDF belum siap. Silakan muat ulang halaman lalu coba lagi.", "error");
  return false;
}

// 3. DIRECT CHAT
function sendWhatsAppDirect(studentId) {
  const student = appState.students.find(s => s.id === studentId);
  if (!student) return;

  const phone = formatPhoneForWA(student.phone);
  if (!phone) {
    showToast("Nomor WhatsApp belum terdaftar!", "error");
    return;
  }

  const displayStudentName = typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.name) : student.name;
  const displayParentName = student.parent ? (typeof formatIndonesianProperName === 'function' ? formatIndonesianProperName(student.parent) : student.parent) : '';
  const msg = `Halo Bapak/Ibu ${displayParentName}, kami dari pengurus *${appState.settings.clubName}* ingin menginformasikan perihal ananda *${displayStudentName}*...`;
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
}
