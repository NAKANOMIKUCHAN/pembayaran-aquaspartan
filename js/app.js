/**
 * Aqua Spartan Swimming Club - Core Application Engine
 * State Management, Local & Cloud Persistence, Role Guards, Utilities
 */

// Global App State
const APP_STORAGE_KEY = 'AQUA_SPARTAN_DB_v3';
const ACTIVE_MONTH_KEY = 'AQUA_SPARTAN_ACTIVE_MONTH';
const COACH_CACHE_KEY = 'AQUA_SPARTAN_COACH_CACHE_v1';

const MONTH_NAMES_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

function getClubLogoSrc(customLogo) {
  const defaultRelLogo = 'assets/' + 'logo.png';
  if (customLogo && typeof customLogo === 'string') {
    const trimmed = customLogo.trim();
    if (trimmed !== '' && !(trimmed === defaultRelLogo && typeof window !== 'undefined' && window.DEFAULT_CLUB_LOGO)) {
      return trimmed;
    }
  }
  return (typeof window !== 'undefined' && window.DEFAULT_CLUB_LOGO) ? window.DEFAULT_CLUB_LOGO : 'assets/logo.png';
}

function getReceiptSignatureSrc(customSignature) {
  const defaultRelSig = 'assets/' + 'signature.png';
  if (customSignature && typeof customSignature === 'string') {
    const trimmed = customSignature.trim();
    if (trimmed !== '' && !(trimmed === defaultRelSig && typeof window !== 'undefined' && window.DEFAULT_RECEIPT_SIGNATURE)) {
      return trimmed;
    }
  }
  return (typeof window !== 'undefined' && window.DEFAULT_RECEIPT_SIGNATURE) ? window.DEFAULT_RECEIPT_SIGNATURE : 'assets/signature.png';
}

function getCurrentYearMonth() {
  const d = new Date();
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${yr}-${mo}`;
}

function getLocalDateStr(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  const yr = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${yr}-${mo}-${day}`;
}

