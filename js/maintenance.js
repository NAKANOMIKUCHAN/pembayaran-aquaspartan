/**
 * Aqua Spartan Swimming Club - Maintenance Mode, Shadow Staging, Backup & Admin Request Approval
 */

const MAINTENANCE_PUBLIC_PATH = "aquaSpartanPublic/maintenance";
const MAINTENANCE_SESSION_PATH = "aquaSpartanDB/maintenanceSession";

let latestMaintenancePublic = {
  enabled: false,
  startedAt: 0,
  endsAt: 0,
  formattedEndTime: "",
  customNote: "",
  maintainerName: ""
};

let latestMaintenanceSession = null;
let productionBaselineSnapshot = null;
let otherAdminWorkingBaseline = null;
let isMaintenancePublicAttached = false;
let isMaintenanceSessionAttached = false;
let maintenanceTickerId = null;

let lastNotifiedMaintenanceSessionId = 0;
let lastNotifiedMaintenanceEnded = false;
let lastPromptedOverdueEndsAt = 0;
let lastRenderedOverdueState = null;
let isFinalizingMaintenance = false;
let lastShadowWriteSeq = 0;
const seenPendingRequestIds = new Set();
const seenResolvedRequestStatuses = new Map();

function sanitizeForRtdb(val) {
  if (val === undefined) return null;
  return JSON.parse(JSON.stringify(val));
}

function cloneAppStateSnapshot(source = appState) {
  const s = source || {};
  const defaultSettings = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.settings) ? DEFAULT_STATE.settings : {};
  const defaultPkgs = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.packages) ? DEFAULT_STATE.packages : [];

  return {
    settings: sanitizeForRtdb(Object.assign({}, defaultSettings, s.settings || {})),
    packages: sanitizeForRtdb(Array.isArray(s.packages) ? s.packages : defaultPkgs),
    students: sanitizeForRtdb(Array.isArray(s.students) ? s.students : []),
    payments: sanitizeForRtdb(Array.isArray(s.payments) ? s.payments : []),
    attendance: sanitizeForRtdb(
      (Array.isArray(s.attendance) ? s.attendance : []).map(item => ({
        date: String((item && item.date) || ""),
        session: String((item && item.session) || "Sore 16.00"),
        coach: String((item && item.coach) || ""),
        coachUid: String((item && item.coachUid) || ""),
        updatedAt: Number(item && item.updatedAt) || 0,
        records: (item && item.records && typeof item.records === "object") ? item.records : {}
      }))
    )
  };
}

function setProductionBaselineSnapshot(stateLike) {
  productionBaselineSnapshot = cloneAppStateSnapshot(stateLike);
  if (!otherAdminWorkingBaseline) {
    otherAdminWorkingBaseline = cloneAppStateSnapshot(stateLike);
  }
}

function getIndonesianPeriodOfDay(hour24) {
  if (hour24 >= 1 && hour24 <= 10) return "pagi";
  if (hour24 >= 11 && hour24 <= 14) return "siang";
  if (hour24 >= 15 && hour24 <= 17) return "sore";
  return "malam";
}

function formatIndonesianClockWithPeriod(timestampMs) {
  const dt = new Date(Number(timestampMs) || Date.now());
  const h24 = dt.getHours();
  const min = dt.getMinutes();
  const period = getIndonesianPeriodOfDay(h24);
  const h12 = h24 % 12 === 0 ? 12 : (h24 % 12);
  const clockPart = min === 0
    ? `jam ${h12} ${period}`
    : `jam ${h12}.${String(min).padStart(2, "0")} ${period}`;

  const now = new Date();
  const sameDay =
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate();

  if (sameDay) {
    return clockPart;
  }

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const isTomorrow =
    dt.getFullYear() === tomorrow.getFullYear() &&
    dt.getMonth() === tomorrow.getMonth() &&
    dt.getDate() === tomorrow.getDate();

  if (isTomorrow) {
    return `besok ${clockPart}`;
  }

  const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const monthsShort = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `hari ${dayNames[dt.getDay()]}, ${dt.getDate()} ${monthsShort[dt.getMonth()]} ${clockPart}`;
}

function computeDurationMs(val, unit) {
  const num = Math.max(1, parseInt(val, 10) || 1);
  if (unit === "days") return num * 24 * 60 * 60 * 1000;
  if (unit === "hours") return num * 60 * 60 * 1000;
  return num * 60 * 1000;
}

function formatDurationLabelIndo(val, unit) {
  const num = Math.max(1, parseInt(val, 10) || 1);
  if (unit === "days") return `${num} hari`;
  if (unit === "hours") return `${num} jam`;
  return `${num} menit`;
}

