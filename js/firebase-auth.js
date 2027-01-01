/**
 * Aqua Spartan Swimming Club - Strict Firebase Authentication & Role-Scoped Sync
 * Zero hardcoded credentials, server-verified Admin/Pelatih roles via Firebase Auth + RTDB Rules.
 */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyC0yDbYJY5G_p9Pjx_W5ueCjkjjSfNiBRY",
  authDomain: "pembayaran-aquaspartan.firebaseapp.com",
  databaseURL: "https://pembayaran-aquaspartan-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "pembayaran-aquaspartan",
  storageBucket: "pembayaran-aquaspartan.firebasestorage.app",
  messagingSenderId: "304285887244",
  appId: "1:304285887244:web:393ffeed1a94d1cb8ab729",
  measurementId: "G-M3VS6Y7N4M"
};

const FIREBASE_SDK_VERSION = "10.14.1";
const FIREBASE_ROOT_PATH = "aquaSpartanDB";
const CLUB_PUBLIC_PATH = `${FIREBASE_ROOT_PATH}/clubPublic`;
const COACH_ROSTER_PATH = `${FIREBASE_ROOT_PATH}/coachRoster`;
const ATTENDANCE_PATH = `${FIREBASE_ROOT_PATH}/attendance`;
const ATTENDANCE_META_PATH = `${FIREBASE_ROOT_PATH}/attendanceMeta`;

const ADMIN_DB_PATH = `${FIREBASE_ROOT_PATH}/adminDatabase`;
const ADMIN_DEVICES_PATH = `${ADMIN_DB_PATH}/adminDevices`;
const COACH_LOGINS_PATH = `${ADMIN_DB_PATH}/coachLogins`;
const COACH_CONTACTS_PATH = `${ADMIN_DB_PATH}/coachContacts`;
const COACH_NOTIFICATIONS_PATH = `${ADMIN_DB_PATH}/coachNotifications`;
const WA_GATEWAY_PATH = `${ADMIN_DB_PATH}/waGatewayConfig`;

const SECURITY_ROOT_PATH = "aquaSpartanSecurity";
const SECURITY_ADMINS_PATH = `${SECURITY_ROOT_PATH}/admins`;
const SECURITY_COACHES_PATH = `${SECURITY_ROOT_PATH}/coaches`;

const DEVICE_ID_KEY = "AQUA_SPARTAN_DEVICE_ID";
const CLIENT_ID_KEY = "AQUA_SPARTAN_CLIENT_ID";
const PENDING_SYNC_KEY = "AQUA_SPARTAN_PENDING_SYNC";
const PENDING_ATTENDANCE_SYNC_KEY = "AQUA_SPARTAN_PENDING_ATT_SYNC";
const PENDING_COACH_LOGIN_KEY = "AQUA_SPARTAN_PENDING_COACH_LOGIN_v1";

let firebaseSdkPromise = null;
let firebaseAuth = null;
let firebaseDb = null;
let isFirebaseConnected = false;
let isConnectionWatchAttached = false;
let isAdminSyncAttached = false;
let isCoachSyncAttached = false;
let isDeviceWatchAttached = false;
let isAuthObserverAttached = false;
let isManualLoginInProgress = false;

let activeVerifiedSession = null;
let latestDeviceLocks = {};
let latestAdminProfiles = {};
let latestCoachAccounts = {};
let hasLoadedCoachAccounts = false;
let coachSecurityWatchRef = null;
let coachSecurityWatchHandler = null;
const deletingCoachUids = new Set();
let selectedLoginRole = "admin";
let adminRefreshTimer = null;
let lastMirroredRosterJson = "";
let lastMirroredClubName = "";

const loginRateLimitState = {
  failures: 0,
  lockedUntil: 0
};

let syncMeta = {
  writeSeq: 0,
  lastLocalWriteSeq: 0,
  hasLoadedRemote: false
};

function getOrCreateDeviceId() {
  let devId = localStorage.getItem(DEVICE_ID_KEY);
  if (!devId) {
    const rand = (typeof crypto !== "undefined" && crypto.getRandomValues)
      ? Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => b.toString(16).padStart(2, "0")).join("")
      : Math.random().toString(36).slice(2, 10);
    devId = `dev_${rand}_${Date.now()}`;
    localStorage.setItem(DEVICE_ID_KEY, devId);
  }
  return devId;
}

function getOrCreateClientId() {
  let cid = localStorage.getItem(CLIENT_ID_KEY);
  if (!cid) {
    const rand = (typeof crypto !== "undefined" && crypto.getRandomValues)
      ? Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => b.toString(16).padStart(2, "0")).join("")
      : Math.random().toString(36).slice(2, 10);
    cid = `cli_${rand}_${Date.now()}`;
    localStorage.setItem(CLIENT_ID_KEY, cid);
  }
  return cid;
}

function getDeviceLabel() {
  const ua = navigator.userAgent || "";
  let os = "Perangkat";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  return `${os} • ${browser}`;
}

function getActiveSession() {
  if (!activeVerifiedSession || !activeVerifiedSession.uid || !activeVerifiedSession.roleType) {
    return null;
  }
  return activeVerifiedSession;
}

function getCurrentUserRole() {
  const s = getActiveSession();
  return s ? s.roleType : null;
}

function isAdminRole() {
  return getCurrentUserRole() === "admin";
}

function requireAdminRole(silent = false) {
  if (isAdminRole()) return true;
  if (!silent && typeof showToast === "function") {
    showToast("Akses ditolak: hanya Admin terverifikasi yang dapat melakukan aksi ini.", "error");
  }
  return false;
}

function getActiveCoachName() {
  const s = getActiveSession();
  if (!s) return "";
  return s.displayName || s.email || "";
}

function makeAttendanceSessionKey(dateStr, sessionLabel) {
  const cleanDate = String(dateStr || "").replace(/[^0-9-]/g, "") || "unknown-date";
  const cleanSess = String(sessionLabel || "Sesi")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "Sesi";
  return `${cleanDate}__${cleanSess}`;
}

function serializeAttendanceForFirebase(attList) {
  const map = {};
  (Array.isArray(attList) ? attList : []).forEach(item => {
    if (!item || !item.date || !item.session) return;
    const key = makeAttendanceSessionKey(item.date, item.session);
    const records = (item.records && typeof item.records === "object") ? item.records : {};
    map[key] = {
      date: String(item.date),
      session: String(item.session),
      coach: String(item.coach || ""),
      coachUid: String(item.coachUid || (activeVerifiedSession ? activeVerifiedSession.uid : "")),
      updatedAt: Number(item.updatedAt) || Date.now(),
      records
    };
  });
  return map;
}

function buildSanitizedCoachRoster(studentsList) {
  return (Array.isArray(studentsList) ? studentsList : []).map(s => ({
    id: String(s.id || ""),
    name: typeof formatIndonesianProperName === "function" ? formatIndonesianProperName(s.name || "") : String(s.name || ""),
    pkg: String(s.pkg || ""),
    schedule: typeof formatIndonesianSchedule === "function" ? formatIndonesianSchedule(s.schedule || "") : String(s.schedule || ""),
    status: String(s.status || "Aktif")
  }));
}

function loadScriptOnce(url, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    let finished = false;
    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        reject(new Error("Waktu muat Firebase SDK habis (periksa koneksi internet)."));
      }
    }, timeoutMs);

    script.src = url;
    script.async = true;
    script.onload = () => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        resolve();
      }
    };
    script.onerror = () => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        reject(new Error("Gagal memuat Firebase SDK."));
      }
    };
    document.head.appendChild(script);
  });
}

