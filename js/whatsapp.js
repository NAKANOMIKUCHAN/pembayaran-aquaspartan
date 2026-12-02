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

  let bankText = "";
  if (s.bankBCA) bankText += `• BCA: *${s.bankBCA}*\n`;
  if (s.bankMandiri) bankText += `• Mandiri: *${s.bankMandiri}*\n`;
  if (s.bankBRI) bankText += `• BRI: *${s.bankBRI}*\n`;
  if (s.qrisInfo) bankText += `• ${s.qrisInfo}\n`;

  const msg = 
`*PEMBERITAHUAN TAGIHAN SPP BULANAN*
*${s.clubName.toUpperCase()}*
----------------------------------------
Yth. *${student.parent || 'Orang Tua / Wali'}*
Orang Tua dari ananda: *${student.name}* (ID: ${student.id})
Paket Les: *${student.pkg}*

Bersama ini kami informasikan rincian tagihan iuran SPP les renang:
📅 *Bulan Tagihan:* ${monthName}
💰 *Nominal Tagihan:* *${formatRupiah(student.fee)}*

Pembayaran dapat ditransfer melalui rekening resmi klub:
${bankText}
Konfirmasi atau kirimkan bukti transfer ke nomor ini.
Terima kasih atas kepercayaannya bersama ${s.clubName}. Salam olahraga & sehat selalu! 🏊‍♂️✨`;

  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  showToast(`Membuka WhatsApp untuk mengirim tagihan ${student.name}...`, "info");
}

// 2. PAYMENT RECEIPT CONFIRMATION (BUKTI PEMBAYARAN SPP)
function getReceiptWhatsAppPayload(paymentId) {
  const p = appState.payments.find(x => x.id === paymentId);
  if (!p) return null;
  const student = appState.students.find(s => s.id === p.studentId);
  const s = appState.settings;

  const phone = student ? formatPhoneForWA(student.phone) : "";
  const msg =
`*BUKTI PEMBAYARAN RESMI (KUITANSI)*
*${s.clubName.toUpperCase()}*
----------------------------------------
Yth. *${student ? (student.parent || 'Orang Tua / Wali') : 'Orang Tua / Wali'}*
Orang tua dari: *${student ? student.name : p.studentId}* (ID: ${student ? student.id : p.studentId})

Alhamdulillah, pembayaran SPP les renang telah kami terima dengan rincian sbb:
🧾 *No. Kuitansi:* *${p.id}*
📅 *Tanggal Bayar:* ${formatDateIndo(p.date)}
🏊 *Bulan Iuran:* ${formatMonthLabel(p.month)}
💵 *Jumlah Diterima:* *${formatRupiah(p.amount)}*
💳 *Metode:* ${p.method || 'Transfer'}
📝 *Catatan:* ${p.note || 'Lunas'}
✅ *Status:* *LUNAS*

Dokumen resmi sah diterbitkan oleh ${s.clubName}.
Terima kasih telah mempercayakan latihan renang ananda bersama kami. 🙏`;

  return {
    payment: p,
    student,
    phone,
    rawPhone: student ? (student.phone || "") : "",
    message: msg,
    waUrl: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : ""
  };
}

function sendWhatsAppReceipt(paymentId) {
  const payload = getReceiptWhatsAppPayload(paymentId);
  if (!payload) return false;
  if (!payload.phone) {
    showToast("Nomor WhatsApp murid tidak ditemukan! Lengkapi di Data Murid.", "error");
    return false;
  }

  window.open(payload.waUrl, '_blank');
  showToast(`Membuka WhatsApp untuk mengirim kuitansi ${payload.payment.id} ke ${payload.rawPhone}...`, "info");
  return true;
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

  const msg = `Halo Bapak/Ibu ${student.parent || ''}, kami dari pengurus *${appState.settings.clubName}* ingin menginformasikan perihal ananda *${student.name}*...`;
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
}
