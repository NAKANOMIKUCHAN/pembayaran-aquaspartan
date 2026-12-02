/**
 * Aqua Spartan Swimming Club - Admin Coach Monitor Database & Live Reminder Notifications
 * Records Coach device login date, time, GPS location and dispatches attendance reminders
 */

let latestCoachLoginsByDate = {};
let latestCoachNotifications = {};
let isAdminMonitorAttached = false;
let isCoachNotifAttached = false;
let activePopupNotifId = null;
const ACKED_NOTIFS_KEY = "AQUA_SPARTAN_ACKED_NOTIFS_v1";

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
  latestCoachNotifications = {};
  activePopupNotifId = null;
}

function detachCoachMonitorListeners() {
  isAdminMonitorAttached = false;
  isCoachNotifAttached = false;
}

function getLocalTodaySafe() {
  if (typeof getLocalDateStr === "function") return getLocalDateStr();
  return new Date().toISOString().slice(0, 10);
}

function getLocalClockSafe() {
  if (typeof getLocalTimeStr === "function") return getLocalTimeStr();
  return new Date().toTimeString().slice(0, 8);
}

function createCoachLoginRecord(coachName) {
  const now = new Date();
  const loginDate = getLocalTodaySafe();
  const loginTime = getLocalClockSafe();
  const tz = (typeof Intl !== "undefined" && Intl.DateTimeFormat)
    ? (Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta")
    : "Asia/Jakarta";
  const devId = typeof getOrCreateDeviceId === "function" ? getOrCreateDeviceId() : `dev_${now.getTime()}`;
  const cleanName = String(coachName || "").trim() || "Pelatih Kolam";

  return {
    id: `cl_${now.getTime()}_${devId.slice(0, 10)}`,
    coachName: cleanName,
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
// ADMIN REAL-TIME MONITOR DATABASE & NOTIFICATION DISPATCH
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

  // Check attendance entries recorded on selectedDate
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

  // Update target dropdown for notification form using today's or selected date's logged-in devices
  const targetSel = document.getElementById("coach-notif-target");
  if (targetSel) {
    const prevVal = targetSel.value || "all";
    const todayLogs = getCoachLoginsForDate(todayStr);
    const pool = todayLogs.length > 0 ? todayLogs : logs;
    const seenDev = new Set();
    let opts = `<option value="all">Semua Perangkat Pelatih yang Login</option>`;
    pool.forEach(l => {
      if (!l.deviceId || seenDev.has(l.deviceId)) return;
      seenDev.add(l.deviceId);
      const val = `${l.deviceId}::${l.coachName}`;
      opts += `<option value="${escapeMonitorHtml(val)}">${escapeMonitorHtml(l.coachName)} (${escapeMonitorHtml(l.deviceLabel || "Perangkat")})</option>`;
    });
    targetSel.innerHTML = opts;
    if (Array.from(targetSel.options).some(o => o.value === prevVal)) {
      targetSel.value = prevVal;
    }
  }

  if (logs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center;padding:34px;color:var(--slate-500);">
          <div style="font-size:1.8rem;margin-bottom:6px;">📋</div>
          <div style="font-weight:600;">Belum ada catatan pelatih login pada tanggal ${typeof formatDateIndo === "function" ? formatDateIndo(selectedDate) : selectedDate}.</div>
          <div style="font-size:0.78rem;margin-top:4px;">Saat pelatih masuk lewat tab Mode Pelatih, tanggal, jam, perangkat, dan lokasi otomatis tercatat di sini.</div>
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

    const coachAttMatch = attSessions.some(a =>
      String(a.coach || "").trim().toLowerCase() === String(l.coachName || "").trim().toLowerCase()
    );
    const attDone = Boolean(l.lastAttendanceAt) || coachAttMatch;
    const attBadge = attDone
      ? `<span class="badge badge-paid">✓ Sudah Absen${l.lastAttendanceTime ? ` (${l.lastAttendanceTime})` : ""}</span>`
      : `<span class="badge badge-unpaid">⏳ Belum Absen</span>`;

    const locBadgeColor = l.locationStatus === "granted"
      ? "color:var(--emerald-600);font-weight:600;"
      : "color:var(--slate-600);";
    const mapBtn = l.mapUrl
      ? `<a href="${escapeMonitorHtml(l.mapUrl)}" target="_blank" rel="noopener" class="btn btn-sm btn-outline" style="margin-top:4px;display:inline-flex;">🗺️ Buka Peta</a>`
      : "";

    const safeNameArg = escapeMonitorHtml(l.coachName).replace(/'/g, "\\'");
    const safeDevArg = escapeMonitorHtml(l.deviceId).replace(/'/g, "\\'");

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="color:var(--navy-950);">${escapeMonitorHtml(l.coachName)}</strong>
            ${isRecent ? `<span class="badge badge-paid" style="font-size:0.68rem;">Aktif</span>` : ""}
          </div>
          <div style="font-size:0.74rem;color:var(--slate-500);">${escapeMonitorHtml(l.timezone || "Asia/Jakarta")}</div>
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
          <button type="button" class="btn btn-sm btn-primary" onclick="sendCoachReminderNotification('${safeDevArg}', '${safeNameArg}')">
            🔔 Ingatkan Absen
          </button>
        </td>
      </tr>
    `;
  }).join("");

  renderCoachNotificationsHistory();
}

function renderCoachNotificationsHistory() {
  const container = document.getElementById("coach-notif-history-list");
  if (!container) return;

  const list = Object.values(latestCoachNotifications || {})
    .filter(n => n && typeof n === "object")
    .sort((a, b) => (Number(b.sentAt) || 0) - (Number(a.sentAt) || 0))
    .slice(0, 8);

  if (list.length === 0) {
    container.innerHTML = `<div style="font-size:0.8rem;color:var(--slate-500);padding:8px 0;">Belum ada riwayat notifikasi dikirim ke pelatih.</div>`;
    return;
  }

  container.innerHTML = list.map(n => {
    const readers = n.readBy ? Object.values(n.readBy) : [];
    const readText = readers.length > 0
      ? `✓ Dibaca: ${readers.map(r => `${escapeMonitorHtml(r.coachName || "Pelatih")} (${escapeMonitorHtml(r.readTime || "-")})`).join(", ")}`
      : "⏳ Menunggu dibaca perangkat pelatih";
    const dateLbl = typeof formatDateIndo === "function" && n.sentDate ? formatDateIndo(n.sentDate) : (n.sentDate || "-");

    return `
      <div class="coach-notif-history-item">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <strong style="color:var(--navy-950);font-size:0.82rem;">🔔 Kepada: ${escapeMonitorHtml(n.targetCoachName || "Semua Pelatih")}</strong>
          <span style="font-size:0.74rem;color:var(--slate-500);">${escapeMonitorHtml(dateLbl)} • ${escapeMonitorHtml(n.sentTime || "-")} (oleh ${escapeMonitorHtml(n.sentBy || "Admin")})</span>
        </div>
        <div style="font-size:0.8rem;color:var(--slate-700);margin:4px 0;">"${escapeMonitorHtml(n.message)}"</div>
        <div style="font-size:0.74rem;color:${readers.length > 0 ? "var(--emerald-600)" : "var(--amber-600)"};font-weight:600;">${readText}</div>
      </div>
    `;
  }).join("");
}

async function sendCoachReminderNotification(targetDeviceId = "all", targetCoachName = "Semua Pelatih", customMsg = "") {
  const session = typeof getActiveSession === "function" ? getActiveSession() : null;
  if (!session || session.roleType !== "admin") {
    showToast("Hanya Admin yang dapat mengirim pengingat ke Pelatih.", "error");
    return false;
  }

  const msg = String(customMsg || "").trim() || "Jangan lupa isi Absensi Latihan hari ini ya, Coach!";
  const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const payload = {
    id: notifId,
    targetDeviceId: targetDeviceId || "all",
    targetCoachName: targetCoachName || "Semua Pelatih",
    message: msg,
    sentBy: session.displayName || session.username || "Admin",
    sentAt: Date.now(),
    sentDate: getLocalTodaySafe(),
    sentTime: getLocalClockSafe()
  };

  try {
    const db = await ensureFirebaseReady();
    if (!db || !isFirebaseConnected) {
      throw new Error("Koneksi Cloud Firebase sedang offline.");
    }
    await db.ref(`${COACH_NOTIFICATIONS_PATH}/${notifId}`).set(payload);
    showToast(`Notifikasi pengingat berhasil dikirim ke ${payload.targetCoachName}!`, "success");
    return true;
  } catch (err) {
    showToast(err.message || "Gagal mengirim notifikasi ke pelatih.", "error");
    return false;
  }
}

function sendReminderFromMonitorForm(event) {
  if (event) event.preventDefault();
  const targetVal = document.getElementById("coach-notif-target")?.value || "all";
  const msg = document.getElementById("coach-notif-message")?.value || "";

  let targetDev = "all";
  let targetName = "Semua Pelatih Aktif";
  if (targetVal !== "all" && targetVal.includes("::")) {
    const idx = targetVal.indexOf("::");
    targetDev = targetVal.slice(0, idx);
    targetName = targetVal.slice(idx + 2) || "Pelatih";
  }
  return sendCoachReminderNotification(targetDev, targetName, msg);
}

// =========================================================================
// PELATIH REAL-TIME NOTIFICATION RECEIVER & BROWSER ALERT
// =========================================================================
function getAckedCoachNotifIds() {
  try {
    const raw = localStorage.getItem(ACKED_NOTIFS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function markCoachNotifAckedLocally(notifId) {
  if (!notifId) return;
  try {
    const list = getAckedCoachNotifIds();
    if (!list.includes(notifId)) {
      list.push(notifId);
      localStorage.setItem(ACKED_NOTIFS_KEY, JSON.stringify(list.slice(-60)));
    }
  } catch (e) {}
}

function requestCoachNotificationPermission(fromUserGesture = false) {
  if (typeof Notification === "undefined" || typeof Notification.requestPermission !== "function") {
    updateCoachNotificationBadgeUI();
    return Promise.resolve("unsupported");
  }
  if (Notification.permission === "granted" || Notification.permission === "denied") {
    updateCoachNotificationBadgeUI();
    return Promise.resolve(Notification.permission);
  }
  if (!fromUserGesture) {
    updateCoachNotificationBadgeUI();
    return Promise.resolve(Notification.permission);
  }
  return Notification.requestPermission()
    .then((perm) => {
      updateCoachNotificationBadgeUI();
      if (perm === "granted" && typeof showToast === "function") {
        showToast("Notifikasi browser/HP aktif untuk menerima pengingat dari Admin.", "success");
      }
      return perm;
    })
    .catch(() => {
      updateCoachNotificationBadgeUI();
      return "default";
    });
}

function updateCoachNotificationBadgeUI() {
  const wrap = document.getElementById("coach-notif-perm-bar");
  const statusEl = document.getElementById("coach-notif-perm-status");
  const btn = document.getElementById("coach-notif-perm-btn");
  if (!wrap) return;

  if (typeof Notification === "undefined") {
    if (statusEl) statusEl.textContent = "🔔 Pengingat real-time aktif selama halaman aplikasi terbuka.";
    if (btn) btn.style.display = "none";
    return;
  }

  if (Notification.permission === "granted") {
    if (statusEl) statusEl.textContent = "✅ Notifikasi perangkat & popup pengingat Admin aktif.";
    if (btn) btn.style.display = "none";
  } else if (Notification.permission === "denied") {
    if (statusEl) statusEl.textContent = "🔔 Popup dalam aplikasi aktif (izin notifikasi browser diblokir — tetap muncul saat web dibuka).";
    if (btn) btn.style.display = "none";
  } else {
    if (statusEl) statusEl.textContent = "🔔 Aktifkan izin notifikasi agar pengingat absen Admin juga muncul di layar HP saat tab diminimalkan.";
    if (btn) btn.style.display = "inline-flex";
  }
}

function playCoachReminderBeep() {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([200, 100, 220]);
    }
  } catch (e) {}
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch (e) {}
}

function showNativeCoachNotification(notif) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const title = `Pengingat Absensi • Aqua Spartan`;
  const options = {
    body: `${notif.message}\nDari Admin: ${notif.sentBy || "Admin"} (${notif.sentTime || ""})`,
    icon: "assets/logo.png",
    tag: notif.id || "coach-absen-reminder",
    renotify: true
  };
  try {
    if (typeof navigator !== "undefined" && navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready
        .then(reg => reg && reg.showNotification ? reg.showNotification(title, options) : new Notification(title, options))
        .catch(() => new Notification(title, options));
    } else {
      new Notification(title, options);
    }
  } catch (e) {}
}

function attachCoachNotificationListener(db, session) {
  if (!db || !session || isCoachNotifAttached) return;
  isCoachNotifAttached = true;

  db.ref(COACH_NOTIFICATIONS_PATH).limitToLast(15).on("value", (snap) => {
    const currentSession = typeof getActiveSession === "function" ? getActiveSession() : session;
    if (!currentSession || currentSession.roleType !== "pelatih") return;
    handleIncomingCoachNotifications(snap.val() || {}, currentSession);
  }, (err) => {
    console.warn("Coach notification listener error:", err);
  });
}

function handleIncomingCoachNotifications(notifsMap, session) {
  if (!notifsMap || !session) return;
  const acked = getAckedCoachNotifIds();
  const devId = session.deviceId || (typeof getOrCreateDeviceId === "function" ? getOrCreateDeviceId() : "");
  const todayStr = getLocalTodaySafe();
  const minTime = (Number(session.loginAt) || Date.now()) - 15000;

  const pending = Object.values(notifsMap)
    .filter(n => n && typeof n === "object" && n.id)
    .filter(n => !acked.includes(n.id))
    .filter(n => n.targetDeviceId === "all" || n.targetDeviceId === devId)
    .filter(n => (Number(n.sentAt) || 0) >= minTime || n.sentDate === todayStr)
    .sort((a, b) => (Number(b.sentAt) || 0) - (Number(a.sentAt) || 0));

  if (pending.length === 0) return;
  const newest = pending[0];
  if (activePopupNotifId === newest.id) return;

  activePopupNotifId = newest.id;
  const msgEl = document.getElementById("coach-reminder-modal-msg");
  const metaEl = document.getElementById("coach-reminder-modal-meta");
  if (msgEl) msgEl.textContent = newest.message || "Jangan lupa isi Absensi Latihan hari ini ya, Coach!";
  if (metaEl) metaEl.textContent = `Dikirim oleh ${newest.sentBy || "Admin"} • Jam ${newest.sentTime || "-"}`;

  if (typeof openModal === "function") {
    openModal("coach-reminder-modal");
  }
  playCoachReminderBeep();
  showNativeCoachNotification(newest);
}

function acknowledgeCoachNotification() {
  const notifId = activePopupNotifId;
  activePopupNotifId = null;

  if (notifId) {
    markCoachNotifAckedLocally(notifId);
    const session = typeof getActiveSession === "function" ? getActiveSession() : null;
    if (session && typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected) {
      const devId = session.deviceId || (typeof getOrCreateDeviceId === "function" ? getOrCreateDeviceId() : "dev");
      firebaseDb.ref(`${COACH_NOTIFICATIONS_PATH}/${notifId}/readBy/${devId}`).set({
        coachName: session.displayName || "Pelatih",
        readAt: Date.now(),
        readTime: getLocalClockSafe()
      }).catch(() => {});
    }
  }

  if (typeof closeModal === "function") closeModal("coach-reminder-modal");
  if (typeof showToast === "function") {
    showToast("Terima kasih! Silakan tandai kehadiran atlet pada daftar di bawah.", "success");
  }
}