async function ensureFirebaseReady() {
  if (firebaseDb && firebaseAuth) return firebaseDb;

  if (typeof window !== "undefined" && window.location && window.location.protocol === "file:") {
    throw new Error("Untuk keamanan Firebase Auth, buka aplikasi lewat server HTTP/HTTPS (jalankan Buka_Aplikasi.bat atau buka link web resmi, bukan file://).");
  }

  if (!firebaseSdkPromise) {
    firebaseSdkPromise = (async () => {
      if (typeof window.firebase === "undefined") {
        await loadScriptOnce(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app-compat.js`);
      }
      if (!window.firebase || typeof window.firebase.auth !== "function") {
        await loadScriptOnce(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth-compat.js`);
      }
      if (!window.firebase || typeof window.firebase.database !== "function") {
        await loadScriptOnce(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-database-compat.js`);
      }
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(FIREBASE_CONFIG);
      }
      firebaseAuth = window.firebase.auth();
      firebaseDb = window.firebase.database();
      attachConnectionWatcher();
      return firebaseDb;
    })().catch(err => {
      firebaseSdkPromise = null;
      throw err;
    });
  }

  return firebaseSdkPromise;
}

async function getFirebaseAuthIdToken(forceRefresh = false) {
  await ensureFirebaseReady();
  const user = firebaseAuth && firebaseAuth.currentUser;
  if (!user) {
    throw new Error("Sesi autentikasi Firebase tidak aktif. Silakan login ulang.");
  }
  return user.getIdToken(forceRefresh);
}

function attachConnectionWatcher() {
  if (!firebaseDb || isConnectionWatchAttached) return;
  isConnectionWatchAttached = true;

  firebaseDb.ref(".info/connected").on("value", (snap) => {
    isFirebaseConnected = !!snap.val();
    updateCloudStatusPill();

    if (!isFirebaseConnected) return;
    const session = getActiveSession();
    if (!session) return;

    if (session.roleType === "admin" && localStorage.getItem(PENDING_SYNC_KEY) === "1") {
      pushStateToFirebase();
    } else if (session.roleType === "pelatih") {
      if (firebaseAuth && firebaseAuth.currentUser) {
        resolveUserRoleFromServer(firebaseAuth.currentUser)
          .then((roleInfo) => {
            const cur = getActiveSession();
            if (!cur || cur.roleType !== "pelatih" || cur.uid !== session.uid) return;
            if (!roleInfo || roleInfo.roleType !== "pelatih") {
              forceLogout("Akun Pelatih Anda telah dihapus atau aksesnya dicabut oleh Admin.");
            }
          })
          .catch(() => {});
      }
      if (localStorage.getItem(PENDING_ATTENDANCE_SYNC_KEY) === "1") {
        pushAttendanceOnlyToFirebase();
      }
      if (localStorage.getItem(PENDING_COACH_LOGIN_KEY) && typeof flushPendingCoachLoginLog === "function") {
        flushPendingCoachLoginLog();
      }
    }
  });
}

function updateCloudStatusPill(stateOverride) {
  const textEl = document.getElementById("save-status-text");
  const dotEl = document.querySelector(".header-status-pill .status-dot");
  if (!textEl) return;

  if (stateOverride === "saving") {
    textEl.textContent = "Menyimpan ke Cloud...";
    if (dotEl) {
      dotEl.style.background = "#38bdf8";
      dotEl.style.boxShadow = "0 0 8px #38bdf8";
    }
    return;
  }

  if (isFirebaseConnected) {
    if (typeof isMaintenanceEnabled === "function" && isMaintenanceEnabled()) {
      const overdue = typeof isMaintenanceOverdue === "function" && isMaintenanceOverdue();
      const dotColor = overdue ? "#ef4444" : "#f59e0b";
      textEl.textContent = "Server Sedang Maintenance";
      if (dotEl) {
        dotEl.style.background = dotColor;
        dotEl.style.boxShadow = `0 0 8px ${dotColor}`;
      }
      return;
    }
    textEl.textContent = "Server Sedang Aktif";
    if (dotEl) {
      dotEl.style.background = "#10b981";
      dotEl.style.boxShadow = "0 0 8px #10b981";
    }
  } else {
    textEl.textContent = "Mode Offline (Tertunda)";
    if (dotEl) {
      dotEl.style.background = "#f59e0b";
      dotEl.style.boxShadow = "0 0 8px #f59e0b";
    }
  }
}

function withTimeout(promise, ms, errMsg) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(errMsg || "Koneksi timeout.")), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function selectLoginRole(role) {
  selectedLoginRole = role === "pelatih" ? "pelatih" : "admin";
  document.querySelectorAll(".login-role-tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.role === selectedLoginRole);
  });

  const adminPanel = document.getElementById("login-panel-admin");
  const coachPanel = document.getElementById("login-panel-pelatih");
  if (adminPanel) adminPanel.style.display = selectedLoginRole === "admin" ? "block" : "none";
  if (coachPanel) coachPanel.style.display = selectedLoginRole === "pelatih" ? "block" : "none";

  showLoginError("");
  if (selectedLoginRole === "admin") {
    const emailInput = document.getElementById("login-email");
    if (emailInput) setTimeout(() => emailInput.focus(), 60);
  } else {
    const cEmailInput = document.getElementById("login-coach-email");
    if (cEmailInput) setTimeout(() => cEmailInput.focus(), 60);
  }
}

function showLoginError(msg) {
  const box = document.getElementById("login-error-box");
  if (!box) return;
  if (!msg) {
    box.style.display = "none";
    box.textContent = "";
    return;
  }
  box.textContent = msg;
  box.style.display = "block";
}

function setLoginSubmitting(roleType, submitting) {
  const btnId = roleType === "pelatih" ? "login-coach-submit-btn" : "login-submit-btn";
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = submitting;
  if (roleType === "pelatih") {
    btn.textContent = submitting ? "Memverifikasi Akun Pelatih..." : "🏊 Masuk ke Absensi Latihan";
  } else {
    btn.textContent = submitting ? "Memverifikasi Akun..." : "🔓 Masuk sebagai Admin";
  }
}

function togglePasswordVisibility(inputId = "login-password", btnId = "login-toggle-pw") {
  const input = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  if (!input || !btn) return;
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  btn.textContent = show ? "🙈" : "👁️";
}

function checkLoginRateLimit() {
  const now = Date.now();
  if (loginRateLimitState.lockedUntil > now) {
    const secs = Math.ceil((loginRateLimitState.lockedUntil - now) / 1000);
    throw new Error(`Terlalu banyak percobaan gagal. Tunggu ${secs} detik sebelum mencoba lagi.`);
  }
}

function recordLoginFailure() {
  loginRateLimitState.failures += 1;
  if (loginRateLimitState.failures >= 5) {
    const backoffMs = Math.min(120000, 15000 * Math.pow(2, loginRateLimitState.failures - 5));
    loginRateLimitState.lockedUntil = Date.now() + backoffMs;
  }
}

function resetLoginRateLimit() {
  loginRateLimitState.failures = 0;
  loginRateLimitState.lockedUntil = 0;
}

function mapFirebaseAuthErrorMessage(err) {
  const code = (err && err.code) || "";
  if (code === "auth/invalid-email") return "Format email tidak valid.";
  if (code === "auth/email-already-in-use") {
    return "Email ini sudah terdaftar di Firebase Auth (misalnya dari akun lama yang pernah dihapus). Gunakan email lain, hapus user di Firebase Console → Authentication, atau hubungkan UID-nya di panel Daftarkan UID.";
  }
  if (code === "auth/weak-password") return "Password terlalu lemah. Gunakan minimal 8 karakter kombinasi huruf dan angka.";
  if (code === "auth/user-disabled") return "Akun ini telah dinonaktifkan oleh administrator.";
  if (code === "auth/user-not-found" || code === "auth/wrong-password" || code === "auth/invalid-credential") {
    return "Email atau password salah.";
  }
  if (code === "auth/too-many-requests") {
    return "Terlalu banyak percobaan login gagal dari perangkat ini. Coba beberapa saat lagi.";
  }
  if (code === "auth/network-request-failed") {
    return "Koneksi internet bermasalah. Pastikan terhubung ke internet untuk verifikasi login.";
  }
  if (code === "auth/operation-not-supported-in-this-environment") {
    return "Browser tidak mengizinkan Firebase Auth pada mode file://. Jalankan melalui Buka_Aplikasi.bat atau URL HTTPS.";
  }
  return (err && err.message) || "Gagal melakukan autentikasi.";
}

async function resolveUserRoleFromServer(user) {
  if (!user || !user.uid || !firebaseDb) return null;

  let adminSnap = null;
  try {
    adminSnap = await withTimeout(
      firebaseDb.ref(`${SECURITY_ADMINS_PATH}/${user.uid}`).once("value"),
      6000,
      "Timeout verifikasi hak akses Admin."
    );
  } catch (err) {
    if (err && /permission_denied/i.test(err.message || "")) {
      throw new Error("Akses database ditolak oleh Firebase Rules. Pastikan UID akun sudah didaftarkan di node aquaSpartanSecurity dan Rules telah dipublikasikan.");
    }
    throw err;
  }

  const adminVal = adminSnap && adminSnap.val();
  if (adminVal && adminVal.active === true) {
    return {
      roleType: "admin",
      profile: {
        uid: user.uid,
        email: user.email || adminVal.email || "",
        displayName: String(adminVal.displayName || user.displayName || user.email || "Admin").trim(),
        role: String(adminVal.role || "Admin").trim()
      }
    };
  }

  let coachSnap = null;
  try {
    coachSnap = await withTimeout(
      firebaseDb.ref(`${SECURITY_COACHES_PATH}/${user.uid}`).once("value"),
      6000,
      "Timeout verifikasi hak akses Pelatih."
    );
  } catch (err) {
    if (err && /permission_denied/i.test(err.message || "")) {
      return null;
    }
    throw err;
  }

  const coachVal = coachSnap && coachSnap.val();
  if (coachVal && coachVal.active === true) {
    return {
      roleType: "pelatih",
      profile: {
        uid: user.uid,
        email: user.email || coachVal.email || "",
        displayName: String(coachVal.displayName || user.displayName || "Pelatih").trim(),
        phone: String(coachVal.phone || "").trim(),
        role: "Pelatih"
      }
    };
  }

  return null;
}

function buildVerifiedSession(roleInfo, extra = {}) {
  const devId = getOrCreateDeviceId();
  const now = Date.now();
  const p = roleInfo.profile;
  let storedLogId = extra.coachLogId || "";
  let storedLogDate = extra.coachLoginDate || "";
  let hasCoachLogEntry = Boolean(extra.hasCoachLogEntry);

  if (roleInfo.roleType === "pelatih" && !storedLogId) {
    try {
      const savedTabLog = sessionStorage.getItem(`AS_COACH_TAB_LOG_${p.uid}`);
      if (savedTabLog) {
        const parsed = JSON.parse(savedTabLog);
        const today = typeof getLocalDateStr === "function" ? getLocalDateStr(now) : new Date(now).toISOString().slice(0, 10);
        if (parsed && parsed.id && parsed.date === today) {
          storedLogId = parsed.id;
          storedLogDate = parsed.date;
          hasCoachLogEntry = true;
        }
      }
    } catch (e) {}
  } else if (roleInfo.roleType === "pelatih" && storedLogId && hasCoachLogEntry) {
    try {
      sessionStorage.setItem(`AS_COACH_TAB_LOG_${p.uid}`, JSON.stringify({
        id: storedLogId,
        date: storedLogDate
      }));
    } catch (e) {}
  }

  return {
    roleType: roleInfo.roleType,
    uid: p.uid,
    accountId: p.uid,
    email: p.email,
    displayName: p.displayName,
    coachPhone: p.phone || "",
    role: p.role,
    deviceId: devId,
    deviceLabel: getDeviceLabel(),
    coachLogId: storedLogId,
    coachLoginDate: storedLogDate,
    hasCoachLogEntry,
    loginAt: now
  };
}

async function handleAdminLoginSubmit(event) {
  event.preventDefault();
  showLoginError("");

  const rawEmail = (document.getElementById("login-email")?.value || "").trim();
  const password = document.getElementById("login-password")?.value || "";
  if (!rawEmail || !password) {
    showLoginError("Masukkan Email Admin dan Password.");
    return;
  }
  let email = rawEmail;
  if (typeof validateFilteredEmail === "function") {
    const emailCheck = validateFilteredEmail(rawEmail, { blockDisposable: true, allowTestTlds: true });
    if (!emailCheck.valid) {
      showLoginError(emailCheck.reason);
      return;
    }
    email = emailCheck.normalized;
  }

  setLoginSubmitting("admin", true);
  isManualLoginInProgress = true;
  try {
    checkLoginRateLimit();
    await ensureFirebaseReady();
    await firebaseAuth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL);

    const cred = await withTimeout(
      firebaseAuth.signInWithEmailAndPassword(email, password),
      10000,
      "Timeout login Firebase Auth."
    );
    const user = cred && cred.user;
    const roleInfo = await resolveUserRoleFromServer(user);

    if (!roleInfo) {
      await firebaseAuth.signOut();
      throw new Error("Akun ini tidak terdaftar atau dinonaktifkan di daftar Admin/Pelatih (aquaSpartanSecurity).");
    }
    if (roleInfo.roleType !== "admin") {
      await firebaseAuth.signOut();
      throw new Error("Akun ini berstatus Pelatih. Silakan masuk melalui tab login Pelatih.");
    }

    resetLoginRateLimit();
    const devId = getOrCreateDeviceId();
    const now = Date.now();
    const cachedLoc = (typeof latestDetectedLocation !== "undefined" && latestDetectedLocation) ? latestDetectedLocation : null;
    const safeMapUrl = (typeof sanitizeSafeMapUrl === "function" && cachedLoc) ? sanitizeSafeMapUrl(cachedLoc.mapUrl) : "";

    try {
      await withTimeout(
        firebaseDb.ref(`${ADMIN_DEVICES_PATH}/${user.uid}__${devId}`).set({
          uid: user.uid,
          accountId: user.uid,
          email: roleInfo.profile.email,
          displayName: roleInfo.profile.displayName,
          role: roleInfo.profile.role,
          deviceId: devId,
          deviceLabel: getDeviceLabel(),
          locationText: (cachedLoc && cachedLoc.locationText) || "Mendeteksi lokasi...",
          locationSource: (cachedLoc && cachedLoc.source) || "",
          mapUrl: safeMapUrl,
          latitude: (cachedLoc && cachedLoc.latitude !== undefined) ? cachedLoc.latitude : null,
          longitude: (cachedLoc && cachedLoc.longitude !== undefined) ? cachedLoc.longitude : null,
          loginAt: now,
          lastSeenAt: now
        }),
        4500,
        "Timeout pencatatan perangkat Admin."
      );
    } catch (cloudErr) {
      console.warn("Admin device registration skipped:", cloudErr.message);
    }

    const session = buildVerifiedSession(roleInfo);
    activeVerifiedSession = session;
    unlockAppShell(session);
    if (typeof syncAdminDeviceLocation === "function") {
      syncAdminDeviceLocation(user.uid, devId);
    }
    if (typeof showToast === "function") {
      showToast(`Selamat datang, ${session.displayName}! Sesi Admin terverifikasi.`, "success");
    }
  } catch (err) {
    recordLoginFailure();
    showLoginError(mapFirebaseAuthErrorMessage(err));
  } finally {
    isManualLoginInProgress = false;
    setLoginSubmitting("admin", false);
  }
}

async function handleCoachLoginSubmit(event) {
  if (event) event.preventDefault();
  showLoginError("");

  const rawEmail = (document.getElementById("login-coach-email")?.value || "").trim();
  const password = document.getElementById("login-coach-password")?.value || "";
  if (!rawEmail || !password) {
    showLoginError("Masukkan Email Pelatih dan Password yang diberikan Admin.");
    return;
  }
  let email = rawEmail;
  if (typeof validateFilteredEmail === "function") {
    const emailCheck = validateFilteredEmail(rawEmail, { blockDisposable: true, allowTestTlds: true });
    if (!emailCheck.valid) {
      showLoginError(emailCheck.reason);
      return;
    }
    email = emailCheck.normalized;
  }

  setLoginSubmitting("pelatih", true);
  isManualLoginInProgress = true;
  try {
    checkLoginRateLimit();
    await ensureFirebaseReady();
    if (typeof isMaintenanceEnabled === "function" && isMaintenanceEnabled()) {
      const msg = typeof buildMaintenancePublicMessage === "function"
        ? buildMaintenancePublicMessage()
        : "Server sedang maintenance. Mohon bersabar ya.";
      throw new Error(`🚧 ${msg}`);
    }
    await firebaseAuth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL);

    const cred = await withTimeout(
      firebaseAuth.signInWithEmailAndPassword(email, password),
      10000,
      "Timeout login Firebase Auth."
    );
    const user = cred && cred.user;
    const roleInfo = await resolveUserRoleFromServer(user);

    if (!roleInfo) {
      await firebaseAuth.signOut();
      throw new Error("Akun Pelatih belum terdaftar, telah dihapus, atau dinonaktifkan oleh Admin.");
    }
    if (roleInfo.roleType !== "pelatih") {
      await firebaseAuth.signOut();
      throw new Error("Akun ini terdaftar sebagai Admin. Silakan masuk melalui tab Admin.");
    }

    resetLoginRateLimit();
    const logEntry = (typeof createCoachLoginRecord === "function")
      ? createCoachLoginRecord(roleInfo.profile.displayName, roleInfo.profile.phone, user.uid)
      : null;

    const session = buildVerifiedSession(roleInfo, {
      coachLogId: logEntry ? logEntry.id : "",
      coachLoginDate: logEntry ? logEntry.loginDate : "",
      hasCoachLogEntry: Boolean(logEntry)
    });
    activeVerifiedSession = session;

    if (logEntry && typeof savePendingCoachLoginLog === "function") {
      savePendingCoachLoginLog(logEntry);
    }

    unlockAppShell(session, { showCoachCheckin: true, logEntry });

    if (logEntry && typeof startCoachLocationAndLogSync === "function") {
      startCoachLocationAndLogSync(logEntry);
    }

    if (typeof showToast === "function") {
      showToast(`Selamat datang, ${session.displayName}! Absen masuk tercatat.`, "success");
    }
  } catch (err) {
    recordLoginFailure();
    showLoginError(mapFirebaseAuthErrorMessage(err));
  } finally {
    isManualLoginInProgress = false;
    setLoginSubmitting("pelatih", false);
  }
}

function updateLoggedUserUI(session) {
  const nameEl = document.getElementById("logged-user-name");
  const iconEl = document.getElementById("logged-user-icon");
  const badgeEl = document.getElementById("header-role-badge");

  if (!session) return;
  const isAdmin = session.roleType === "admin";

  if (nameEl) {
    nameEl.textContent = session.displayName || session.email;
  }
  if (iconEl) {
    iconEl.textContent = isAdmin ? "🛡️" : "🏊";
  }
  if (badgeEl) {
    badgeEl.textContent = isAdmin ? "ADMIN" : "PELATIH";
    badgeEl.className = isAdmin ? "brand-badge" : "brand-badge badge-coach-mode";
  }
}

function applyRoleVisibility(session) {
  const isAdmin = Boolean(session && session.roleType === "admin");
  document.body.classList.toggle("role-admin", isAdmin);
  document.body.classList.toggle("role-pelatih", !isAdmin);

  if (!isAdmin && typeof switchTab === "function") {
    switchTab("attendance");
  }
}

function unlockAppShell(session, opts = {}) {
  document.body.classList.remove("auth-locked");
  updateLoggedUserUI(session);
  applyRoleVisibility(session);

  if (session.roleType === "admin") {
    document.body.classList.remove("coach-checkin-pending");
    if (typeof initStorage === "function") initStorage();
    if (typeof updatePeriodUI === "function") updatePeriodUI();
    if (typeof applyClubSettingsUI === "function") applyClubSettingsUI();
    if (typeof renderAllViews === "function") renderAllViews();
    if (typeof switchTab === "function") switchTab("dashboard");
  } else {
    if (typeof initCoachLocalCache === "function") initCoachLocalCache();
    if (typeof applyClubSettingsUI === "function") applyClubSettingsUI();
    if (typeof renderAttendance === "function") renderAttendance();
    if (typeof renderAllCoachScheduleViews === "function") renderAllCoachScheduleViews();
    if (typeof switchTab === "function") switchTab("attendance");
    if (opts.showCoachCheckin && typeof showCoachCheckinConfirmationScreen === "function") {
      showCoachCheckinConfirmationScreen(session, opts.logEntry || null);
    } else {
      document.body.classList.remove("coach-checkin-pending");
    }
  }

  if (typeof renderMaintenanceOverlayUI === "function") {
    renderMaintenanceOverlayUI();
  }
  startFirebaseRealtimeSync();
}

function detachAllFirebaseListeners() {
  isAdminSyncAttached = false;
  isCoachSyncAttached = false;
  isDeviceWatchAttached = false;
  if (adminRefreshTimer) {
    clearTimeout(adminRefreshTimer);
    adminRefreshTimer = null;
  }
  lastMirroredRosterJson = "";
  lastMirroredClubName = "";

  if (typeof detachCoachMonitorListeners === "function") {
    detachCoachMonitorListeners();
  }
  if (typeof resetMaintenanceListenersState === "function") {
    resetMaintenanceListenersState();
  }

  if (coachSecurityWatchRef && coachSecurityWatchHandler) {
    try {
      coachSecurityWatchRef.off("value", coachSecurityWatchHandler);
    } catch (e) {}
  }
  coachSecurityWatchRef = null;
  coachSecurityWatchHandler = null;

  if (firebaseDb) {
    firebaseDb.ref(`${FIREBASE_ROOT_PATH}/settings`).off();
    firebaseDb.ref(`${FIREBASE_ROOT_PATH}/packages`).off();
    firebaseDb.ref(`${FIREBASE_ROOT_PATH}/students`).off();
    firebaseDb.ref(`${FIREBASE_ROOT_PATH}/payments`).off();
    firebaseDb.ref(ATTENDANCE_PATH).off();
    if (typeof MAINTENANCE_SESSION_PATH !== "undefined") {
      firebaseDb.ref(MAINTENANCE_SESSION_PATH).off();
    }
    firebaseDb.ref(CLUB_PUBLIC_PATH).off();
    firebaseDb.ref(COACH_ROSTER_PATH).off();
    firebaseDb.ref(ADMIN_DEVICES_PATH).off();
    firebaseDb.ref(COACH_LOGINS_PATH).off();
    firebaseDb.ref(COACH_CONTACTS_PATH).off();
    firebaseDb.ref(COACH_NOTIFICATIONS_PATH).off();
    firebaseDb.ref(WA_GATEWAY_PATH).off();
    firebaseDb.ref(SECURITY_ADMINS_PATH).off();
    firebaseDb.ref(SECURITY_COACHES_PATH).off();
  }
}

async function forceLogout(reason) {
  const prevUid = activeVerifiedSession && activeVerifiedSession.uid;
  activeVerifiedSession = null;
  latestDeviceLocks = {};
  latestAdminProfiles = {};
  latestCoachAccounts = {};
  hasLoadedCoachAccounts = false;
  syncMeta.hasLoadedRemote = false;

  detachAllFirebaseListeners();

  if (prevUid) {
    try {
      sessionStorage.removeItem(`AS_COACH_TAB_LOG_${prevUid}`);
    } catch (e) {}
  }

  try {
    if (firebaseAuth && firebaseAuth.currentUser) {
      await firebaseAuth.signOut();
    }
  } catch (e) {}

  try {
    localStorage.removeItem(PENDING_SYNC_KEY);
    localStorage.removeItem(PENDING_ATTENDANCE_SYNC_KEY);
    localStorage.removeItem(PENDING_COACH_LOGIN_KEY);
  } catch (e) {}

  if (typeof resetMemoryStateForLock === "function") {
    resetMemoryStateForLock();
  }

  document.body.classList.remove("role-admin", "role-pelatih", "coach-checkin-pending");
  document.body.classList.add("auth-locked");
  const pwInput = document.getElementById("login-password");
  if (pwInput) pwInput.value = "";
  const coachPwInput = document.getElementById("login-coach-password");
  if (coachPwInput) coachPwInput.value = "";

  showLoginError(reason || "");
  if (typeof detectLocationOnLoginScreen === "function") {
    detectLocationOnLoginScreen(false);
  }
}

function handleLogoutClick() {
  const session = getActiveSession();
  const isAdmin = session && session.roleType === "admin";
  const msg = isAdmin
    ? "Keluar dari sesi Admin di perangkat ini? Cache lokal akan dibersihkan demi keamanan."
    : "Keluar dari Mode Pelatih dan kembali ke halaman Login?";
  if (confirm(msg)) {
    forceLogout("");
  }
}

function normalizeArray(val, fallback = []) {
  if (Array.isArray(val)) return val.filter(item => item !== null && item !== undefined);
  if (val && typeof val === "object") {
    return Object.keys(val)
      .sort((a, b) => Number(a) - Number(b))
      .map(k => val[k])
      .filter(item => item !== null && item !== undefined);
  }
  return Array.isArray(fallback) ? fallback : [];
}

function normalizeAttendanceCollection(val) {
  if (!val) return [];
  const entries = Array.isArray(val)
    ? val.map((item, idx) => [String(idx), item])
    : (typeof val === "object" ? Object.entries(val) : []);

  const deduped = new Map();
  entries.forEach(([key, item]) => {
    if (!item || typeof item !== "object" || !item.date || !item.session) return;
    const normalized = {
      _fbKey: key,
      date: String(item.date || ""),
      session: String(item.session || "Sore 16.00"),
      coach: String(item.coach || ""),
      coachUid: String(item.coachUid || ""),
      updatedAt: Number(item.updatedAt) || 0,
      records: (item.records && typeof item.records === "object") ? item.records : {}
    };
    const canonical = makeAttendanceSessionKey(normalized.date, normalized.session);
    const existing = deduped.get(canonical);
    if (!existing || normalized.updatedAt >= existing.updatedAt) {
      deduped.set(canonical, normalized);
    }
  });

  return Array.from(deduped.values()).sort((a, b) =>
    b.date.localeCompare(a.date) || a.session.localeCompare(b.session)
  );
}

function scheduleAdminUiRefresh() {
  if (adminRefreshTimer) clearTimeout(adminRefreshTimer);
  adminRefreshTimer = setTimeout(() => {
    if (!isAdminRole()) return;
    if (typeof applyClubSettingsUI === "function") applyClubSettingsUI();
    if (typeof renderAllViews === "function") {
      const activeEl = document.activeElement;
      const isEditingSettings = activeEl && activeEl.closest && activeEl.closest("#tab-settings");
      renderAllViews({ skipSettingsInputs: !!isEditingSettings });
    }
  }, 40);
}

function applyAdminSettingsFromRemote(rawSettings) {
  const baseSettings = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.settings) ? DEFAULT_STATE.settings : {};
  const resolveLogo = (val) => (typeof getClubLogoSrc === "function" ? getClubLogoSrc(val) : (val || "assets/logo.png"));
  const mergedSettings = Object.assign({}, baseSettings, rawSettings || {});
  mergedSettings.logo = resolveLogo(rawSettings && rawSettings.logo);
  if (typeof normalizeClubSettingsPaymentAccounts === "function") {
    normalizeClubSettingsPaymentAccounts(mergedSettings);
  }
  if (typeof normalizeWeeklyCoachSchedule === "function") {
    mergedSettings.weeklyCoachSchedule = normalizeWeeklyCoachSchedule(rawSettings && rawSettings.weeklyCoachSchedule);
  }

  if (!rawSettings || !rawSettings.poolRestoreVersion) {
    if (typeof restoreOfficialPoolDefaultsToObj === "function") {
      restoreOfficialPoolDefaultsToObj(mergedSettings);
    }
  } else if (typeof applyPoolLocationDefaults === "function") {
    applyPoolLocationDefaults(mergedSettings);
  }
  appState.settings = mergedSettings;
}

async function startFirebaseRealtimeSync() {
  const session = getActiveSession();
  if (!session) return;

  try {
    const db = await ensureFirebaseReady();
    const devId = getOrCreateDeviceId();

    if (session.roleType === "admin") {
      if (!isDeviceWatchAttached) {
        isDeviceWatchAttached = true;

        db.ref(SECURITY_ADMINS_PATH).on("value", (snap) => {
          latestAdminProfiles = snap.val() || {};
          renderDeviceLocksPanel();
        });

        db.ref(SECURITY_COACHES_PATH).on("value", (snap) => {
          latestCoachAccounts = snap.val() || {};
          hasLoadedCoachAccounts = true;
          renderCoachAccountsPanel();
          if (typeof renderCoachMonitorPanel === "function") {
            renderCoachMonitorPanel();
          }
        });

        db.ref(ADMIN_DEVICES_PATH).on("value", (snap) => {
          latestDeviceLocks = snap.val() || {};
          renderDeviceLocksPanel();
        });

        db.ref(`${ADMIN_DEVICES_PATH}/${session.uid}__${devId}`).update({
          uid: session.uid,
          accountId: session.uid,
          email: session.email,
          displayName: session.displayName,
          role: session.role,
          deviceId: devId,
          deviceLabel: getDeviceLabel(),
          lastSeenAt: Date.now()
        }).catch(() => {});
      }

      if (typeof attachAdminMonitorListeners === "function") {
        attachAdminMonitorListeners(db);
      }
      if (typeof attachMaintenanceSessionListener === "function") {
        attachMaintenanceSessionListener(db);
      }

      if (!isAdminSyncAttached) {
        isAdminSyncAttached = true;

        db.ref(`${FIREBASE_ROOT_PATH}/settings`).on("value", (snap) => {
          if (!isAdminRole()) return;
          if (typeof isMaintainerShadowActive === "function" && isMaintainerShadowActive()) return;
          applyAdminSettingsFromRemote(snap.val() || {});
          syncMeta.hasLoadedRemote = true;
          if (typeof setProductionBaselineSnapshot === "function") setProductionBaselineSnapshot(appState);
          if (typeof saveLocalOnlyState === "function") saveLocalOnlyState();
          updateCloudStatusPill();
          scheduleAdminUiRefresh();
          const cName = (appState.settings && appState.settings.clubName) || "Aqua Spartan Swimming Club";
          const cSchedule = typeof normalizeWeeklyCoachSchedule === "function"
            ? normalizeWeeklyCoachSchedule(appState.settings && appState.settings.weeklyCoachSchedule)
            : [];
          const clubPubPayload = { clubName: cName, weeklyCoachSchedule: cSchedule };
          const clubPubJson = JSON.stringify(clubPubPayload);
          if (firebaseDb && isFirebaseConnected && clubPubJson !== lastMirroredClubName) {
            lastMirroredClubName = clubPubJson;
            firebaseDb.ref(CLUB_PUBLIC_PATH).set(Object.assign({}, clubPubPayload, { updatedAt: Date.now() })).catch(() => {});
          }
        });

        db.ref(`${FIREBASE_ROOT_PATH}/packages`).on("value", (snap) => {
          if (!isAdminRole()) return;
          if (typeof isMaintainerShadowActive === "function" && isMaintainerShadowActive()) return;
          const defaultPackages = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.packages) ? DEFAULT_STATE.packages : [];
          const pkgs = normalizeArray(snap.val(), defaultPackages);
          appState.packages = pkgs.length > 0 ? pkgs : JSON.parse(JSON.stringify(defaultPackages));
          syncMeta.hasLoadedRemote = true;
          if (typeof setProductionBaselineSnapshot === "function") setProductionBaselineSnapshot(appState);
          if (typeof saveLocalOnlyState === "function") saveLocalOnlyState();
          scheduleAdminUiRefresh();
        });

        db.ref(`${FIREBASE_ROOT_PATH}/students`).on("value", (snap) => {
          if (!isAdminRole()) return;
          if (typeof isMaintainerShadowActive === "function" && isMaintainerShadowActive()) return;
          appState.students = normalizeArray(snap.val(), []);
          if (typeof normalizeStudentList === "function") normalizeStudentList(appState.students);
          if (typeof sortStudentsByIdAsc === "function") sortStudentsByIdAsc(appState.students);
          syncMeta.hasLoadedRemote = true;
          if (typeof setProductionBaselineSnapshot === "function") setProductionBaselineSnapshot(appState);
          if (typeof saveLocalOnlyState === "function") saveLocalOnlyState();
          scheduleAdminUiRefresh();
          // Keep sanitized coachRoster mirrored automatically when changed
          if (firebaseDb && isFirebaseConnected) {
            const roster = buildSanitizedCoachRoster(appState.students);
            const rosterJson = JSON.stringify(roster);
            if (rosterJson !== lastMirroredRosterJson) {
              lastMirroredRosterJson = rosterJson;
              firebaseDb.ref(COACH_ROSTER_PATH).set(roster).catch(() => {});
            }
          }
        });

        db.ref(`${FIREBASE_ROOT_PATH}/payments`).on("value", (snap) => {
          if (!isAdminRole()) return;
          if (typeof isMaintainerShadowActive === "function" && isMaintainerShadowActive()) return;
          appState.payments = normalizeArray(snap.val(), []);
          syncMeta.hasLoadedRemote = true;
          if (typeof setProductionBaselineSnapshot === "function") setProductionBaselineSnapshot(appState);
          if (typeof saveLocalOnlyState === "function") saveLocalOnlyState();
          scheduleAdminUiRefresh();
        });

        db.ref(ATTENDANCE_PATH).on("value", (snap) => {
          if (!isAdminRole()) return;
          if (typeof isMaintainerShadowActive === "function" && isMaintainerShadowActive()) return;
          appState.attendance = normalizeAttendanceCollection(snap.val());
          syncMeta.hasLoadedRemote = true;
          if (typeof setProductionBaselineSnapshot === "function") setProductionBaselineSnapshot(appState);
          if (typeof saveLocalOnlyState === "function") saveLocalOnlyState();
          scheduleAdminUiRefresh();
        });
      }
      return;
    }

    // PELATIH MODE: strictly scoped to non-sensitive nodes only
    if (typeof flushPendingCoachLoginLog === "function") {
      flushPendingCoachLoginLog();
    }
    if (session.hasCoachLogEntry && session.coachLoginDate && session.coachLogId) {
      db.ref(`${COACH_LOGINS_PATH}/${session.coachLoginDate}/${session.coachLogId}`).update({
        lastSeenAt: Date.now()
      }).catch(() => {});
    }

    if (!isCoachSyncAttached) {
      isCoachSyncAttached = true;

      const onCoachDataPermissionError = (err) => {
        handleCoachPermissionFailure(err, session.uid);
      };

      const coachSecRef = db.ref(SECURITY_COACHES_PATH).child(session.uid);
      coachSecurityWatchRef = coachSecRef;
      coachSecurityWatchHandler = (snap) => {
        const currentSession = getActiveSession();
        if (!currentSession || currentSession.roleType !== "pelatih" || currentSession.uid !== session.uid) return;
        const val = snap.val();
        if (!val || val.active !== true) {
          const msg = !val
            ? "Akun Pelatih Anda telah dihapus oleh Admin dan aksesnya otomatis dicabut."
            : "Akses akun Pelatih Anda telah dinonaktifkan oleh Admin.";
          forceLogout(msg);
        }
      };
      coachSecRef.on("value", coachSecurityWatchHandler, onCoachDataPermissionError);

      db.ref(CLUB_PUBLIC_PATH).on("value", (snap) => {
        const pub = snap.val() || {};
        appState.settings = {
          clubName: pub.clubName || "Aqua Spartan Swimming Club",
          logo: typeof getClubLogoSrc === "function" ? getClubLogoSrc() : "assets/logo.png",
          weeklyCoachSchedule: typeof normalizeWeeklyCoachSchedule === "function"
            ? normalizeWeeklyCoachSchedule(pub.weeklyCoachSchedule)
            : []
        };
        appState.packages = [];
        appState.payments = [];
        if (typeof saveCoachLocalCache === "function") saveCoachLocalCache();
        if (typeof applyClubSettingsUI === "function") applyClubSettingsUI();
        if (typeof renderAllCoachScheduleViews === "function") renderAllCoachScheduleViews();
      }, onCoachDataPermissionError);

      db.ref(COACH_ROSTER_PATH).on("value", (snap) => {
        appState.students = normalizeArray(snap.val(), []).map(s => ({
          id: String(s.id || ""),
          name: typeof formatIndonesianProperName === "function" ? formatIndonesianProperName(s.name || "") : String(s.name || ""),
          pkg: String(s.pkg || ""),
          schedule: typeof formatIndonesianSchedule === "function" ? formatIndonesianSchedule(s.schedule || "") : String(s.schedule || ""),
          status: String(s.status || "Aktif")
        }));
        if (typeof sortStudentsByIdAsc === "function") sortStudentsByIdAsc(appState.students);
        syncMeta.hasLoadedRemote = true;
        if (typeof saveCoachLocalCache === "function") saveCoachLocalCache();
        updateCloudStatusPill();
        if (typeof renderAttendance === "function") renderAttendance();
      }, onCoachDataPermissionError);

      db.ref(ATTENDANCE_PATH).on("value", (snap) => {
        appState.attendance = normalizeAttendanceCollection(snap.val());
        syncMeta.hasLoadedRemote = true;
        if (typeof saveCoachLocalCache === "function") saveCoachLocalCache();
        updateCloudStatusPill();
        if (typeof renderAttendance === "function") renderAttendance();
      }, onCoachDataPermissionError);
    }
  } catch (err) {
    console.warn("Firebase offline mode:", err.message);
    updateCloudStatusPill();
  }
}

function pushStateToFirebase() {
  const session = getActiveSession();
  if (!session) return;

  if (session.roleType === "pelatih") {
    pushAttendanceOnlyToFirebase();
    return;
  }

  if (typeof isMaintainerShadowActive === "function" && isMaintainerShadowActive()) {
    if (typeof pushShadowStateToFirebase === "function") pushShadowStateToFirebase();
    return;
  }

  if (typeof isOtherAdminDuringMaintenance === "function" && isOtherAdminDuringMaintenance()) {
    if (typeof submitAdminMaintenanceRequest === "function") submitAdminMaintenanceRequest(appState);
    return;
  }

  if (!firebaseDb || !isFirebaseConnected) {
    localStorage.setItem(PENDING_SYNC_KEY, "1");
    updateCloudStatusPill();
    return;
  }

  updateCloudStatusPill("saving");
  const clientId = getOrCreateClientId();
  const nextSeq = Math.max(syncMeta.writeSeq, syncMeta.lastLocalWriteSeq) + 1;
  syncMeta.writeSeq = nextSeq;
  syncMeta.lastLocalWriteSeq = nextSeq;

  const defaultLogoVal = typeof getClubLogoSrc === "function" ? getClubLogoSrc() : "";
  const currentLogo = (appState.settings && appState.settings.logo) ? appState.settings.logo : "";
  const storedLogo = (currentLogo && currentLogo !== defaultLogoVal && currentLogo !== ("assets/" + "logo.png"))
    ? currentLogo
    : "";

  const settingsPayload = Object.assign({}, appState.settings, {
    logo: storedLogo,
    weeklyCoachSchedule: typeof normalizeWeeklyCoachSchedule === "function"
      ? normalizeWeeklyCoachSchedule(appState.settings && appState.settings.weeklyCoachSchedule)
      : []
  });
  const studentsList = Array.isArray(appState.students) ? appState.students : [];

  const payload = {
    settings: settingsPayload,
    clubPublic: {
      clubName: settingsPayload.clubName || "Aqua Spartan Swimming Club",
      weeklyCoachSchedule: settingsPayload.weeklyCoachSchedule,
      updatedAt: Date.now()
    },
    packages: Array.isArray(appState.packages) ? appState.packages : [],
    students: studentsList,
    coachRoster: buildSanitizedCoachRoster(studentsList),
    payments: Array.isArray(appState.payments) ? appState.payments : [],
    attendance: serializeAttendanceForFirebase(appState.attendance),
    updatedAt: Date.now(),
    updatedBy: clientId,
    writeSeq: nextSeq
  };

  firebaseDb.ref(FIREBASE_ROOT_PATH).update(payload)
    .then(() => {
      localStorage.removeItem(PENDING_SYNC_KEY);
      if (typeof setProductionBaselineSnapshot === "function") setProductionBaselineSnapshot(appState);
      updateCloudStatusPill();
    })
    .catch((err) => {
      console.error("Firebase update error:", err);
      localStorage.setItem(PENDING_SYNC_KEY, "1");
      updateCloudStatusPill();
    });
}

async function pushProductionStateSnapshot(snapshot) {
  const session = getActiveSession();
  if (!session || session.roleType !== "admin") {
    throw new Error("Hanya Admin yang dapat mempublikasikan data produksi.");
  }
  const db = await ensureFirebaseReady();
  const snap = snapshot || {};
  const clientId = getOrCreateClientId();
  const nextSeq = Math.max(syncMeta.writeSeq, syncMeta.lastLocalWriteSeq) + 1;
  syncMeta.writeSeq = nextSeq;
  syncMeta.lastLocalWriteSeq = nextSeq;

  const defaultLogoVal = typeof getClubLogoSrc === "function" ? getClubLogoSrc() : "";
  const currentLogo = (snap.settings && snap.settings.logo) ? snap.settings.logo : "";
  const storedLogo = (currentLogo && currentLogo !== defaultLogoVal && currentLogo !== ("assets/" + "logo.png"))
    ? currentLogo
    : "";

  const settingsPayload = Object.assign({}, snap.settings || {}, {
    logo: storedLogo,
    weeklyCoachSchedule: typeof normalizeWeeklyCoachSchedule === "function"
      ? normalizeWeeklyCoachSchedule(snap.settings && snap.settings.weeklyCoachSchedule)
      : []
  });
  const studentsList = Array.isArray(snap.students) ? snap.students : [];
  const packagesList = Array.isArray(snap.packages) ? snap.packages : [];
  const paymentsList = Array.isArray(snap.payments) ? snap.payments : [];
  const attendanceList = Array.isArray(snap.attendance) ? snap.attendance : [];

  const payload = {
    settings: settingsPayload,
    clubPublic: {
      clubName: settingsPayload.clubName || "Aqua Spartan Swimming Club",
      weeklyCoachSchedule: settingsPayload.weeklyCoachSchedule,
      updatedAt: Date.now()
    },
    packages: packagesList,
    students: studentsList,
    coachRoster: buildSanitizedCoachRoster(studentsList),
    payments: paymentsList,
    attendance: serializeAttendanceForFirebase(attendanceList),
    updatedAt: Date.now(),
    updatedBy: clientId,
    writeSeq: nextSeq
  };

  await db.ref(FIREBASE_ROOT_PATH).update(JSON.parse(JSON.stringify(payload)));
  applyAdminSettingsFromRemote(settingsPayload);
  appState.packages = packagesList;
  appState.students = studentsList;
  appState.payments = paymentsList;
  appState.attendance = attendanceList;
  if (typeof saveLocalOnlyState === "function") saveLocalOnlyState();
  if (typeof setProductionBaselineSnapshot === "function") setProductionBaselineSnapshot(appState);
  scheduleAdminUiRefresh();
}

async function reloadAdminProductionFromServer() {
  if (!isAdminRole() || !firebaseDb) return;
  try {
    const [setSnap, pkgSnap, stuSnap, paySnap, attSnap] = await Promise.all([
      firebaseDb.ref(`${FIREBASE_ROOT_PATH}/settings`).once("value"),
      firebaseDb.ref(`${FIREBASE_ROOT_PATH}/packages`).once("value"),
      firebaseDb.ref(`${FIREBASE_ROOT_PATH}/students`).once("value"),
      firebaseDb.ref(`${FIREBASE_ROOT_PATH}/payments`).once("value"),
      firebaseDb.ref(ATTENDANCE_PATH).once("value")
    ]);
    applyAdminSettingsFromRemote(setSnap.val() || {});
    const defaultPackages = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.packages) ? DEFAULT_STATE.packages : [];
    const pkgs = normalizeArray(pkgSnap.val(), defaultPackages);
    appState.packages = pkgs.length > 0 ? pkgs : JSON.parse(JSON.stringify(defaultPackages));
    appState.students = normalizeArray(stuSnap.val(), []);
    if (typeof normalizeStudentList === "function") normalizeStudentList(appState.students);
    if (typeof sortStudentsByIdAsc === "function") sortStudentsByIdAsc(appState.students);
    appState.payments = normalizeArray(paySnap.val(), []);
    appState.attendance = normalizeAttendanceCollection(attSnap.val());
    if (typeof saveLocalOnlyState === "function") saveLocalOnlyState();
    if (typeof setProductionBaselineSnapshot === "function") setProductionBaselineSnapshot(appState);
    scheduleAdminUiRefresh();
  } catch (err) {
    console.warn("Reload production state error:", err.message);
  }
}

function pushAttendanceOnlyToFirebase(targetSession = null) {
  const session = getActiveSession();
  if (!session) return;

  if (!firebaseDb || !isFirebaseConnected) {
    localStorage.setItem(PENDING_ATTENDANCE_SYNC_KEY, "1");
    updateCloudStatusPill();
    return;
  }

  updateCloudStatusPill("saving");
  const sessionsToSync = targetSession
    ? [targetSession]
    : (Array.isArray(appState.attendance) ? appState.attendance : []);

  const writes = sessionsToSync.map(item => {
    if (!item || !item.date || !item.session) return Promise.resolve();
    const sessionKey = item._fbKey || makeAttendanceSessionKey(item.date, item.session);
    const cleanPayload = {
      date: String(item.date),
      session: String(item.session),
      coach: String(item.coach || session.displayName || "Pelatih"),
      coachUid: session.uid,
      updatedAt: Date.now(),
      records: (item.records && typeof item.records === "object") ? item.records : {}
    };
    item._fbKey = sessionKey;
    return firebaseDb.ref(`${ATTENDANCE_PATH}/${sessionKey}`).set(cleanPayload);
  });

  Promise.all(writes)
    .then(() => firebaseDb.ref(ATTENDANCE_META_PATH).set({
      updatedAt: Date.now(),
      updatedBy: session.uid
    }))
    .then(() => {
      localStorage.removeItem(PENDING_ATTENDANCE_SYNC_KEY);
      updateCloudStatusPill();
      if (typeof touchCoachAttendanceHeartbeat === "function") {
        touchCoachAttendanceHeartbeat();
      }
    })
    .catch((err) => {
      console.error("Firebase attendance update error:", err);
      if (err && /permission_denied/i.test(err.message || "") && session.roleType === "pelatih") {
        handleCoachPermissionFailure(err, session.uid);
        return;
      }
      localStorage.setItem(PENDING_ATTENDANCE_SYNC_KEY, "1");
      updateCloudStatusPill();
    });
}

function formatTimeAgoShort(ts) {
  if (!ts) return "-";
  try {
    return new Date(ts).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch (e) {
    return "-";
  }
}

function renderDeviceLocksPanel() {
  const container = document.getElementById("settings-device-locks-list");
  const countEl = document.getElementById("settings-device-count");
  if (!container) return;

  const esc = typeof escapeHtml === "function"
    ? escapeHtml
    : (v) => String(v || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));

  const devId = getOrCreateDeviceId();
  const deviceEntries = Object.entries(latestDeviceLocks || {})
    .filter(([, item]) => item && item.deviceId)
    .map(([key, item]) => Object.assign({ _key: key }, item));

  if (countEl) {
    countEl.textContent = `${deviceEntries.length} Perangkat Terhubung`;
  }

  const adminList = Object.entries(latestAdminProfiles || {})
    .filter(([, a]) => a && typeof a === "object")
    .map(([uid, a]) => ({
      uid,
      displayName: a.displayName || a.email || uid,
      email: a.email || "",
      role: a.role || "Admin",
      active: a.active === true
    }));

  if (adminList.length === 0) {
    container.innerHTML = `<div style="font-size:0.8rem;color:var(--slate-500);">Belum ada profil Admin terdaftar di aquaSpartanSecurity/admins.</div>`;
    return;
  }

  container.innerHTML = adminList.map(acc => {
    const accDevices = deviceEntries
      .filter(d => (d.uid || d.accountId) === acc.uid)
      .sort((a, b) => (Number(b.lastSeenAt) || 0) - (Number(a.lastSeenAt) || 0));

    const devicesHtml = accDevices.length > 0
      ? accDevices.map(d => {
          const isThisDevice = d.deviceId === devId;
          const badge = isThisDevice
            ? `<span class="badge badge-paid">✓ Perangkat Ini</span>`
            : `<span class="badge badge-package">🌐 Perangkat Aktif</span>`;
          const locText = String(d.locationText || d.placeName || "").trim();
          const locIcon = d.locationSource === "ip" ? "🌐" : "📍";
          const safeMap = typeof sanitizeSafeMapUrl === "function" ? sanitizeSafeMapUrl(d.mapUrl) : "";
          const mapLink = safeMap
            ? ` <a href="${esc(safeMap)}" target="_blank" rel="noopener noreferrer" style="color:var(--ocean-700);font-weight:700;text-decoration:underline;">Peta</a>`
            : "";
          const locLine = locText
            ? `<div style="font-size:0.72rem;color:var(--slate-500);margin-top:2px;">${locIcon} ${esc(locText)}${mapLink}</div>`
            : "";
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;padding-top:6px;border-top:1px dashed var(--slate-200);flex-wrap:wrap;">
              <div style="font-size:0.76rem;color:var(--slate-600);">
                ${badge} <strong>${esc(d.deviceLabel || "Perangkat")}</strong> • Aktif: ${esc(formatTimeAgoShort(d.lastSeenAt || d.loginAt))}
                ${locLine}
              </div>
              <button type="button" class="btn btn-sm btn-outline" data-device-key="${esc(d._key)}" onclick="releaseDeviceSlot(this.getAttribute('data-device-key'))">
                Hapus Catatan
              </button>
            </div>
          `;
        }).join("")
      : `<div style="font-size:0.76rem;color:var(--slate-500);margin-top:4px;">Belum ada perangkat tercatat</div>`;

    return `
      <div class="device-slot-row" style="display:block;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="color:var(--navy-950);">${esc(acc.displayName)}</strong>
            <span class="badge badge-package" style="font-size:0.7rem;">${esc(acc.role)}</span>
            ${acc.active ? '' : '<span class="badge badge-unpaid" style="font-size:0.7rem;">Nonaktif</span>'}
          </div>
          <span style="font-size:0.74rem;color:var(--emerald-600);font-weight:700;">${accDevices.length} Perangkat</span>
        </div>
        ${devicesHtml}
      </div>
    `;
  }).join("");
}

async function releaseDeviceSlot(entryKey) {
  if (!requireAdminRole() || !entryKey) return;
  if (!confirm("Hapus catatan perangkat ini dari daftar riwayat Pengaturan?")) {
    return;
  }

  try {
    const db = await withTimeout(ensureFirebaseReady(), 7000, "Koneksi Firebase sedang offline.");
    await withTimeout(
      db.ref(`${ADMIN_DEVICES_PATH}/${entryKey}`).remove(),
      7000,
      "Gagal menghapus catatan perangkat di Firebase."
    );
    if (typeof showToast === "function") showToast("Catatan perangkat berhasil dihapus.", "info");
  } catch (err) {
    if (typeof showToast === "function") showToast(err.message || "Gagal menghapus catatan perangkat.", "error");
  }
}

// =========================================================================
// ADMIN: KELOLA AKUN PELATIH (CREATE / LINK UID / ACTIVATE / REVOKE / DELETE)
// =========================================================================
function isValidFirebaseKeySegment(key) {
  return typeof key === "string" && key.trim().length > 0 && !/[.#$\[\]/]/.test(key);
}

function hasCoachAccountsLoaded() {
  return Boolean(hasLoadedCoachAccounts);
}

async function handleCoachPermissionFailure(err, expectedUid) {
  const currentSession = getActiveSession();
  if (!currentSession || currentSession.roleType !== "pelatih") return;
  if (expectedUid && currentSession.uid !== expectedUid) return;
  if (!err || !/permission_denied/i.test(err.message || "")) return;
  // During scheduled maintenance, coaches remain on the maintenance lock screen
  if (typeof isMaintenanceEnabled === "function" && isMaintenanceEnabled()) return;

  try {
    const user = firebaseAuth && firebaseAuth.currentUser;
    const roleInfo = user ? await resolveUserRoleFromServer(user) : null;
    if (!roleInfo || roleInfo.roleType !== "pelatih") {
      forceLogout("Akun Pelatih Anda telah dihapus atau aksesnya dicabut oleh Admin.");
    }
  } catch (e) {
    forceLogout("Sesi Pelatih Anda telah berakhir atau aksesnya dicabut oleh Admin.");
  }
}

function renderCoachAccountsPanel() {
  const container = document.getElementById("coach-accounts-list");
  if (!container) return;

  const esc = typeof escapeHtml === "function"
    ? escapeHtml
    : (v) => String(v || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));

  const entries = Object.entries(latestCoachAccounts || {})
    .filter(([, c]) => c && typeof c === "object")
    .map(([uid, c]) => Object.assign({ uid }, c))
    .sort((a, b) => (a.displayName || "").localeCompare(b.displayName || ""));

  if (entries.length === 0) {
    container.innerHTML = `<div style="font-size:0.8rem;color:var(--slate-500);padding:8px 0;">Belum ada akun Pelatih terdaftar. Tambahkan akun Pelatih di form di atas agar Pelatih bisa login dengan Email &amp; Password.</div>`;
    return;
  }

  container.innerHTML = entries.map(c => {
    const isActive = c.active === true;
    const isDeleting = deletingCoachUids.has(c.uid);
    const statusBadge = isActive
      ? `<span class="badge badge-paid">✓ Aktif</span>`
      : `<span class="badge badge-unpaid">✕ Dicabut</span>`;
    return `
      <div class="device-slot-row" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="color:var(--navy-950);">${esc(c.displayName || "Pelatih")}</strong>
            ${statusBadge}
          </div>
          <div style="font-size:0.75rem;color:var(--slate-600);margin-top:2px;">
            ✉️ ${esc(c.email || "-")} • 📱 ${esc(c.phone || "-")}
          </div>
          <div style="font-size:0.7rem;color:var(--slate-400);font-family:monospace;">UID: ${esc(c.uid)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm ${isActive ? 'btn-outline' : 'btn-success'}"
            data-coach-uid="${esc(c.uid)}" data-next-active="${isActive ? '0' : '1'}"
            ${isDeleting ? "disabled" : ""}
            onclick="toggleCoachAccountActive(this.getAttribute('data-coach-uid'), this.getAttribute('data-next-active') === '1')">
            ${isActive ? '🔒 Nonaktifkan' : '🔓 Aktifkan Kembali'}
          </button>
          <button type="button" class="btn btn-sm btn-danger"
            data-coach-uid="${esc(c.uid)}"
            ${isDeleting ? "disabled" : ""}
            onclick="deleteCoachAccount(this.getAttribute('data-coach-uid'))"
            title="Hapus akun Pelatih permanen &amp; cabut akses otomatis">
            ${isDeleting ? '⏳ Menghapus...' : '🗑️ Hapus Akun'}
          </button>
        </div>
      </div>
    `;
  }).join("");
}

async function handleCreateCoachAccountSubmit(event) {
  if (event) event.preventDefault();
  if (!requireAdminRole()) return false;

  const name = (document.getElementById("new-coach-name")?.value || "").trim();
  const phone = (document.getElementById("new-coach-phone")?.value || "").trim();
  const rawEmail = (document.getElementById("new-coach-email")?.value || "").trim();
  const password = document.getElementById("new-coach-password")?.value || "";

  if (!name || !rawEmail || password.length < 8) {
    if (typeof showToast === "function") {
      showToast("Isi Nama, Email valid, dan Password minimal 8 karakter!", "error");
    }
    return false;
  }

  let email = rawEmail;
  if (typeof validateFilteredEmail === "function") {
    const emailCheck = validateFilteredEmail(rawEmail, { blockDisposable: true, allowTestTlds: false });
    if (!emailCheck.valid) {
      if (typeof showToast === "function") showToast(emailCheck.reason, "error");
      return false;
    }
    email = emailCheck.normalized;
  }

  let secondaryApp = null;
  try {
    await ensureFirebaseReady();
    const appName = `CoachProvision_${Date.now()}`;
    secondaryApp = window.firebase.initializeApp(FIREBASE_CONFIG, appName);
    const secAuth = secondaryApp.auth();
    const cred = await withTimeout(
      secAuth.createUserWithEmailAndPassword(email, password),
      10000,
      "Timeout membuat akun Firebase Auth."
    );
    const newUid = cred && cred.user && cred.user.uid;
    await secAuth.signOut();

    if (!newUid) {
      throw new Error("UID Pelatih gagal diperoleh dari Firebase Auth.");
    }

    const session = getActiveSession();
    await firebaseDb.ref(`${SECURITY_COACHES_PATH}/${newUid}`).set({
      uid: newUid,
      email,
      displayName: name,
      phone,
      role: "Pelatih",
      active: true,
      createdAt: Date.now(),
      createdByUid: session ? session.uid : ""
    });

    if (document.getElementById("new-coach-form")) {
      document.getElementById("new-coach-form").reset();
    }
    if (typeof showToast === "function") {
      showToast(`Akun Pelatih "${name}" berhasil dibuat & diaktifkan!`, "success");
    }
    return true;
  } catch (err) {
    const code = err && err.code;
    const msg = code === "auth/operation-not-allowed"
      ? "Pembuatan akun dari web dimatikan di Firebase Console. Buat user di Firebase Console > Authentication, lalu hubungkan UID-nya di form UID."
      : mapFirebaseAuthErrorMessage(err);
    if (typeof showToast === "function") showToast(msg, "error");
    return false;
  } finally {
    if (secondaryApp) {
      try { await secondaryApp.delete(); } catch (e) {}
    }
  }
}

async function handleLinkCoachUidSubmit(event) {
  if (event) event.preventDefault();
  if (!requireAdminRole()) return false;

  const uid = (document.getElementById("link-coach-uid")?.value || "").trim();
  const name = (document.getElementById("link-coach-name")?.value || "").trim();
  const phone = (document.getElementById("link-coach-phone")?.value || "").trim();
  const rawEmail = (document.getElementById("link-coach-email")?.value || "").trim();

  if (!isValidFirebaseKeySegment(uid) || !name) {
    if (typeof showToast === "function") showToast("UID Firebase yang valid dan Nama Pelatih wajib diisi!", "error");
    return false;
  }

  let email = rawEmail;
  if (rawEmail && typeof validateFilteredEmail === "function") {
    const emailCheck = validateFilteredEmail(rawEmail, { blockDisposable: true, allowTestTlds: false });
    if (!emailCheck.valid) {
      if (typeof showToast === "function") showToast(emailCheck.reason, "error");
      return false;
    }
    email = emailCheck.normalized;
  }

  try {
    await ensureFirebaseReady();
    const session = getActiveSession();
    await firebaseDb.ref(SECURITY_COACHES_PATH).child(uid).set({
      uid,
      email,
      displayName: name,
      phone,
      role: "Pelatih",
      active: true,
      createdAt: Date.now(),
      createdByUid: session ? session.uid : ""
    });
    if (document.getElementById("link-coach-uid-form")) {
      document.getElementById("link-coach-uid-form").reset();
    }
    if (typeof showToast === "function") showToast(`UID Pelatih "${name}" berhasil didaftarkan!`, "success");
    return true;
  } catch (err) {
    if (typeof showToast === "function") showToast(err.message || "Gagal mendaftarkan UID Pelatih.", "error");
    return false;
  }
}

async function toggleCoachAccountActive(uid, nextActive) {
  if (!requireAdminRole() || !isValidFirebaseKeySegment(uid)) return false;
  const target = latestCoachAccounts && latestCoachAccounts[uid];
  if (!target) {
    if (typeof showToast === "function") showToast("Akun Pelatih tidak ditemukan.", "error");
    return false;
  }
  const label = target.displayName || uid;
  const actionLabel = nextActive ? "mengaktifkan kembali" : "menonaktifkan & mencabut akses";
  if (!confirm(`Apakah Anda yakin ingin ${actionLabel} akun Pelatih "${label}"?`)) {
    return false;
  }

  try {
    await withTimeout(ensureFirebaseReady(), 7000, "Koneksi Firebase sedang offline.");
    if (!isFirebaseConnected) {
      throw new Error("Koneksi ke server Firebase sedang offline. Hubungkan internet agar perubahan akses tersinkron.");
    }
    await withTimeout(
      firebaseDb.ref(SECURITY_COACHES_PATH).child(uid).child("active").set(Boolean(nextActive)),
      7000,
      "Timeout memperbarui status akun Pelatih di server Firebase."
    );
    if (typeof showToast === "function") {
      showToast(
        nextActive ? `Akun "${label}" diaktifkan.` : `Akses akun "${label}" langsung dicabut dari server.`,
        "info"
      );
    }
    return true;
  } catch (err) {
    if (typeof showToast === "function") showToast(err.message || "Gagal memperbarui status Pelatih.", "error");
    return false;
  }
}

async function deleteCoachAccount(uid) {
  if (!requireAdminRole() || !isValidFirebaseKeySegment(uid)) return false;
  if (deletingCoachUids.has(uid)) return false;

  const target = latestCoachAccounts && latestCoachAccounts[uid];
  if (!target) {
    if (typeof showToast === "function") showToast("Akun Pelatih tidak ditemukan atau sudah dihapus.", "info");
    return false;
  }

  const label = target.displayName || uid;
  const emailInfo = target.email ? ` (${target.email})` : "";
  const confirmMsg =
    `Hapus permanen akun Pelatih "${label}"${emailInfo}?\n\n` +
    `• Akses login & database pelatih ini akan OTOMATIS DICABUT seketika (termasuk jika sedang login di HP/browser lain).\n` +
    `• Akun akan dihapus dari Daftar Akun Pelatih.\n` +
    `• Riwayat absensi murid & log monitor lama tetap aman tersimpan.`;

  if (!confirm(confirmMsg)) {
    return false;
  }

  deletingCoachUids.add(uid);
  renderCoachAccountsPanel();

  try {
    await withTimeout(ensureFirebaseReady(), 7000, "Koneksi Firebase sedang offline.");
    if (!isFirebaseConnected) {
      throw new Error("Koneksi ke server Firebase sedang offline. Hubungkan internet terlebih dahulu agar akun dapat dihapus dan aksesnya otomatis dicabut.");
    }
    await withTimeout(
      firebaseDb.ref(SECURITY_COACHES_PATH).child(uid).remove(),
      7000,
      "Timeout menghapus akun Pelatih di server Firebase."
    );

    if (latestCoachAccounts && Object.prototype.hasOwnProperty.call(latestCoachAccounts, uid)) {
      delete latestCoachAccounts[uid];
    }
    if (typeof renderCoachMonitorPanel === "function") {
      renderCoachMonitorPanel();
    }
    if (typeof showToast === "function") {
      showToast(`Akun Pelatih "${label}" berhasil dihapus dan seluruh aksesnya otomatis dicabut.`, "success");
    }
    return true;
  } catch (err) {
    if (typeof showToast === "function") {
      showToast(err.message || "Gagal menghapus akun Pelatih.", "error");
    }
    return false;
  } finally {
    deletingCoachUids.delete(uid);
    renderCoachAccountsPanel();
  }
}

function bootstrapAuthAndApp() {
  const deviceLabelEl = document.getElementById("login-device-badge");
  if (deviceLabelEl) {
    deviceLabelEl.textContent = `Perangkat Anda: ${getDeviceLabel()}`;
  }

  const params = new URLSearchParams(window.location.search || "");
  const requestedMode = (params.get("mode") || params.get("role") || "").toLowerCase();
  selectLoginRole(requestedMode === "pelatih" ? "pelatih" : "admin");

  document.body.classList.add("auth-locked");
  document.body.classList.remove("role-admin", "role-pelatih");
  if (typeof detectLocationOnLoginScreen === "function") {
    detectLocationOnLoginScreen(false);
  }

  ensureFirebaseReady()
    .then(() => {
      if (typeof attachMaintenancePublicListener === "function" && firebaseDb) {
        attachMaintenancePublicListener(firebaseDb);
      }
      if (isAuthObserverAttached || !firebaseAuth) return;
      isAuthObserverAttached = true;

      firebaseAuth.onAuthStateChanged(async (user) => {
        if (isManualLoginInProgress) return;
        if (!user) {
          if (activeVerifiedSession) {
            forceLogout("");
          }
          return;
        }

        try {
          const roleInfo = await resolveUserRoleFromServer(user);
          if (!roleInfo) {
            await forceLogout("Akses akun ditolak, telah dihapus, atau dinonaktifkan oleh Admin.");
            return;
          }
          if (roleInfo.roleType === "pelatih" && typeof isMaintenanceEnabled === "function" && isMaintenanceEnabled()) {
            const mMsg = typeof buildMaintenancePublicMessage === "function"
              ? buildMaintenancePublicMessage()
              : "Server sedang maintenance.";
            await forceLogout(`🚧 ${mMsg}`);
            return;
          }
          if (activeVerifiedSession && activeVerifiedSession.uid === user.uid && activeVerifiedSession.roleType === roleInfo.roleType) {
            return;
          }
          const session = buildVerifiedSession(roleInfo);
          activeVerifiedSession = session;
          unlockAppShell(session);
        } catch (err) {
          await forceLogout(err.message || "Gagal memverifikasi sesi akun.");
        }
      });
    })
    .catch((err) => {
      showLoginError(mapFirebaseAuthErrorMessage(err));
    });
}
