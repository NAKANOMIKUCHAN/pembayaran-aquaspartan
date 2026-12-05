/**
 * Aqua Spartan Swimming Club - Firebase Realtime Sync, Role Login (Admin Multi-Device / Pelatih)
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
const ADMIN_DB_PATH = `${FIREBASE_ROOT_PATH}/adminDatabase`;
const ADMIN_DEVICES_PATH = `${ADMIN_DB_PATH}/adminDevices`;
const COACH_LOGINS_PATH = `${ADMIN_DB_PATH}/coachLogins`;
const COACH_CONTACTS_PATH = `${ADMIN_DB_PATH}/coachContacts`;
const COACH_NOTIFICATIONS_PATH = `${ADMIN_DB_PATH}/coachNotifications`;
const WA_GATEWAY_PATH = `${ADMIN_DB_PATH}/waGatewayConfig`;
const DEVICE_ID_KEY = "AQUA_SPARTAN_DEVICE_ID";
const CLIENT_ID_KEY = "AQUA_SPARTAN_CLIENT_ID";
const SESSION_KEY = "AQUA_SPARTAN_SESSION_v2";
const PENDING_SYNC_KEY = "AQUA_SPARTAN_PENDING_SYNC";
const PENDING_ATTENDANCE_SYNC_KEY = "AQUA_SPARTAN_PENDING_ATT_SYNC";
const PENDING_COACH_LOGIN_KEY = "AQUA_SPARTAN_PENDING_COACH_LOGIN_v1";
const COACH_PROFILE_KEY = "AQUA_SPARTAN_COACH_PROFILE_v1";

const AUTHORIZED_ACCOUNTS = [
  {
    id: "ghoits",
    username: "ghoits",
    aliases: ["ghoits"],
    displayName: "Ghoits",
    role: "Admin 1",
    hash: "39a0fdc560f60d272ea95ae869a5a70e04a919ddf43ec89e3b2f782d86f2fb43"
  },
  {
    id: "kak_sambas",
    username: "kak sambas",
    aliases: ["kak sambas", "kaksambas", "kak_sambas"],
    displayName: "Kak Sambas",
    role: "Admin 2",
    hash: "d73e5ed6a53f2550a2c9b33214ccc9dc81796349b8cbe8a459ee605ec854f6a6"
  },
  {
    id: "teh_sari",
    username: "teh sari",
    aliases: ["teh sari", "tehsari", "teh_sari"],
    displayName: "Teh Sari",
    role: "Admin 3",
    hash: "98ef12a3bd0c3dadc3f4ba9148d15e6642e33f9031251f1cb93f9790f160888f"
  },
  {
    id: "teh_linda",
    username: "teh linda",
    aliases: ["teh linda", "tehlinda", "teh_linda"],
    displayName: "Teh Linda",
    role: "Admin 4",
    hash: "810c677ae1277843a57922580e5fda709304aaf3bb35d7c4599de090c1a933e6"
  }
];

let firebaseSdkPromise = null;
let firebaseDb = null;
let isFirebaseConnected = false;
let isSyncAttached = false;
let isDeviceWatchAttached = false;
let latestDeviceLocks = {};
let selectedLoginRole = "admin";
let syncMeta = {
  writeSeq: 0,
  lastLocalWriteSeq: 0,
  hasLoadedRemote: false
};

// Pure-JS SHA-256 (works reliably on file://, http://, and https://)
function sha256Hex(str) {
  const utf8 = unescape(encodeURIComponent(str));
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  const msg = utf8 + "\x80";
  const l = msg.length / 4 + 2;
  const N = Math.ceil(l / 16);
  const M = new Array(N);
  for (let i = 0; i < N; i++) {
    M[i] = new Array(16);
    for (let j = 0; j < 16; j++) {
      M[i][j] =
        ((msg.charCodeAt(i * 64 + j * 4) || 0) << 24) |
        ((msg.charCodeAt(i * 64 + j * 4 + 1) || 0) << 16) |
        ((msg.charCodeAt(i * 64 + j * 4 + 2) || 0) << 8) |
        (msg.charCodeAt(i * 64 + j * 4 + 3) || 0);
    }
  }
  const bitLenHi = Math.floor((utf8.length * 8) / Math.pow(2, 32));
  const bitLenLo = (utf8.length * 8) >>> 0;
  M[N - 1][14] = bitLenHi;
  M[N - 1][15] = bitLenLo;

  const rotr = (n, x) => (x >>> n) | (x << (32 - n));
  const W = new Array(64);

  for (let i = 0; i < N; i++) {
    for (let t = 0; t < 16; t++) W[t] = M[i][t];
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, W[t - 15]) ^ rotr(18, W[t - 15]) ^ (W[t - 15] >>> 3);
      const s1 = rotr(17, W[t - 2]) ^ rotr(19, W[t - 2]) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return H.map(v => ("00000000" + v.toString(16)).slice(-8)).join("");
}

function getOrCreateDeviceId() {
  let devId = localStorage.getItem(DEVICE_ID_KEY);
  if (!devId) {
    const rand = Math.random().toString(36).slice(2, 10);
    devId = `dev_${rand}_${Date.now()}`;
    localStorage.setItem(DEVICE_ID_KEY, devId);
  }
  return devId;
}

function getOrCreateClientId() {
  let cid = localStorage.getItem(CLIENT_ID_KEY);
  if (!cid) {
    const rand = Math.random().toString(36).slice(2, 10);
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

function normalizeUsername(val) {
  return String(val || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function findAccount(username) {
  const norm = normalizeUsername(username);
  return AUTHORIZED_ACCOUNTS.find(acc => acc.aliases.includes(norm)) || null;
}

function verifyPassword(acc, password) {
  if (!acc || typeof password !== "string") return false;
  const computed = sha256Hex(`aqua-spartan-auth-v1:${acc.id}:${password}`);
  return computed === acc.hash;
}

function getActiveSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.roleType) return null;

    if (parsed.roleType === "pelatih") {
      return parsed;
    }

    if (parsed.roleType === "admin") {
      const devId = getOrCreateDeviceId();
      if (parsed.deviceId !== devId) return null;
      const acc = AUTHORIZED_ACCOUNTS.find(a => a.id === parsed.accountId);
      if (!acc) return null;
      return parsed;
    }

    return null;
  } catch (e) {
    return null;
  }
}

function getCurrentUserRole() {
  const s = getActiveSession();
  return s ? s.roleType : null;
}

function isAdminRole() {
  return getCurrentUserRole() === "admin";
}

function getActiveCoachName() {
  const s = getActiveSession();
  if (!s) return "";
  return s.displayName || s.username || "";
}

function saveAdminSession(acc) {
  const session = {
    roleType: "admin",
    accountId: acc.id,
    username: acc.username,
    displayName: acc.displayName,
    role: acc.role,
    deviceId: getOrCreateDeviceId(),
    deviceLabel: getDeviceLabel(),
    loginAt: Date.now()
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

function saveCoachSession(coachName, logId = "", loginDate = "", coachPhone = "") {
  const cleanName = String(coachName || "").trim() || "Pelatih Kolam";
  const now = Date.now();
  const fallbackDate = typeof getLocalDateStr === "function" ? getLocalDateStr(now) : new Date(now).toISOString().slice(0, 10);
  const devId = getOrCreateDeviceId();
  const session = {
    roleType: "pelatih",
    accountId: "pelatih",
    username: "pelatih",
    displayName: cleanName,
    coachPhone: String(coachPhone || "").trim(),
    role: "Pelatih",
    deviceId: devId,
    deviceLabel: getDeviceLabel(),
    coachLogId: logId || `cl_${now}_${devId.slice(0, 10)}`,
    coachLoginDate: loginDate || fallbackDate,
    loginAt: now
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

function clearLocalSession() {
  localStorage.removeItem(SESSION_KEY);
}

function loadScriptOnce(url, timeoutMs = 7000) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    let finished = false;
    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        reject(new Error("Waktu muat Firebase SDK habis (offline)."));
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
  if (firebaseDb) return firebaseDb;

  if (!firebaseSdkPromise) {
    firebaseSdkPromise = (async () => {
      if (typeof window.firebase === "undefined") {
        await loadScriptOnce(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app-compat.js`);
      }
      if (!window.firebase || typeof window.firebase.database !== "function") {
        await loadScriptOnce(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-database-compat.js`);
      }
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(FIREBASE_CONFIG);
      }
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

function attachConnectionWatcher() {
  if (!firebaseDb) return;
  firebaseDb.ref(".info/connected").on("value", (snap) => {
    isFirebaseConnected = !!snap.val();
    updateCloudStatusPill();

    if (!isFirebaseConnected) return;
    const session = getActiveSession();
    if (!session) return;

    if (session.roleType === "admin" && localStorage.getItem(PENDING_SYNC_KEY) === "1") {
      pushStateToFirebase();
    } else if (session.roleType === "pelatih") {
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
    textEl.textContent = "Cloud Real-Time Aktif";
    if (dotEl) {
      dotEl.style.background = "#10b981";
      dotEl.style.boxShadow = "0 0 8px #10b981";
    }
  } else {
    textEl.textContent = "Mode Offline (Lokal)";
    if (dotEl) {
      dotEl.style.background = "#f59e0b";
      dotEl.style.boxShadow = "0 0 8px #f59e0b";
    }
  }
}

function withTimeout(promise, ms, errorMessage) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(errorMessage)), ms))
  ]);
}

function selectLoginRole(role) {
  selectedLoginRole = role === "pelatih" ? "pelatih" : "admin";
  showLoginError("");

  document.querySelectorAll(".login-role-tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.role === selectedLoginRole);
  });

  const adminPanel = document.getElementById("login-panel-admin");
  const pelatihPanel = document.getElementById("login-panel-pelatih");
  if (adminPanel) adminPanel.style.display = selectedLoginRole === "admin" ? "block" : "none";
  if (pelatihPanel) pelatihPanel.style.display = selectedLoginRole === "pelatih" ? "block" : "none";

  if (selectedLoginRole === "admin") {
    const uInput = document.getElementById("login-username");
    if (uInput) setTimeout(() => uInput.focus(), 60);
  } else {
    const cInput = document.getElementById("login-coach-name");
    if (cInput) setTimeout(() => cInput.focus(), 60);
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

function setLoginSubmitting(submitting) {
  const btn = document.getElementById("login-submit-btn");
  if (!btn) return;
  btn.disabled = submitting;
  btn.textContent = submitting ? "Memverifikasi Akun..." : "🔓 Masuk sebagai Admin";
}

function togglePasswordVisibility() {
  const input = document.getElementById("login-password");
  const btn = document.getElementById("login-toggle-pw");
  if (!input || !btn) return;
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  btn.textContent = show ? "🙈" : "👁️";
}

async function handleAdminLoginSubmit(event) {
  event.preventDefault();
  showLoginError("");

  const username = document.getElementById("login-username")?.value || "";
  const password = document.getElementById("login-password")?.value || "";

  const acc = findAccount(username);
  if (!acc || !verifyPassword(acc, password)) {
    showLoginError("Username atau password Admin salah. Gunakan salah satu dari 4 akun resmi.");
    return;
  }

  setLoginSubmitting(true);
  try {
    const devId = getOrCreateDeviceId();
    const now = Date.now();
    const cachedLoc = (typeof latestDetectedLocation !== "undefined" && latestDetectedLocation) ? latestDetectedLocation : null;
    try {
      const db = await withTimeout(ensureFirebaseReady(), 4500, "Timeout koneksi Firebase.");
      await withTimeout(
        db.ref(`${ADMIN_DEVICES_PATH}/${acc.id}__${devId}`).set({
          accountId: acc.id,
          username: acc.username,
          displayName: acc.displayName,
          role: acc.role,
          deviceId: devId,
          deviceLabel: getDeviceLabel(),
          locationText: (cachedLoc && cachedLoc.locationText) || "Mendeteksi lokasi...",
          locationSource: (cachedLoc && cachedLoc.source) || "",
          mapUrl: (cachedLoc && cachedLoc.mapUrl) || "",
          latitude: (cachedLoc && cachedLoc.latitude !== undefined) ? cachedLoc.latitude : null,
          longitude: (cachedLoc && cachedLoc.longitude !== undefined) ? cachedLoc.longitude : null,
          loginAt: now,
          lastSeenAt: now
        }),
        4500,
        "Timeout pencatatan perangkat Admin."
      );
    } catch (cloudErr) {
      console.warn("Multi-device Admin registration deferred:", cloudErr.message);
    }

    const session = saveAdminSession(acc);
    unlockAppShell(session);
    if (typeof syncAdminDeviceLocation === "function") {
      syncAdminDeviceLocation(acc.id, devId);
    }
    showToast(`Selamat datang, ${acc.displayName}! Mode Admin multi-perangkat aktif.`, "success");
  } catch (err) {
    showLoginError(err.message || "Gagal login Admin.");
  } finally {
    setLoginSubmitting(false);
  }
}

function handleCoachLoginSubmit(event) {
  if (event) event.preventDefault();
  showLoginError("");

  const coachInput = document.getElementById("login-coach-name");
  const phoneInput = document.getElementById("login-coach-phone");
  const coachName = coachInput ? coachInput.value.trim() : "";
  const coachPhone = phoneInput ? phoneInput.value.trim() : "";

  if (!coachName) {
    showLoginError("Harap masukkan Nama Pelatih / Coach terlebih dahulu agar tercatat di monitor Admin.");
    if (coachInput) coachInput.focus();
    return;
  }

  const phoneDigits = coachPhone.replace(/[^0-9]/g, "");
  if (phoneDigits.length < 8) {
    showLoginError("Harap masukkan Nomor WhatsApp Pelatih yang valid agar Admin bisa mengirim pengingat via WA.");
    if (phoneInput) phoneInput.focus();
    return;
  }

  try {
    localStorage.setItem(COACH_PROFILE_KEY, JSON.stringify({ coachName, coachPhone }));
  } catch (e) {}

  const logEntry = (typeof createCoachLoginRecord === "function") ? createCoachLoginRecord(coachName, coachPhone) : null;
  const session = saveCoachSession(
    coachName,
    logEntry ? logEntry.id : "",
    logEntry ? logEntry.loginDate : "",
    coachPhone
  );

  if (logEntry && typeof savePendingCoachLoginLog === "function") {
    savePendingCoachLoginLog(logEntry);
  }

  unlockAppShell(session, { showCoachCheckin: true, logEntry });

  if (logEntry && typeof startCoachLocationAndLogSync === "function") {
    startCoachLocationAndLogSync(logEntry);
  }

  showToast(`Selamat, ${session.displayName}! Anda berhasil absen masuk.`, "success");
}

function updateLoggedUserUI(session) {
  const nameEl = document.getElementById("logged-user-name");
  const iconEl = document.getElementById("logged-user-icon");
  const badgeEl = document.getElementById("header-role-badge");

  if (!session) return;
  const isAdmin = session.roleType === "admin";

  if (nameEl) {
    nameEl.textContent = session.displayName || session.username;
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
  const isAdmin = session && session.roleType === "admin";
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
    // Pelatih mode: load only attendance & minimal student info without exposing payments/admin data
    if (typeof initCoachLocalCache === "function") initCoachLocalCache();
    if (typeof applyClubSettingsUI === "function") applyClubSettingsUI();
    if (typeof renderAttendance === "function") renderAttendance();
    if (typeof switchTab === "function") switchTab("attendance");
    if (opts.showCoachCheckin && typeof showCoachCheckinConfirmationScreen === "function") {
      showCoachCheckinConfirmationScreen(session, opts.logEntry || null);
    } else {
      document.body.classList.remove("coach-checkin-pending");
    }
  }

  startFirebaseRealtimeSync();
}

function forceLogout(reason) {
  clearLocalSession();
  isSyncAttached = false;
  isDeviceWatchAttached = false;

  if (typeof detachCoachMonitorListeners === "function") {
    detachCoachMonitorListeners();
  }

  if (firebaseDb) {
    firebaseDb.ref(FIREBASE_ROOT_PATH).off();
    firebaseDb.ref(ADMIN_DEVICES_PATH).off();
    firebaseDb.ref(COACH_LOGINS_PATH).off();
    firebaseDb.ref(COACH_CONTACTS_PATH).off();
    firebaseDb.ref(COACH_NOTIFICATIONS_PATH).off();
    firebaseDb.ref(WA_GATEWAY_PATH).off();
  }

  // Clear sensitive state from memory when locking
  if (typeof resetMemoryStateForLock === "function") {
    resetMemoryStateForLock();
  }

  document.body.classList.remove("role-admin", "role-pelatih", "coach-checkin-pending");
  document.body.classList.add("auth-locked");
  const pwInput = document.getElementById("login-password");
  if (pwInput) pwInput.value = "";
  showLoginError(reason || "");
  if (typeof detectLocationOnLoginScreen === "function") {
    detectLocationOnLoginScreen(false);
  }
}

function handleLogoutClick() {
  const session = getActiveSession();
  const isAdmin = session && session.roleType === "admin";
  const msg = isAdmin
    ? "Keluar dari sesi Admin di perangkat ini?\nAnda tetap dapat masuk kembali dari perangkat mana saja."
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

function applyRemoteFirebaseData(remote) {
  if (!remote || typeof remote !== "object") return;
  const session = getActiveSession();
  if (!session) return;

  const clientId = getOrCreateClientId();
  const remoteSeq = Number(remote.writeSeq) || 0;
  syncMeta.writeSeq = Math.max(syncMeta.writeSeq, remoteSeq);

  // Skip redundant full re-render on exact self-echo
  if (
    syncMeta.hasLoadedRemote &&
    remote.updatedBy === clientId &&
    remoteSeq === syncMeta.lastLocalWriteSeq
  ) {
    updateCloudStatusPill();
    return;
  }

  const baseSettings = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.settings) ? DEFAULT_STATE.settings : {};
  const rawSettings = remote.settings || {};
  const resolveLogo = (val) => (typeof getClubLogoSrc === "function" ? getClubLogoSrc(val) : (val || "assets/logo.png"));

  if (session.roleType === "pelatih") {
    // Pelatih mode: ONLY store non-financial club header, active student attendance info, and attendance records
    appState.settings = {
      clubName: rawSettings.clubName || baseSettings.clubName || "Aqua Spartan Swimming Club",
      logo: resolveLogo(rawSettings.logo)
    };
    appState.packages = [];
    appState.payments = [];
    appState.students = normalizeArray(remote.students, []).map(s => ({
      id: s.id,
      name: typeof formatIndonesianProperName === "function" ? formatIndonesianProperName(s.name) : s.name,
      pkg: s.pkg,
      schedule: typeof formatIndonesianSchedule === "function" ? formatIndonesianSchedule(s.schedule) : s.schedule,
      status: s.status
    }));
    if (typeof sortStudentsByIdAsc === "function") {
      sortStudentsByIdAsc(appState.students);
    }
    appState.attendance = normalizeArray(remote.attendance, []).map(item => ({
      date: item.date || "",
      session: item.session || "Sore 16.00",
      coach: item.coach || "",
      records: (item.records && typeof item.records === "object") ? item.records : {}
    }));

    syncMeta.hasLoadedRemote = true;
    if (typeof saveCoachLocalCache === "function") saveCoachLocalCache();
    updateCloudStatusPill();
    if (typeof applyClubSettingsUI === "function") applyClubSettingsUI();
    if (typeof renderAttendance === "function") renderAttendance();
    return;
  }

  // Admin mode: full business state sync
  const mergedSettings = Object.assign({}, baseSettings, rawSettings);
  mergedSettings.logo = resolveLogo(rawSettings.logo);
  let shouldSyncRestoredPool = false;
  if (!rawSettings.poolRestoreVersion) {
    const offPool = typeof DEFAULT_OFFICIAL_POOL !== "undefined" ? DEFAULT_OFFICIAL_POOL : null;
    const drifted = offPool && (
      mergedSettings.poolAddress !== offPool.poolAddress ||
      Number(mergedSettings.poolLat) !== offPool.poolLat ||
      Number(mergedSettings.poolLng) !== offPool.poolLng
    );
    if (typeof restoreOfficialPoolDefaultsToObj === "function") {
      restoreOfficialPoolDefaultsToObj(mergedSettings);
      shouldSyncRestoredPool = Boolean(drifted);
    } else if (typeof applyPoolLocationDefaults === "function") {
      applyPoolLocationDefaults(mergedSettings);
    }
  } else if (typeof applyPoolLocationDefaults === "function") {
    applyPoolLocationDefaults(mergedSettings);
  }

  const defaultPackages = (typeof DEFAULT_STATE !== "undefined" && DEFAULT_STATE.packages) ? DEFAULT_STATE.packages : [];

  appState.settings = mergedSettings;
  appState.packages = normalizeArray(remote.packages, defaultPackages);
  if (appState.packages.length === 0 && defaultPackages.length > 0) {
    appState.packages = JSON.parse(JSON.stringify(defaultPackages));
  }
  appState.students = normalizeArray(remote.students, []);
  appState.payments = normalizeArray(remote.payments, []);
  appState.attendance = normalizeArray(remote.attendance, []).map(item => ({
    date: item.date || "",
    session: item.session || "Sore 16.00",
    coach: item.coach || "",
    records: (item.records && typeof item.records === "object") ? item.records : {}
  }));
  const shouldSyncNormalizedNames = typeof normalizeStudentList === "function"
    ? normalizeStudentList(appState.students)
    : false;
  const shouldSyncResequencedIds = typeof resequenceStudentsAndReferences === "function"
    ? resequenceStudentsAndReferences(appState)
    : false;

  syncMeta.hasLoadedRemote = true;
  try { localStorage.setItem("AQUA_SPARTAN_CLOUD_JOINED", "1"); } catch (e) {}
  if (typeof saveLocalOnlyState === "function") {
    saveLocalOnlyState();
  }
  updateCloudStatusPill();

  if (typeof applyClubSettingsUI === "function") applyClubSettingsUI();
  if (typeof renderAllViews === "function") {
    const activeEl = document.activeElement;
    const isEditingSettings = activeEl && activeEl.closest && activeEl.closest("#tab-settings");
    renderAllViews({ skipSettingsInputs: !!isEditingSettings });
  }
  if ((shouldSyncRestoredPool || shouldSyncNormalizedNames || shouldSyncResequencedIds) && typeof pushStateToFirebase === "function") {
    setTimeout(() => {
      if (typeof isAdminRole === "function" && isAdminRole()) {
        pushStateToFirebase();
      }
    }, 150);
  }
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

        db.ref(ADMIN_DEVICES_PATH).on("value", (snap) => {
          latestDeviceLocks = snap.val() || {};
          if (typeof renderDeviceLocksPanel === "function") {
            renderDeviceLocksPanel();
          }
        });

        db.ref(`${ADMIN_DEVICES_PATH}/${session.accountId}__${devId}`).update({
          accountId: session.accountId,
          username: session.username,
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
    } else if (session.roleType === "pelatih") {
      if (typeof flushPendingCoachLoginLog === "function") {
        flushPendingCoachLoginLog();
      }
      if (session.coachLoginDate && session.coachLogId) {
        db.ref(`${COACH_LOGINS_PATH}/${session.coachLoginDate}/${session.coachLogId}/lastSeenAt`).set(Date.now()).catch(() => {});
      }
    }

    if (!isSyncAttached) {
      isSyncAttached = true;
      db.ref(FIREBASE_ROOT_PATH).on("value", (snap) => {
        const data = snap.val();
        if (data === null) {
          if (session.roleType === "admin" && !syncMeta.hasLoadedRemote && typeof DEFAULT_STATE !== "undefined") {
            appState = Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), { activeMonth: appState.activeMonth });
            syncMeta.hasLoadedRemote = true;
            pushStateToFirebase();
          }
          return;
        }
        applyRemoteFirebaseData(data);
      }, (err) => {
        console.warn("Firebase realtime read error:", err);
      });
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

  const payload = {
    settings: Object.assign({}, appState.settings, {
      logo: storedLogo
    }),
    packages: Array.isArray(appState.packages) ? appState.packages : [],
    students: Array.isArray(appState.students) ? appState.students : [],
    payments: Array.isArray(appState.payments) ? appState.payments : [],
    attendance: Array.isArray(appState.attendance) ? appState.attendance : [],
    updatedAt: Date.now(),
    updatedBy: clientId,
    writeSeq: nextSeq
  };

  firebaseDb.ref(FIREBASE_ROOT_PATH).update(payload)
    .then(() => {
      localStorage.removeItem(PENDING_SYNC_KEY);
      updateCloudStatusPill();
    })
    .catch((err) => {
      console.error("Firebase update error:", err);
      localStorage.setItem(PENDING_SYNC_KEY, "1");
      updateCloudStatusPill();
    });
}

function pushAttendanceOnlyToFirebase() {
  const session = getActiveSession();
  if (!session) return;

  if (!firebaseDb || !isFirebaseConnected) {
    localStorage.setItem(PENDING_ATTENDANCE_SYNC_KEY, "1");
    updateCloudStatusPill();
    return;
  }

  updateCloudStatusPill("saving");
  const clientId = getOrCreateClientId();
  const nextSeq = Math.max(syncMeta.writeSeq, syncMeta.lastLocalWriteSeq) + 1;
  syncMeta.writeSeq = nextSeq;
  syncMeta.lastLocalWriteSeq = nextSeq;

  const payload = {
    attendance: Array.isArray(appState.attendance) ? appState.attendance : [],
    updatedAt: Date.now(),
    updatedBy: clientId,
    writeSeq: nextSeq
  };

  firebaseDb.ref(FIREBASE_ROOT_PATH).update(payload)
    .then(() => {
      localStorage.removeItem(PENDING_ATTENDANCE_SYNC_KEY);
      updateCloudStatusPill();
      if (typeof touchCoachAttendanceHeartbeat === "function") {
        touchCoachAttendanceHeartbeat();
      }
    })
    .catch((err) => {
      console.error("Firebase attendance update error:", err);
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

  const devId = getOrCreateDeviceId();
  const deviceEntries = Object.entries(latestDeviceLocks || {})
    .filter(([, item]) => item && item.deviceId)
    .map(([key, item]) => Object.assign({ _key: key }, item));

  if (countEl) {
    countEl.textContent = `${deviceEntries.length} Perangkat Terhubung (Multi-Device)`;
  }

  container.innerHTML = AUTHORIZED_ACCOUNTS.map(acc => {
    const accDevices = deviceEntries
      .filter(d => d.accountId === acc.id)
      .sort((a, b) => (Number(b.lastSeenAt) || 0) - (Number(a.lastSeenAt) || 0));

    const esc = (typeof escapeMonitorHtml === "function")
      ? escapeMonitorHtml
      : (v) => String(v || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));

    const devicesHtml = accDevices.length > 0
      ? accDevices.map(d => {
          const isThisDevice = d.deviceId === devId;
          const badge = isThisDevice
            ? `<span class="badge badge-paid">✓ Perangkat Ini</span>`
            : `<span class="badge badge-package">🌐 Perangkat Aktif</span>`;
          const locText = String(d.locationText || d.placeName || "").trim();
          const locIcon = d.locationSource === "ip" ? "🌐" : "📍";
          const mapLink = d.mapUrl
            ? ` <a href="${esc(d.mapUrl)}" target="_blank" rel="noopener" style="color:var(--ocean-700);font-weight:700;text-decoration:underline;">Peta</a>`
            : "";
          const locLine = locText
            ? `<div style="font-size:0.72rem;color:var(--slate-500);margin-top:2px;">${locIcon} ${esc(locText)}${mapLink}</div>`
            : "";
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;padding-top:6px;border-top:1px dashed var(--slate-200);flex-wrap:wrap;">
              <div style="font-size:0.76rem;color:var(--slate-600);">
                ${badge} <strong>${esc(d.deviceLabel || "Perangkat")}</strong> • Aktif: ${formatTimeAgoShort(d.lastSeenAt || d.loginAt)}
                ${locLine}
              </div>
              <button type="button" class="btn btn-sm btn-outline" onclick="releaseDeviceSlot('${d._key}')">
                Hapus Catatan
              </button>
            </div>
          `;
        }).join("")
      : `<div style="font-size:0.76rem;color:var(--slate-500);margin-top:4px;">Belum ada perangkat tercatat • Bebas login dari perangkat mana saja</div>`;

    return `
      <div class="device-slot-row" style="display:block;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="color:var(--navy-950);">${acc.displayName}</strong>
            <span class="badge badge-package" style="font-size:0.7rem;">${acc.role}</span>
          </div>
          <span style="font-size:0.74rem;color:var(--emerald-600);font-weight:700;">${accDevices.length} Perangkat</span>
        </div>
        ${devicesHtml}
      </div>
    `;
  }).join("");
}

async function releaseDeviceSlot(entryKey) {
  if (!entryKey) return;
  if (!confirm("Hapus catatan perangkat ini dari daftar riwayat Pengaturan?\n(Akun tetap bisa login bebas di seluruh perangkat.)")) {
    return;
  }

  try {
    const db = await withTimeout(ensureFirebaseReady(), 7000, "Koneksi Firebase sedang offline.");
    await withTimeout(
      db.ref(`${ADMIN_DEVICES_PATH}/${entryKey}`).remove(),
      7000,
      "Gagal menghapus catatan perangkat di Firebase."
    );
    showToast("Catatan perangkat berhasil dihapus dari daftar.", "info");
  } catch (err) {
    showToast(err.message || "Gagal menghapus catatan perangkat.", "error");
  }
}

function bootstrapAuthAndApp() {
  const deviceLabelEl = document.getElementById("login-device-badge");
  if (deviceLabelEl) {
    deviceLabelEl.textContent = `Perangkat Anda: ${getDeviceLabel()}`;
  }

  // Prefill coach's own remembered name & WA number on their device for convenience (Admin input stays blank)
  try {
    const savedCoachRaw = localStorage.getItem(COACH_PROFILE_KEY);
    if (savedCoachRaw) {
      const savedCoach = JSON.parse(savedCoachRaw);
      const nameInput = document.getElementById("login-coach-name");
      const phoneInput = document.getElementById("login-coach-phone");
      if (nameInput && !nameInput.value && savedCoach.coachName) nameInput.value = savedCoach.coachName;
      if (phoneInput && !phoneInput.value && savedCoach.coachPhone) phoneInput.value = savedCoach.coachPhone;
    }
  } catch (e) {}

  const params = new URLSearchParams(window.location.search || "");
  const requestedMode = (params.get("mode") || params.get("role") || "").toLowerCase();
  if (requestedMode === "pelatih") {
    selectLoginRole("pelatih");
  } else {
    selectLoginRole("admin");
  }

  const session = getActiveSession();
  if (session) {
    unlockAppShell(session);
  } else {
    document.body.classList.add("auth-locked");
    document.body.classList.remove("role-admin", "role-pelatih");
    if (typeof detectLocationOnLoginScreen === "function") {
      detectLocationOnLoginScreen(false);
    }
  }
}
