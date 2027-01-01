/**
 * Aqua Spartan Swimming Club - Settings & Database Backup Module
 */

function renderSettings(options = {}) {
  applyClubSettingsUI();

  if (!options.skipSettingsInputs) {
    const s = appState.settings;
    if (typeof normalizeClubSettingsPaymentAccounts === 'function') {
      normalizeClubSettingsPaymentAccounts(s);
    }
    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };

    setEl('set-club-name', s.clubName);
    setEl('set-club-address', s.address);
    setEl('set-club-phone', s.phone);
    setEl('set-admin-name', s.adminName);
    setEl('set-qris-info', s.qrisInfo);

    renderSettingsPaymentAccountsList(s.paymentAccounts || []);
    renderSettingsPaymentAccountPresets();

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

  // Render packages list, maintenance panel & device locks
  renderPackagesSettingList();
  if (typeof renderMaintenanceAdminUI === 'function') {
    renderMaintenanceAdminUI();
  }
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

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
  selects.forEach(sel => {
    if (!sel) return;
    const isFilter = sel.id.startsWith('filter');
    const currVal = sel.value;

    let html = isFilter ? '<option value="all">Semua Paket Les</option>' : '';
    html += appState.packages.map(p => {
      return `<option value="${esc(p.name)}">${esc(p.name)} (${esc(formatRupiah(p.fee))})</option>`;
    }).join('');

    sel.innerHTML = html;
    if (currVal) sel.value = currVal;
  });
}

function buildPaymentAccountRowElement(accInput = {}) {
  const acc = typeof createPaymentAccountRecord === 'function'
    ? createPaymentAccountRecord(accInput)
    : Object.assign({
        id: `acc_${Date.now()}`,
        providerKey: 'BCA',
        providerLabel: 'Bank BCA',
        category: 'bank',
        accountNumber: '',
        accountName: '',
        active: true
      }, accInput);

  const meta = typeof getAccountProviderMeta === 'function'
    ? getAccountProviderMeta(acc.providerKey, acc.providerLabel)
    : { icon: '🏦', category: acc.category || 'bank' };

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
  const providerSelectHtml = typeof renderAccountProviderSelectHtml === 'function'
    ? renderAccountProviderSelectHtml(acc.providerKey)
    : `<option value="BCA">Bank BCA</option>`;

  const isEwallet = meta.category === 'ewallet';
  const isQris = meta.category === 'qris';
  const numPlaceholder = isEwallet
    ? 'No. HP / ID E-Wallet (contoh: 0812-3456-7890)'
    : (isQris ? 'Info / ID Merchant QRIS' : 'No. Rekening (contoh: 123-456-7890)');

  const row = document.createElement('div');
  row.className = 'payment-account-row';
  row.setAttribute('data-account-id', acc.id);
  row.innerHTML = `
    <div class="payment-account-row-top">
      <span class="payment-account-icon" aria-hidden="true">${esc(meta.icon)}</span>
      <select class="select-control payment-account-provider" onchange="onSettingsAccountProviderChange(this)" aria-label="Pilih Bank atau E-Wallet">
        ${providerSelectHtml}
      </select>
      <label class="payment-account-active-toggle" title="Tampilkan rekening ini pada tagihan WhatsApp">
        <input type="checkbox" class="payment-account-active" ${acc.active !== false ? 'checked' : ''} />
        <span>Aktif</span>
      </label>
      <button type="button" class="btn btn-sm btn-danger-outline" onclick="removePaymentAccountRow(this)" title="Hapus Rekening / E-Wallet">✕</button>
    </div>
    <div class="payment-account-custom-wrap" style="display:${acc.providerKey === '__custom__' ? 'block' : 'none'};">
      <input type="text" class="input-control payment-account-custom-provider" value="${esc(acc.providerKey === '__custom__' ? acc.providerLabel : '')}" placeholder="Nama Bank / E-Wallet (contoh: Bank BPD DIY / MotionPay)" />
    </div>
    <div class="payment-account-row-fields">
      <input type="text" class="input-control payment-account-number" value="${esc(acc.accountNumber)}" placeholder="${esc(numPlaceholder)}" />
      <input type="text" class="input-control payment-account-holder" value="${esc(acc.accountName)}" placeholder="Atas nama / a.n. (contoh: Aqua Spartan Club)" />
    </div>
  `;
  return row;
}

function updatePaymentAccountsEmptyNotice(container) {
  if (!container) return;
  const rows = container.querySelectorAll('.payment-account-row');
  const emptyEl = container.querySelector('.payment-accounts-empty');
  if (rows.length === 0 && !emptyEl) {
    const div = document.createElement('div');
    div.className = 'payment-accounts-empty';
    div.textContent = 'Belum ada rekening bank atau e-wallet yang ditambahkan. Klik tombol Tambah di atas atau pilih preset di bawah.';
    container.appendChild(div);
  } else if (rows.length > 0 && emptyEl) {
    emptyEl.remove();
  }
}

