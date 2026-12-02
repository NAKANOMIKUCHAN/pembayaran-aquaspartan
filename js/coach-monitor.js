/**
 * Aqua Spartan Swimming Club - Admin Coach Monitor Database & WhatsApp Ringbell Engine
 * Records Coach login date, time, WhatsApp number, and GPS location, and lets Admin trigger
 * 1-click WhatsApp attendance reminders containing a direct link to Coach Attendance mode.
 */

let latestCoachLoginsByDate = {};
let latestCoachContacts = {};
let latestCoachNotifications = {};
let isAdminMonitorAttached = false;

const COACH_FALLBACK_URL = "https://nakanomikuchan.github.io/pembayaran-aquaspartan/?mode=pelatih";

function escapeMonitorHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function clearMonitorMemoryForLogout() {
  latestCoachLoginsByDate = {};
  latestCoachContacts = {};
  latestCoachNotifications = {};
}

function detachCoachMonitorListeners() {
  isAdminMonitorAttached = false;
}

function getLocalTodaySafe() {
  if (typeof getLocalDateStr === "function") return getLocalDateStr();
  return new Date().toISOString().slice(0, 10);
}

function getLocalClockSafe() {
  if (typeof getLocalTimeStr === "function") return getLocalTimeStr();
  return new Date().toTimeString().slice(0, 8);
}

function toCoachSlug(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "pelatih";
}

function normalizePhoneDisplay(phone) {
  return String(phone || "").trim().replace(/\s+/g, " ");
}

function getCleanWaPhone(phone) {
  if (typeof formatPhoneForWA === "function") {
    return formatPhoneForWA(phone);
  }
  let clean = String(phone || "").replace(/[^0-9]/g, "");
  if (clean.startsWith("0")) clean = "62" + clean.slice(1);
  return clean;
}

function getCoachAttendanceLink() {
  try {
    if (
      typeof window !== "undefined" &&
      window.location &&
      /^https?:/i.test(window.location.protocol) &&
      !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname || "")
    ) {
      return `${window.location.origin}${window.location.pathname}?mode=pelatih`;
    }
  } catch (e) {}
  return COACH_FALLBACK_URL;
}