function formatCountdownText(endsAtMs) {
  const diff = Number(endsAtMs || 0) - Date.now();
  const abs = Math.abs(diff);
  const totalSec = Math.floor(abs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hms = `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const span = days > 0 ? `${days} hari ${hms}` : hms;
  return diff >= 0 ? `Sisa waktu: ${span}` : `Lewat perkiraan: +${span}`;
}

function buildMaintenancePublicMessage(m = latestMaintenancePublic) {
  const endLabel = (m && m.formattedEndTime) || (m && m.endsAt ? formatIndonesianClockWithPeriod(m.endsAt) : "selesai");
  return `Maaf ya server sedang maintenance, mohon bersabar ya — perkiraan sampai ${endLabel} yah.`;
}

function buildMaintenanceAdminNoticeMessage(m = latestMaintenancePublic) {
  const rawName = String((m && m.maintainerName) || "Admin").trim() || "Admin";
  const actorLabel = /^admin\b/i.test(rawName) ? rawName : `Admin ${rawName}`;
  return `${actorLabel} sedang mengaktifkan mode maintenance`;
}

function isMaintenanceEnabled() {
  return Boolean(latestMaintenancePublic && latestMaintenancePublic.enabled === true);
}

function isMaintenanceOverdue(m = latestMaintenancePublic) {
  if (!isMaintenanceEnabled()) return false;
  const endsAt = Number((m && m.endsAt) || 0);
  return Boolean(endsAt && Date.now() >= endsAt);
}

function hasValidMaintenanceSession() {
  return Boolean(
    latestMaintenanceSession &&
    latestMaintenanceSession.enabled === true &&
    latestMaintenanceSession.maintainerUid
  );
}

function isCurrentUserMaintainer() {
  if (!isMaintenanceEnabled()) return false;
  const session = typeof getActiveSession === "function" ? getActiveSession() : null;
  if (!session || session.roleType !== "admin") return false;
  return Boolean(
    latestMaintenanceSession &&
    latestMaintenanceSession.enabled === true &&
    latestMaintenanceSession.maintainerUid === session.uid
  );
}

function canCurrentAdminFinishMaintenance() {
  if (!isMaintenanceEnabled()) return false;
  if (isCurrentUserMaintainer()) return true;
  const session = typeof getActiveSession === "function" ? getActiveSession() : null;
  if (!session || session.roleType !== "admin") return false;
  return isMaintenanceOverdue() || !hasValidMaintenanceSession();
}

function isMaintainerShadowActive() {
  return isCurrentUserMaintainer();
}

function isOtherAdminDuringMaintenance() {
  const session = typeof getActiveSession === "function" ? getActiveSession() : null;
  return Boolean(
    isMaintenanceEnabled() &&
    session &&
    session.roleType === "admin" &&
    !isCurrentUserMaintainer()
  );
}

function updateMaintenanceSchedulePreview() {
  const valEl = document.getElementById("maint-duration-value");
  const unitEl = document.getElementById("maint-duration-unit");
  const previewEl = document.getElementById("maint-preview-text");
  if (!valEl || !unitEl || !previewEl) return;

  const endsAt = Date.now() + computeDurationMs(valEl.value, unitEl.value);
  const endText = formatIndonesianClockWithPeriod(endsAt);
  previewEl.textContent = `Pratinjau pesan: "Maaf ya server sedang maintenance, mohon bersabar ya — perkiraan sampai ${endText} yah."`;
}

function attachMaintenancePublicListener(db) {
  if (!db || isMaintenancePublicAttached) return;
  isMaintenancePublicAttached = true;

  db.ref(MAINTENANCE_PUBLIC_PATH).on("value", (snap) => {
    const val = snap.val();
    const prevEnabled = isMaintenanceEnabled();
    if (val && typeof val === "object") {
      latestMaintenancePublic = Object.assign({
        enabled: false,
        startedAt: 0,
        endsAt: 0,
        formattedEndTime: "",
        customNote: "",
        maintainerName: ""
      }, val);
    } else {
      latestMaintenancePublic = {
        enabled: false,
        startedAt: 0,
        endsAt: 0,
        formattedEndTime: "",
        customNote: "",
        maintainerName: ""
      };
    }

    const nowEnabled = isMaintenanceEnabled();
    const session = typeof getActiveSession === "function" ? getActiveSession() : null;

    if (nowEnabled && session && session.roleType === "admin") {
      if (latestMaintenancePublic.startedAt && latestMaintenancePublic.startedAt !== lastNotifiedMaintenanceSessionId) {
        lastNotifiedMaintenanceSessionId = latestMaintenancePublic.startedAt;
        lastNotifiedMaintenanceEnded = false;
        const adminMsg = buildMaintenanceAdminNoticeMessage(latestMaintenancePublic);
        const endLabel = latestMaintenancePublic.formattedEndTime || "-";
        if (typeof showToast === "function") {
          showToast(`🚧 ${adminMsg} (perkiraan sampai ${endLabel}).`, "info");
        }
      }
    } else if (prevEnabled && !nowEnabled && session && session.roleType === "admin" && !lastNotifiedMaintenanceEnded) {
      lastNotifiedMaintenanceEnded = true;
      otherAdminWorkingBaseline = null;
      if (typeof showToast === "function") {
        showToast("✅ Mode Maintenance selesai! Server kembali aktif normal.", "success");
      }
      if (typeof reloadAdminProductionFromServer === "function") {
        reloadAdminProductionFromServer();
      }
    }

    renderMaintenanceOverlayUI();
    renderMaintenanceAdminUI();
    ensureMaintenanceTicker();
  }, (err) => {
    console.warn("Maintenance public read error:", err);
  });
}

function attachMaintenanceSessionListener(db) {
  if (!db || isMaintenanceSessionAttached) return;
  if (typeof isAdminRole === "function" && !isAdminRole()) return;
  isMaintenanceSessionAttached = true;

  db.ref(MAINTENANCE_SESSION_PATH).on("value", (snap) => {
    latestMaintenanceSession = snap.val() || null;
    const session = typeof getActiveSession === "function" ? getActiveSession() : null;
    if (!session || session.roleType !== "admin") return;

    if (latestMaintenanceSession && latestMaintenanceSession.enabled === true) {
      if (latestMaintenanceSession.maintainerUid === session.uid) {
        applyShadowStateToMaintainerUI(latestMaintenanceSession.shadowState);
        notifyMaintainerOnNewRequests(latestMaintenanceSession.pendingRequests || {});
      } else {
        notifyOtherAdminOnRequestResolution(latestMaintenanceSession.pendingRequests || {}, session.uid);
      }
    }

    renderMaintenanceOverlayUI();
    renderMaintenanceAdminUI();
    ensureMaintenanceTicker();
  }, (err) => {
    console.warn("Maintenance session read error:", err);
  });
}

function resetMaintenanceListenersState() {
  isMaintenanceSessionAttached = false;
  latestMaintenanceSession = null;
  productionBaselineSnapshot = null;
  otherAdminWorkingBaseline = null;
  lastShadowWriteSeq = 0;
  lastPromptedOverdueEndsAt = 0;
  lastRenderedOverdueState = null;
  isFinalizingMaintenance = false;
  seenPendingRequestIds.clear();
  seenResolvedRequestStatuses.clear();
  if (maintenanceTickerId) {
    clearInterval(maintenanceTickerId);
    maintenanceTickerId = null;
  }
  renderMaintenanceOverlayUI();
  renderMaintenanceAdminUI();
}

function applyShadowStateToMaintainerUI(shadow) {
  if (!shadow || typeof shadow !== "object" || !isCurrentUserMaintainer()) return;
  const seq = Number(shadow.shadowWriteSeq) || 0;
  if (seq > 0 && seq === lastShadowWriteSeq) return;
  if (seq > lastShadowWriteSeq) lastShadowWriteSeq = seq;

  if (typeof applyAdminSettingsFromRemote === "function") {
    applyAdminSettingsFromRemote(shadow.settings || {});
  }
  const defaultPkgs = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.packages) ? DEFAULT_STATE.packages : [];
  const pkgs = typeof normalizeArray === "function" ? normalizeArray(shadow.packages, defaultPkgs) : (shadow.packages || defaultPkgs);
  appState.packages = pkgs.length > 0 ? pkgs : JSON.parse(JSON.stringify(defaultPkgs));
  appState.students = typeof normalizeArray === "function" ? normalizeArray(shadow.students, []) : (shadow.students || []);
  if (typeof normalizeStudentList === "function") normalizeStudentList(appState.students);
  if (typeof sortStudentsByIdAsc === "function") sortStudentsByIdAsc(appState.students);
  appState.payments = typeof normalizeArray === "function" ? normalizeArray(shadow.payments, []) : (shadow.payments || []);
  appState.attendance = typeof normalizeAttendanceCollection === "function"
    ? normalizeAttendanceCollection(shadow.attendance)
    : (Array.isArray(shadow.attendance) ? shadow.attendance : []);

  if (typeof scheduleAdminUiRefresh === "function") {
    scheduleAdminUiRefresh();
  }
}

function notifyMaintainerOnNewRequests(pendingRequests) {
  Object.entries(pendingRequests || {}).forEach(([reqId, req]) => {
    if (!req || req.status !== "pending") return;
    if (seenPendingRequestIds.has(reqId)) return;
    seenPendingRequestIds.add(reqId);
    if (typeof showToast === "function") {
      showToast(`📩 Request baru dari ${req.requestedByName || "Admin"}: ${req.shortTitle || "Perubahan data"}`, "info");
    }
  });
}

function notifyOtherAdminOnRequestResolution(pendingRequests, myUid) {
  Object.entries(pendingRequests || {}).forEach(([reqId, req]) => {
    if (!req || req.requestedByUid !== myUid) return;
    const prev = seenResolvedRequestStatuses.get(reqId);
    if (prev === req.status) return;
    seenResolvedRequestStatuses.set(reqId, req.status);
    if (!prev && req.status === "pending") return;

    if (req.status === "approved" && typeof showToast === "function") {
      showToast(`✅ Perubahan "${req.shortTitle || "data"}" disetujui & ikut disimpan oleh Maintainer!`, "success");
    } else if (req.status === "rejected") {
      otherAdminWorkingBaseline = productionBaselineSnapshot ? cloneAppStateSnapshot(productionBaselineSnapshot) : null;
      if (productionBaselineSnapshot) {
        appState.settings = sanitizeForRtdb(productionBaselineSnapshot.settings);
        appState.packages = sanitizeForRtdb(productionBaselineSnapshot.packages);
        appState.students = sanitizeForRtdb(productionBaselineSnapshot.students);
        appState.payments = sanitizeForRtdb(productionBaselineSnapshot.payments);
        appState.attendance = sanitizeForRtdb(productionBaselineSnapshot.attendance);
        if (typeof renderAllViews === "function") renderAllViews();
      }
      if (typeof showToast === "function") {
        showToast(`❌ Perubahan "${req.shortTitle || "data"}" ditolak oleh Maintainer.`, "error");
      }
    }
  });
}

function ensureMaintenanceTicker() {
  if (!isMaintenanceEnabled()) {
    if (maintenanceTickerId) {
      clearInterval(maintenanceTickerId);
      maintenanceTickerId = null;
    }
    lastRenderedOverdueState = null;
    return;
  }

  if (maintenanceTickerId) return;
  lastRenderedOverdueState = isMaintenanceOverdue();
  maintenanceTickerId = setInterval(() => {
    if (!isMaintenanceEnabled()) {
      clearInterval(maintenanceTickerId);
      maintenanceTickerId = null;
      lastRenderedOverdueState = null;
      return;
    }
    const nowOverdue = isMaintenanceOverdue();
    if (lastRenderedOverdueState !== null && lastRenderedOverdueState !== nowOverdue) {
      renderMaintenanceOverlayUI();
      renderMaintenanceAdminUI();
    } else {
      updateMaintenanceCountdowns();
    }
    lastRenderedOverdueState = nowOverdue;
    checkMaintenanceOverduePrompt();
  }, 1000);
}

function updateMaintenanceCountdowns() {
  const text = formatCountdownText(latestMaintenancePublic.endsAt);
  ["maint-lock-countdown", "admin-maint-banner-countdown", "maint-panel-countdown"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  });
}

function checkMaintenanceOverduePrompt() {
  if (!canCurrentAdminFinishMaintenance()) return;
  const endsAt = Number(latestMaintenancePublic.endsAt || 0);
  if (!endsAt || Date.now() < endsAt) return;
  if (lastPromptedOverdueEndsAt === endsAt) return;

  lastPromptedOverdueEndsAt = endsAt;
  const modal = document.getElementById("maintenance-overdue-modal");
  const endEl = document.getElementById("maint-overdue-end-label");
  if (endEl) {
    endEl.textContent = latestMaintenancePublic.formattedEndTime || formatIndonesianClockWithPeriod(endsAt);
  }
  if (typeof showToast === "function") {
    showToast("⏰ Perkiraan waktu maintenance sudah berakhir! Pilih perpanjang waktu atau klik Akhiri Maintenance.", "error");
  }
  if (modal && typeof openModal === "function") {
    openModal("maintenance-overdue-modal");
  }
}

async function fetchFreshProductionSnapshot(db) {
  const fallback = cloneAppStateSnapshot(appState);
  try {
    const [setSnap, pkgSnap, stuSnap, paySnap, attSnap] = await Promise.all([
      db.ref(`${FIREBASE_ROOT_PATH}/settings`).once("value"),
      db.ref(`${FIREBASE_ROOT_PATH}/packages`).once("value"),
      db.ref(`${FIREBASE_ROOT_PATH}/students`).once("value"),
      db.ref(`${FIREBASE_ROOT_PATH}/payments`).once("value"),
      db.ref(ATTENDANCE_PATH).once("value")
    ]);
    const defaultSettings = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.settings) ? DEFAULT_STATE.settings : {};
    const defaultPkgs = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.packages) ? DEFAULT_STATE.packages : [];

    return cloneAppStateSnapshot({
      settings: Object.assign({}, defaultSettings, setSnap.val() || fallback.settings),
      packages: (typeof normalizeArray === "function" ? normalizeArray(pkgSnap.val(), fallback.packages) : fallback.packages) || defaultPkgs,
      students: typeof normalizeArray === "function" ? normalizeArray(stuSnap.val(), fallback.students) : fallback.students,
      payments: typeof normalizeArray === "function" ? normalizeArray(paySnap.val(), fallback.payments) : fallback.payments,
      attendance: typeof normalizeAttendanceCollection === "function"
        ? normalizeAttendanceCollection(attSnap.val())
        : fallback.attendance
    });
  } catch (e) {
    return fallback;
  }
}

async function activateMaintenanceMode(event) {
  if (event) event.preventDefault();
  if (typeof requireAdminRole === "function" && !requireAdminRole()) return false;

  const val = Math.max(1, parseInt(document.getElementById("maint-duration-value")?.value, 10) || 30);
  const unit = document.getElementById("maint-duration-unit")?.value || "minutes";
  const customNote = (document.getElementById("maint-custom-note")?.value || "").trim();

  const durationMs = computeDurationMs(val, unit);
  const startedAt = Date.now();
  const endsAt = startedAt + durationMs;
  const formattedEndTime = formatIndonesianClockWithPeriod(endsAt);

  try {
    const db = await ensureFirebaseReady();
    if (!isFirebaseConnected) {
      throw new Error("Koneksi server sedang offline. Mode Maintenance membutuhkan koneksi server.");
    }

    const session = getActiveSession();
    const freshBackup = await fetchFreshProductionSnapshot(db);
    setProductionBaselineSnapshot(freshBackup);
    otherAdminWorkingBaseline = cloneAppStateSnapshot(freshBackup);

    const shadowInitial = cloneAppStateSnapshot(freshBackup);
    shadowInitial.shadowWriteSeq = 1;
    shadowInitial.updatedAt = startedAt;
    shadowInitial.updatedBy = session ? session.uid : "";
    lastShadowWriteSeq = 1;

    const sessionPayload = {
      enabled: true,
      startedAt,
      endsAt,
      durationValue: val,
      durationUnit: unit,
      durationLabel: formatDurationLabelIndo(val, unit),
      formattedEndTime,
      customNote,
      maintainerUid: session ? session.uid : "",
      maintainerName: session ? (session.displayName || session.email) : "Admin",
      backupSnapshot: freshBackup,
      shadowState: shadowInitial,
      pendingRequests: {}
    };

    const publicPayload = {
      enabled: true,
      startedAt,
      endsAt,
      formattedEndTime,
      customNote,
      maintainerName: sessionPayload.maintainerName
    };

    await db.ref(MAINTENANCE_SESSION_PATH).set(sanitizeForRtdb(sessionPayload));
    await db.ref(MAINTENANCE_PUBLIC_PATH).set(sanitizeForRtdb(publicPayload));

    lastPromptedOverdueEndsAt = 0;
    if (typeof showToast === "function") {
      showToast(`🚧 Mode Maintenance & Bayangan aktif sampai ${formattedEndTime}! Backup data lama tersimpan.`, "success");
    }
    return true;
  } catch (err) {
    if (typeof showToast === "function") {
      showToast("Gagal mengaktifkan maintenance: " + err.message, "error");
    }
    return false;
  }
}

async function extendMaintenanceDuration(customVal = null, customUnit = null) {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) return false;
  if (!isMaintenanceEnabled()) return false;

  const val = customVal !== null
    ? Math.max(1, parseInt(customVal, 10) || 15)
    : Math.max(1, parseInt(document.getElementById("maint-extend-value")?.value, 10) || 15);
  const unit = customUnit || document.getElementById("maint-extend-unit")?.value || "minutes";

  const baseTime = Math.max(Date.now(), Number(latestMaintenancePublic.endsAt || 0));
  const nextEndsAt = baseTime + computeDurationMs(val, unit);
  const nextFormatted = formatIndonesianClockWithPeriod(nextEndsAt);

  try {
    const db = await ensureFirebaseReady();
    await db.ref(MAINTENANCE_SESSION_PATH).update({
      endsAt: nextEndsAt,
      formattedEndTime: nextFormatted
    });
    await db.ref(MAINTENANCE_PUBLIC_PATH).update({
      endsAt: nextEndsAt,
      formattedEndTime: nextFormatted
    });

    lastPromptedOverdueEndsAt = 0;
    if (typeof closeModal === "function") closeModal("maintenance-overdue-modal");
    if (typeof showToast === "function") {
      showToast(`⏱️ Waktu maintenance diperpanjang sampai ${nextFormatted}.`, "success");
    }
    return true;
  } catch (err) {
    if (typeof showToast === "function") {
      showToast("Gagal memperpanjang waktu maintenance: " + err.message, "error");
    }
    return false;
  }
}

function pushShadowStateToFirebase() {
  if (!isCurrentUserMaintainer() || !firebaseDb || !isFirebaseConnected) return;
  if (typeof updateCloudStatusPill === "function") updateCloudStatusPill("saving");

  const nextSeq = lastShadowWriteSeq + 1;
  lastShadowWriteSeq = nextSeq;
  const session = typeof getActiveSession === "function" ? getActiveSession() : null;
  const snap = cloneAppStateSnapshot(appState);
  snap.shadowWriteSeq = nextSeq;
  snap.updatedAt = Date.now();
  snap.updatedBy = session ? session.uid : "";

  firebaseDb.ref(`${MAINTENANCE_SESSION_PATH}/shadowState`).set(sanitizeForRtdb(snap))
    .then(() => {
      if (typeof updateCloudStatusPill === "function") updateCloudStatusPill();
    })
    .catch((err) => {
      console.error("Shadow sync error:", err);
      if (typeof updateCloudStatusPill === "function") updateCloudStatusPill();
    });
}

// =========================================================================
// GRANULAR DIFF ENGINE FOR OTHER ADMINS' CHANGE REQUESTS
// =========================================================================
function computeStateDiffOps(prevState, nextState) {
  const prev = cloneAppStateSnapshot(prevState || productionBaselineSnapshot || DEFAULT_STATE);
  const next = cloneAppStateSnapshot(nextState || appState);
  const ops = {
    studentsUpsert: [],
    studentsDelete: [],
    paymentsUpsert: [],
    paymentsDelete: [],
    attendanceUpsert: [],
    attendanceDelete: [],
    packagesNext: null,
    settingsNext: null
  };
  const summaryItems = [];

  // Students diff by id
  const prevStuMap = new Map(prev.students.map(s => [s.id, s]));
  const nextStuMap = new Map(next.students.map(s => [s.id, s]));
  nextStuMap.forEach((stu, id) => {
    const oldStu = prevStuMap.get(id);
    if (!oldStu) {
      ops.studentsUpsert.push(stu);
      summaryItems.push(`Tambah murid ${id} (${stu.name})`);
    } else if (JSON.stringify(oldStu) !== JSON.stringify(stu)) {
      ops.studentsUpsert.push(stu);
      summaryItems.push(`Ubah data murid ${id} (${stu.name})`);
    }
  });
  prevStuMap.forEach((stu, id) => {
    if (!nextStuMap.has(id)) {
      ops.studentsDelete.push(id);
      summaryItems.push(`Hapus murid ${id} (${stu.name})`);
    }
  });

  // Payments diff by id
  const prevPayMap = new Map(prev.payments.map(p => [p.id, p]));
  const nextPayMap = new Map(next.payments.map(p => [p.id, p]));
  nextPayMap.forEach((pay, id) => {
    const oldPay = prevPayMap.get(id);
    if (!oldPay) {
      ops.paymentsUpsert.push(pay);
      const amtText = typeof formatRupiah === "function" ? formatRupiah(pay.amount) : `Rp ${pay.amount}`;
      summaryItems.push(`Catat pembayaran ${id} (${pay.studentId} • ${amtText})`);
    } else if (JSON.stringify(oldPay) !== JSON.stringify(pay)) {
      ops.paymentsUpsert.push(pay);
      summaryItems.push(`Ubah pembayaran ${id}`);
    }
  });
  prevPayMap.forEach((pay, id) => {
    if (!nextPayMap.has(id)) {
      ops.paymentsDelete.push(id);
      summaryItems.push(`Hapus pembayaran ${id}`);
    }
  });

  // Attendance diff by canonical date__session key
  const sessKey = (a) => typeof makeAttendanceSessionKey === "function"
    ? makeAttendanceSessionKey(a.date, a.session)
    : `${a.date}__${a.session}`;
  const prevAttMap = new Map(prev.attendance.map(a => [sessKey(a), a]));
  const nextAttMap = new Map(next.attendance.map(a => [sessKey(a), a]));
  nextAttMap.forEach((att, key) => {
    const oldAtt = prevAttMap.get(key);
    if (!oldAtt || JSON.stringify(oldAtt.records || {}) !== JSON.stringify(att.records || {})) {
      ops.attendanceUpsert.push(att);
      summaryItems.push(`Update absensi ${att.date} (${att.session})`);
    }
  });
  prevAttMap.forEach((att, key) => {
    if (!nextAttMap.has(key)) {
      ops.attendanceDelete.push(key);
      summaryItems.push(`Batalkan absensi ${att.date} (${att.session})`);
    }
  });

  if (JSON.stringify(prev.packages) !== JSON.stringify(next.packages)) {
    ops.packagesNext = next.packages;
    summaryItems.push("Perubahan daftar paket les / tarif SPP");
  }
  if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) {
    ops.settingsNext = next.settings;
    summaryItems.push("Perubahan pengaturan klub / rekening / lokasi");
  }

  return { ops, summaryItems };
}

function applyDiffOpsToSnapshot(targetSnapshot, ops) {
  const base = cloneAppStateSnapshot(targetSnapshot);
  if (!ops || typeof ops !== "object") return base;

  // Students
  const stuMap = new Map(base.students.map(s => [s.id, s]));
  (ops.studentsDelete || []).forEach(id => stuMap.delete(id));
  (ops.studentsUpsert || []).forEach(stu => {
    if (stu && stu.id) stuMap.set(stu.id, stu);
  });
  base.students = Array.from(stuMap.values());
  if (typeof sortStudentsByIdAsc === "function") sortStudentsByIdAsc(base.students);

  // Payments
  const payMap = new Map(base.payments.map(p => [p.id, p]));
  (ops.paymentsDelete || []).forEach(id => payMap.delete(id));
  (ops.paymentsUpsert || []).forEach(pay => {
    if (pay && pay.id) payMap.set(pay.id, pay);
  });
  base.payments = Array.from(payMap.values());

  // Attendance
  const sessKey = (a) => typeof makeAttendanceSessionKey === "function"
    ? makeAttendanceSessionKey(a.date, a.session)
    : `${a.date}__${a.session}`;
  const attMap = new Map(base.attendance.map(a => [sessKey(a), a]));
  (ops.attendanceDelete || []).forEach(k => attMap.delete(k));
  (ops.attendanceUpsert || []).forEach(att => {
    if (att && att.date && att.session) {
      attMap.set(sessKey(att), att);
    }
  });
  base.attendance = Array.from(attMap.values());

  if (Array.isArray(ops.packagesNext)) {
    base.packages = sanitizeForRtdb(ops.packagesNext);
  }
  if (ops.settingsNext && typeof ops.settingsNext === "object") {
    base.settings = sanitizeForRtdb(ops.settingsNext);
  }

  return base;
}

async function submitAdminMaintenanceRequest(nextStateSnapshot) {
  if (!isOtherAdminDuringMaintenance()) return false;
  const session = typeof getActiveSession === "function" ? getActiveSession() : null;
  if (!session) return false;

  const baseToCompare = otherAdminWorkingBaseline || productionBaselineSnapshot || DEFAULT_STATE;
  const { ops, summaryItems } = computeStateDiffOps(baseToCompare, nextStateSnapshot || appState);
  if (summaryItems.length === 0) return false;

  const reqId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const reqPayload = {
    id: reqId,
    requestedByUid: session.uid,
    requestedByName: session.displayName || session.email || "Admin",
    createdAt: Date.now(),
    shortTitle: summaryItems[0],
    summaryItems,
    ops,
    status: "pending"
  };

  try {
    const db = await ensureFirebaseReady();
    await db.ref(`${MAINTENANCE_SESSION_PATH}/pendingRequests/${reqId}`).set(sanitizeForRtdb(reqPayload));
    otherAdminWorkingBaseline = cloneAppStateSnapshot(nextStateSnapshot || appState);
    if (typeof showToast === "function") {
      showToast(`📩 Perubahan dikirim sebagai Request ke ${latestMaintenancePublic.maintainerName || "Maintainer"} (${summaryItems[0]}).`, "info");
    }
    return true;
  } catch (err) {
    if (typeof showToast === "function") {
      showToast("Gagal mengirim request perubahan ke Maintainer: " + err.message, "error");
    }
    return false;
  }
}

async function approveMaintenanceRequest(reqId) {
  if (!isCurrentUserMaintainer() || !reqId) return false;
  const req = latestMaintenanceSession && latestMaintenanceSession.pendingRequests && latestMaintenanceSession.pendingRequests[reqId];
  if (!req || req.status !== "pending") return false;

  try {
    const db = await ensureFirebaseReady();
    const currentShadow = (latestMaintenanceSession && latestMaintenanceSession.shadowState) || cloneAppStateSnapshot(appState);
    const mergedShadow = applyDiffOpsToSnapshot(currentShadow, req.ops);
    const nextSeq = lastShadowWriteSeq + 1;
    lastShadowWriteSeq = nextSeq;
    mergedShadow.shadowWriteSeq = nextSeq;
    mergedShadow.updatedAt = Date.now();

    await db.ref(`${MAINTENANCE_SESSION_PATH}/shadowState`).set(sanitizeForRtdb(mergedShadow));
    await db.ref(`${MAINTENANCE_SESSION_PATH}/pendingRequests/${reqId}`).update({
      status: "approved",
      resolvedAt: Date.now(),
      resolvedByUid: getActiveSession() ? getActiveSession().uid : ""
    });

    // Update Maintainer UI immediately with merged shadow
    applyShadowStateToMaintainerUI(Object.assign({}, mergedShadow, { shadowWriteSeq: nextSeq + 9999 }));
    lastShadowWriteSeq = nextSeq;

    if (typeof showToast === "function") {
      showToast(`✅ Request "${req.shortTitle}" disetujui & digabungkan ke Mode Bayangan!`, "success");
    }
    return true;
  } catch (err) {
    if (typeof showToast === "function") {
      showToast("Gagal menyetujui request: " + err.message, "error");
    }
    return false;
  }
}

async function rejectMaintenanceRequest(reqId) {
  if (!isCurrentUserMaintainer() || !reqId) return false;
  const req = latestMaintenanceSession && latestMaintenanceSession.pendingRequests && latestMaintenanceSession.pendingRequests[reqId];
  if (!req || req.status !== "pending") return false;

  try {
    const db = await ensureFirebaseReady();
    await db.ref(`${MAINTENANCE_SESSION_PATH}/pendingRequests/${reqId}`).update({
      status: "rejected",
      resolvedAt: Date.now(),
      resolvedByUid: getActiveSession() ? getActiveSession().uid : ""
    });
    if (typeof showToast === "function") {
      showToast(`❌ Request "${req.shortTitle}" ditolak.`, "info");
    }
    return true;
  } catch (err) {
    if (typeof showToast === "function") {
      showToast("Gagal menolak request: " + err.message, "error");
    }
    return false;
  }
}

function setMaintenanceFinishButtonsDisabled(disabled) {
  ["maint-finish-discard-btn", "maint-finish-commit-btn", "maint-finish-clean-btn"].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.disabled = Boolean(disabled);
  });
}

function openFinishMaintenanceModal() {
  if (!canCurrentAdminFinishMaintenance()) {
    if (typeof showToast === "function") {
      showToast("Hanya Admin yang memulai maintenance yang dapat mengakhirinya sebelum waktu perkiraan berakhir. Jika waktu perkiraan sudah lewat, Admin mana pun dapat mengakhirinya.", "error");
    }
    return false;
  }

  if (typeof closeModal === "function") closeModal("maintenance-overdue-modal");

  const sess = latestMaintenanceSession || {};
  const hasSession = hasValidMaintenanceSession();
  const isMaintainer = isCurrentUserMaintainer();
  const isOverdue = isMaintenanceOverdue();
  const backup = sess.backupSnapshot || productionBaselineSnapshot || DEFAULT_STATE;
  const shadow = sess.shadowState || (isMaintainer ? cloneAppStateSnapshot(appState) : backup);
  const { summaryItems } = hasSession ? computeStateDiffOps(backup, shadow) : { summaryItems: [] };

  const reqs = Object.values(sess.pendingRequests || {});
  const pendingCount = reqs.filter(r => r && r.status === "pending").length;
  const approvedCount = reqs.filter(r => r && r.status === "approved").length;
  const hasShadowOrApprovedChanges = hasSession && (summaryItems.length > 0 || approvedCount > 0);

  const endLabel = latestMaintenancePublic.formattedEndTime ||
    (latestMaintenancePublic.endsAt ? formatIndonesianClockWithPeriod(latestMaintenancePublic.endsAt) : "-");

  const summaryEl = document.getElementById("maint-finish-summary");
  if (summaryEl) {
    const esc = typeof escapeHtml === "function" ? escapeHtml : (v) => String(v == null ? "" : v);
    const timingHtml = isOverdue
      ? `<div style="color:#991b1b;font-weight:700;margin-bottom:6px;">⏰ Di luar waktu perkiraan: target (${esc(endLabel)}) sudah terlewati.</div>`
      : `<div style="color:#0369a1;font-weight:700;margin-bottom:6px;">⏱️ Lebih awal dari waktu perkiraan (target sebelumnya: ${esc(endLabel)}).</div>`;
    const takeoverHtml = !isMaintainer
      ? `<div style="background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:8px;padding:8px 10px;margin-bottom:8px;font-size:0.78rem;">⚠️ Maintenance ini diaktifkan oleh <strong>${esc(latestMaintenancePublic.maintainerName || "Admin lain")}</strong>. Karena waktu perkiraan sudah lewat atau sesi tidak aktif, Anda dapat mengakhirinya sekarang.</div>`
      : "";
    const changesHtml = !hasSession
      ? `<div style="font-size:0.8rem;color:var(--slate-600);margin-top:4px;">Sesi bayangan tidak ditemukan. Mengakhiri maintenance akan langsung membuka kembali akses server &amp; Pelatih dengan data produksi yang tersimpan.</div>`
      : (summaryItems.length > 0
        ? `<ul style="margin:6px 0 0 18px;font-size:0.8rem;color:var(--navy-900);">${summaryItems.slice(0, 8).map(item => `<li>${esc(item)}</li>`).join("")}${summaryItems.length > 8 ? `<li>...dan ${summaryItems.length - 8} perubahan lainnya</li>` : ""}</ul>`
        : `<div style="font-size:0.8rem;color:var(--slate-600);margin-top:4px;">Tidak ada perubahan data bayangan. Data website tetap aman seperti sebelum maintenance.</div>`);

    summaryEl.innerHTML = `
      ${timingHtml}
      ${takeoverHtml}
      <div><strong>Ringkasan Mode Bayangan:</strong> ${summaryItems.length} perubahan terdeteksi • <strong>${approvedCount}</strong> request Admin disetujui</div>
      ${pendingCount > 0 ? `<div style="color:#b45309;font-weight:700;margin-top:4px;">⚠️ Masih ada ${pendingCount} request Admin lain berstatus menunggu (pending).</div>` : ""}
      ${changesHtml}
    `;
  }

  const questionEl = document.getElementById("maint-finish-question");
  const helpEl = document.getElementById("maint-finish-help");
  const discardBtn = document.getElementById("maint-finish-discard-btn");
  const commitBtn = document.getElementById("maint-finish-commit-btn");
  const cleanBtn = document.getElementById("maint-finish-clean-btn");

  if (questionEl) {
    questionEl.textContent = hasShadowOrApprovedChanges
      ? "Apakah perubahan Mode Bayangan selama maintenance ini mau direalisasikan ke website produksi, atau tidak usah?"
      : "Maintenance siap diakhiri. Buka kembali akses server & login Pelatih sekarang?";
  }
  if (helpEl) helpEl.style.display = hasShadowOrApprovedChanges ? "block" : "none";
  if (discardBtn) discardBtn.style.display = hasShadowOrApprovedChanges ? "inline-flex" : "none";
  if (commitBtn) commitBtn.style.display = hasShadowOrApprovedChanges ? "inline-flex" : "none";
  if (cleanBtn) cleanBtn.style.display = hasShadowOrApprovedChanges ? "none" : "inline-flex";
  setMaintenanceFinishButtonsDisabled(false);

  if (typeof openModal === "function") openModal("maintenance-finish-modal");
  return true;
}

async function finishMaintenanceWithoutChanges() {
  if (!canCurrentAdminFinishMaintenance()) return false;
  return finalizeMaintenanceWithSnapshot(null, "Maintenance berhasil diakhiri! Server & akses Pelatih kembali aktif normal.");
}

async function commitShadowAndFinishMaintenance() {
  if (!canCurrentAdminFinishMaintenance()) return false;
  const sess = latestMaintenanceSession || {};
  const fallbackSnapshot = isCurrentUserMaintainer() ? cloneAppStateSnapshot(appState) : null;
  const finalSnapshot = sess.shadowState ? cloneAppStateSnapshot(sess.shadowState) : fallbackSnapshot;
  return finalizeMaintenanceWithSnapshot(finalSnapshot, "Maintenance diakhiri & perubahan bayangan berhasil direalisasikan ke website!");
}

async function discardShadowAndFinishMaintenance() {
  if (!canCurrentAdminFinishMaintenance()) return false;
  const sess = latestMaintenanceSession || {};
  const baseSource = sess.backupSnapshot || productionBaselineSnapshot || null;
  if (!baseSource) {
    return finalizeMaintenanceWithSnapshot(null, "Maintenance berhasil diakhiri! Server kembali aktif normal.");
  }

  let restored = cloneAppStateSnapshot(baseSource);

  // Preserve any explicitly approved requests from other Admins on top of backup
  const approvedReqs = Object.values(sess.pendingRequests || {})
    .filter(r => r && r.status === "approved")
    .sort((a, b) => (Number(a.resolvedAt) || 0) - (Number(b.resolvedAt) || 0));
  approvedReqs.forEach(req => {
    restored = applyDiffOpsToSnapshot(restored, req.ops);
  });

  return finalizeMaintenanceWithSnapshot(
    restored,
    approvedReqs.length > 0
      ? "Maintenance diakhiri! Perubahan bayangan dibatalkan (data lama + request yang disetujui tetap aman)."
      : "Maintenance diakhiri! Website tetap memakai data lama sebelum maintenance."
  );
}

async function finalizeMaintenanceWithSnapshot(targetSnapshot, successMessage) {
  if (isFinalizingMaintenance) return false;
  isFinalizingMaintenance = true;
  setMaintenanceFinishButtonsDisabled(true);
  try {
    const db = await ensureFirebaseReady();
    if (!isFirebaseConnected) {
      throw new Error("Koneksi server sedang offline.");
    }

    if (targetSnapshot && typeof pushProductionStateSnapshot === "function") {
      await pushProductionStateSnapshot(targetSnapshot);
    }

    await db.ref(MAINTENANCE_PUBLIC_PATH).set({
      enabled: false,
      startedAt: 0,
      endsAt: 0,
      formattedEndTime: "",
      customNote: "",
      maintainerName: ""
    });
    await db.ref(MAINTENANCE_SESSION_PATH).remove();

    if (!targetSnapshot && typeof reloadAdminProductionFromServer === "function") {
      reloadAdminProductionFromServer();
    }

    lastPromptedOverdueEndsAt = 0;
    lastRenderedOverdueState = null;
    otherAdminWorkingBaseline = null;
    seenPendingRequestIds.clear();

    if (typeof closeModal === "function") closeModal("maintenance-finish-modal");
    if (typeof showToast === "function") showToast(`✅ ${successMessage}`, "success");
    return true;
  } catch (err) {
    if (typeof showToast === "function") {
      showToast("Gagal mengakhiri maintenance: " + err.message, "error");
    }
    return false;
  } finally {
    isFinalizingMaintenance = false;
    setMaintenanceFinishButtonsDisabled(false);
  }
}

async function forceCancelMaintenanceEmergency() {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) return false;
  if (!confirm("Matikan paksa Mode Maintenance dan kembalikan server ke data produksi sebelum maintenance?")) {
    return false;
  }
  const sess = latestMaintenanceSession || {};
  const backup = sess.backupSnapshot ? cloneAppStateSnapshot(sess.backupSnapshot) : null;
  if (typeof closeModal === "function") closeModal("maintenance-overdue-modal");
  return finalizeMaintenanceWithSnapshot(
    backup,
    backup
      ? "Mode Maintenance dimatikan dan data backup dipulihkan."
      : "Mode Maintenance dimatikan dan server kembali aktif."
  );
}

function renderMaintenanceOverlayUI() {
  const enabled = isMaintenanceEnabled();
  const session = typeof getActiveSession === "function" ? getActiveSession() : null;
  const isCoachLoggedIn = Boolean(session && session.roleType === "pelatih");
  const isAdminLoggedIn = Boolean(session && session.roleType === "admin");

  document.body.classList.toggle("maintenance-coach-locked", enabled && isCoachLoggedIn);

  const lockScreen = document.getElementById("maintenance-lock-screen");
  const lockMsgEl = document.getElementById("maint-lock-message");
  const lockNoteEl = document.getElementById("maint-lock-note");
  const lockEndEl = document.getElementById("maint-lock-end-time");

  const fullMsg = buildMaintenancePublicMessage(latestMaintenancePublic);
  if (lockMsgEl) lockMsgEl.textContent = fullMsg;
  if (lockEndEl) lockEndEl.textContent = latestMaintenancePublic.formattedEndTime || "-";
  if (lockNoteEl) {
    if (latestMaintenancePublic.customNote) {
      lockNoteEl.textContent = latestMaintenancePublic.customNote;
      lockNoteEl.style.display = "block";
    } else {
      lockNoteEl.style.display = "none";
    }
  }
  if (lockScreen) {
    lockScreen.style.display = (enabled && isCoachLoggedIn) ? "flex" : "none";
  }

  // Also reflect maintenance notice on login gate (blocking Coach login while Admin login remains open)
  const loginBanner = document.getElementById("login-maintenance-banner");
  const loginBannerMsg = document.getElementById("login-maintenance-msg");
  const coachSubmitBtn = document.getElementById("login-coach-submit-btn");
  if (loginBanner) {
    loginBanner.style.display = enabled ? "block" : "none";
  }
  if (loginBannerMsg && enabled) {
    loginBannerMsg.textContent = fullMsg;
  }
  if (coachSubmitBtn) {
    coachSubmitBtn.disabled = enabled;
    coachSubmitBtn.textContent = enabled
      ? "🚧 Login Pelatih Ditutup (Sedang Maintenance)"
      : "🏊 Masuk ke Absensi Latihan";
  }

  // Admin top banner
  const adminBanner = document.getElementById("admin-maintenance-banner");
  const adminBannerText = document.getElementById("admin-maint-banner-text");
  const adminBannerActions = document.getElementById("admin-maint-banner-actions");
  const overdue = isMaintenanceOverdue();
  const canFinish = canCurrentAdminFinishMaintenance();
  lastRenderedOverdueState = enabled ? overdue : null;

  if (adminBanner) {
    adminBanner.style.display = (enabled && isAdminLoggedIn) ? "flex" : "none";
    adminBanner.classList.toggle("is-overdue", enabled && isAdminLoggedIn && overdue);
  }
  if (enabled && isAdminLoggedIn && adminBannerText) {
    const isMaintainer = isCurrentUserMaintainer();
    const pendingCount = Object.values((latestMaintenanceSession && latestMaintenanceSession.pendingRequests) || {})
      .filter(r => r && r.status === "pending").length;
    const adminMsg = buildMaintenanceAdminNoticeMessage(latestMaintenancePublic);
    const endLabel = latestMaintenancePublic.formattedEndTime || "-";

    if (isMaintainer) {
      if (overdue) {
        adminBannerText.textContent = `⏰ Maintenance melewati perkiraan (${endLabel})${pendingCount > 0 ? ` • 🔔 ${pendingCount} Request Menunggu` : ""} — Klik "Akhiri Maintenance" jika sudah selesai.`;
      } else {
        adminBannerText.textContent = `🚧 ${adminMsg} (Mode Bayangan Anda Aktif) • Perkiraan sampai ${endLabel}${pendingCount > 0 ? ` • 🔔 ${pendingCount} Request Menunggu` : ""}`;
      }
    } else if (canFinish) {
      adminBannerText.textContent = `⏰ ${adminMsg} sudah melewati waktu perkiraan (${endLabel}). Klik "Akhiri Maintenance" jika perbaikan sudah selesai.`;
    } else {
      adminBannerText.textContent = `🚧 ${adminMsg} (perkiraan sampai ${endLabel}). Perubahan yang Anda input akan dikirim sebagai Request Persetujuan.`;
    }
    if (adminBannerActions) {
      adminBannerActions.style.display = canFinish ? "flex" : "none";
    }
  }

  updateMaintenanceCountdowns();
  if (typeof updateCloudStatusPill === "function") {
    updateCloudStatusPill();
  }
}

function renderMaintenanceAdminUI() {
  const setupForm = document.getElementById("maint-setup-form");
  const activePanel = document.getElementById("maint-active-panel");
  const statusBadge = document.getElementById("maint-settings-status-badge");
  const activeMetaBox = document.getElementById("maint-active-meta-box");
  const activeTitle = document.getElementById("maint-active-meta");
  const timingStatusBox = document.getElementById("maint-timing-status-box");
  const reqListEl = document.getElementById("maint-requests-list");
  const maintainerOnlyBtns = document.getElementById("maint-maintainer-controls");
  const otherAdminNotice = document.getElementById("maint-other-admin-notice");
  const otherAdminEndWrap = document.getElementById("maint-other-admin-end-wrap");

  const enabled = isMaintenanceEnabled();
  const isMaintainer = isCurrentUserMaintainer();
  const overdue = isMaintenanceOverdue();
  const hasSession = hasValidMaintenanceSession();
  lastRenderedOverdueState = enabled ? overdue : null;

  if (statusBadge) {
    if (!enabled) {
      statusBadge.textContent = "🟢 Server Normal";
      statusBadge.className = "badge badge-paid";
    } else if (overdue) {
      statusBadge.textContent = "⏰ Lewat Waktu Perkiraan";
      statusBadge.className = "badge badge-unpaid";
    } else {
      statusBadge.textContent = "🚧 Sedang Maintenance";
      statusBadge.className = "badge badge-unpaid";
    }
  }
  if (setupForm) setupForm.style.display = enabled ? "none" : "flex";
  if (activePanel) activePanel.style.display = enabled ? "block" : "none";

  if (!enabled) {
    updateMaintenanceSchedulePreview();
    return;
  }

  if (activeMetaBox) {
    if (overdue) {
      activeMetaBox.style.background = "#fef2f2";
      activeMetaBox.style.borderColor = "#fecaca";
      activeMetaBox.style.color = "#991b1b";
    } else {
      activeMetaBox.style.background = "#fffbeb";
      activeMetaBox.style.borderColor = "#fde68a";
      activeMetaBox.style.color = "#92400e";
    }
  }
  if (activeTitle) {
    activeTitle.textContent = `Maintainer: ${latestMaintenancePublic.maintainerName || "-"} • Perkiraan sampai ${latestMaintenancePublic.formattedEndTime || "-"}`;
  }
  if (timingStatusBox) {
    timingStatusBox.innerHTML = overdue
      ? `⏰ Waktu perkiraan sudah terlewati. Maintenance belum berhenti otomatis — klik <strong>⏹️ Akhiri Maintenance</strong> kapan saja saat perbaikan sudah selesai (di luar waktu perkiraan).`
      : `⏱️ Anda bisa memperpanjang waktu atau langsung klik <strong>⏹️ Akhiri Maintenance</strong> kapan saja jika selesai lebih cepat dari waktu perkiraan.`;
  }
  if (maintainerOnlyBtns) maintainerOnlyBtns.style.display = isMaintainer ? "block" : "none";
  if (otherAdminNotice) otherAdminNotice.style.display = isMaintainer ? "none" : "block";
  if (otherAdminEndWrap) otherAdminEndWrap.style.display = (!isMaintainer && (overdue || !hasSession)) ? "block" : "none";

  if (reqListEl) {
    const esc = typeof escapeHtml === "function" ? escapeHtml : (v) => String(v == null ? "" : v);
    const reqs = Object.values((latestMaintenanceSession && latestMaintenanceSession.pendingRequests) || {})
      .filter(r => r && typeof r === "object")
      .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));

    if (reqs.length === 0) {
      reqListEl.innerHTML = `<div style="font-size:0.8rem;color:var(--slate-500);padding:8px 0;">Belum ada request perubahan dari Admin lain selama maintenance ini.</div>`;
    } else {
      reqListEl.innerHTML = reqs.map(r => {
        const badgeClass = r.status === "approved" ? "badge-paid" : (r.status === "rejected" ? "badge-unpaid" : "badge-package");
        const statusLabel = r.status === "approved" ? "✓ Disetujui" : (r.status === "rejected" ? "✕ Ditolak" : "⏳ Menunggu");
        const timeStr = typeof formatTimeAgoShort === "function" ? formatTimeAgoShort(r.createdAt) : "";
        const itemsHtml = (Array.isArray(r.summaryItems) ? r.summaryItems : [])
          .map(it => `<li>${esc(it)}</li>`).join("");
        const escReqId = esc(r.id);

        return `
          <div class="device-slot-row" style="display:block;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div>
                <strong style="color:var(--navy-950);font-size:0.84rem;">${esc(r.requestedByName || "Admin")}</strong>
                <span style="font-size:0.74rem;color:var(--slate-500);margin-left:6px;">${esc(timeStr)}</span>
              </div>
              <span class="badge ${badgeClass}">${statusLabel}</span>
            </div>
            <ul style="margin:6px 0 0 18px;font-size:0.78rem;color:var(--slate-700);">
              ${itemsHtml}
            </ul>
            ${isMaintainer && r.status === "pending" ? `
              <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-success" data-req-id="${escReqId}" onclick="approveMaintenanceRequest(this.getAttribute('data-req-id'))">
                  ✅ Setujui &amp; Gabungkan
                </button>
                <button type="button" class="btn btn-sm btn-danger-outline" data-req-id="${escReqId}" onclick="rejectMaintenanceRequest(this.getAttribute('data-req-id'))">
                  ❌ Tolak
                </button>
              </div>
            ` : ""}
          </div>
        `;
      }).join("");
    }
  }

  updateMaintenanceCountdowns();
  if (typeof updateCloudStatusPill === "function") {
    updateCloudStatusPill();
  }
}