function renderSettingsPaymentAccountsList(accounts) {
  const container = document.getElementById('settings-payment-accounts-list');
  if (!container) return;
  container.innerHTML = '';

  const list = Array.isArray(accounts) ? accounts : [];
  list.forEach(acc => {
    container.appendChild(buildPaymentAccountRowElement(acc));
  });
  updatePaymentAccountsEmptyNotice(container);
}

function renderSettingsPaymentAccountPresets() {
  const container = document.getElementById('settings-payment-account-presets');
  if (!container || typeof QUICK_ACCOUNT_PRESETS === 'undefined') return;
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
  container.innerHTML = QUICK_ACCOUNT_PRESETS.map(preset => {
    return `<button type="button" class="payment-preset-btn" data-provider="${esc(preset.providerKey)}" onclick="addPaymentAccountRow(this.getAttribute('data-provider'))">${esc(preset.label)}</button>`;
  }).join('');
}

function onSettingsAccountProviderChange(selectEl) {
  const row = selectEl?.closest('.payment-account-row');
  if (!row || typeof getAccountProviderMeta !== 'function') return;

  const providerKey = selectEl.value;
  const customWrap = row.querySelector('.payment-account-custom-wrap');
  const customInput = row.querySelector('.payment-account-custom-provider');
  const iconEl = row.querySelector('.payment-account-icon');
  const numInput = row.querySelector('.payment-account-number');

  const meta = getAccountProviderMeta(providerKey, customInput ? customInput.value : '');
  if (iconEl) iconEl.textContent = meta.icon;
  if (customWrap) {
    customWrap.style.display = providerKey === '__custom__' ? 'block' : 'none';
    if (providerKey === '__custom__' && customInput) {
      setTimeout(() => customInput.focus(), 40);
    }
  }
  if (numInput) {
    numInput.placeholder = meta.category === 'ewallet'
      ? 'No. HP / ID E-Wallet (contoh: 0812-3456-7890)'
      : (meta.category === 'qris' ? 'Info / ID Merchant QRIS' : 'No. Rekening (contoh: 123-456-7890)');
  }
}

function addPaymentAccountRow(providerKey = 'BCA') {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const container = document.getElementById('settings-payment-accounts-list');
  if (!container) return false;

  const existingHolders = Array.from(container.querySelectorAll('.payment-account-holder'))
    .map(el => el.value.trim())
    .filter(Boolean);
  const defaultHolder = existingHolders[0] || (document.getElementById('set-club-name')?.value || '').trim() || (appState.settings && appState.settings.clubName) || '';

  const row = buildPaymentAccountRowElement({
    id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    providerKey,
    accountNumber: '',
    accountName: defaultHolder,
    active: true
  });

  container.appendChild(row);
  updatePaymentAccountsEmptyNotice(container);

  const targetInput = providerKey === '__custom__'
    ? row.querySelector('.payment-account-custom-provider')
    : row.querySelector('.payment-account-number');
  if (targetInput) {
    targetInput.focus();
    targetInput.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  return true;
}

function removePaymentAccountRow(btnEl) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
  const row = btnEl?.closest('.payment-account-row');
  const container = document.getElementById('settings-payment-accounts-list');
  if (row) row.remove();
  updatePaymentAccountsEmptyNotice(container);
  return true;
}

function collectPaymentAccountsFromSettingsDom() {
  const container = document.getElementById('settings-payment-accounts-list');
  if (!container) {
    return { valid: true, accounts: appState.settings.paymentAccounts || [] };
  }

  const rows = Array.from(container.querySelectorAll('.payment-account-row'));
  const collected = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const id = row.getAttribute('data-account-id') || `acc_${Date.now()}_${i}`;
    const providerKey = row.querySelector('.payment-account-provider')?.value || 'BCA';
    const customLabel = (row.querySelector('.payment-account-custom-provider')?.value || '').trim();
    const accountNumber = (row.querySelector('.payment-account-number')?.value || '').trim();
    const accountName = (row.querySelector('.payment-account-holder')?.value || '').trim();
    const active = row.querySelector('.payment-account-active')?.checked !== false;

    if (providerKey === '__custom__' && !customLabel) {
      return {
        valid: false,
        error: 'Harap tulis nama Bank / E-Wallet untuk baris kustom, atau hapus baris tersebut.',
        focusEl: row.querySelector('.payment-account-custom-provider')
      };
    }
    if (!accountNumber) {
      const label = providerKey === '__custom__' ? customLabel : providerKey;
      return {
        valid: false,
        error: `Harap isi Nomor Rekening / No. HP untuk ${label}, atau klik ✕ untuk menghapus baris kosong.`,
        focusEl: row.querySelector('.payment-account-number')
      };
    }

    const record = typeof createPaymentAccountRecord === 'function'
      ? createPaymentAccountRecord({
          id,
          providerKey,
          providerLabel: providerKey === '__custom__' ? customLabel : undefined,
          accountNumber,
          accountName,
          active
        }, i)
      : { id, providerKey, providerLabel: customLabel || providerKey, category: 'bank', accountNumber, accountName, active };

    collected.push(record);
  }

  return { valid: true, accounts: collected };
}