function createCoachLoginRecord(coachName, coachPhone = "") {
  const now = new Date();
  const loginDate = getLocalTodaySafe();
  const loginTime = getLocalClockSafe();
  const tz = (typeof Intl !== "undefined" && Intl.DateTimeFormat)
    ? (Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta")
    : "Asia/Jakarta";
  const devId = typeof getOrCreateDeviceId === "function" ? getOrCreateDeviceId() : `dev_${now.getTime()}`;
  const cleanName = String(coachName || "").trim() || "Pelatih Kolam";
  const cleanPhone = normalizePhoneDisplay(coachPhone);

  return {
    id: `cl_${now.getTime()}_${devId.slice(0, 10)}`,
    coachName: cleanName,
    coachSlug: toCoachSlug(cleanName),
    coachPhone: cleanPhone,
    loginDate,
    loginTime,
    loginAt: now.getTime(),
    lastSeenAt: now.getTime(),
    lastAttendanceAt: null,
    lastAttendanceTime: "",
    deviceId: devId,
    deviceLabel: typeof getDeviceLabel === "function" ? getDeviceLabel() : "Perangkat Web",
    userAgent: (typeof navigator !== "undefined" && navigator.userAgent ? navigator.userAgent : "").slice(0, 180),
    timezone: tz,
    locationStatus: "checking",
    locationText: `Mendeteksi lokasi perangkat (${tz})...`,
    latitude: null,
    longitude: null,
    accuracy: null,
    mapUrl: ""
  };
}

function loadPendingCoachLoginLog() {
  try {
    const raw = localStorage.getItem(PENDING_COACH_LOGIN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function savePendingCoachLoginLog(entry) {
  try {
    if (entry) {
      localStorage.setItem(PENDING_COACH_LOGIN_KEY, JSON.stringify(entry));
    }
  } catch (e) {}
}

function clearPendingCoachLoginLog() {
  try {
    localStorage.removeItem(PENDING_COACH_LOGIN_KEY);
  } catch (e) {}
}

async function pushCoachLoginLogEntry(entry) {
  if (!entry || !entry.loginDate || !entry.id) return false;
  savePendingCoachLoginLog(entry);
  try {
    const db = (typeof firebaseDb !== "undefined" && firebaseDb) ? firebaseDb : await ensureFirebaseReady();
    if (!db || !isFirebaseConnected) return false;
    await db.ref(`${COACH_LOGINS_PATH}/${entry.loginDate}/${entry.id}`).update(entry);
    if (entry.coachPhone) {
      const slug = entry.coachSlug || toCoachSlug(entry.coachName);
      db.ref(`${COACH_CONTACTS_PATH}/${slug}`).update({
        coachName: entry.coachName,
        coachPhone: entry.coachPhone,
        updatedAt: Date.now()
      }).catch(() => {});
    }
    clearPendingCoachLoginLog();
    return true;
  } catch (err) {
    console.warn("Coach login log sync deferred:", err.message);
    return false;
  }
}

function flushPendingCoachLoginLog() {
  const pending = loadPendingCoachLoginLog();
  if (!pending) return Promise.resolve(false);
  return pushCoachLoginLogEntry(pending);
}

function updateCoachLogLocationFields(entry, patch) {
  Object.assign(entry, patch);
  const pending = loadPendingCoachLoginLog();
  if (pending && pending.id === entry.id) {
    Object.assign(pending, patch);
    savePendingCoachLoginLog(pending);
  }
  if (typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected) {
    firebaseDb.ref(`${COACH_LOGINS_PATH}/${entry.loginDate}/${entry.id}`).update(patch).catch(() => {});
  } else {
    pushCoachLoginLogEntry(entry);
  }
}

function captureAndSyncCoachLocation(entry) {
  if (!entry) return;
  const tz = entry.timezone || "Asia/Jakarta";
  if (typeof navigator === "undefined" || !navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") {
    updateCoachLogLocationFields(entry, {
      locationStatus: "unavailable",
      locationText: `GPS tidak didukung browser (${tz})`
    });
    return;
  }

  try {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = pos && pos.coords ? pos.coords : {};
        const lat = Number(Number(coords.latitude || 0).toFixed(6));
        const lng = Number(Number(coords.longitude || 0).toFixed(6));
        const acc = Math.round(Number(coords.accuracy || 0));
        updateCoachLogLocationFields(entry, {
          locationStatus: "granted",
          latitude: lat,
          longitude: lng,
          accuracy: acc,
          mapUrl: `https://www.google.com/maps?q=${lat},${lng}`,
          locationText: `${lat}, ${lng}${acc ? ` (±${acc} m)` : ""}`
        });
      },
      (err) => {
        const isDenied = err && err.code === 1;
        updateCoachLogLocationFields(entry, {
          locationStatus: isDenied ? "denied" : "unavailable",
          locationText: isDenied
            ? `Izin lokasi ditolak perangkat (${tz})`
            : `Lokasi GPS tidak aktif / timeout (${tz})`
        });
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
    );
  } catch (e) {
    updateCoachLogLocationFields(entry, {
      locationStatus: "unavailable",
      locationText: `Lokasi tidak tersedia (${tz})`
    });
  }
}

function startCoachLocationAndLogSync(entry) {
  pushCoachLoginLogEntry(entry);
  captureAndSyncCoachLocation(entry);
}

function touchCoachAttendanceHeartbeat() {
  if (typeof getActiveSession !== "function") return;
  const session = getActiveSession();
  if (!session || session.roleType !== "pelatih") return;
  if (!session.coachLoginDate || !session.coachLogId) return;
  if (typeof firebaseDb === "undefined" || !firebaseDb || !isFirebaseConnected) return;

  firebaseDb.ref(`${COACH_LOGINS_PATH}/${session.coachLoginDate}/${session.coachLogId}`).update({
    lastSeenAt: Date.now(),
    lastAttendanceAt: Date.now(),
    lastAttendanceTime: getLocalClockSafe()
  }).catch(() => {});
}

// =========================================================================
// ADMIN REAL-TIME MONITOR DATABASE & WHATSAPP RINGBELL
// =========================================================================
function attachAdminMonitorListeners(db) {
  if (!db || isAdminMonitorAttached) return;
  isAdminMonitorAttached = true;

  db.ref(COACH_LOGINS_PATH).limitToLast(30).on("value", (snap) => {
    latestCoachLoginsByDate = snap.val() || {};
    renderCoachMonitorPanel();
    renderDashboardCoachSummary();
  }, (err) => {
    console.warn("Admin monitor coachLogins read error:", err);
  });

  db.ref(COACH_CONTACTS_PATH).on("value", (snap) => {
    latestCoachContacts = snap.val() || {};
    renderCoachMonitorPanel();
  }, (err) => {
    console.warn("Admin monitor coachContacts read error:", err);
  });

  db.ref(COACH_NOTIFICATIONS_PATH).limitToLast(25).on("value", (snap) => {
    latestCoachNotifications = snap.val() || {};
    renderCoachNotificationsHistory();
  }, (err) => {
    console.warn("Admin monitor coachNotifications read error:", err);
  });
}

function getCoachLoginsForDate(dateStr) {
  const bucket = (latestCoachLoginsByDate && latestCoachLoginsByDate[dateStr]) || {};
  return Object.values(bucket)
    .filter(item => item && typeof item === "object")
    .sort((a, b) => (Number(b.loginAt) || 0) - (Number(a.loginAt) || 0));
}

function resolveCoachPhoneForLog(log) {
  if (!log) return "";
  if (log.coachPhone && String(log.coachPhone).trim()) {
    return normalizePhoneDisplay(log.coachPhone);
  }
  const slug = log.coachSlug || toCoachSlug(log.coachName);
  const saved = latestCoachContacts && latestCoachContacts[slug];
  return saved && saved.coachPhone ? normalizePhoneDisplay(saved.coachPhone) : "";
}

function renderDashboardCoachSummary() {
  const todayStr = getLocalTodaySafe();
  const logs = getCoachLoginsForDate(todayStr);

  const countEl = document.getElementById("dash-coach-today-count");
  const namesEl = document.getElementById("dash-coach-today-names");
  if (countEl) {
    countEl.textContent = `${logs.length} Login`;
  }
  if (namesEl) {
    if (logs.length === 0) {
      namesEl.textContent = "Belum ada pelatih masuk hari ini";
    } else {
      const uniqueNames = [];
      logs.forEach(l => {
        const label = `${l.coachName} (${(l.loginTime || "").slice(0, 5)})`;
        if (!uniqueNames.some(x => x.startsWith(l.coachName + " ("))) uniqueNames.push(label);
      });
      namesEl.textContent = uniqueNames.slice(0, 4).join(" • ");
    }
  }
}

function renderCoachMonitorPanel() {
  const dateInput = document.getElementById("monitor-coach-date");
  const tbody = document.getElementById("coach-monitor-tbody");
  if (!tbody) return;

  const todayStr = getLocalTodaySafe();
  if (dateInput && !dateInput.value) {
    dateInput.value = todayStr;
  }
  const selectedDate = (dateInput && dateInput.value) ? dateInput.value : todayStr;
  const logs = getCoachLoginsForDate(selectedDate);

  const linkPreviewEl = document.getElementById("coach-wa-link-preview");
  if (linkPreviewEl) {
    linkPreviewEl.textContent = getCoachAttendanceLink();
  }

  const attSessions = (typeof appState !== "undefined" && Array.isArray(appState.attendance))
    ? appState.attendance.filter(a => a.date === selectedDate && a.records && Object.keys(a.records).length > 0)
    : [];

  const uniqueDevices = new Set(logs.map(l => l.deviceId).filter(Boolean));
  const countEl = document.getElementById("stat-coach-logins-count");
  const devCountEl = document.getElementById("stat-coach-devices-count");
  const attStatusEl = document.getElementById("stat-coach-att-status");

  if (countEl) countEl.textContent = `${logs.length} Kali Masuk`;
  if (devCountEl) devCountEl.textContent = `${uniqueDevices.size} Perangkat`;
  if (attStatusEl) {
    attStatusEl.textContent = attSessions.length > 0 ? `${attSessions.length} Sesi Terisi` : "Belum Ada Absen";
  }

  // Populate quick WA form coach target dropdown
  const targetSel = document.getElementById("coach-wa-target");
  if (targetSel) {
    const prevVal = targetSel.value || "";
    const todayLogs = getCoachLoginsForDate(todayStr);
    const pool = todayLogs.length > 0 ? todayLogs : logs;
    const seenKeys = new Set();
    let opts = "";
    pool.forEach(l => {
      const key = `${l.loginDate}::${l.id}`;
      const slug = l.coachSlug || toCoachSlug(l.coachName);
      if (seenKeys.has(slug)) return;
      seenKeys.add(slug);
      const phoneLabel = resolveCoachPhoneForLog(l) || "Belum ada WA";
      opts += `<option value="${escapeMonitorHtml(key)}">${escapeMonitorHtml(l.coachName)} (${escapeMonitorHtml(phoneLabel)})</option>`;
    });
    opts += `<option value="manual">+ Masukkan Nomor WA Manual...</option>`;
    targetSel.innerHTML = opts;
    if (prevVal && Array.from(targetSel.options).some(o => o.value === prevVal)) {
      targetSel.value = prevVal;
    }
    if (typeof onCoachWaTargetChange === "function") {
      onCoachWaTargetChange();
    }
  }

  if (logs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center;padding:34px;color:var(--slate-500);">
          <div style="font-size:1.8rem;margin-bottom:6px;">📋</div>
          <div style="font-weight:600;">Belum ada catatan pelatih login pada tanggal ${typeof formatDateIndo === "function" ? formatDateIndo(selectedDate) : selectedDate}.</div>
          <div style="font-size:0.78rem;margin-top:4px;">Saat pelatih masuk lewat tab Mode Pelatih, nama, No. WA, tanggal, jam, perangkat, dan lokasi otomatis tercatat di sini.</div>
        </td>
      </tr>
    `;
    renderCoachNotificationsHistory();
    return;
  }

  const nowMs = Date.now();
  tbody.innerHTML = logs.map(l => {
    const dateLabel = typeof formatDateIndo === "function" ? formatDateIndo(l.loginDate) : l.loginDate;
    const isRecent = (nowMs - (Number(l.lastSeenAt) || Number(l.loginAt) || 0)) < 20 * 60 * 1000 && l.loginDate === todayStr;
    const coachPhone = resolveCoachPhoneForLog(l);

    const coachAttMatch = attSessions.some(a =>
      String(a.coach || "").trim().toLowerCase() === String(l.coachName || "").trim().toLowerCase()
    );
    const attDone = Boolean(l.lastAttendanceAt) || coachAttMatch;
    const attBadge = attDone
      ? `<span class="badge badge-paid">✓ Sudah Absen${l.lastAttendanceTime ? ` (${escapeMonitorHtml(l.lastAttendanceTime)})` : ""}</span>`
      : `<span class="badge badge-unpaid">⏳ Belum Absen</span>`;

    const locBadgeColor = l.locationStatus === "granted"
      ? "color:var(--emerald-600);font-weight:600;"
      : "color:var(--slate-600);";
    const mapBtn = l.mapUrl
      ? `<a href="${escapeMonitorHtml(l.mapUrl)}" target="_blank" rel="noopener" class="btn btn-sm btn-outline" style="margin-top:4px;display:inline-flex;">🗺️ Buka Peta</a>`
      : "";

    const safeDateArg = escapeMonitorHtml(l.loginDate).replace(/'/g, "\\'");
    const safeIdArg = escapeMonitorHtml(l.id).replace(/'/g, "\\'");

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="color:var(--navy-950);">${escapeMonitorHtml(l.coachName)}</strong>
            ${isRecent ? `<span class="badge badge-paid" style="font-size:0.68rem;">Aktif</span>` : ""}
          </div>
          <div style="font-size:0.76rem;color:var(--slate-600);margin-top:2px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>📱 ${coachPhone ? escapeMonitorHtml(coachPhone) : "<em style='color:var(--amber-600);'>Nomor WA belum diisi</em>"}</span>
            <button type="button" class="btn btn-sm btn-outline" style="padding:1px 6px;font-size:0.68rem;" onclick="editCoachLogPhone('${safeDateArg}', '${safeIdArg}')" title="Isi / Ubah No. WA Pelatih">
              ✏️
            </button>
          </div>
        </td>
        <td>
          <div style="font-weight:600;color:var(--navy-900);">${escapeMonitorHtml(dateLabel)}</div>
          <div style="font-size:0.82rem;font-weight:700;color:#0284c7;">🕒 ${escapeMonitorHtml(l.loginTime || "-")}</div>
        </td>
        <td>
          <div style="font-weight:600;">${escapeMonitorHtml(l.deviceLabel || "-")}</div>
          <div style="font-size:0.7rem;color:var(--slate-500);font-family:monospace;">${escapeMonitorHtml((l.deviceId || "").slice(0, 14))}</div>
        </td>
        <td>
          <div style="font-size:0.78rem;${locBadgeColor}">${escapeMonitorHtml(l.locationText || "-")}</div>
          ${mapBtn}
        </td>
        <td>${attBadge}</td>
        <td>
          <button type="button" class="btn btn-sm btn-whatsapp btn-ringbell" onclick="sendCoachWhatsAppRingbell('${safeDateArg}', '${safeIdArg}')" title="Kirim peringatan belum absen &amp; link web ke WhatsApp pelatih">
            🔔 Ingatkan WA
          </button>
        </td>
      </tr>
    `;
  }).join("");

  renderCoachNotificationsHistory();
}

function buildCoachWhatsAppReminderMessage(coachName, loginDate, loginTime, customNote = "") {
  const clubName = (typeof appState !== "undefined" && appState.settings && appState.settings.clubName)
    ? appState.settings.clubName.toUpperCase()
    : "AQUA SPARTAN SWIMMING CLUB";
  const dateLabel = (typeof formatDateIndo === "function" && loginDate)
    ? formatDateIndo(loginDate)
    : getLocalTodaySafe();
  const linkUrl = getCoachAttendanceLink();
  const cleanCustom = String(customNote || "").trim();

  if (cleanCustom) {
    return `*PENGINGAT ABSENSI LATIHAN*\n*${clubName}*\n----------------------------------------\nHalo Coach *${coachName}*,\n\n${cleanCustom}\n\n🔗 *Klik langsung halaman Absensi Pelatih:*\n${linkUrl}\n\nTerima kasih! 🏊‍♂️`;
  }

  return `*PENGINGAT ABSENSI LATIHAN*\n*${clubName}*\n----------------------------------------\nHalo Coach *${coachName}*,\n\nBerdasarkan pantauan Admin pada *${dateLabel}*${loginTime ? ` (login jam *${loginTime}*)` : ""}, Anda tercatat *belum mengisi / menyelesaikan Absensi Latihan* hari ini.\n\nSilakan klik link di bawah ini untuk langsung masuk ke halaman Absensi (tidak perlu mencari link lagi):\n🔗 ${linkUrl}\n\nTerima kasih atas kerja samanya! 🏊‍♂️`;
}

function saveCoachPhoneToRecord(loginDate, logId, rawPhone) {
  const cleanPhone = normalizePhoneDisplay(rawPhone);
  if (!cleanPhone) return;
  const bucket = latestCoachLoginsByDate && latestCoachLoginsByDate[loginDate];
  const log = bucket && bucket[logId];
  if (log) {
    log.coachPhone = cleanPhone;
  }
  const slug = (log && log.coachSlug) || toCoachSlug(log ? log.coachName : "");
  if (latestCoachContacts && slug) {
    latestCoachContacts[slug] = {
      coachName: (log && log.coachName) || "Pelatih",
      coachPhone: cleanPhone,
      updatedAt: Date.now()
    };
  }
  if (typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected) {
    if (loginDate && logId) {
      firebaseDb.ref(`${COACH_LOGINS_PATH}/${loginDate}/${logId}/coachPhone`).set(cleanPhone).catch(() => {});
    }
    if (slug && log) {
      firebaseDb.ref(`${COACH_CONTACTS_PATH}/${slug}`).update({
        coachName: log.coachName,
        coachPhone: cleanPhone,
        updatedAt: Date.now()
      }).catch(() => {});
    }
  }
  renderCoachMonitorPanel();
}

function editCoachLogPhone(loginDate, logId) {
  const log = latestCoachLoginsByDate?.[loginDate]?.[logId];
  if (!log) return;
  const current = resolveCoachPhoneForLog(log);
  const entered = prompt(`Masukkan Nomor WhatsApp untuk ${log.coachName} (contoh: 081234567890):`, current || "");
  if (entered === null) return;
  const cleanWa = getCleanWaPhone(entered);
  if (!cleanWa) {
    showToast("Nomor WhatsApp tidak valid.", "error");
    return;
  }
  saveCoachPhoneToRecord(loginDate, logId, entered);
  showToast(`Nomor WhatsApp ${log.coachName} disimpan (${entered.trim()}).`, "success");
}

function logWhatsAppReminderHistory(targetCoachName, rawPhone, message, linkUrl) {
  const session = typeof getActiveSession === "function" ? getActiveSession() : null;
  const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const payload = {
    id: notifId,
    channel: "whatsapp",
    targetCoachName: targetCoachName || "Pelatih",
    targetPhone: normalizePhoneDisplay(rawPhone),
    message,
    linkUrl,
    sentBy: (session && (session.displayName || session.username)) || "Admin",
    sentAt: Date.now(),
    sentDate: getLocalTodaySafe(),
    sentTime: getLocalClockSafe()
  };

  latestCoachNotifications[notifId] = payload;
  renderCoachNotificationsHistory();

  if (typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected) {
    firebaseDb.ref(`${COACH_NOTIFICATIONS_PATH}/${notifId}`).set(payload).catch(() => {});
  }
}

function openWhatsAppCoachWarning(targetCoachName, rawPhone, loginDate, loginTime, customNote = "") {
  const waPhone = getCleanWaPhone(rawPhone);
  if (!waPhone) {
    showToast("Nomor WhatsApp pelatih tidak valid!", "error");
    return false;
  }

  const linkUrl = getCoachAttendanceLink();
  const msg = buildCoachWhatsAppReminderMessage(targetCoachName, loginDate, loginTime, customNote);
  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;

  window.open(waUrl, "_blank");
  logWhatsAppReminderHistory(targetCoachName, rawPhone, msg, linkUrl);
  showToast(`Membuka WhatsApp ${targetCoachName} (${rawPhone}) beserta link Absensi!`, "success");
  return true;
}

function sendCoachWhatsAppRingbell(loginDate, logId, customNote = "") {
  const log = latestCoachLoginsByDate?.[loginDate]?.[logId];
  if (!log) return false;

  let rawPhone = resolveCoachPhoneForLog(log);
  if (!getCleanWaPhone(rawPhone)) {
    const entered = prompt(`Nomor WhatsApp ${log.coachName} belum tercatat.\nMasukkan No. WA untuk mengirim pengingat absen (contoh: 081234567890):`);
    if (!entered || !getCleanWaPhone(entered)) {
      if (entered !== null) showToast("Nomor WhatsApp pelatih belum valid.", "error");
      return false;
    }
    rawPhone = entered;
    saveCoachPhoneToRecord(loginDate, logId, entered);
  }

  return openWhatsAppCoachWarning(log.coachName, rawPhone, log.loginDate, log.loginTime, customNote);
}

function onCoachWaTargetChange() {
  const targetVal = document.getElementById("coach-wa-target")?.value || "manual";
  const manualFields = document.getElementById("coach-wa-manual-fields");
  if (manualFields) {
    manualFields.style.display = targetVal === "manual" ? "contents" : "none";
  }
}

function sendCustomCoachWhatsAppFromForm(event) {
  if (event) event.preventDefault();
  const targetVal = document.getElementById("coach-wa-target")?.value || "manual";
  const customNote = document.getElementById("coach-wa-custom-msg")?.value || "";

  if (targetVal !== "manual" && targetVal.includes("::")) {
    const idx = targetVal.indexOf("::");
    const loginDate = targetVal.slice(0, idx);
    const logId = targetVal.slice(idx + 2);
    return sendCoachWhatsAppRingbell(loginDate, logId, customNote);
  }

  const manualName = (document.getElementById("coach-wa-manual-name")?.value || "").trim() || "Pelatih";
  const manualPhone = (document.getElementById("coach-wa-manual-phone")?.value || "").trim();
  if (!getCleanWaPhone(manualPhone)) {
    showToast("Harap masukkan Nomor WhatsApp pelatih terlebih dahulu!", "error");
    return false;
  }

  return openWhatsAppCoachWarning(manualName, manualPhone, getLocalTodaySafe(), "", customNote);
}

function renderCoachNotificationsHistory() {
  const container = document.getElementById("coach-notif-history-list");
  if (!container) return;

  const list = Object.values(latestCoachNotifications || {})
    .filter(n => n && typeof n === "object")
    .sort((a, b) => (Number(b.sentAt) || 0) - (Number(a.sentAt) || 0))
    .slice(0, 8);

  if (list.length === 0) {
    container.innerHTML = `<div style="font-size:0.8rem;color:var(--slate-500);padding:8px 0;">Belum ada riwayat pengingat WhatsApp yang dikirim ke pelatih.</div>`;
    return;
  }

  container.innerHTML = list.map(n => {
    const dateLbl = typeof formatDateIndo === "function" && n.sentDate ? formatDateIndo(n.sentDate) : (n.sentDate || "-");
    const phoneBadge = n.targetPhone ? ` (${escapeMonitorHtml(n.targetPhone)})` : "";
    return `
      <div class="coach-notif-history-item">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <strong style="color:var(--navy-950);font-size:0.82rem;">📲 WA ke ${escapeMonitorHtml(n.targetCoachName || "Pelatih")}${phoneBadge}</strong>
          <span style="font-size:0.74rem;color:var(--slate-500);">${escapeMonitorHtml(dateLbl)} • ${escapeMonitorHtml(n.sentTime || "-")} (oleh ${escapeMonitorHtml(n.sentBy || "Admin")})</span>
        </div>
        <div style="font-size:0.76rem;color:var(--emerald-600);font-weight:600;margin-top:3px;">✓ Link Absensi Pelatih disertakan (${escapeMonitorHtml(n.linkUrl || getCoachAttendanceLink())})</div>
      </div>
    `;
  }).join("");
}
