/**
 * Aqua Spartan Swimming Club - Firebase Realtime Sync, Role Login (Admin / Pelatih) & 4-Device Lock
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
const DEVICE_ID_KEY = "AQUA_SPARTAN_DEVICE_ID";
const CLIENT_ID_KEY = "AQUA_SPARTAN_CLIENT_ID";
const SESSION_KEY = "AQUA_SPARTAN_SESSION_v2";
const PENDING_SYNC_KEY = "AQUA_SPARTAN_PENDING_SYNC";
const PENDING_ATTENDANCE_SYNC_KEY = "AQUA_SPARTAN_PENDING_ATT_SYNC";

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

function saveCoachSession(coachName) {
  const cleanName = String(coachName || "").trim() || "Pelatih Kolam";
  const session = {
    roleType: "pelatih",
    accountId: "pelatih",
    username: "pelatih",
    displayName: cleanName,
    role: "Pelatih",
    deviceId: getOrCreateDeviceId(),
    deviceLabel: getDeviceLabel(),
    loginAt: Date.now()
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
    } else if (session.roleType === "pelatih" && localStorage.getItem(PENDING_ATTENDANCE_SYNC_KEY) === "1") {
      pushAttendanceOnlyToFirebase();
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
  btn.textContent = submitting ? "Memverifikasi Perangkat..." : "🔓 Masuk sebagai Admin";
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
    const db = await withTimeout(
      ensureFirebaseReady(),
      8000,
      "Tidak dapat terhubung ke server Firebase. Periksa koneksi internet Anda."
    );

    const devId = getOrCreateDeviceId();
    const locksRef = db.ref(`${FIREBASE_ROOT_PATH}/deviceLocks`);
    const snap = await withTimeout(
      locksRef.once("value"),
      8000,
      "Gagal memverifikasi slot perangkat ke server Firebase."
    );
    const locks = snap.val() || {};
    latestDeviceLocks = locks;

    // 1. Check if this account is already bound to a different device
    const accountLock = locks[acc.id];
    if (accountLock && accountLock.deviceId && accountLock.deviceId !== devId) {
      throw new Error(
        `Akun "${acc.displayName}" sudah terkunci di perangkat lain (${accountLock.deviceLabel || "Perangkat Terdaftar"}). ` +
        `Maksimal 1 akun untuk 1 perangkat. Lepas perangkat lama lewat menu Pengaturan jika ingin pindah perangkat.`
      );
    }

    // 2. Check if this device is already bound to a different account
    const conflictingSlot = Object.entries(locks).find(
      ([slotId, lock]) => slotId !== acc.id && lock && lock.deviceId === devId
    );
    if (conflictingSlot) {
      const [, otherLock] = conflictingSlot;
      throw new Error(
        `Perangkat ini masih terikat ke akun "${otherLock.displayName || conflictingSlot[0]}". ` +
        `Lepas slot perangkat akun tersebut dulu di Pengaturan sebelum ganti akun.`
      );
    }

    // 3. Check total distinct active devices <= 4
    const distinctDevices = new Set(
      Object.values(locks)
        .filter(l => l && l.deviceId)
        .map(l => l.deviceId)
    );
    if (!distinctDevices.has(devId) && distinctDevices.size >= 4) {
      throw new Error("Kuota maksimal 4 perangkat Admin sudah penuh. Lepas salah satu perangkat di Pengaturan terlebih dahulu.");
    }

    // Bind device slot in Firebase
    const now = Date.now();
    await withTimeout(
      db.ref(`${FIREBASE_ROOT_PATH}/deviceLocks/${acc.id}`).set({
        accountId: acc.id,
        username: acc.username,
        displayName: acc.displayName,
        role: acc.role,
        deviceId: devId,
        deviceLabel: getDeviceLabel(),
        boundAt: (accountLock && accountLock.boundAt) || now,
        lastSeenAt: now
      }),
      8000,
      "Gagal menyimpan kunci perangkat ke Firebase."
    );

    const session = saveAdminSession(acc);
    unlockAppShell(session);
    showToast(`Selamat datang, ${acc.displayName}! Mode Admin real-time aktif.`, "success");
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
  const coachName = coachInput ? coachInput.value.trim() : "";
  const session = saveCoachSession(coachName || "Pelatih Kolam");
  unlockAppShell(session);
  showToast(`Masuk sebagai ${session.displayName} (Absensi Latihan).`, "success");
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

function unlockAppShell(session) {
  document.body.classList.remove("auth-locked");
  updateLoggedUserUI(session);
  applyRoleVisibility(session);

  if (session.roleType === "admin") {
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
  }

  startFirebaseRealtimeSync();
}

function forceLogout(reason) {
  clearLocalSession();
  isSyncAttached = false;
  isDeviceWatchAttached = false;

  if (firebaseDb) {
    firebaseDb.ref(FIREBASE_ROOT_PATH).off();
    firebaseDb.ref(`${FIREBASE_ROOT_PATH}/deviceLocks`).off();
  }

  // Clear sensitive state from memory when locking
  if (typeof resetMemoryStateForLock === "function") {
    resetMemoryStateForLock();
  }

  document.body.classList.remove("role-admin", "role-pelatih");
  document.body.classList.add("auth-locked");
  const pwInput = document.getElementById("login-password");
  if (pwInput) pwInput.value = "";
  showLoginError(reason || "");
}

function handleLogoutClick() {
  const session = getActiveSession();
  const isAdmin = session && session.roleType === "admin";
  const msg = isAdmin
    ? "Keluar dari sesi Admin di perangkat ini?\n(Slot perangkat Anda tetap tersimpan agar aman dari perangkat lain.)"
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
      name: s.name,
      pkg: s.pkg,
      schedule: s.schedule,
      status: s.status
    }));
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
}

async function startFirebaseRealtimeSync() {
  const session = getActiveSession();
  if (!session) return;

  try {
    const db = await ensureFirebaseReady();

    if (session.roleType === "admin" && !isDeviceWatchAttached) {
      isDeviceWatchAttached = true;
      const devId = getOrCreateDeviceId();

      db.ref(`${FIREBASE_ROOT_PATH}/deviceLocks`).on("value", (snap) => {
        const locks = snap.val() || {};
        latestDeviceLocks = locks;

        const currentSession = getActiveSession();
        if (!currentSession || currentSession.roleType !== "admin") return;

        const myLock = locks[currentSession.accountId];
        if (!myLock || myLock.deviceId !== devId) {
          forceLogout("Slot perangkat untuk akun Admin ini telah dilepas/di-reset. Silakan login ulang.");
          return;
        }

        if (typeof renderDeviceLocksPanel === "function") {
          renderDeviceLocksPanel();
        }
      });

      db.ref(`${FIREBASE_ROOT_PATH}/deviceLocks/${session.accountId}/lastSeenAt`).set(Date.now()).catch(() => {});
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
  const locks = latestDeviceLocks || {};
  const activeSlots = AUTHORIZED_ACCOUNTS.filter(acc => locks[acc.id] && locks[acc.id].deviceId).length;

  if (countEl) {
    countEl.textContent = `${activeSlots} / 4 Perangkat Terdaftar`;
  }

  container.innerHTML = AUTHORIZED_ACCOUNTS.map(acc => {
    const lock = locks[acc.id];
    const isBound = !!(lock && lock.deviceId);
    const isThisDevice = isBound && lock.deviceId === devId;

    const statusBadge = isThisDevice
      ? `<span class="badge badge-paid">✓ Perangkat Ini</span>`
      : isBound
      ? `<span class="badge badge-package">🔒 Terkunci</span>`
      : `<span class="badge badge-inactive">Slot Kosong</span>`;

    const metaText = isBound
      ? `${lock.deviceLabel || "Perangkat Terdaftar"} • Aktif: ${formatTimeAgoShort(lock.lastSeenAt || lock.boundAt)}`
      : "Belum terikat ke perangkat mana pun";

    return `
      <div class="device-slot-row">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="color:var(--navy-950);">${acc.displayName}</strong>
            <code style="font-size:0.74rem;background:var(--slate-100);padding:2px 6px;border-radius:4px;color:var(--slate-600);">${acc.username}</code>
            ${statusBadge}
          </div>
          <div style="font-size:0.76rem;color:var(--slate-500);margin-top:3px;">${metaText}</div>
        </div>
        ${isBound ? `
          <button type="button" class="btn btn-sm btn-danger-outline" onclick="releaseDeviceSlot('${acc.id}')">
            ${isThisDevice ? "🚪 Logout & Lepas" : "🔓 Lepas Slot"}
          </button>
        ` : `<span style="font-size:0.75rem;color:var(--slate-400);">Siap login</span>`}
      </div>
    `;
  }).join("");
}

async function releaseDeviceSlot(accountId) {
  const acc = AUTHORIZED_ACCOUNTS.find(a => a.id === accountId);
  if (!acc) return;

  const devId = getOrCreateDeviceId();
  const lock = latestDeviceLocks && latestDeviceLocks[accountId];
  const isSelf = lock && lock.deviceId === devId;

  const confirmMsg = isSelf
    ? `Logout dan lepas kunci perangkat ini dari akun "${acc.displayName}"?\nSetelah dilepas, akun ini bisa dipakai login di perangkat baru.`
    : `Lepas kunci perangkat "${lock ? lock.deviceLabel : ''}" dari akun "${acc.displayName}"?\nPerangkat tersebut akan langsung keluar dan slotnya bisa dipakai perangkat baru.`;

  if (!confirm(confirmMsg)) return;

  try {
    const db = await withTimeout(ensureFirebaseReady(), 7000, "Koneksi Firebase sedang offline.");
    await withTimeout(
      db.ref(`${FIREBASE_ROOT_PATH}/deviceLocks/${accountId}`).remove(),
      7000,
      "Gagal melepas slot perangkat di Firebase."
    );
    showToast(`Slot perangkat akun ${acc.displayName} berhasil dilepas.`, "info");
    if (isSelf) {
      forceLogout("Anda telah logout dan melepas kunci perangkat ini.");
    }
  } catch (err) {
    showToast(err.message || "Gagal melepas slot perangkat.", "error");
  }
}

function bootstrapAuthAndApp() {
  const deviceLabelEl = document.getElementById("login-device-badge");
  if (deviceLabelEl) {
    deviceLabelEl.textContent = `Perangkat Anda: ${getDeviceLabel()}`;
  }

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
  }
}
