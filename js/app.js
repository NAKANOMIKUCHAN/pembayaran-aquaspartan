/**
 * Aqua Spartan Swimming Club - Core Application Engine
 * State Management, Local & Cloud Persistence, Role Guards, Utilities
 */

// Global App State
const APP_STORAGE_KEY = 'AQUA_SPARTAN_DB_v3';
const ACTIVE_MONTH_KEY = 'AQUA_SPARTAN_ACTIVE_MONTH';
const COACH_CACHE_KEY = 'AQUA_SPARTAN_COACH_CACHE_v1';

function escapeHtml(str) {
  return String(str === null || str === undefined ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSafeMapUrl(url) {
  if (typeof validateSafeMapUrl === 'function') {
    return validateSafeMapUrl(url);
  }
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return '';
    const host = parsed.hostname.toLowerCase();
    if (host === 'maps.google.com') {
      if (parsed.pathname === '/' || parsed.pathname === '/maps' || parsed.pathname.startsWith('/maps/')) {
        return parsed.href;
      }
      return '';
    }
    if ((host === 'www.google.com' || host === 'google.com') &&
        (parsed.pathname === '/maps' || parsed.pathname.startsWith('/maps/'))) {
      return parsed.href;
    }
  } catch (e) {}
  return '';
}

function sanitizeCsvCell(val) {
  const str = String(val === null || val === undefined ? '' : val);
  const escaped = str.replace(/"/g, '""');
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    return `"'${escaped}"`;
  }
  return `"${escaped}"`;
}

function validateImageDataUrl(src) {
  const raw = String(src || '').trim();
  if (!raw) return '';
  if (raw === 'assets/logo.png' || raw === 'assets/signature.png') return raw;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(raw)) {
    return raw;
  }
  return '';
}

function stripDangerousObjectKeys(val, depth = 0) {
  if (depth > 12 || val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.map(item => stripDangerousObjectKeys(item, depth + 1));
  }
  const clean = {};
  Object.keys(val).forEach(k => {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
    clean[k] = stripDangerousObjectKeys(val[k], depth + 1);
  });
  return clean;
}

const MONTH_NAMES_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