function getLocalTimeStr(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const ss = String(dt.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function getSelectableYearList(extraYears = []) {
  const currYr = new Date().getFullYear();
  const years = new Set();
  const minYr = Math.min(2023, currYr - 2);
  const maxYr = Math.max(currYr + 4, 2028);
  for (let y = minYr; y <= maxYr; y++) years.add(String(y));

  if (typeof appState !== 'undefined' && appState) {
    if (appState.activeMonth) {
      const activeYr = String(appState.activeMonth).split("-")[0];
      if (/^\d{4}$/.test(activeYr)) years.add(activeYr);
    }
    if (Array.isArray(appState.payments)) {
      appState.payments.forEach(p => {
        const py = String((p && p.month) || "").split("-")[0];
        if (/^\d{4}$/.test(py)) years.add(py);
      });
    }
  }

  (extraYears || []).forEach(y => {
    const sy = String(y || "").trim();
    if (/^\d{4}$/.test(sy)) years.add(sy);
  });

  return Array.from(years).sort();
}

function populateMonthSelect(selectEl, includeAll = false, allLabel = "Semua Bulan") {
  if (!selectEl) return;
  const currentVal = selectEl.value;
  let html = includeAll ? `<option value="all">${allLabel}</option>` : "";
  html += MONTH_NAMES_ID.map((name, idx) => {
    const code = String(idx + 1).padStart(2, '0');
    return `<option value="${code}">${name}</option>`;
  }).join('');
  selectEl.innerHTML = html;
  if (currentVal && Array.from(selectEl.options).some(opt => opt.value === currentVal)) {
    selectEl.value = currentVal;
  }
}

function populateYearSelect(selectEl, includeAll = false, allLabel = "Semua Tahun", extraYears = []) {
  if (!selectEl) return;
  const currentVal = selectEl.value;
  const years = getSelectableYearList(extraYears);
  let html = includeAll ? `<option value="all">${allLabel}</option>` : "";
  html += years.map(yr => `<option value="${yr}">${yr}</option>`).join('');
  selectEl.innerHTML = html;
  if (currentVal && Array.from(selectEl.options).some(opt => opt.value === currentVal)) {
    selectEl.value = currentVal;
  }
}

const DEFAULT_OFFICIAL_POOL = {
  poolName: "Kolam Renang Oasis Swimming Pool",
  poolAddress: "Jalan Al-Hawi Kav. Henkel, RT.01/RW.08, Pd. Rajeg, Kec. Cibinong, Kabupaten Bogor, Jawa Barat 16914",
  poolLat: -6.458983,
  poolLng: 106.829723,
  poolRadiusMeters: 250
};

function restoreOfficialPoolDefaultsToObj(settingsObj) {
  if (!settingsObj || typeof settingsObj !== 'object') return settingsObj;
  settingsObj.address = DEFAULT_OFFICIAL_POOL.poolAddress;
  settingsObj.poolName = DEFAULT_OFFICIAL_POOL.poolName;
  settingsObj.poolAddress = DEFAULT_OFFICIAL_POOL.poolAddress;
  settingsObj.poolLat = DEFAULT_OFFICIAL_POOL.poolLat;
  settingsObj.poolLng = DEFAULT_OFFICIAL_POOL.poolLng;
  settingsObj.poolRadiusMeters = DEFAULT_OFFICIAL_POOL.poolRadiusMeters;
  settingsObj.poolRestoreVersion = 1;
  return settingsObj;
}

function applyPoolLocationDefaults(settingsObj) {
  if (!settingsObj || typeof settingsObj !== 'object') return settingsObj;
  const legacyAddr = "Jl. Kolam Renang Utama No. 12, Kompleks Olahraga";
  if (!settingsObj.address || settingsObj.address === legacyAddr) {
    settingsObj.address = DEFAULT_OFFICIAL_POOL.poolAddress;
  }
  if (!settingsObj.poolName) settingsObj.poolName = DEFAULT_OFFICIAL_POOL.poolName;
  if (!settingsObj.poolAddress) settingsObj.poolAddress = DEFAULT_OFFICIAL_POOL.poolAddress;
  if (!Number.isFinite(Number(settingsObj.poolRadiusMeters)) || Number(settingsObj.poolRadiusMeters) <= 0) {
    settingsObj.poolRadiusMeters = DEFAULT_OFFICIAL_POOL.poolRadiusMeters;
  }
  const hasLat = settingsObj.poolLat !== null && settingsObj.poolLat !== undefined && settingsObj.poolLat !== '' && Number.isFinite(Number(settingsObj.poolLat));
  const hasLng = settingsObj.poolLng !== null && settingsObj.poolLng !== undefined && settingsObj.poolLng !== '' && Number.isFinite(Number(settingsObj.poolLng));
  if (!hasLat || !hasLng) {
    settingsObj.poolLat = DEFAULT_OFFICIAL_POOL.poolLat;
    settingsObj.poolLng = DEFAULT_OFFICIAL_POOL.poolLng;
  }
  return settingsObj;
}

const DEFAULT_STATE = {
  activeMonth: getCurrentYearMonth(),
  settings: {
    clubName: "Aqua Spartan Swimming Club",
    address: DEFAULT_OFFICIAL_POOL.poolAddress,
    phone: "0812-3456-7890",
    adminName: "Coach / Admin Aqua Spartan",
    bankBCA: "123-456-7890 a.n Aqua Spartan Club",
    bankMandiri: "123-00-9876543-2 a.n Aqua Spartan Club",
    bankBRI: "0012-01-002345-50-1 a.n Aqua Spartan Club",
    qrisInfo: "Tersedia QRIS Kasir di Meja Pendaftaran",
    logo: getClubLogoSrc(),
    poolName: DEFAULT_OFFICIAL_POOL.poolName,
    poolAddress: DEFAULT_OFFICIAL_POOL.poolAddress,
    poolLat: DEFAULT_OFFICIAL_POOL.poolLat,
    poolLng: DEFAULT_OFFICIAL_POOL.poolLng,
    poolRadiusMeters: DEFAULT_OFFICIAL_POOL.poolRadiusMeters
  },
  packages: [
    { name: "Pemula", fee: 300000 },
    { name: "Menengah", fee: 400000 },
    { name: "Prestasi / Atlet", fee: 550000 },
    { name: "Privat", fee: 750000 },
    { name: "Dewasa", fee: 450000 },
    { name: "Balita / Baby Swim", fee: 350000 }
  ],
  students: [],
  payments: [],
  attendance: []
};

let appState = JSON.parse(JSON.stringify(DEFAULT_STATE));

function saveLocalOnlyState() {
  try {
    localStorage.setItem(ACTIVE_MONTH_KEY, appState.activeMonth || getCurrentYearMonth());
    localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(appState));
  } catch (e) {
    console.error("Local storage save error:", e);
  }
}

function saveCoachLocalCache() {
  try {
    localStorage.setItem(COACH_CACHE_KEY, JSON.stringify({
      settings: appState.settings,
      students: appState.students,
      attendance: appState.attendance
    }));
  } catch (e) {
    console.warn("Coach cache save error:", e);
  }
}

function initCoachLocalCache() {
  try {
    const raw = localStorage.getItem(COACH_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      appState.settings = {
        clubName: (parsed.settings && parsed.settings.clubName) || DEFAULT_STATE.settings.clubName,
        logo: getClubLogoSrc(parsed.settings && parsed.settings.logo)
      };
      appState.students = Array.isArray(parsed.students) ? parsed.students : [];
      appState.attendance = Array.isArray(parsed.attendance) ? parsed.attendance : [];
    } else {
      appState.settings = {
        clubName: DEFAULT_STATE.settings.clubName,
        logo: getClubLogoSrc()
      };
      appState.students = [];
      appState.attendance = [];
    }
    appState.packages = [];
    appState.payments = [];
  } catch (e) {
    console.warn("Coach cache load error:", e);
  }
}

function resetMemoryStateForLock() {
  appState = JSON.parse(JSON.stringify(DEFAULT_STATE));
  ["dashboard-billing-tbody", "students-tbody", "payments-tbody", "report-monthly-tbody", "attendance-cards-container", "coach-monitor-tbody", "coach-notif-history-list"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = "";
  });
  if (typeof clearMonitorMemoryForLogout === "function") {
    clearMonitorMemoryForLogout();
  }
}

