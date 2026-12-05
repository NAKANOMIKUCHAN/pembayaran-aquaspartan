/**
 * Aqua Spartan Swimming Club - Settings & Database Backup Module
 */

function renderSettings(options = {}) {
  applyClubSettingsUI();

  if (!options.skipSettingsInputs) {
    const s = appState.settings;
    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };

    setEl('set-club-name', s.clubName);
    setEl('set-club-address', s.address);
    setEl('set-club-phone', s.phone);
    setEl('set-admin-name', s.adminName);
    setEl('set-bank-bca', s.bankBCA);
    setEl('set-bank-mandiri', s.bankMandiri);
    setEl('set-bank-bri', s.bankBRI);
    setEl('set-qris-info', s.qrisInfo);

    setEl('set-pool-name', s.poolName || s.clubName || 'Kolam Renang Utama');
    const hasCoords = s.poolLat !== null && s.poolLat !== undefined && s.poolLat !== '' &&
                      s.poolLng !== null && s.poolLng !== undefined && s.poolLng !== '';
    setEl('set-pool-coords', hasCoords ? `${s.poolLat}, ${s.poolLng}` : '');
    setEl('set-pool-radius', s.poolRadiusMeters || 200);
    setEl('set-pool-address', s.poolAddress || s.address || '');

    // Logo Preview
    const logoPreview = document.getElementById('settings-logo-preview');
    const resolvedLogo = getClubLogoSrc(s.logo);
    if (logoPreview) {
      logoPreview.onerror = () => {
        const fallback = getClubLogoSrc();
        if (logoPreview.src !== fallback) logoPreview.src = fallback;
      };
      logoPreview.src = resolvedLogo;
    }
  }

  renderWaGatewaySettingsInputs(options);

  // Render packages list & device locks
  renderPackagesSettingList();
  if (typeof renderDeviceLocksPanel === 'function') {
    renderDeviceLocksPanel();
  }
}

function applyClubSettingsUI() {
  const s = appState.settings;
  const nameEls = document.querySelectorAll('.dynamic-club-name');
  nameEls.forEach(el => el.textContent = s.clubName);

  const resolvedLogo = getClubLogoSrc(s.logo);
  const logoEls = document.querySelectorAll('.dynamic-club-logo');
  logoEls.forEach(img => {
    img.onerror = () => {
      const fallback = getClubLogoSrc();
      if (img.src !== fallback) img.src = fallback;
    };
    img.src = resolvedLogo;
  });

  // Update Package Selects in forms
  updatePackageSelectOptions();
}

function updatePackageSelectOptions() {
  const selects = [
    document.getElementById('input-student-pkg'),
    document.getElementById('filter-student-pkg')
  ];

  selects.forEach(sel => {
    if (!sel) return;
    const isFilter = sel.id.startsWith('filter');
    const currVal = sel.value;

    let html = isFilter ? '<option value="all">Semua Paket Les</option>' : '';
    html += appState.packages.map(p => {
      return `<option value="${p.name}">${p.name} (${formatRupiah(p.fee)})</option>`;
    }).join('');

    sel.innerHTML = html;
    if (currVal) sel.value = currVal;
  });
}

function renderPackagesSettingList() {
  const container = document.getElementById('settings-packages-container');
  if (!container) return;

  container.innerHTML = appState.packages.map((p, idx) => {
    return `
      <div class="package-setting-row">
        <input type="text" class="input-control pkg-name-input" value="${p.name}" onchange="updatePackageName(${idx}, this.value)" />
        <input type="number" class="input-control pkg-fee-input" value="${p.fee}" onchange="updatePackageFee(${idx}, this.value)" />
        <button class="btn btn-sm btn-danger-outline" onclick="removePackage(${idx})" title="Hapus Paket">✕</button>
      </div>
    `;
  }).join('');
}

function updatePackageName(idx, newName) {
  if (appState.packages[idx]) {
    appState.packages[idx].name = newName.trim();
    saveState();
    updatePackageSelectOptions();
  }
}

function updatePackageFee(idx, newFee) {
  if (appState.packages[idx]) {
    appState.packages[idx].fee = parseInt(newFee, 10) || 0;
    saveState();
    updatePackageSelectOptions();
  }
}