function getClubLogoSrc(customLogo) {
  const defaultRelLogo = 'assets/' + 'logo.png';
  if (customLogo && typeof customLogo === 'string') {
    const trimmed = customLogo.trim();
    const validCustom = validateImageDataUrl(trimmed);
    if (validCustom && !(validCustom === defaultRelLogo && typeof window !== 'undefined' && window.DEFAULT_CLUB_LOGO)) {
      return validCustom;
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
  let html = includeAll ? `<option value="all">${escapeHtml(allLabel)}</option>` : "";
  html += MONTH_NAMES_ID.map((name, idx) => {
    const code = String(idx + 1).padStart(2, '0');
    return `<option value="${code}">${escapeHtml(name)}</option>`;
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
  let html = includeAll ? `<option value="all">${escapeHtml(allLabel)}</option>` : "";
  html += years.map(yr => `<option value="${escapeHtml(yr)}">${escapeHtml(yr)}</option>`).join('');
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
    poolRadiusMeters: DEFAULT_OFFICIAL_POOL.poolRadiusMeters,
    weeklyCoachSchedule: typeof getDefaultWeeklyCoachSchedule === 'function' ? getDefaultWeeklyCoachSchedule() : []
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
if (typeof normalizeClubSettingsPaymentAccounts === 'function') {
  normalizeClubSettingsPaymentAccounts(appState.settings);
}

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
        logo: getClubLogoSrc(parsed.settings && parsed.settings.logo),
        weeklyCoachSchedule: typeof normalizeWeeklyCoachSchedule === 'function'
          ? normalizeWeeklyCoachSchedule(parsed.settings && parsed.settings.weeklyCoachSchedule)
          : []
      };
      appState.students = Array.isArray(parsed.students) ? parsed.students : [];
      normalizeStudentList(appState.students);
      if (typeof sortStudentsByIdAsc === 'function') {
        sortStudentsByIdAsc(appState.students);
      }
      appState.attendance = Array.isArray(parsed.attendance) ? parsed.attendance : [];
    } else {
      appState.settings = {
        clubName: DEFAULT_STATE.settings.clubName,
        logo: getClubLogoSrc(),
        weeklyCoachSchedule: typeof getDefaultWeeklyCoachSchedule === 'function'
          ? getDefaultWeeklyCoachSchedule()
          : []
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
  if (typeof normalizeClubSettingsPaymentAccounts === 'function') {
    normalizeClubSettingsPaymentAccounts(appState.settings);
  }
  try {
    localStorage.removeItem(APP_STORAGE_KEY);
    localStorage.removeItem(COACH_CACHE_KEY);
    localStorage.removeItem('AQUA_SPARTAN_BULK_ID_ROLLBACK_v1');
  } catch (e) {}
  ["dashboard-billing-tbody", "students-tbody", "payments-tbody", "report-monthly-tbody", "attendance-cards-container", "coach-monitor-tbody", "coach-notif-history-list", "coach-accounts-list", "coach-schedule-grid", "attendance-weekly-schedule-grid", "monitor-weekly-schedule-grid", "attendance-selected-day-coaches"].forEach(id => {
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
      if (typeof normalizeClubSettingsPaymentAccounts === 'function') {
        normalizeClubSettingsPaymentAccounts(appState.settings);
      }
      if (typeof normalizeWeeklyCoachSchedule === 'function') {
        appState.settings.weeklyCoachSchedule = normalizeWeeklyCoachSchedule(appState.settings.weeklyCoachSchedule);
      }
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
      const localNamesChanged = normalizeStudentList(appState.students);
      const localOrderChanged = sortStudentsByIdAsc(appState.students);
      if (localNamesChanged || localOrderChanged) {
        saveLocalOnlyState();
      }
    } else {
      if (typeof normalizeClubSettingsPaymentAccounts === 'function') {
        normalizeClubSettingsPaymentAccounts(appState.settings);
      }
      if (typeof normalizeWeeklyCoachSchedule === 'function') {
        appState.settings.weeklyCoachSchedule = normalizeWeeklyCoachSchedule(appState.settings.weeklyCoachSchedule);
      }
      saveLocalOnlyState();
    }
  } catch (e) {
    console.warn("Storage load error:", e);
  }
}

function saveState(options) {
  const opts = options || {};
  if (typeof getCurrentUserRole === "function" && !getCurrentUserRole()) {
    return;
  }
  if (typeof isAdminRole === "function" && !isAdminRole()) {
    saveCoachLocalCache();
    if (!opts.skipCloud && typeof pushAttendanceOnlyToFirebase === "function") {
      pushAttendanceOnlyToFirebase(opts.attendanceSession || null);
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
    if (typeof renderAllCoachScheduleViews === "function") renderAllCoachScheduleViews();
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
  if (typeof renderAllCoachScheduleViews === "function") {
    renderAllCoachScheduleViews();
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

const ID_NAME_LOWER_CONNECTORS = new Set(['bin', 'binti', 'ibn', 'ibnu', 'dan', 'atau']);
const ID_NAME_TITLE_ABBR = {
  bpk: 'Bpk',
  bp: 'Bp',
  ibu: 'Ibu',
  ny: 'Ny',
  tn: 'Tn',
  sdr: 'Sdr',
  sdri: 'Sdri',
  h: 'H',
  hj: 'Hj',
  kh: 'KH',
  dr: 'Dr',
  drs: 'Drs',
  dra: 'Dra',
  ir: 'Ir',
  prof: 'Prof',
  ust: 'Ust'
};
const ID_NAME_DOTTED_DEGREES = {
  'k.h': 'K.H',
  's.pd': 'S.Pd',
  's.pd.i': 'S.Pd.I',
  's.e': 'S.E',
  's.kom': 'S.Kom',
  's.t': 'S.T',
  's.h': 'S.H',
  's.psi': 'S.Psi',
  's.sos': 'S.Sos',
  's.ag': 'S.Ag',
  's.si': 'S.Si',
  's.ked': 'S.Ked',
  's.kep': 'S.Kep',
  's.gz': 'S.Gz',
  's.farm': 'S.Farm',
  's.hum': 'S.Hum',
  's.ip': 'S.IP',
  's.i.kom': 'S.I.Kom',
  'm.pd': 'M.Pd',
  'm.si': 'M.Si',
  'm.kom': 'M.Kom',
  'm.m': 'M.M',
  'm.t': 'M.T',
  'm.h': 'M.H',
  'm.kes': 'M.Kes',
  'm.kn': 'M.Kn',
  'm.sc': 'M.Sc',
  'm.ag': 'M.Ag',
  'a.md': 'A.Md',
  'ph.d': 'Ph.D'
};
const ID_NAME_COMMA_DEGREES = new Set(['st', 'se', 'sh', 'mm', 'skm', 'phd']);

function capitalizeIndonesianWord(word) {
  if (!word) return '';
  const lower = word.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function formatIndonesianNameToken(token, isStartOfSegment, afterComma) {
  if (!token) return '';
  const match = /^([(\["'“]*)(.*?)([)\],;:!?"'”]*)$/.exec(token);
  if (!match) return token;

  const lead = match[1] || '';
  const core = match[2] || '';
  const trail = match[3] || '';
  if (!core) return token;

  const dotMatch = /^(.*?)(\.+)$/.exec(core);
  const coreNoTrailDot = dotMatch ? dotMatch[1] : core;
  const trailDots = dotMatch ? dotMatch[2] : '';
  const lowerCoreNoDot = coreNoTrailDot.toLowerCase();

  if (ID_NAME_DOTTED_DEGREES[lowerCoreNoDot]) {
    return lead + ID_NAME_DOTTED_DEGREES[lowerCoreNoDot] + trailDots + trail;
  }

  if (afterComma && !trailDots && ID_NAME_COMMA_DEGREES.has(lowerCoreNoDot)) {
    return lead + lowerCoreNoDot.toUpperCase() + trail;
  }

  if (trailDots && ID_NAME_TITLE_ABBR[lowerCoreNoDot]) {
    return lead + ID_NAME_TITLE_ABBR[lowerCoreNoDot] + trailDots + trail;
  }

  if (!isStartOfSegment && !lead && !trailDots && ID_NAME_LOWER_CONNECTORS.has(lowerCoreNoDot)) {
    return lowerCoreNoDot + trail;
  }

  const formattedCore = coreNoTrailDot
    .split('-')
    .map(hyphPart => {
      if (!hyphPart) return '';
      const dotParts = hyphPart.split('.');
      return dotParts.map((dp, idx) => {
        if (!dp) return '';
        const low = dp.toLowerCase();
        if (idx === 0 && dotParts.length > 1 && ID_NAME_TITLE_ABBR[low]) {
          return ID_NAME_TITLE_ABBR[low];
        }
        return capitalizeIndonesianWord(dp);
      }).join('.');
    })
    .join('-');

  const spacedGlue = formattedCore.replace(
    /^(Bpk|Bp|Ny|Tn|Sdr|Sdri|Hj|KH|Dr|Drs|Dra|Ir|Prof|Ust)\.([A-Za-z])/g,
    '$1. $2'
  );
  return lead + spacedGlue + trailDots + trail;
}

/**
 * Formats Indonesian person names (athletes & parents) into consistent Title Case
 * while preserving Indonesian titles, dotted degrees, connectors, and apostrophes.
 */
function formatIndonesianProperName(raw) {
  if (raw === null || raw === undefined) return '';
  const cleaned = String(raw).trim().replace(/\s+/g, ' ').replace(/,([^\s])/g, ', $1');
  if (!cleaned) return '';

  const segments = cleaned.split('/');
  return segments.map(seg => {
    const tokens = seg.trim().split(' ').filter(Boolean);
    let afterComma = false;
    return tokens.map((tok, idx) => {
      const isStart = idx === 0 || afterComma;
      const res = formatIndonesianNameToken(tok, isStart, afterComma);
      if (tok.endsWith(',')) afterComma = true;
      return res;
    }).join(' ');
  }).join(cleaned.includes(' / ') ? ' / ' : '/');
}

const SCHEDULE_DAYS = new Set(['senin', 'selasa', 'rabu', 'kamis', 'jumat', "jum'at", 'sabtu', 'minggu', 'ahad']);
const SCHEDULE_LOWER_WORDS = new Set(['dan', 'atau', 'jam', 'pukul', 'sampai', 'ke', 'di', 'per', 'tiap']);
const SCHEDULE_UPPER_WORDS = new Set(['wib', 'wita', 'wit']);

/**
 * Normalizes Indonesian day names and schedule strings (e.g. "senin & RABU 16.00" -> "Senin & Rabu 16.00").
 */
function formatIndonesianSchedule(raw) {
  if (raw === null || raw === undefined) return '';
  const cleaned = String(raw)
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/,([^\s\d])/g, ', $1')
    .replace(/(\d)(wib|wita|wit)\b/gi, '$1 $2');
  if (!cleaned) return '';

  const parts = cleaned.split(/(\s+|[,&/+\-()])/);
  let wordIdx = 0;
  return parts.map(part => {
    if (!part || /^(\s+|[,&/+\-()])$/.test(part)) return part;
    const low = part.toLowerCase();

    if (/^\d/.test(part)) {
      return part.replace(/(wib|wita|wit)$/i, m => m.toUpperCase());
    }

    const currentWordIdx = wordIdx++;
    if (SCHEDULE_UPPER_WORDS.has(low)) {
      return low.toUpperCase();
    }
    if (low === 's.d' || low === 's.d.') {
      return low;
    }
    if (SCHEDULE_DAYS.has(low)) {
      return low.charAt(0).toUpperCase() + low.slice(1);
    }
    if (currentWordIdx > 0 && SCHEDULE_LOWER_WORDS.has(low)) {
      return low;
    }
    return low.charAt(0).toUpperCase() + low.slice(1);
  }).join('');
}

function parseStudentIdNumber(id) {
  const str = String(id || '').trim();
  const match = /^(?:AS[\s._-]*)?(\d+)$/i.exec(str) || /(\d+)$/.exec(str);
  return match ? parseInt(match[1], 10) : Number.MAX_SAFE_INTEGER;
}

function sortStudentsByIdAsc(list) {
  if (!Array.isArray(list) || list.length <= 1) return false;
  const indexed = list.map((s, idx) => ({ s, idx }));
  indexed.sort((a, b) => {
    const na = parseStudentIdNumber(a.s && a.s.id);
    const nb = parseStudentIdNumber(b.s && b.s.id);
    if (na !== nb) return na - nb;
    return a.idx - b.idx;
  });
  let changed = false;
  for (let i = 0; i < indexed.length; i++) {
    if (list[i] !== indexed[i].s) {
      changed = true;
    }
    list[i] = indexed[i].s;
  }
  return changed;
}

function normalizeStudentList(list) {
  if (!Array.isArray(list)) return false;
  let changed = false;
  list.forEach(student => {
    if (!student || typeof student !== 'object') return;
    if (typeof student.name === 'string') {
      const nextName = formatIndonesianProperName(student.name);
      if (nextName !== student.name) {
        student.name = nextName;
        changed = true;
      }
    }
    if (typeof student.parent === 'string') {
      const nextParent = student.parent.trim() ? formatIndonesianProperName(student.parent) : '';
      if (nextParent !== student.parent) {
        student.parent = nextParent;
        changed = true;
      }
    }
    if (typeof student.schedule === 'string') {
      const nextSchedule = student.schedule.trim() ? formatIndonesianSchedule(student.schedule) : '';
      if (nextSchedule !== student.schedule) {
        student.schedule = nextSchedule;
        changed = true;
      }
    }
  });
  return changed;
}

// TOAST NOTIFICATIONS
function showToast(message, type = "info") {
  const container = document.getElementById("toast-container") || createToastContainer();
  const toast = document.createElement("div");
  toast.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
  
  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
  const iconSpan = document.createElement("span");
  iconSpan.style.fontSize = "1.1rem";
  iconSpan.style.fontWeight = "bold";
  iconSpan.textContent = icon;
  const msgSpan = document.createElement("span");
  msgSpan.textContent = String(message === null || message === undefined ? '' : message);
  toast.appendChild(iconSpan);
  toast.appendChild(document.createTextNode(" "));
  toast.appendChild(msgSpan);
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
function toggleMobileNavMenu() {
  const menu = document.getElementById('nav-tabs-menu');
  const toggleBtn = document.getElementById('mobile-nav-toggle-btn');
  if (!menu) return;
  const isOpen = menu.classList.toggle('mobile-open');
  if (toggleBtn) {
    toggleBtn.classList.toggle('is-open', isOpen);
    toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }
}

function closeMobileNavMenu() {
  const menu = document.getElementById('nav-tabs-menu');
  const toggleBtn = document.getElementById('mobile-nav-toggle-btn');
  if (menu) menu.classList.remove('mobile-open');
  if (toggleBtn) {
    toggleBtn.classList.remove('is-open');
    toggleBtn.setAttribute('aria-expanded', 'false');
  }
}

function updateMobileNavLabel(tabId, targetBtn) {
  const iconEl = document.getElementById('mobile-active-tab-icon');
  const labelEl = document.getElementById('mobile-active-tab-label');
  if (!iconEl && !labelEl) return;

  const btn = targetBtn || document.querySelector(`.nav-tab-btn[data-tab="${tabId}"]`);
  if (!btn) return;
  const iconSpan = btn.querySelector('.tab-icon');
  const textSpan = btn.querySelector('span:not(.tab-icon)');
  if (iconEl && iconSpan) iconEl.textContent = iconSpan.textContent || '📊';
  if (labelEl && textSpan) labelEl.textContent = textSpan.textContent || 'Menu';
}

function switchTab(tabId) {
  if (typeof isAdminRole === "function" && !isAdminRole() && tabId !== "attendance" && tabId !== "coach-schedule") {
    tabId = "attendance";
  }

  document.querySelectorAll('.tab-pane').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-tab-btn').forEach(btn => btn.classList.remove('active'));

  const targetPane = document.getElementById(`tab-${tabId}`);
  const targetBtn = document.querySelector(`.nav-tab-btn[data-tab="${tabId}"]`);

  if (targetPane) targetPane.classList.add('active');
  if (targetBtn) targetBtn.classList.add('active');
  updateMobileNavLabel(tabId, targetBtn);
  closeMobileNavMenu();

  // Trigger specific re-renders
  if (tabId === 'dashboard') renderDashboard();
  if (tabId === 'students') renderStudents();
  if (tabId === 'payments') renderPayments();
  if (tabId === 'attendance') renderAttendance();
  if (tabId === 'coach-schedule' && typeof renderCoachSchedulePage === 'function') renderCoachSchedulePage();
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

  // Close mobile hamburger menu when tapping outside or pressing Escape
  document.addEventListener('click', (e) => {
    const nav = document.querySelector('.app-nav');
    if (nav && !nav.contains(e.target)) {
      closeMobileNavMenu();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMobileNavMenu();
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