// Local Cache + Firebase Cloud Storage
function initStorage() {
  try {
    const savedMonth = localStorage.getItem(ACTIVE_MONTH_KEY);
    if (savedMonth) {
      appState.activeMonth = savedMonth;
    }

    const raw = localStorage.getItem(APP_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      appState = Object.assign({}, DEFAULT_STATE, parsed);
      if (savedMonth) appState.activeMonth = savedMonth;
      appState.settings = Object.assign({}, DEFAULT_STATE.settings, parsed.settings || {});
      appState.settings.logo = getClubLogoSrc(appState.settings.logo);
      if (!appState.settings.poolRestoreVersion) {
        restoreOfficialPoolDefaultsToObj(appState.settings);
      } else {
        applyPoolLocationDefaults(appState.settings);
      }
      appState.packages = Array.isArray(parsed.packages) && parsed.packages.length > 0
        ? parsed.packages
        : JSON.parse(JSON.stringify(DEFAULT_STATE.packages));
      appState.students = Array.isArray(parsed.students) ? parsed.students : [];
      appState.payments = Array.isArray(parsed.payments) ? parsed.payments : [];
      appState.attendance = Array.isArray(parsed.attendance) ? parsed.attendance : [];
    } else {
      saveLocalOnlyState();
    }
  } catch (e) {
    console.warn("Storage load error:", e);
  }
}

function saveState(options) {
  const opts = options || {};
  if (typeof isAdminRole === "function" && !isAdminRole()) {
    saveCoachLocalCache();
    if (!opts.skipCloud && typeof pushAttendanceOnlyToFirebase === "function") {
      pushAttendanceOnlyToFirebase();
    }
    return;
  }

  saveLocalOnlyState();
  if (!opts.skipCloud && typeof pushStateToFirebase === "function") {
    pushStateToFirebase();
  } else {
    updateStorageStatusIndicator(true);
  }
}

function updateStorageStatusIndicator(saved) {
  if (typeof updateCloudStatusPill === "function") {
    updateCloudStatusPill();
    return;
  }
  const el = document.getElementById('save-status-text');
  if (el) {
    el.textContent = saved ? "Tersimpan Otomatis" : "Penyimpanan Offline";
  }
}

function renderAllViews(options = {}) {
  if (typeof isAdminRole === "function" && !isAdminRole()) {
    if (typeof renderAttendance === "function") renderAttendance();
    return;
  }
  renderDashboard();
  renderStudents();
  renderPayments();
  renderAttendance();
  renderReports();
  if (typeof renderSettings === "function") {
    renderSettings(options);
  }
  if (typeof renderCoachMonitorPanel === "function") {
    renderCoachMonitorPanel();
  }
}

// FORMATTERS
function formatRupiah(num) {
  if (num === null || num === undefined) return "Rp 0";
  return "Rp " + Number(num).toLocaleString("id-ID");
}

function formatMonthLabel(ym) {
  if (!ym) return "-";
  const [year, month] = ym.split("-");
  const idx = parseInt(month, 10) - 1;
  return `${MONTH_NAMES_ID[idx] || month} ${year}`;
}

function formatDateIndo(dateStr) {
  if (!dateStr) return "-";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parseInt(parts[2], 10)} ${MONTH_NAMES_ID[parseInt(parts[1], 10) - 1]} ${parts[0]}`;
}

function terbilangRupiah(nominal) {
  nominal = Math.floor(Math.abs(Number(nominal) || 0));
  if (nominal === 0) return "Nol Rupiah";
  const huruf = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];
  function bagi(n) {
    if (n < 12) return " " + huruf[n];
    if (n < 20) return bagi(n - 10) + " Belas";
    if (n < 100) return bagi(Math.floor(n / 10)) + " Puluh" + bagi(n % 10);
    if (n < 200) return " Seratus" + bagi(n - 100);
    if (n < 1000) return bagi(Math.floor(n / 100)) + " Ratus" + bagi(n % 100);
    if (n < 2000) return " Seribu" + bagi(n - 1000);
    if (n < 1000000) return bagi(Math.floor(n / 1000)) + " Ribu" + bagi(n % 1000);
    if (n < 1000000000) return bagi(Math.floor(n / 1000000)) + " Juta" + bagi(n % 1000000);
    return bagi(Math.floor(n / 1000000000)) + " Miliar" + bagi(n % 1000000000);
  }
  return bagi(nominal).trim() + " Rupiah";
}

// TOAST NOTIFICATIONS
function showToast(message, type = "info") {
  const container = document.getElementById("toast-container") || createToastContainer();
  const toast = document.createElement("div");
  toast.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
  
  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
  toast.innerHTML = `<span style="font-size:1.1rem;font-weight:bold;">${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-8px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

function createToastContainer() {
  const c = document.createElement("div");
  c.id = "toast-container";
  c.className = "toast-container";
  document.body.appendChild(c);
  return c;
}

// MODAL CONTROLLER
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('open');
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.style.overflow = '';
    }
  }
}