function addNewPackageSetting() {
  const name = prompt("Masukkan nama paket baru (contoh: Master Dewasa):");
  if (!name || !name.trim()) return;
  const feeStr = prompt("Masukkan tarif SPP bulanan default (contoh: 450000):", "400000");
  const fee = parseInt(feeStr, 10) || 0;

  appState.packages.push({ name: name.trim(), fee });
  saveState();
  renderPackagesSettingList();
  updatePackageSelectOptions();
  showToast(`Paket "${name}" berhasil ditambahkan!`, "success");
}

function removePackage(idx) {
  if (appState.packages.length <= 1) {
    showToast("Minimal harus ada 1 paket renang!", "error");
    return;
  }
  const p = appState.packages[idx];
  if (confirm(`Hapus paket "${p.name}"?`)) {
    appState.packages.splice(idx, 1);
    saveState();
    renderPackagesSettingList();
    updatePackageSelectOptions();
  }
}

function parsePoolCoordinatesInput(raw) {
  const m = /(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/.exec(String(raw || ''));
  if (!m) return null;
  const lat = Number(Number(m[1]).toFixed(6));
  const lng = Number(Number(m[2]).toFixed(6));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }
  return { lat, lng };
}

function handleSaveSettings(event) {
  event.preventDefault();

  const poolCoordsRaw = (document.getElementById('set-pool-coords')?.value || '').trim();
  let poolLat = null;
  let poolLng = null;
  if (poolCoordsRaw) {
    const parsed = parsePoolCoordinatesInput(poolCoordsRaw);
    if (!parsed) {
      showToast("Format koordinat / link Google Maps kolam tidak valid (contoh: -6.917464, 107.619123).", "error");
      return;
    }
    poolLat = parsed.lat;
    poolLng = parsed.lng;
  }

  appState.settings.clubName = document.getElementById('set-club-name').value.trim() || "Aqua Spartan Swimming Club";
  appState.settings.address = document.getElementById('set-club-address').value.trim();
  appState.settings.phone = document.getElementById('set-club-phone').value.trim();
  appState.settings.adminName = document.getElementById('set-admin-name').value.trim();
  appState.settings.bankBCA = document.getElementById('set-bank-bca').value.trim();
  appState.settings.bankMandiri = document.getElementById('set-bank-mandiri').value.trim();
  appState.settings.bankBRI = document.getElementById('set-bank-bri').value.trim();
  appState.settings.qrisInfo = document.getElementById('set-qris-info').value.trim();

  appState.settings.poolName = (document.getElementById('set-pool-name')?.value || '').trim() || appState.settings.clubName;
  appState.settings.poolLat = poolLat;
  appState.settings.poolLng = poolLng;
  appState.settings.poolRadiusMeters = Math.max(20, parseInt(document.getElementById('set-pool-radius')?.value, 10) || 200);
  appState.settings.poolAddress = (document.getElementById('set-pool-address')?.value || '').trim();
  appState.settings.poolRestoreVersion = 1;

  saveState();
  applyClubSettingsUI();
  if (typeof renderCoachMonitorPanel === 'function') {
    renderCoachMonitorPanel();
  }
  showToast("Pengaturan Klub, Lokasi Kolam & Rekening berhasil disimpan!", "success");
}

function restoreOfficialPoolLocation() {
  if (typeof restoreOfficialPoolDefaultsToObj === 'function') {
    restoreOfficialPoolDefaultsToObj(appState.settings);
  } else {
    appState.settings.address = "Jalan Al-Hawi Kav. Henkel, RT.01/RW.08, Pd. Rajeg, Kec. Cibinong, Kabupaten Bogor, Jawa Barat 16914";
    appState.settings.poolName = "Kolam Renang Oasis Swimming Pool";
    appState.settings.poolAddress = appState.settings.address;
    appState.settings.poolLat = -6.458983;
    appState.settings.poolLng = 106.829723;
    appState.settings.poolRadiusMeters = 250;
    appState.settings.poolRestoreVersion = 1;
  }

  saveState();
  renderSettings();
  if (typeof renderCoachMonitorPanel === 'function') {
    renderCoachMonitorPanel();
  }
  showToast("✅ Alamat & titik Kolam Renang Oasis Swimming Pool berhasil dimunculkan kembali!", "success");
  return appState.settings;
}

