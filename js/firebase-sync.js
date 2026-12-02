/**
 * Aqua Spartan Swimming Club - Firebase Realtime Database Sync
 * Sinkronisasi data real-time antar HP admin & HP client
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

const CLOUD_DB_PATH = 'aquaSpartanDB';
const CLOUD_CLIENT_ID = 'cli_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now();

let cloudDbRef = null;
let cloudReady = false;
let cloudPermissionDenied = false;
let cloudHasInitialSnapshot = false;
let isApplyingCloudUpdate = false;
let lastCloudWriteSeq = 0;

function updateCloudStatusUI(text, state) {
  const el = document.getElementById('save-status-text');
  const dot = document.querySelector('.header-status-pill .status-dot');
  if (el) el.textContent = text;
  if (dot) {
    if (state === 'ok') {
      dot.style.background = '#10b981';
      dot.style.boxShadow = '0 0 8px #10b981';
    } else if (state === 'error') {
      dot.style.background = '#ef4444';
      dot.style.boxShadow = '0 0 8px #ef4444';
    } else {
      dot.style.background = '#f59e0b';
      dot.style.boxShadow = '0 0 8px #f59e0b';
    }
  }
}

function normalizeArray(val) {
  if (Array.isArray(val)) return val.filter(Boolean);
  if (val && typeof val === 'object') return Object.values(val).filter(Boolean);
  return [];
}

function serializeStateForCloud(state) {
  const defaultLogo = (typeof getClubLogoSrc === 'function') ? getClubLogoSrc() : '';
  const currentLogo = (state.settings && state.settings.logo) ? state.settings.logo : '';
  const logoToStore = (currentLogo && currentLogo !== defaultLogo && currentLogo !== 'assets/logo.png')
    ? currentLogo
    : '';

  return {
    settings: Object.assign({}, state.settings || {}, { logo: logoToStore }),
    packages: Array.isArray(state.packages) ? state.packages : [],
    students: Array.isArray(state.students) ? state.students : [],
    payments: Array.isArray(state.payments) ? state.payments : [],
    attendance: (Array.isArray(state.attendance) ? state.attendance : []).map(a => ({
      date: a.date || '',
      session: a.session || '',
      coach: a.coach || '',
      records: a.records || {}
    })),
    updatedAt: (typeof firebase !== 'undefined' && firebase.database) ? firebase.database.ServerValue.TIMESTAMP : Date.now(),
    updatedBy: CLOUD_CLIENT_ID,
    writeSeq: ++lastCloudWriteSeq
  };
}

function applyCloudSnapshot(data) {
  if (!data || typeof data !== 'object') return;

  isApplyingCloudUpdate = true;
  try {
    const cloudSettings = data.settings || {};
    const mergedSettings = Object.assign({}, DEFAULT_STATE.settings, cloudSettings);
    mergedSettings.logo = getClubLogoSrc(cloudSettings.logo);

    const cloudPackages = normalizeArray(data.packages);
    const cloudStudents = normalizeArray(data.students);
    const cloudPayments = normalizeArray(data.payments);
    const cloudAttendance = normalizeArray(data.attendance).map(a => ({
      date: a.date || '',
      session: a.session || '',
      coach: a.coach || '',
      records: a.records || {}
    }));

    appState = {
      activeMonth: appState.activeMonth || getCurrentYearMonth(),
      settings: mergedSettings,
      packages: cloudPackages.length > 0 ? cloudPackages : JSON.parse(JSON.stringify(DEFAULT_STATE.packages)),
      students: cloudStudents,
      payments: cloudPayments,
      attendance: cloudAttendance
    };

    try {
      localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(appState));
      localStorage.setItem('AQUA_SPARTAN_CLOUD_JOINED', '1');
    } catch (e) {
      console.warn('Local cache save error:', e);
    }

    if (typeof applyClubSettingsUI === 'function') applyClubSettingsUI();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof renderStudents === 'function') renderStudents();
    if (typeof renderPayments === 'function') renderPayments();
    if (typeof renderAttendance === 'function') renderAttendance();
    if (typeof renderReports === 'function') renderReports();

    const activeEl = document.activeElement;
    const isEditingSettings = activeEl && activeEl.closest && activeEl.closest('#tab-settings');
    if (!isEditingSettings && typeof renderSettings === 'function') {
      renderSettings();
    }
  } finally {
    isApplyingCloudUpdate = false;
  }
}

function pushStateToCloud(stateOverride) {
  if (!cloudReady || !cloudDbRef || isApplyingCloudUpdate || cloudPermissionDenied) return;

  const targetState = stateOverride || appState;
  const payload = serializeStateForCloud(targetState);
  updateCloudStatusUI('Menyinkronkan...', 'pending');

  cloudDbRef.set(payload)
    .then(() => {
      try { localStorage.setItem('AQUA_SPARTAN_CLOUD_JOINED', '1'); } catch (e) {}
      updateCloudStatusUI('Real-Time Aktif', 'ok');
    })
    .catch((err) => {
      console.error('Firebase write error:', err);
      if (err && (err.code === 'PERMISSION_DENIED' || String(err.message).toLowerCase().includes('permission_denied'))) {
        cloudPermissionDenied = true;
        updateCloudStatusUI('Cloud Terblokir (Cek Rules)', 'error');
        if (typeof showToast === 'function') {
          showToast('Database Firebase belum diizinkan (Permission Denied). Aktifkan Rules RTDB terlebih dahulu.', 'error');
        }
      } else {
        updateCloudStatusUI('Offline (Tersimpan Lokal)', 'pending');
      }
    });
}

function initFirebaseRealtimeSync() {
  if (typeof firebase === 'undefined' || !firebase.initializeApp || !firebase.database) {
    updateCloudStatusUI('Mode Lokal (Offline)', 'pending');
    return;
  }

  try {
    if (!firebase.apps || firebase.apps.length === 0) {
      firebase.initializeApp(FIREBASE_CONFIG);
    }
    const db = firebase.database();
    cloudDbRef = db.ref(CLOUD_DB_PATH);
    cloudReady = true;

    updateCloudStatusUI('Menghubungkan Cloud...', 'pending');

    // Monitor connection state
    db.ref('.info/connected').on('value', (connSnap) => {
      if (cloudPermissionDenied) return;
      if (connSnap.val() === true) {
        updateCloudStatusUI('Real-Time Aktif', 'ok');
      } else {
        updateCloudStatusUI('Menghubungkan Ulang...', 'pending');
      }
    });

    // Real-time listener
    cloudDbRef.on('value', (snapshot) => {
      cloudPermissionDenied = false;
      const val = snapshot.val();

      if (!cloudHasInitialSnapshot) {
        cloudHasInitialSnapshot = true;
        const alreadyJoinedCloud = (() => {
          try { return localStorage.getItem('AQUA_SPARTAN_CLOUD_JOINED') === '1'; } catch (e) { return false; }
        })();
        const hasLocalData =
          (appState.students && appState.students.length > 0) ||
          (appState.payments && appState.payments.length > 0) ||
          (appState.attendance && appState.attendance.length > 0);

        if (!val) {
          // Cloud belum pernah dibuat: unggah data lokal bila perangkat ini belum pernah join cloud
          if (!alreadyJoinedCloud && hasLocalData) {
            pushStateToCloud(appState);
          } else {
            if (alreadyJoinedCloud) {
              applyCloudSnapshot({ settings: DEFAULT_STATE.settings, packages: DEFAULT_STATE.packages, students: [], payments: [], attendance: [] });
            }
            updateCloudStatusUI('Real-Time Aktif', 'ok');
          }
          return;
        }

        // Jika cloud sudah pernah dipakai (punya updatedAt/writeSeq), jangan timpa dengan cache lokal lama
        try { localStorage.setItem('AQUA_SPARTAN_CLOUD_JOINED', '1'); } catch (e) {}
      }

      if (!val) {
        applyCloudSnapshot({ settings: DEFAULT_STATE.settings, packages: DEFAULT_STATE.packages, students: [], payments: [], attendance: [] });
        updateCloudStatusUI('Real-Time Aktif', 'ok');
        return;
      }

      // Skip re-applying our own latest echo
      if (val.updatedBy === CLOUD_CLIENT_ID && val.writeSeq === lastCloudWriteSeq) {
        updateCloudStatusUI('Real-Time Aktif', 'ok');
        return;
      }

      applyCloudSnapshot(val);
      updateCloudStatusUI('Real-Time Aktif', 'ok');
    }, (err) => {
      console.error('Firebase read error:', err);
      if (err && (err.code === 'PERMISSION_DENIED' || String(err.message).toLowerCase().includes('permission_denied'))) {
        cloudPermissionDenied = true;
        updateCloudStatusUI('Cloud Terblokir (Cek Rules)', 'error');
        if (typeof showToast === 'function') {
          showToast('Akses Firebase ditolak (Permission Denied). Periksa Rules Realtime Database Anda.', 'error');
        }
      } else {
        updateCloudStatusUI('Offline (Lokal)', 'pending');
      }
    });
  } catch (e) {
    console.error('Firebase init error:', e);
    updateCloudStatusUI('Mode Lokal (Offline)', 'pending');
  }
}
