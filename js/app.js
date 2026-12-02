/**
 * Aqua Spartan Swimming Club - Core Application Engine
 * State Management, Local & IndexedDB Persistence, Utilities
 */

// Global App State
const APP_STORAGE_KEY = 'AQUA_SPARTAN_DB_v3';

function getClubLogoSrc(customLogo) {
  if (customLogo && typeof customLogo === 'string' && customLogo.trim() !== '') {
    return customLogo;
  }
  return (typeof window !== 'undefined' && window.DEFAULT_CLUB_LOGO) ? window.DEFAULT_CLUB_LOGO : 'assets/logo.png';
}

function getCurrentYearMonth() {
  const d = new Date();
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${yr}-${mo}`;
}

const DEFAULT_STATE = {
  activeMonth: getCurrentYearMonth(),
  settings: {
    clubName: "Aqua Spartan Swimming Club",
    address: "Jl. Kolam Renang Utama No. 12, Kompleks Olahraga",
    phone: "0812-3456-7890",
    adminName: "Coach / Admin Aqua Spartan",
    bankBCA: "123-456-7890 a.n Aqua Spartan Club",
    bankMandiri: "123-00-9876543-2 a.n Aqua Spartan Club",
    bankBRI: "0012-01-002345-50-1 a.n Aqua Spartan Club",
    qrisInfo: "Tersedia QRIS Kasir di Meja Pendaftaran",
    logo: getClubLogoSrc()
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

// IndexedDB Helper
function initStorage() {
  try {
    const raw = localStorage.getItem(APP_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      appState = Object.assign({}, DEFAULT_STATE, parsed);
      appState.settings = Object.assign({}, DEFAULT_STATE.settings, parsed.settings || {});
      appState.settings.logo = getClubLogoSrc(appState.settings.logo);
    } else {
      saveState({ skipCloud: true });
    }
  } catch (e) {
    console.warn("Storage load error:", e);
  }
}

function saveState(options) {
  const opts = options || {};
  try {
    localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(appState));
    if (!opts.skipCloud && typeof pushStateToCloud === 'function') {
      pushStateToCloud(appState);
    } else {
      updateStorageStatusIndicator(true);
    }
  } catch (e) {
    console.error("Storage save error:", e);
    updateStorageStatusIndicator(false);
  }
}

function updateStorageStatusIndicator(saved) {
  const el = document.getElementById('save-status-text');
  if (el && typeof cloudReady !== 'undefined' && !cloudReady) {
    el.textContent = saved ? "Tersimpan Otomatis" : "Penyimpanan Offline";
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
  const monthNames = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const idx = parseInt(month, 10) - 1;
  return `${monthNames[idx] || month} ${year}`;
}

function formatDateIndo(dateStr) {
  if (!dateStr) return "-";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const monthNames = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  return `${parseInt(parts[2], 10)} ${monthNames[parseInt(parts[1], 10) - 1]} ${parts[0]}`;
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
    document.body.style.overflow = '';
  }
}

// TAB NAVIGATION CONTROLLER
function switchTab(tabId) {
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
  if (tabId === 'reports') renderReports();
  if (tabId === 'settings') renderSettings();
}

// PERIOD NAVIGATION
function changePeriod(direction) {
  const [yrStr, moStr] = appState.activeMonth.split("-");
  let yr = parseInt(yrStr, 10);
  let mo = parseInt(moStr, 10) + direction;

  if (mo > 12) { mo = 1; yr++; }
  if (mo < 1) { mo = 12; yr--; }

  appState.activeMonth = `${yr}-${String(mo).padStart(2, '0')}`;
  saveState({ skipCloud: true });
  updatePeriodUI();
  renderDashboard();
  renderPayments();
  renderReports();
}

function setPeriodMonth(val) {
  if (!val) return;
  appState.activeMonth = val;
  saveState({ skipCloud: true });
  updatePeriodUI();
  renderDashboard();
  renderPayments();
  renderReports();
}

function updatePeriodUI() {
  const periodEls = document.querySelectorAll('.active-period-label');
  periodEls.forEach(el => el.textContent = formatMonthLabel(appState.activeMonth));

  const pickers = document.querySelectorAll('.active-period-picker');
  pickers.forEach(picker => picker.value = appState.activeMonth);
}

// INITIALIZATION
window.addEventListener('DOMContentLoaded', () => {
  initStorage();
  updatePeriodUI();
  applyClubSettingsUI();
  renderDashboard();
  renderStudents();
  renderPayments();
  renderAttendance();
  renderReports();
  if (typeof initFirebaseRealtimeSync === 'function') {
    initFirebaseRealtimeSync();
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