// TAB NAVIGATION CONTROLLER
function switchTab(tabId) {
  if (typeof isAdminRole === "function" && !isAdminRole() && tabId !== "attendance") {
    tabId = "attendance";
  }

  document.querySelectorAll('.tab-pane').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-tab-btn').forEach(btn => btn.classList.remove('active'));

  const targetPane = document.getElementById(`tab-${tabId}`);
  const targetBtn = document.querySelector(`.nav-tab-btn[data-tab="${tabId}"]`);

  if (targetPane) targetPane.classList.add('active');
  if (targetBtn) targetBtn.classList.add('active');

  // Trigger specific re-renders
  if (tabId === 'dashboard') renderDashboard();
  if (tabId === 'students') renderStudents();
  if (tabId === 'payments') renderPayments();
  if (tabId === 'attendance') renderAttendance();
  if (tabId === 'coach-monitor' && typeof renderCoachMonitorPanel === 'function') renderCoachMonitorPanel();
  if (tabId === 'reports') renderReports();
  if (tabId === 'settings') renderSettings();
}

// PERIOD NAVIGATION
function applyActivePeriodChange(yr, mo) {
  const cleanYr = String(yr).padStart(4, '0');
  const cleanMo = String(mo).padStart(2, '0');
  appState.activeMonth = `${cleanYr}-${cleanMo}`;
  saveLocalOnlyState();
  updatePeriodUI();
  renderDashboard();
  renderPayments();
  renderReports();
}

function changePeriod(direction) {
  const [yrStr, moStr] = (appState.activeMonth || getCurrentYearMonth()).split("-");
  let yr = parseInt(yrStr, 10);
  let mo = parseInt(moStr, 10) + direction;

  if (mo > 12) { mo = 1; yr++; }
  if (mo < 1) { mo = 12; yr--; }

  applyActivePeriodChange(yr, mo);
}

function setPeriodMonth(val) {
  if (!val || !/^\d{4}-\d{2}$/.test(val)) return;
  const [yr, mo] = val.split("-");
  applyActivePeriodChange(yr, mo);
}

function setPeriodMonthPart(mo) {
  if (!mo) return;
  const [yr] = (appState.activeMonth || getCurrentYearMonth()).split("-");
  applyActivePeriodChange(yr, mo);
}

function setPeriodYearPart(yr) {
  if (!yr) return;
  const [, mo] = (appState.activeMonth || getCurrentYearMonth()).split("-");
  applyActivePeriodChange(yr, mo || "01");
}

function updatePeriodUI() {
  const activeYM = appState.activeMonth || getCurrentYearMonth();
  const [yr, mo] = activeYM.split("-");

  const periodEls = document.querySelectorAll('.active-period-label');
  periodEls.forEach(el => el.textContent = formatMonthLabel(activeYM));

  const pickers = document.querySelectorAll('.active-period-picker');
  pickers.forEach(picker => picker.value = activeYM);

  document.querySelectorAll('.active-period-month-select').forEach(sel => {
    if (sel.options.length === 0) populateMonthSelect(sel, false);
    if (mo) sel.value = mo;
  });

  document.querySelectorAll('.active-period-year-select').forEach(sel => {
    populateYearSelect(sel, false, '', [yr]);
    if (yr) sel.value = yr;
  });
}

// INITIALIZATION
window.addEventListener('DOMContentLoaded', () => {
  if (typeof bootstrapAuthAndApp === "function") {
    bootstrapAuthAndApp();
  } else {
    initStorage();
    updatePeriodUI();
    applyClubSettingsUI();
    renderAllViews();
  }

  // Close modals when clicking backdrop
  document.querySelectorAll('.modal-backdrop').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal.id);
    });
  });

  // Clock
  setInterval(() => {
    const timeEl = document.getElementById('live-time');
    if (timeEl) {
      const now = new Date();
      timeEl.textContent = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
  }, 1000);
});