function useCurrentGpsForPoolLocation() {
  if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
    showToast("GPS tidak didukung oleh browser ini.", "error");
    return;
  }
  if (typeof confirm === 'function' && !confirm("Ganti titik & alamat kolam resmi dengan lokasi GPS perangkat Anda saat ini?\n\nTekan Batal jika Anda tidak sedang berada di area kolam renang.")) {
    return;
  }
  showToast("Mengambil lokasi GPS kolam saat ini...", "info");
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = Number(Number(pos.coords.latitude || 0).toFixed(6));
      const lng = Number(Number(pos.coords.longitude || 0).toFixed(6));
      const coordsEl = document.getElementById('set-pool-coords');
      const addrEl = document.getElementById('set-pool-address');
      if (coordsEl) coordsEl.value = `${lat}, ${lng}`;

      appState.settings.poolLat = lat;
      appState.settings.poolLng = lng;
      appState.settings.poolName = (document.getElementById('set-pool-name')?.value || '').trim() || appState.settings.clubName || 'Kolam Renang';
      appState.settings.poolRadiusMeters = Math.max(20, parseInt(document.getElementById('set-pool-radius')?.value, 10) || 200);
      appState.settings.poolRestoreVersion = 1;

      if (typeof resolvePlaceNameFromCoords === 'function') {
        const place = await resolvePlaceNameFromCoords(lat, lng);
        if (place) {
          if (addrEl) addrEl.value = place;
          appState.settings.poolAddress = place;
        }
      }

      saveState();
      if (typeof renderCoachMonitorPanel === 'function') {
        renderCoachMonitorPanel();
      }
      showToast("✅ Titik lokasi kolam berhasil dikunci dari GPS saat ini!", "success");
    },
    (err) => {
      showToast(err && err.code === 1 ? "Izin lokasi GPS ditolak browser." : "Gagal mengambil koordinat GPS kolam.", "error");
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
  );
}

async function geocodePoolFromAddressInput() {
  const addrInput = (document.getElementById('set-pool-address')?.value || '').trim();
  const poolName = (document.getElementById('set-pool-name')?.value || '').trim();
  const query = [poolName, addrInput].filter(Boolean).join(', ');
  if (!query) {
    showToast("Isi nama atau alamat kolam terlebih dahulu!", "error");
    return false;
  }

  showToast("Mencari koordinat dari alamat kolam...", "info");
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=id&q=${encodeURIComponent(query)}`;
    const data = typeof fetchJsonWithTimeout === 'function'
      ? await fetchJsonWithTimeout(url, 6000)
      : await fetch(url).then(r => r.ok ? r.json() : null);

    if (!Array.isArray(data) || data.length === 0 || !data[0].lat || !data[0].lon) {
      showToast("Alamat detail belum ditemukan otomatis — gunakan tombol Ambil GPS Saat Ini saat di kolam.", "info");
      return false;
    }

    const lat = Number(Number(data[0].lat).toFixed(6));
    const lng = Number(Number(data[0].lon).toFixed(6));
    const coordsEl = document.getElementById('set-pool-coords');
    if (coordsEl) coordsEl.value = `${lat}, ${lng}`;

    appState.settings.poolLat = lat;
    appState.settings.poolLng = lng;
    if (poolName) appState.settings.poolName = poolName;
    if (addrInput) appState.settings.poolAddress = addrInput;
    appState.settings.poolRadiusMeters = Math.max(20, parseInt(document.getElementById('set-pool-radius')?.value, 10) || 250);
    appState.settings.poolRestoreVersion = 1;

    saveState();
    if (typeof renderCoachMonitorPanel === 'function') renderCoachMonitorPanel();
    showToast(`✅ Koordinat kolam ditemukan & disimpan (${lat}, ${lng})!`, "success");
    return true;
  } catch (err) {
    showToast("Gagal mencari alamat kolam.", "error");
    return false;
  }
}

function renderWaGatewaySettingsInputs(options = {}) {
  if (options.skipSettingsInputs) return;
  const cfg = (typeof latestWaGatewayConfig !== 'undefined' && latestWaGatewayConfig) ? latestWaGatewayConfig : {};
  const enabledEl = document.getElementById('set-wa-gw-enabled');
  const providerEl = document.getElementById('set-wa-gw-provider');
  const urlEl = document.getElementById('set-wa-gw-url');
  const tokenEl = document.getElementById('set-wa-gw-token');

  if (enabledEl) enabledEl.checked = Boolean(cfg.enabled);
  if (providerEl) providerEl.value = cfg.provider || 'fonnte';
  if (urlEl) urlEl.value = cfg.url || '';
  if (tokenEl) tokenEl.value = cfg.token || '';
}

async function handleSaveWaGatewaySettings(event) {
  if (event) event.preventDefault();
  const enabled = Boolean(document.getElementById('set-wa-gw-enabled')?.checked);
  const provider = document.getElementById('set-wa-gw-provider')?.value || 'fonnte';
  const url = (document.getElementById('set-wa-gw-url')?.value || '').trim();
  const token = (document.getElementById('set-wa-gw-token')?.value || '').trim();

  if (enabled && !url) {
    showToast("Isi URL Endpoint WA Gateway terlebih dahulu jika ingin mengaktifkan kirim otomatis!", "error");
    return false;
  }

  const nextCfg = {
    enabled,
    provider,
    url,
    token,
    updatedAt: Date.now()
  };

  if (typeof latestWaGatewayConfig !== 'undefined') {
    latestWaGatewayConfig = nextCfg;
  }

  try {
    if (typeof ensureFirebaseReady === 'function' && typeof WA_GATEWAY_PATH !== 'undefined') {
      const db = (typeof firebaseDb !== 'undefined' && firebaseDb) ? firebaseDb : await ensureFirebaseReady();
      if (db && typeof isFirebaseConnected !== 'undefined' && isFirebaseConnected) {
        await db.ref(WA_GATEWAY_PATH).set(nextCfg);
      }
    }
    if (typeof renderCoachMonitorPanel === 'function') {
      renderCoachMonitorPanel();
    }
    showToast(
      enabled
        ? "✅ Integrasi WhatsApp Gateway aktif! Klik Ringbell kini mengirim otomatis tanpa keluar web."
        : "ℹ️ WA Gateway dinonaktifkan (menggunakan tautan WA langsung).",
      "success"
    );
    return true;
  } catch (err) {
    showToast("Gagal menyimpan konfigurasi WA Gateway: " + err.message, "error");
    return false;
  }
}

// LOGO HANDLERS
function handleCustomLogoUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    appState.settings.logo = e.target.result;
    saveState();
    applyClubSettingsUI();
    const preview = document.getElementById('settings-logo-preview');
    if (preview) preview.src = e.target.result;
    showToast("Logo baru berhasil diupload!", "success");
  };
  reader.readAsDataURL(file);
}

function resetOfficialLogo() {
  if (confirm("Kembalikan logo ke Logo Resmi Aqua Spartan?")) {
    const defaultLogo = getClubLogoSrc();
    appState.settings.logo = defaultLogo;
    saveState();
    applyClubSettingsUI();
    const preview = document.getElementById('settings-logo-preview');
    if (preview) preview.src = defaultLogo;
    showToast("Logo berhasil direset ke Logo Resmi!", "info");
  }
}

// BACKUP & RESTORE JSON
function backupDatabaseJSON() {
  const jsonStr = JSON.stringify(appState, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", `Backup_Aqua_Spartan_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast("Backup database JSON berhasil diunduh!", "success");
}