function renderPackagesSettingList() {
  const container = document.getElementById('settings-packages-container');
  if (!container) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (v) => String(v == null ? '' : v);
  container.innerHTML = appState.packages.map((p, idx) => {
    return `
      <div class="package-setting-row">
        <input type="text" class="input-control pkg-name-input" value="${esc(p.name)}" onchange="updatePackageName(${idx}, this.value)" />
        <input type="number" class="input-control pkg-fee-input" value="${esc(p.fee)}" onchange="updatePackageFee(${idx}, this.value)" />
        <button class="btn btn-sm btn-danger-outline" onclick="removePackage(${idx})" title="Hapus Paket">✕</button>
      </div>
    `;
  }).join('');
}

function updatePackageName(idx, newName) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
  if (appState.packages[idx]) {
    appState.packages[idx].name = newName.trim();
    saveState();
    updatePackageSelectOptions();
  }
}

function updatePackageFee(idx, newFee) {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
  if (appState.packages[idx]) {
    appState.packages[idx].fee = parseInt(newFee, 10) || 0;
    saveState();
    updatePackageSelectOptions();
  }
}

function addNewPackageSetting() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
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
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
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
  const trimmed = String(raw || '').trim();
  if (/^https?:\/\//i.test(trimmed) && typeof sanitizeSafeMapUrl === 'function') {
    if (!sanitizeSafeMapUrl(trimmed)) return null;
  }
  const m = /(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/.exec(trimmed);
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
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;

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

  const accountsResult = collectPaymentAccountsFromSettingsDom();
  if (!accountsResult.valid) {
    showToast(accountsResult.error, "error");
    if (accountsResult.focusEl) accountsResult.focusEl.focus();
    return false;
  }

  appState.settings.clubName = document.getElementById('set-club-name').value.trim() || "Aqua Spartan Swimming Club";
  appState.settings.address = document.getElementById('set-club-address').value.trim();
  appState.settings.phone = document.getElementById('set-club-phone').value.trim();
  appState.settings.adminName = document.getElementById('set-admin-name').value.trim();
  appState.settings.paymentAccounts = accountsResult.accounts;
  appState.settings.paymentAccountsVersion = 1;
  if (typeof syncLegacyBankFieldsFromAccounts === 'function') {
    syncLegacyBankFieldsFromAccounts(appState.settings);
  }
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
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return null;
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
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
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
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;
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
    if (typeof validateOutboundApiUrl === 'function') {
      const check = validateOutboundApiUrl(url);
      if (!check.valid) throw new Error(check.reason);
    }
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

  if (enabledEl) enabledEl.checked = Boolean(cfg.enabled);
  if (providerEl) providerEl.value = cfg.provider || 'fonnte';
  if (urlEl) urlEl.value = cfg.url || '';
}