function restoreDatabaseJSON(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data.students || !data.payments) {
        throw new Error("Format file JSON tidak sesuai skema database!");
      }
      if (confirm("Perhatian: Memulihkan backup akan menimpa seluruh data yang ada saat ini.\nLanjutkan proses restore?")) {
        appState = data;
        if (typeof normalizeStudentList === "function") {
          normalizeStudentList(appState.students);
        }
        if (typeof resequenceStudentsAndReferences === "function") {
          resequenceStudentsAndReferences(appState);
        }
        saveState();
        renderSettings();
        renderDashboard();
        renderStudents();
        renderPayments();
        renderAttendance();
        renderReports();
        showToast("Database berhasil dipulihkan secara penuh!", "success");
      }
    } catch (err) {
      alert("Gagal membaca file JSON: " + err.message);
    }
  };
  reader.readAsText(file);
}

function resetToDefaultData() {
  const confirmation = prompt("⚠️ PERINGATAN: Ini akan menimpa seluruh data murid, pembayaran, & absensi (termasuk di Cloud Firebase) dengan contoh bawaan awal.\n\nKetik RESET untuk melanjutkan:");
  if (confirmation !== "RESET") {
    if (confirmation !== null) showToast("Reset dibatalkan.", "info");
    return;
  }
  localStorage.removeItem(APP_STORAGE_KEY);
  appState = JSON.parse(JSON.stringify(DEFAULT_STATE));
  saveState();
  renderSettings();
  renderDashboard();
  renderStudents();
  renderPayments();
  renderAttendance();
  renderReports();
  showToast("Data telah direset ke contoh bawaan.", "info");
}