async function handleSaveWaGatewaySettings(event) {
  if (event) event.preventDefault();
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return false;

  const enabled = Boolean(document.getElementById('set-wa-gw-enabled')?.checked);
  const provider = document.getElementById('set-wa-gw-provider')?.value || 'fonnte';
  const rawUrl = (document.getElementById('set-wa-gw-url')?.value || '').trim();
  let safeUrl = '';
  let filterReason = "Isi URL Backend Proxy WA Gateway yang valid (wajib HTTPS *.workers.dev atau http://localhost / http://127.0.0.1)!";
  if (rawUrl) {
    if (typeof validateWaProxyUrl === 'function') {
      const check = validateWaProxyUrl(rawUrl);
      safeUrl = check.valid ? check.url : '';
      if (!check.valid && check.reason) filterReason = check.reason;
    } else if (typeof sanitizeSafeProxyEndpoint === 'function') {
      safeUrl = sanitizeSafeProxyEndpoint(rawUrl);
    } else {
      safeUrl = rawUrl;
    }
  }

  if ((enabled || rawUrl) && !safeUrl) {
    showToast(filterReason, "error");
    return false;
  }

  const nextCfg = {
    enabled,
    provider,
    url: safeUrl,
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
        ? "✅ Proxy WA Gateway aman aktif! Token tetap tersembunyi di server."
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
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
  const file = event.target.files[0];
  if (!file) return;

  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    showToast("Format logo harus PNG, JPG, atau WEBP (SVG diblokir demi keamanan).", "error");
    return;
  }
  if (file.size > 512 * 1024) {
    showToast("Ukuran file logo maksimal 512 KB.", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const resultUrl = String((e && e.target && e.target.result) || '');
    const valid = typeof validateImageDataUrl === 'function' ? validateImageDataUrl(resultUrl) : resultUrl;
    if (!valid) {
      showToast("Data gambar logo tidak valid.", "error");
      return;
    }
    appState.settings.logo = valid;
    saveState();
    applyClubSettingsUI();
    const preview = document.getElementById('settings-logo-preview');
    if (preview) preview.src = valid;
    showToast("Logo baru berhasil diupload!", "success");
  };
  reader.readAsDataURL(file);
}

function resetOfficialLogo() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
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
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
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
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 15 * 1024 * 1024) {
    showToast("Ukuran file backup maksimal 15 MB.", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const rawParsed = JSON.parse(e.target.result);
      const data = typeof stripDangerousObjectKeys === 'function' ? stripDangerousObjectKeys(rawParsed) : rawParsed;
      if (!data || typeof data !== 'object' || !Array.isArray(data.students) || !Array.isArray(data.payments)) {
        throw new Error("Format file JSON tidak sesuai skema database!");
      }
      if (data.settings && typeof data.settings === 'object') {
        data.settings.logo = getClubLogoSrc(data.settings.logo);
      }
      if (!Array.isArray(data.packages) || data.packages.length === 0) {
        data.packages = JSON.parse(JSON.stringify(DEFAULT_STATE.packages));
      }
      if (!Array.isArray(data.attendance)) {
        data.attendance = [];
      }
      if (confirm("Perhatian: Memulihkan backup akan menimpa seluruh data yang ada saat ini.\nLanjutkan proses restore?")) {
        appState = Object.assign({}, DEFAULT_STATE, data);
        if (typeof normalizeClubSettingsPaymentAccounts === "function") {
          normalizeClubSettingsPaymentAccounts(appState.settings);
        }
        if (typeof normalizeWeeklyCoachSchedule === "function") {
          appState.settings.weeklyCoachSchedule = normalizeWeeklyCoachSchedule(appState.settings && appState.settings.weeklyCoachSchedule);
        }
        if (typeof normalizeStudentList === "function") {
          normalizeStudentList(appState.students);
        }
        if (typeof sortStudentsByIdAsc === "function") {
          sortStudentsByIdAsc(appState.students);
        }
        saveState();
        renderSettings();
        renderDashboard();
        renderStudents();
        renderPayments();
        renderAttendance();
        renderReports();
        if (typeof renderAllCoachScheduleViews === "function") {
          renderAllCoachScheduleViews();
        }
        showToast("Database berhasil dipulihkan secara penuh!", "success");
      }
    } catch (err) {
      alert("Gagal membaca file JSON: " + err.message);
    }
  };
  reader.readAsText(file);
}

function resetToDefaultData() {
  if (typeof requireAdminRole === 'function' && !requireAdminRole()) return;
  const confirmation = prompt("⚠️ PERINGATAN: Ini akan menimpa seluruh data murid, pembayaran, & absensi (termasuk di Cloud Firebase) dengan contoh bawaan awal.\n\nKetik RESET untuk melanjutkan:");
  if (confirmation !== "RESET") {
    if (confirmation !== null) showToast("Reset dibatalkan.", "info");
    return;
  }
  localStorage.removeItem(APP_STORAGE_KEY);
  appState = JSON.parse(JSON.stringify(DEFAULT_STATE));
  if (typeof normalizeClubSettingsPaymentAccounts === "function") {
    normalizeClubSettingsPaymentAccounts(appState.settings);
  }
  if (typeof normalizeWeeklyCoachSchedule === "function") {
    appState.settings.weeklyCoachSchedule = normalizeWeeklyCoachSchedule(appState.settings && appState.settings.weeklyCoachSchedule);
  }
  saveState();
  renderSettings();
  renderDashboard();
  renderStudents();
  renderPayments();
  renderAttendance();
  renderReports();
  if (typeof renderAllCoachScheduleViews === "function") {
    renderAllCoachScheduleViews();
  }
  showToast("Data telah direset ke contoh bawaan.", "info");
}
