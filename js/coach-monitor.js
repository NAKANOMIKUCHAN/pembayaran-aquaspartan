/**
 * Aqua Spartan Swimming Club - Admin Coach Monitor Database, Geofencing & WhatsApp Ringbell Engine
 * Records Coach login date, time, WhatsApp number, place address (reverse-geocoded),
 * checks distance to the club's swimming pool, allows deleting logs, and dispatches
 * WA reminders automatically via configured WA Gateway API or via manual wa.me fallback.
 */

let latestCoachLoginsByDate = {};
let latestCoachContacts = {};
let latestCoachNotifications = {};
let latestWaGatewayConfig = { enabled: false, provider: "fonnte", url: "" };
let latestDetectedLocation = null;
let isAdminMonitorAttached = false;
const resolvingPlaceLogIds = new Set();

const COACH_FALLBACK_URL = "https://nakanomikuchan.github.io/pembayaran-aquaspartan/?mode=pelatih";

function escapeMonitorHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeSafeProxyEndpoint(rawUrl) {
  if (typeof validateWaProxyUrl === "function") {
    const check = validateWaProxyUrl(rawUrl);
    return check.valid ? check.url : "";
  }
  const clean = String(rawUrl || "").trim();
  if (!clean) return "";
  try {
    const parsed = new URL(clean);
    if (parsed.username || parsed.password) return "";
    const host = parsed.hostname.toLowerCase();
    if ((host === "localhost" || host === "127.0.0.1") && (parsed.protocol === "http:" || parsed.protocol === "https:")) {
      return parsed.href;
    }
    if (parsed.protocol === "https:" && host.endsWith(".workers.dev")) return parsed.href;
  } catch (e) {}
  return "";
}

function clearMonitorMemoryForLogout() {
  latestCoachLoginsByDate = {};
  latestCoachContacts = {};
  latestCoachNotifications = {};
  latestWaGatewayConfig = { enabled: false, provider: "fonnte", url: "" };
  resolvingPlaceLogIds.clear();
}

function detachCoachMonitorListeners() {
  isAdminMonitorAttached = false;
}

function getLocalTodaySafe() {
  if (typeof getLocalDateStr === "function") return getLocalDateStr();
  return new Date().toISOString().slice(0, 10);
}

function getLocalClockSafe() {
  if (typeof getLocalTimeStr === "function") return getLocalTimeStr();
  return new Date().toTimeString().slice(0, 8);
}

function toCoachSlug(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "pelatih";
}

function normalizePhoneDisplay(phone) {
  return String(phone || "").trim().replace(/\s+/g, " ");
}

function getCleanWaPhone(phone) {
  if (typeof formatPhoneForWA === "function") {
    return formatPhoneForWA(phone);
  }
  let clean = String(phone || "").replace(/[^0-9]/g, "");
  if (clean.startsWith("0")) clean = "62" + clean.slice(1);
  return clean;
}

function getCoachAttendanceLink() {
  try {
    if (
      typeof window !== "undefined" &&
      window.location &&
      /^https?:/i.test(window.location.protocol) &&
      !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname || "")
    ) {
      return `${window.location.origin}${window.location.pathname}?mode=pelatih`;
    }
  } catch (e) {}
  return COACH_FALLBACK_URL;
}

// =========================================================================
// REVERSE GEOCODING (COORDINATES -> READABLE PLACE / ADDRESS NAME)
// =========================================================================
async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
  if (typeof fetch !== "function") return null;
  if (typeof validateOutboundApiUrl === "function") {
    const check = validateOutboundApiUrl(url);
    if (!check.valid) {
      console.warn("Outbound request blocked by Web & Domain Filtering:", check.reason);
      return null;
    }
  }
  let timer = null;
  let controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  try {
    if (controller) {
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res || !res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function formatNominatimPlace(data) {
  if (!data || typeof data !== "object") return "";
  const addr = data.address || {};
  const primaryName = data.name || addr.amenity || addr.leisure || addr.building || addr.shop || addr.road || "";
  const district = addr.suburb || addr.village || addr.neighbourhood || addr.city_district || "";
  const city = addr.city || addr.town || addr.municipality || addr.county || addr.state || "";

  const parts = [];
  [primaryName, addr.road, district, city].forEach(part => {
    const clean = String(part || "").trim();
    if (clean && !parts.some(p => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
  });
  if (parts.length > 0) return parts.slice(0, 3).join(", ");
  return String(data.display_name || "").split(",").slice(0, 3).join(",").trim();
}

function formatBigDataCloudPlace(data) {
  if (!data || typeof data !== "object") return "";
  const parts = [];
  [data.locality, data.city, data.principalSubdivision].forEach(part => {
    const clean = String(part || "").trim();
    if (clean && !parts.some(p => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
  });
  return parts.join(", ");
}

async function resolvePlaceNameFromCoords(lat, lng) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return "";

  const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1&accept-language=id`;
  const nomData = await fetchJsonWithTimeout(nomUrl, 4500);
  const nomPlace = formatNominatimPlace(nomData);
  if (nomPlace) return nomPlace;

  const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=id`;
  const bdcData = await fetchJsonWithTimeout(bdcUrl, 4500);
  return formatBigDataCloudPlace(bdcData);
}

async function detectLocationViaIp() {
  const tz = (typeof Intl !== "undefined" && Intl.DateTimeFormat)
    ? (Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta")
    : "Asia/Jakarta";

  const ipWho = await fetchJsonWithTimeout("https://ipwho.is/", 4000);
  if (ipWho && ipWho.success !== false && (ipWho.city || ipWho.region)) {
    const parts = [ipWho.city, ipWho.region, ipWho.country].filter(Boolean);
    const lat = Number.isFinite(Number(ipWho.latitude)) ? Number(Number(ipWho.latitude).toFixed(6)) : null;
    const lng = Number.isFinite(Number(ipWho.longitude)) ? Number(Number(ipWho.longitude).toFixed(6)) : null;
    const placeName = `${parts.join(", ")} (Deteksi Jaringan IP)`;
    return {
      status: "ip_detected",
      source: "ip",
      placeName,
      locationText: placeName,
      latitude: lat,
      longitude: lng,
      accuracy: null,
      mapUrl: (lat !== null && lng !== null) ? `https://www.google.com/maps?q=${lat},${lng}` : "",
      timezone: tz
    };
  }

  const geoJs = await fetchJsonWithTimeout("https://get.geojs.io/v1/ip/geo.json", 4000);
  if (geoJs && (geoJs.city || geoJs.region || geoJs.country)) {
    const parts = [geoJs.city, geoJs.region, geoJs.country].filter(Boolean);
    const lat = Number.isFinite(Number(geoJs.latitude)) ? Number(Number(geoJs.latitude).toFixed(6)) : null;
    const lng = Number.isFinite(Number(geoJs.longitude)) ? Number(Number(geoJs.longitude).toFixed(6)) : null;
    const placeName = `${parts.join(", ")} (Deteksi Jaringan IP)`;
    return {
      status: "ip_detected",
      source: "ip",
      placeName,
      locationText: placeName,
      latitude: lat,
      longitude: lng,
      accuracy: null,
      mapUrl: (lat !== null && lng !== null) ? `https://www.google.com/maps?q=${lat},${lng}` : "",
      timezone: tz
    };
  }

  return null;
}

function getCurrentPositionAsync(opts) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") {
      reject({ code: 0, message: "unsupported" });
      return;
    }
    try {
      navigator.geolocation.getCurrentPosition(resolve, reject, opts);
    } catch (e) {
      reject({ code: 0, message: e && e.message });
    }
  });
}

async function requestBrowserGpsWithFallback() {
  try {
    return await getCurrentPositionAsync({ enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 });
  } catch (err1) {
    // Only skip fallback retry if user explicitly denied permission (code 1)
    if (err1 && err1.code === 1) throw err1;
    // Fast Wi-Fi / cell tower retry works reliably indoors and on laptops
    return await getCurrentPositionAsync({ enableHighAccuracy: false, timeout: 5500, maximumAge: 180000 });
  }
}

async function getGeoPermissionState() {
  try {
    if (typeof navigator !== "undefined" && navigator.permissions && typeof navigator.permissions.query === "function") {
      const res = await navigator.permissions.query({ name: "geolocation" });
      return res && res.state ? res.state : "prompt";
    }
  } catch (e) {}
  return "prompt";
}

function updateLoginLocationBadgeUI(loc) {
  const textEl = typeof document !== "undefined" ? document.getElementById("login-location-text") : null;
  const gpsBtn = typeof document !== "undefined" ? document.getElementById("login-gps-btn") : null;
  if (!textEl) return;

  if (!loc) {
    textEl.textContent = "📍 Mendeteksi lokasi perangkat...";
    return;
  }

  if (loc.source === "gps") {
    textEl.textContent = `📍 GPS Akurat: ${loc.locationText}`;
    if (gpsBtn) gpsBtn.style.display = "none";
  } else if (loc.source === "ip") {
    textEl.textContent = `🌐 Wilayah Terdeteksi: ${loc.placeName || loc.locationText}`;
    if (gpsBtn) gpsBtn.style.display = "inline-flex";
  } else {
    textEl.textContent = `📍 ${loc.locationText}`;
    if (gpsBtn) gpsBtn.style.display = "inline-flex";
  }
}

async function detectDeviceLocationSmart(options = {}) {
  const promptGpsIfUnset = Boolean(options.promptGpsIfUnset);
  const onUpdate = typeof options.onUpdate === "function" ? options.onUpdate : () => {};
  const tz = (typeof Intl !== "undefined" && Intl.DateTimeFormat)
    ? (Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta")
    : "Asia/Jakarta";

  const permState = await getGeoPermissionState();
  const canTryGps = permState === "granted" || (promptGpsIfUnset && permState !== "denied");

  if (!canTryGps) {
    const ipLoc = await detectLocationViaIp();
    if (ipLoc) {
      latestDetectedLocation = ipLoc;
      updateLoginLocationBadgeUI(ipLoc);
      onUpdate(ipLoc);
      return ipLoc;
    }
    const deniedLoc = {
      status: permState === "denied" ? "denied" : "unavailable",
      source: "none",
      placeName: "",
      locationText: permState === "denied"
        ? `Izin GPS ditolak (${tz}) — klik Aktifkan GPS atau cek setelan browser`
        : `Lokasi GPS belum diizinkan (${tz})`,
      latitude: null,
      longitude: null,
      accuracy: null,
      mapUrl: ""
    };
    updateLoginLocationBadgeUI(deniedLoc);
    onUpdate(deniedLoc);
    return deniedLoc;
  }

  // Run IP baseline immediately so a location shows right away if GPS takes a few seconds
  let gotGps = false;
  detectLocationViaIp().then(ipLoc => {
    if (!gotGps && ipLoc) {
      if (!latestDetectedLocation || latestDetectedLocation.source !== "gps") {
        latestDetectedLocation = ipLoc;
        updateLoginLocationBadgeUI(ipLoc);
      }
      onUpdate(ipLoc);
    }
  });

  try {
    const pos = await requestBrowserGpsWithFallback();
    gotGps = true;
    const coords = pos && pos.coords ? pos.coords : {};
    const lat = Number(Number(coords.latitude || 0).toFixed(6));
    const lng = Number(Number(coords.longitude || 0).toFixed(6));
    const acc = Math.round(Number(coords.accuracy || 0));
    const mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;

    const prelimLoc = {
      status: "granted",
      source: "gps",
      placeName: "",
      locationText: `GPS terdeteksi (±${acc} m), membaca nama tempat...`,
      latitude: lat,
      longitude: lng,
      accuracy: acc,
      mapUrl
    };
    latestDetectedLocation = prelimLoc;
    updateLoginLocationBadgeUI(prelimLoc);
    onUpdate(prelimLoc);

    const placeName = await resolvePlaceNameFromCoords(lat, lng);
    const finalLoc = Object.assign({}, prelimLoc, {
      placeName: placeName || "",
      locationText: placeName || `Lokasi GPS aktif (±${acc} m)`
    });
    latestDetectedLocation = finalLoc;
    updateLoginLocationBadgeUI(finalLoc);
    onUpdate(finalLoc);
    return finalLoc;
  } catch (err) {
    const isDenied = err && err.code === 1;
    const ipLoc = await detectLocationViaIp();
    if (ipLoc) {
      latestDetectedLocation = ipLoc;
      updateLoginLocationBadgeUI(ipLoc);
      onUpdate(ipLoc);
      return ipLoc;
    }
    const errLoc = {
      status: isDenied ? "denied" : "unavailable",
      source: "none",
      placeName: "",
      locationText: isDenied
        ? `Izin lokasi ditolak perangkat (${tz})`
        : `Lokasi GPS tidak aktif / offline (${tz})`,
      latitude: null,
      longitude: null,
      accuracy: null,
      mapUrl: ""
    };
    latestDetectedLocation = errLoc;
    updateLoginLocationBadgeUI(errLoc);
    onUpdate(errLoc);
    return errLoc;
  }
}

function detectLocationOnLoginScreen(promptGps = false) {
  return detectDeviceLocationSmart({ promptGpsIfUnset: promptGps });
}

// =========================================================================
// POOL GEOFENCE DISTANCE CALCULATOR (HAVERSINE)
// =========================================================================
function calcDistanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = deg => (Number(deg) * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistanceIndo(meters) {
  const m = Math.round(Number(meters) || 0);
  if (m < 1000) return `${m} m`;
  return `${(m / 1000).toFixed(1).replace(/\.0$/, "")} km`;
}

function evaluateCoachPoolPresence(log) {
  if (log && (log.locationSource === "ip" || log.locationStatus === "ip_detected")) {
    return {
      status: "ip_estimate",
      badgeHtml: `<span class="badge badge-package" title="Deteksi jaringan IP hanya perkiraan kota. Aktifkan GPS untuk mengecek radius kolam.">🌐 Perkiraan IP (Aktifkan GPS untuk cek kolam)</span>`
    };
  }

  const s = (typeof appState !== "undefined" && appState && appState.settings) ? appState.settings : {};
  const poolLat = s.poolLat !== null && s.poolLat !== undefined && s.poolLat !== "" ? Number(s.poolLat) : NaN;
  const poolLng = s.poolLng !== null && s.poolLng !== undefined && s.poolLng !== "" ? Number(s.poolLng) : NaN;
  const radius = Math.max(20, Number(s.poolRadiusMeters) || 200);
  const poolName = String(s.poolName || "Kolam Renang").trim();

  if (!Number.isFinite(poolLat) || !Number.isFinite(poolLng)) {
    return {
      status: "unconfigured",
      badgeHtml: `<span class="badge badge-inactive" title="Atur titik lokasi kolam di tab Pengaturan">📍 Titik kolam belum diatur</span>`
    };
  }

  const logLat = log && log.latitude !== null && log.latitude !== undefined ? Number(log.latitude) : NaN;
  const logLng = log && log.longitude !== null && log.longitude !== undefined ? Number(log.longitude) : NaN;
  if (!Number.isFinite(logLat) || !Number.isFinite(logLng)) {
    return {
      status: "no_gps",
      badgeHtml: `<span class="badge badge-inactive">GPS tidak aktif</span>`
    };
  }

  const dist = Math.round(calcDistanceMeters(poolLat, poolLng, logLat, logLng));
  const distText = formatDistanceIndo(dist);
  if (dist <= radius) {
    return {
      status: "at_pool",
      distanceMeters: dist,
      badgeHtml: `<span class="badge badge-paid">✅ Di ${escapeMonitorHtml(poolName)} (±${escapeMonitorHtml(distText)})</span>`
    };
  }

  return {
    status: "outside_pool",
    distanceMeters: dist,
    badgeHtml: `<span class="badge badge-unpaid">⚠️ Di Luar Kolam (${escapeMonitorHtml(distText)} dari kolam)</span>`
  };
}

// =========================================================================
// COACH LOGIN RECORD & GPS + PLACE TRACKING
// =========================================================================
function createCoachLoginRecord(coachName, coachPhone = "", coachUid = "") {
  const now = new Date();
  const loginDate = getLocalTodaySafe();
  const loginTime = getLocalClockSafe();
  const tz = (typeof Intl !== "undefined" && Intl.DateTimeFormat)
    ? (Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta")
    : "Asia/Jakarta";
  const devId = typeof getOrCreateDeviceId === "function" ? getOrCreateDeviceId() : `dev_${now.getTime()}`;
  const cleanName = String(coachName || "").trim() || "Pelatih Kolam";
  const cleanPhone = normalizePhoneDisplay(coachPhone);
  const activeSession = typeof getActiveSession === "function" ? getActiveSession() : null;
  const resolvedUid = String(coachUid || (activeSession && activeSession.uid) || "").trim();

  const cached = latestDetectedLocation;
  const safeMap = (cached && cached.mapUrl && typeof sanitizeSafeMapUrl === "function")
    ? sanitizeSafeMapUrl(cached.mapUrl)
    : ((cached && cached.mapUrl) || "");

  return {
    id: `cl_${now.getTime()}_${devId.slice(0, 10)}`,
    coachUid: resolvedUid,
    coachName: cleanName,
    coachSlug: toCoachSlug(cleanName),
    coachPhone: cleanPhone,
    coachCheckinStatus: "Sudah Absen",
    loginCheckinAt: now.getTime(),
    loginCheckinTime: loginTime,
    loginDate,
    loginTime,
    loginAt: now.getTime(),
    lastSeenAt: now.getTime(),
    lastAttendanceAt: null,
    lastAttendanceTime: "",
    deviceId: devId,
    deviceLabel: typeof getDeviceLabel === "function" ? getDeviceLabel() : "Perangkat Web",
    userAgent: (typeof navigator !== "undefined" && navigator.userAgent ? navigator.userAgent : "").slice(0, 180),
    timezone: tz,
    locationStatus: (cached && cached.status) || "checking",
    locationSource: (cached && cached.source) || "",
    locationText: (cached && cached.locationText) || `Mendeteksi lokasi perangkat (${tz})...`,
    placeName: (cached && cached.placeName) || "",
    latitude: (cached && cached.latitude !== undefined) ? cached.latitude : null,
    longitude: (cached && cached.longitude !== undefined) ? cached.longitude : null,
    accuracy: (cached && cached.accuracy !== undefined) ? cached.accuracy : null,
    mapUrl: safeMap
  };
}

function showCoachCheckinConfirmationScreen(session, logEntry) {
  const nameEl = document.getElementById("checkin-coach-name");
  const dtEl = document.getElementById("checkin-coach-datetime");
  const locEl = document.getElementById("checkin-coach-location");

  const displayDate = logEntry && logEntry.loginDate
    ? (typeof formatDateIndo === "function" ? formatDateIndo(logEntry.loginDate) : logEntry.loginDate)
    : getLocalTodaySafe();
  const displayTime = (logEntry && logEntry.loginTime) || getLocalClockSafe();

  if (nameEl) nameEl.textContent = (session && session.displayName) || (logEntry && logEntry.coachName) || "Pelatih";
  if (dtEl) dtEl.textContent = `${displayDate} • Jam ${displayTime}`;
  if (locEl) locEl.textContent = (logEntry && logEntry.locationText) || "Mendeteksi lokasi perangkat...";

  if (typeof document !== "undefined" && document.body && document.body.classList) {
    document.body.classList.add("coach-checkin-pending");
  }
}

function proceedFromCoachCheckinToStudents() {
  if (typeof document !== "undefined" && document.body && document.body.classList) {
    document.body.classList.remove("coach-checkin-pending");
  }
  if (typeof renderAttendance === "function") renderAttendance();
  if (typeof switchTab === "function") switchTab("attendance");
}

function loadPendingCoachLoginLog() {
  try {
    const raw = localStorage.getItem(PENDING_COACH_LOGIN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function savePendingCoachLoginLog(entry) {
  try {
    if (entry) {
      localStorage.setItem(PENDING_COACH_LOGIN_KEY, JSON.stringify(entry));
    }
  } catch (e) {}
}

function clearPendingCoachLoginLog() {
  try {
    localStorage.removeItem(PENDING_COACH_LOGIN_KEY);
  } catch (e) {}
}

async function pushCoachLoginLogEntry(entry) {
  if (!entry || !entry.loginDate || !entry.id) return false;
  savePendingCoachLoginLog(entry);
  try {
    const db = (typeof firebaseDb !== "undefined" && firebaseDb) ? firebaseDb : await ensureFirebaseReady();
    if (!db || !isFirebaseConnected) return false;
    const activeSession = typeof getActiveSession === "function" ? getActiveSession() : null;
    if (!entry.coachUid && activeSession && activeSession.uid) {
      entry.coachUid = activeSession.uid;
    }
    await db.ref(`${COACH_LOGINS_PATH}/${entry.loginDate}/${entry.id}`).update(entry);
    if (entry.coachPhone && typeof isAdminRole === "function" && isAdminRole()) {
      const slug = entry.coachSlug || toCoachSlug(entry.coachName);
      db.ref(`${COACH_CONTACTS_PATH}/${slug}`).update({
        coachName: entry.coachName,
        coachPhone: entry.coachPhone,
        updatedAt: Date.now()
      }).catch(() => {});
    }
    clearPendingCoachLoginLog();
    return true;
  } catch (err) {
    console.warn("Coach login log sync deferred:", err.message);
    return false;
  }
}

function flushPendingCoachLoginLog() {
  const pending = loadPendingCoachLoginLog();
  if (!pending) return Promise.resolve(false);
  return pushCoachLoginLogEntry(pending);
}

function updateCoachLogLocationFields(entry, patch) {
  Object.assign(entry, patch);
  const pending = loadPendingCoachLoginLog();
  if (pending && pending.id === entry.id) {
    Object.assign(pending, patch);
    savePendingCoachLoginLog(pending);
  }
  const checkinLocEl = typeof document !== "undefined" ? document.getElementById("checkin-coach-location") : null;
  if (checkinLocEl && entry.locationText) {
    checkinLocEl.textContent = entry.locationText;
  }
  if (typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected) {
    firebaseDb.ref(`${COACH_LOGINS_PATH}/${entry.loginDate}/${entry.id}`).update(patch).catch(() => {});
  } else {
    pushCoachLoginLogEntry(entry);
  }
}

function buildCoachLocationPatch(loc) {
  if (!loc) return null;
  const safeMap = (loc.mapUrl && typeof sanitizeSafeMapUrl === "function")
    ? sanitizeSafeMapUrl(loc.mapUrl)
    : (loc.mapUrl || "");
  return {
    locationStatus: loc.status || "unavailable",
    locationSource: loc.source || "",
    placeName: loc.placeName || "",
    locationText: loc.locationText || "Lokasi tidak tersedia",
    latitude: (loc.latitude !== undefined) ? loc.latitude : null,
    longitude: (loc.longitude !== undefined) ? loc.longitude : null,
    accuracy: (loc.accuracy !== undefined) ? loc.accuracy : null,
    mapUrl: safeMap
  };
}

function captureAndSyncCoachLocation(entry) {
  if (!entry) return Promise.resolve(null);
  let lockedGps = entry.locationSource === "gps";

  return detectDeviceLocationSmart({
    promptGpsIfUnset: true,
    onUpdate: (loc) => {
      if (!loc) return;
      if (loc.source === "gps") {
        lockedGps = true;
      } else if (lockedGps) {
        return;
      } else if ((entry.locationSource === "ip" || entry.locationSource === "gps") && loc.source === "none") {
        return;
      }
      const patch = buildCoachLocationPatch(loc);
      if (patch) {
        updateCoachLogLocationFields(entry, patch);
      }
    }
  });
}

function startCoachLocationAndLogSync(entry) {
  pushCoachLoginLogEntry(entry);
  return captureAndSyncCoachLocation(entry);
}

function syncAdminDeviceLocation(accountId, devId) {
  if (!accountId || !devId) return Promise.resolve(null);
  let lockedGps = Boolean(latestDetectedLocation && latestDetectedLocation.source === "gps");

  return detectDeviceLocationSmart({
    promptGpsIfUnset: true,
    onUpdate: (loc) => {
      if (!loc) return;
      if (loc.source === "gps") {
        lockedGps = true;
      } else if (lockedGps) {
        return;
      } else if (loc.source === "none") {
        return;
      }
      const safeMap = (loc.mapUrl && typeof sanitizeSafeMapUrl === "function")
        ? sanitizeSafeMapUrl(loc.mapUrl)
        : (loc.mapUrl || "");
      const applyUpdate = (db) => {
        if (!db) return;
        db.ref(`${ADMIN_DEVICES_PATH}/${accountId}__${devId}`).update({
          locationText: loc.locationText || "",
          locationSource: loc.source || "",
          placeName: loc.placeName || "",
          mapUrl: safeMap,
          latitude: (loc.latitude !== undefined) ? loc.latitude : null,
          longitude: (loc.longitude !== undefined) ? loc.longitude : null,
          lastSeenAt: Date.now()
        }).catch(() => {});
      };
      if (typeof firebaseDb !== "undefined" && firebaseDb) {
        applyUpdate(firebaseDb);
      } else if (typeof ensureFirebaseReady === "function") {
        ensureFirebaseReady().then(applyUpdate).catch(() => {});
      }
    }
  });
}

function touchCoachAttendanceHeartbeat() {
  if (typeof getActiveSession !== "function") return;
  const session = getActiveSession();
  if (!session || session.roleType !== "pelatih") return;
  if (!session.coachLoginDate || !session.coachLogId) return;
  if (typeof firebaseDb === "undefined" || !firebaseDb || !isFirebaseConnected) return;

  firebaseDb.ref(`${COACH_LOGINS_PATH}/${session.coachLoginDate}/${session.coachLogId}`).update({
    lastSeenAt: Date.now(),
    lastAttendanceAt: Date.now(),
    lastAttendanceTime: getLocalClockSafe()
  }).catch(() => {});
}

// Backfill place names for logs that only have raw lat/lng
function hydrateMissingPlaceNames(logs) {
  let scheduled = 0;
  (logs || []).forEach(l => {
    if (scheduled >= 3) return;
    if (!l || l.placeName || !Number.isFinite(Number(l.latitude)) || !Number.isFinite(Number(l.longitude))) return;
    if (resolvingPlaceLogIds.has(l.id)) return;

    resolvingPlaceLogIds.add(l.id);
    scheduled++;
    resolvePlaceNameFromCoords(l.latitude, l.longitude).then(place => {
      if (!place) return;
      l.placeName = place;
      l.locationText = place;
      if (typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected && l.loginDate && l.id) {
        firebaseDb.ref(`${COACH_LOGINS_PATH}/${l.loginDate}/${l.id}`).update({
          placeName: place,
          locationText: place
        }).catch(() => {});
      }
      renderCoachMonitorPanel();
    });
  });
}

// =========================================================================
// ADMIN REAL-TIME MONITOR DATABASE, DELETE LOGS & WHATSAPP RINGBELL
// =========================================================================
function attachAdminMonitorListeners(db) {
  if (!db || isAdminMonitorAttached) return;
  if (typeof isAdminRole === "function" && !isAdminRole()) return;
  isAdminMonitorAttached = true;

  db.ref(COACH_LOGINS_PATH).limitToLast(30).on("value", (snap) => {
    latestCoachLoginsByDate = snap.val() || {};
    renderCoachMonitorPanel();
    renderDashboardCoachSummary();
  }, (err) => {
    console.warn("Admin monitor coachLogins read error:", err);
  });

  db.ref(COACH_CONTACTS_PATH).on("value", (snap) => {
    latestCoachContacts = snap.val() || {};
    renderCoachMonitorPanel();
  }, (err) => {
    console.warn("Admin monitor coachContacts read error:", err);
  });

  db.ref(COACH_NOTIFICATIONS_PATH).limitToLast(25).on("value", (snap) => {
    latestCoachNotifications = snap.val() || {};
    renderCoachNotificationsHistory();
  }, (err) => {
    console.warn("Admin monitor coachNotifications read error:", err);
  });

  db.ref(WA_GATEWAY_PATH).on("value", (snap) => {
    const val = snap.val();
    if (val && typeof val === "object") {
      latestWaGatewayConfig = {
        enabled: Boolean(val.enabled),
        provider: val.provider || "fonnte",
        url: sanitizeSafeProxyEndpoint(val.url)
      };
    } else {
      latestWaGatewayConfig = { enabled: false, provider: "fonnte", url: "" };
    }
    if (typeof renderWaGatewaySettingsInputs === "function") {
      renderWaGatewaySettingsInputs();
    }
  }, (err) => {
    console.warn("Admin WA gateway config read error:", err);
  });
}

function getCoachLoginsForDate(dateStr) {
  const bucket = (latestCoachLoginsByDate && latestCoachLoginsByDate[dateStr]) || {};
  return Object.values(bucket)
    .filter(item => item && typeof item === "object")
    .sort((a, b) => (Number(b.loginAt) || 0) - (Number(a.loginAt) || 0));
}

function resolveCoachPhoneForLog(log) {
  if (!log) return "";
  if (log.coachPhone && String(log.coachPhone).trim()) {
    return normalizePhoneDisplay(log.coachPhone);
  }
  if (log.coachUid && typeof latestCoachAccounts !== "undefined" && latestCoachAccounts && latestCoachAccounts[log.coachUid]) {
    const accPhone = latestCoachAccounts[log.coachUid].phone;
    if (accPhone && String(accPhone).trim()) return normalizePhoneDisplay(accPhone);
  }
  const slug = log.coachSlug || toCoachSlug(log.coachName);
  const saved = latestCoachContacts && latestCoachContacts[slug];
  return saved && saved.coachPhone ? normalizePhoneDisplay(saved.coachPhone) : "";
}

function renderDashboardCoachSummary() {
  const todayStr = getLocalTodaySafe();
  const logs = getCoachLoginsForDate(todayStr);

  const countEl = document.getElementById("dash-coach-today-count");
  const namesEl = document.getElementById("dash-coach-today-names");
  if (countEl) {
    countEl.textContent = `${logs.length} Login`;
  }
  if (namesEl) {
    if (logs.length === 0) {
      namesEl.textContent = "Belum ada pelatih masuk hari ini";
    } else {
      const uniqueNames = [];
      logs.forEach(l => {
        const label = `${l.coachName} (${(l.loginTime || "").slice(0, 5)})`;
        if (!uniqueNames.some(x => x.startsWith(l.coachName + " ("))) uniqueNames.push(label);
      });
      namesEl.textContent = uniqueNames.slice(0, 4).join(" • ");
    }
  }
}

function formatReadableLocationCell(log) {
  if (log.placeName) return log.placeName;
  const txt = String(log.locationText || "").trim();
  // Avoid displaying bare lat,lng coordinates when readable text is absent
  if (/^-?\d+\.\d+\s*,\s*-?\d+\.\d+/.test(txt)) {
    return "Lokasi GPS terdeteksi (klik Peta)";
  }
  return txt || "Lokasi tidak tersedia";
}

function renderCoachMonitorPanel() {
  if (typeof renderMonitorWeeklySchedule === "function") {
    renderMonitorWeeklySchedule();
  }
  const dateInput = document.getElementById("monitor-coach-date");
  const tbody = document.getElementById("coach-monitor-tbody");
  if (!tbody) return;

  const todayStr = getLocalTodaySafe();
  if (dateInput && !dateInput.value) {
    dateInput.value = todayStr;
  }
  const selectedDate = (dateInput && dateInput.value) ? dateInput.value : todayStr;
  const logs = getCoachLoginsForDate(selectedDate);

  hydrateMissingPlaceNames(logs);

  const linkPreviewEl = document.getElementById("coach-wa-link-preview");
  if (linkPreviewEl) {
    linkPreviewEl.textContent = getCoachAttendanceLink();
  }

  const poolBannerTextEl = document.getElementById("monitor-pool-banner-text");
  const poolMapLinkEl = document.getElementById("monitor-pool-map-link");
  if (poolBannerTextEl) {
    const s = (typeof appState !== "undefined" && appState && appState.settings) ? appState.settings : {};
    const pName = s.poolName || "Kolam Renang Oasis Swimming Pool";
    const pAddr = s.poolAddress || s.address || "Jalan Al-Hawi Kav. Henkel, RT.01/RW.08, Pd. Rajeg, Kec. Cibinong, Kabupaten Bogor, Jawa Barat 16914";
    const pRad = Math.max(20, Number(s.poolRadiusMeters) || 250);
    poolBannerTextEl.textContent = `${pName} — ${pAddr} (Radius ${pRad} m)`;
    if (poolMapLinkEl) {
      const pLat = s.poolLat !== null && s.poolLat !== undefined && s.poolLat !== "" ? Number(s.poolLat) : NaN;
      const pLng = s.poolLng !== null && s.poolLng !== undefined && s.poolLng !== "" ? Number(s.poolLng) : NaN;
      if (Number.isFinite(pLat) && Number.isFinite(pLng)) {
        poolMapLinkEl.href = `https://www.google.com/maps?q=${pLat},${pLng}`;
        poolMapLinkEl.style.display = "inline";
      } else {
        poolMapLinkEl.style.display = "none";
      }
    }
  }

  const gwBannerEl = document.getElementById("coach-wa-mode-badge");
  if (gwBannerEl) {
    const isAuto = Boolean(latestWaGatewayConfig && latestWaGatewayConfig.enabled && latestWaGatewayConfig.url);
    gwBannerEl.textContent = isAuto
      ? "⚡ Mode Otomatis Aktif (Kirim Langsung via WA Gateway Tanpa Keluar Web)"
      : "📲 Mode Link WhatsApp (Klik Ringbell -> Buka WA + Link Web • Aktifkan WA Gateway di Pengaturan untuk kirim otomatis)";
    gwBannerEl.className = isAuto ? "badge badge-paid" : "badge badge-package";
  }

  const attSessions = (typeof appState !== "undefined" && Array.isArray(appState.attendance))
    ? appState.attendance.filter(a => a.date === selectedDate && a.records && Object.keys(a.records).length > 0)
    : [];

  const uniqueDevices = new Set(logs.map(l => l.deviceId).filter(Boolean));
  const countEl = document.getElementById("stat-coach-logins-count");
  const devCountEl = document.getElementById("stat-coach-devices-count");
  const attStatusEl = document.getElementById("stat-coach-att-status");
  const checkedInCount = logs.filter(l => l.coachCheckinStatus === "Sudah Absen" || Boolean(l.loginCheckinAt) || Boolean(l.loginTime)).length;

  if (countEl) countEl.textContent = `${logs.length} Kali Masuk`;
  if (devCountEl) devCountEl.textContent = `${uniqueDevices.size} Perangkat`;
  if (attStatusEl) {
    attStatusEl.textContent = checkedInCount > 0 ? `${checkedInCount} Pelatih Sudah Absen` : "Belum Ada Absen";
  }

  // Populate quick WA form coach target dropdown
  const targetSel = document.getElementById("coach-wa-target");
  if (targetSel) {
    const prevVal = targetSel.value || "";
    const todayLogs = getCoachLoginsForDate(todayStr);
    const pool = todayLogs.length > 0 ? todayLogs : logs;
    const seenKeys = new Set();
    let opts = "";
    pool.forEach(l => {
      const key = `${l.loginDate}::${l.id}`;
      const slug = l.coachSlug || toCoachSlug(l.coachName);
      if (seenKeys.has(slug)) return;
      seenKeys.add(slug);
      const phoneLabel = resolveCoachPhoneForLog(l) || "Belum ada WA";
      opts += `<option value="${escapeMonitorHtml(key)}">${escapeMonitorHtml(l.coachName)} (${escapeMonitorHtml(phoneLabel)})</option>`;
    });
    opts += `<option value="manual">+ Masukkan Nomor WA Manual...</option>`;
    targetSel.innerHTML = opts;
    if (prevVal && Array.from(targetSel.options).some(o => o.value === prevVal)) {
      targetSel.value = prevVal;
    }
    if (typeof onCoachWaTargetChange === "function") {
      onCoachWaTargetChange();
    }
  }

  if (logs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center;padding:34px;color:var(--slate-500);">
          <div style="font-size:1.8rem;margin-bottom:6px;">📋</div>
          <div style="font-weight:600;">Belum ada catatan pelatih login pada tanggal ${escapeMonitorHtml(typeof formatDateIndo === "function" ? formatDateIndo(selectedDate) : selectedDate)}.</div>
          <div style="font-size:0.78rem;margin-top:4px;">Saat pelatih masuk lewat tab Mode Pelatih, nama, No. WA, tanggal, jam, perangkat, dan nama lokasi otomatis tercatat di sini.</div>
        </td>
      </tr>
    `;
    renderCoachNotificationsHistory();
    return;
  }

  const nowMs = Date.now();
  tbody.innerHTML = logs.map(l => {
    const dateLabel = typeof formatDateIndo === "function" ? formatDateIndo(l.loginDate) : l.loginDate;
    const accountsReady = typeof hasCoachAccountsLoaded === "function" && hasCoachAccountsLoaded();
    const matchedCoachAccount = (accountsReady && l.coachUid && typeof latestCoachAccounts !== "undefined" && latestCoachAccounts)
      ? latestCoachAccounts[l.coachUid]
      : undefined;
    const isCoachDeleted = Boolean(accountsReady && l.coachUid && !matchedCoachAccount);
    const isCoachRevoked = Boolean(matchedCoachAccount && matchedCoachAccount.active !== true);
    const isRecent = !isCoachDeleted && !isCoachRevoked &&
      (nowMs - (Number(l.lastSeenAt) || Number(l.loginAt) || 0)) < 20 * 60 * 1000 &&
      l.loginDate === todayStr;
    const coachAccountStatusBadge = isCoachDeleted
      ? `<span class="badge badge-unpaid" style="font-size:0.68rem;">Akun Dihapus</span>`
      : (isCoachRevoked
        ? `<span class="badge badge-unpaid" style="font-size:0.68rem;">Akses Dicabut</span>`
        : (isRecent ? `<span class="badge badge-paid" style="font-size:0.68rem;">Aktif</span>` : ""));
    const coachPhone = resolveCoachPhoneForLog(l);
    const presence = evaluateCoachPoolPresence(l);
    const placeLabel = formatReadableLocationCell(l);

    const coachAttMatch = attSessions.some(a =>
      String(a.coach || "").trim().toLowerCase() === String(l.coachName || "").trim().toLowerCase()
    );
    const coachCheckedIn = l.coachCheckinStatus === "Sudah Absen" || Boolean(l.loginCheckinAt) || Boolean(l.loginTime);
    const studentAttDone = Boolean(l.lastAttendanceAt) || coachAttMatch;
    const attBadge = coachCheckedIn
      ? `<span class="badge badge-paid">✓ Sudah Absen${l.loginCheckinTime || l.loginTime ? ` (${escapeMonitorHtml(l.loginCheckinTime || l.loginTime)})` : ""}</span>
         <div style="font-size:0.72rem;color:${studentAttDone ? "var(--emerald-600)" : "var(--slate-500)"};margin-top:4px;font-weight:600;">
           ${studentAttDone ? `📋 Absen murid terisi${l.lastAttendanceTime ? ` (${escapeMonitorHtml(l.lastAttendanceTime)})` : ""}` : "📋 Belum input daftar murid"}
         </div>`
      : `<span class="badge badge-unpaid">⏳ Belum Absen</span>`;

    const safeMapUrl = (typeof sanitizeSafeMapUrl === "function") ? sanitizeSafeMapUrl(l.mapUrl) : "";
    const mapBtn = safeMapUrl
      ? `<a href="${escapeMonitorHtml(safeMapUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline" style="margin-top:5px;display:inline-flex;">🗺️ Buka Peta</a>`
      : "";

    const escDateAttr = escapeMonitorHtml(l.loginDate || "");
    const escIdAttr = escapeMonitorHtml(l.id || "");

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="color:var(--navy-950);">${escapeMonitorHtml(l.coachName)}</strong>
            ${coachAccountStatusBadge}
          </div>
          <div style="font-size:0.76rem;color:var(--slate-600);margin-top:2px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>📱 ${coachPhone ? escapeMonitorHtml(coachPhone) : "<em style='color:var(--amber-600);'>Nomor WA belum diisi</em>"}</span>
            <button type="button" class="btn btn-sm btn-outline" style="padding:1px 6px;font-size:0.68rem;" data-log-date="${escDateAttr}" data-log-id="${escIdAttr}" onclick="editCoachLogPhone(this.getAttribute('data-log-date'), this.getAttribute('data-log-id'))" title="Isi / Ubah No. WA Pelatih">
              ✏️
            </button>
          </div>
        </td>
        <td>
          <div style="font-weight:600;color:var(--navy-900);">${escapeMonitorHtml(dateLabel)}</div>
          <div style="font-size:0.82rem;font-weight:700;color:#0284c7;">🕒 ${escapeMonitorHtml(l.loginTime || "-")}</div>
        </td>
        <td>
          <div style="font-weight:600;">${escapeMonitorHtml(l.deviceLabel || "-")}</div>
          <div style="font-size:0.7rem;color:var(--slate-500);font-family:monospace;">${escapeMonitorHtml((l.deviceId || "").slice(0, 14))}</div>
        </td>
        <td style="min-width:210px;">
          <div style="font-size:0.8rem;font-weight:600;color:var(--navy-950);line-height:1.35;">📍 ${escapeMonitorHtml(placeLabel)}</div>
          <div style="margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${presence.badgeHtml}
          </div>
          ${mapBtn}
        </td>
        <td>${attBadge}</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-whatsapp btn-ringbell" data-log-date="${escDateAttr}" data-log-id="${escIdAttr}" onclick="sendCoachWhatsAppRingbell(this.getAttribute('data-log-date'), this.getAttribute('data-log-id'))" title="Kirim peringatan belum absen &amp; link web ke WhatsApp pelatih">
              🔔 Ingatkan WA
            </button>
            <button type="button" class="btn btn-sm btn-danger-outline" data-log-date="${escDateAttr}" data-log-id="${escIdAttr}" onclick="deleteCoachLoginRecord(this.getAttribute('data-log-date'), this.getAttribute('data-log-id'))" title="Hapus catatan pelatih ini dari monitor">
              🗑️ Hapus
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  renderCoachNotificationsHistory();
}

async function deleteCoachLoginRecord(loginDate, logId) {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) return false;
  const bucket = latestCoachLoginsByDate && latestCoachLoginsByDate[loginDate];
  const log = bucket && bucket[logId];
  const label = log ? `${log.coachName} (${log.loginTime || ""})` : logId;

  if (!confirm(`Hapus catatan masuk pelatih "${label}" dari monitor Admin?`)) {
    return false;
  }

  if (bucket && bucket[logId]) {
    delete bucket[logId];
  }
  renderCoachMonitorPanel();
  renderDashboardCoachSummary();

  if (typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected) {
    try {
      await firebaseDb.ref(`${COACH_LOGINS_PATH}/${loginDate}/${logId}`).remove();
    } catch (err) {
      if (typeof showToast === "function") {
        showToast("Catatan dihapus lokal, gagal sinkron ke Cloud: " + err.message, "error");
      }
      return false;
    }
  }

  if (typeof showToast === "function") {
    showToast(`Catatan pelatih "${label}" berhasil dihapus.`, "info");
  }
  return true;
}

async function clearCoachLogsForDate() {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) return false;
  const dateInput = document.getElementById("monitor-coach-date");
  const selectedDate = (dateInput && dateInput.value) ? dateInput.value : getLocalTodaySafe();
  const logs = getCoachLoginsForDate(selectedDate);
  if (logs.length === 0) {
    if (typeof showToast === "function") showToast("Tidak ada catatan pelatih untuk dihapus pada tanggal ini.", "info");
    return false;
  }

  const labelDate = typeof formatDateIndo === "function" ? formatDateIndo(selectedDate) : selectedDate;
  if (!confirm(`Hapus semua (${logs.length}) catatan pelatih pada tanggal ${labelDate}?`)) {
    return false;
  }

  delete latestCoachLoginsByDate[selectedDate];
  renderCoachMonitorPanel();
  renderDashboardCoachSummary();

  if (typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected) {
    try {
      await firebaseDb.ref(`${COACH_LOGINS_PATH}/${selectedDate}`).remove();
    } catch (err) {
      if (typeof showToast === "function") {
        showToast("Gagal menghapus log tanggal ini di Cloud: " + err.message, "error");
      }
      return false;
    }
  }

  if (typeof showToast === "function") {
    showToast(`Semua log pelatih tanggal ${labelDate} berhasil dibersihkan.`, "info");
  }
  return true;
}

function buildCoachWhatsAppReminderMessage(coachName, loginDate, loginTime, customNote = "") {
  const clubName = (typeof appState !== "undefined" && appState.settings && appState.settings.clubName)
    ? appState.settings.clubName.toUpperCase()
    : "AQUA SPARTAN SWIMMING CLUB";
  const dateLabel = (typeof formatDateIndo === "function" && loginDate)
    ? formatDateIndo(loginDate)
    : getLocalTodaySafe();
  const linkUrl = getCoachAttendanceLink();
  const cleanCustom = String(customNote || "").trim();

  if (cleanCustom) {
    return `*PENGINGAT ABSENSI LATIHAN*\n*${clubName}*\n----------------------------------------\nHalo Coach *${coachName}*,\n\n${cleanCustom}\n\n🔗 *Klik langsung halaman Absensi Pelatih:*\n${linkUrl}\n\nTerima kasih! 🏊‍♂️`;
  }

  return `*PENGINGAT ABSENSI LATIHAN*\n*${clubName}*\n----------------------------------------\nHalo Coach *${coachName}*,\n\nBerdasarkan pantauan Admin pada *${dateLabel}*${loginTime ? ` (login jam *${loginTime}*)` : ""}, Anda tercatat *belum mengisi / menyelesaikan Absensi Latihan* hari ini.\n\nSilakan klik link di bawah ini untuk langsung masuk ke halaman Absensi (tidak perlu mencari link lagi):\n🔗 ${linkUrl}\n\nTerima kasih atas kerja samanya! 🏊‍♂️`;
}

function saveCoachPhoneToRecord(loginDate, logId, rawPhone) {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) return;
  const cleanPhone = normalizePhoneDisplay(rawPhone);
  if (!cleanPhone) return;
  const bucket = latestCoachLoginsByDate && latestCoachLoginsByDate[loginDate];
  const log = bucket && bucket[logId];
  if (log) {
    log.coachPhone = cleanPhone;
  }
  const slug = (log && log.coachSlug) || toCoachSlug(log ? log.coachName : "");
  if (latestCoachContacts && slug) {
    latestCoachContacts[slug] = {
      coachName: (log && log.coachName) || "Pelatih",
      coachPhone: cleanPhone,
      updatedAt: Date.now()
    };
  }
  if (typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected) {
    if (loginDate && logId) {
      firebaseDb.ref(`${COACH_LOGINS_PATH}/${loginDate}/${logId}/coachPhone`).set(cleanPhone).catch(() => {});
    }
    if (slug && log) {
      firebaseDb.ref(`${COACH_CONTACTS_PATH}/${slug}`).update({
        coachName: log.coachName,
        coachPhone: cleanPhone,
        updatedAt: Date.now()
      }).catch(() => {});
    }
  }
  renderCoachMonitorPanel();
}

function editCoachLogPhone(loginDate, logId) {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) return;
  const log = latestCoachLoginsByDate?.[loginDate]?.[logId];
  if (!log) return;
  const current = resolveCoachPhoneForLog(log);
  const entered = prompt(`Masukkan Nomor WhatsApp untuk ${log.coachName} (contoh: 081234567890):`, current || "");
  if (entered === null) return;
  const cleanWa = getCleanWaPhone(entered);
  if (!cleanWa) {
    showToast("Nomor WhatsApp tidak valid.", "error");
    return;
  }
  saveCoachPhoneToRecord(loginDate, logId, entered);
  showToast(`Nomor WhatsApp ${log.coachName} disimpan (${entered.trim()}).`, "success");
}

function logWhatsAppReminderHistory(targetCoachName, rawPhone, message, linkUrl, channel = "whatsapp") {
  const session = typeof getActiveSession === "function" ? getActiveSession() : null;
  const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const payload = {
    id: notifId,
    channel,
    targetCoachName: targetCoachName || "Pelatih",
    targetPhone: normalizePhoneDisplay(rawPhone),
    message,
    linkUrl,
    sentBy: (session && (session.displayName || session.username)) || "Admin",
    sentAt: Date.now(),
    sentDate: getLocalTodaySafe(),
    sentTime: getLocalClockSafe()
  };

  latestCoachNotifications[notifId] = payload;
  renderCoachNotificationsHistory();

  if (typeof firebaseDb !== "undefined" && firebaseDb && isFirebaseConnected) {
    firebaseDb.ref(`${COACH_NOTIFICATIONS_PATH}/${notifId}`).set(payload).catch(() => {});
  }
}

async function parseWaGatewayResponse(res) {
  let resJson = null;
  try {
    resJson = await res.json();
  } catch (e) {}

  if (!res.ok || (resJson && resJson.status === false)) {
    const reason = (resJson && (resJson.reason || resJson.message || resJson.error)) || `HTTP ${res.status}`;
    throw new Error(reason);
  }
  return resJson || { status: true };
}

function uint8OrBlobToBase64(blobOrBytes) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader !== "undefined" && typeof Blob !== "undefined" && blobOrBytes instanceof Blob) {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || "");
        resolve(res.split(",")[1] || "");
      };
      reader.onerror = () => reject(new Error("Gagal membaca file PDF."));
      reader.readAsDataURL(blobOrBytes);
      return;
    }
    resolve("");
  });
}

async function dispatchWhatsAppGateway(waPhone, message, targetCoachName, linkUrl) {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) {
    throw new Error("Akses ditolak: hanya Admin yang dapat mengirim WA Gateway.");
  }
  const cfg = latestWaGatewayConfig || {};
  const endpoint = sanitizeSafeProxyEndpoint(cfg.url);
  if (!cfg.enabled || !endpoint) {
    throw new Error("Proxy WA Gateway belum diaktifkan atau URL diblokir oleh Web & Domain Filtering.");
  }

  let safeLinkUrl = linkUrl || "";
  if (safeLinkUrl && typeof validateAppOriginLink === "function") {
    const linkCheck = validateAppOriginLink(safeLinkUrl);
    if (!linkCheck.valid) {
      throw new Error(linkCheck.reason);
    }
    safeLinkUrl = linkCheck.url;
  }

  const idToken = typeof getFirebaseAuthIdToken === "function" ? await getFirebaseAuthIdToken() : "";
  if (!idToken) {
    throw new Error("Token autentikasi Firebase Admin diperlukan untuk memanggil WA Gateway Proxy.");
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${idToken}`
    },
    body: JSON.stringify({
      action: "sendText",
      provider: cfg.provider || "fonnte",
      target: waPhone,
      phone: waPhone,
      message,
      coachName: targetCoachName,
      linkUrl: safeLinkUrl
    })
  });
  return parseWaGatewayResponse(res);
}

async function sendPdfViaWhatsAppGateway(waPhone, caption, pdfBlob, fileName, extraMeta = {}) {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) {
    throw new Error("Akses ditolak: hanya Admin yang dapat mengirim PDF WA Gateway.");
  }
  const cfg = latestWaGatewayConfig || {};
  const endpoint = sanitizeSafeProxyEndpoint(cfg.url);
  if (!cfg.enabled || !endpoint) {
    throw new Error("Proxy WA Gateway belum diaktifkan atau URL diblokir oleh Web & Domain Filtering.");
  }

  const idToken = typeof getFirebaseAuthIdToken === "function" ? await getFirebaseAuthIdToken() : "";
  if (!idToken) {
    throw new Error("Token autentikasi Firebase Admin diperlukan untuk memanggil WA Gateway Proxy.");
  }

  const pdfBase64 = pdfBlob ? await uint8OrBlobToBase64(pdfBlob) : "";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${idToken}`
    },
    body: JSON.stringify(Object.assign({
      action: "sendPdf",
      provider: cfg.provider || "fonnte",
      target: waPhone,
      phone: waPhone,
      message: caption || "",
      filename: fileName,
      mimeType: "application/pdf",
      pdfBase64
    }, extraMeta))
  });
  return parseWaGatewayResponse(res);
}

async function openWhatsAppCoachWarning(targetCoachName, rawPhone, loginDate, loginTime, customNote = "") {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) return false;
  const waPhone = getCleanWaPhone(rawPhone);
  if (!waPhone) {
    showToast("Nomor WhatsApp pelatih tidak valid!", "error");
    return false;
  }

  const linkUrl = getCoachAttendanceLink();
  const msg = buildCoachWhatsAppReminderMessage(targetCoachName, loginDate, loginTime, customNote);

  if (latestWaGatewayConfig && latestWaGatewayConfig.enabled && latestWaGatewayConfig.url && typeof fetch === "function") {
    try {
      showToast(`Mengirim pengingat WA otomatis ke ${targetCoachName}...`, "info");
      await dispatchWhatsAppGateway(waPhone, msg, targetCoachName, linkUrl);
      logWhatsAppReminderHistory(targetCoachName, rawPhone, msg, linkUrl, "whatsapp_auto");
      showToast(`✅ Pengingat WA otomatis terkirim ke ${targetCoachName} (${rawPhone}) tanpa keluar dari web!`, "success");
      return true;
    } catch (err) {
      showToast(`WA Gateway gagal (${err.message}). Membuka WhatsApp manual sebagai cadangan...`, "error");
    }
  }

  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, "_blank");
  logWhatsAppReminderHistory(targetCoachName, rawPhone, msg, linkUrl, "whatsapp");
  showToast(`Membuka WhatsApp ${targetCoachName} (${rawPhone}) beserta link Absensi!`, "success");
  return true;
}

async function sendCoachWhatsAppRingbell(loginDate, logId, customNote = "") {
  if (typeof requireAdminRole === "function" && !requireAdminRole()) return false;
  const log = latestCoachLoginsByDate?.[loginDate]?.[logId];
  if (!log) return false;

  let rawPhone = resolveCoachPhoneForLog(log);
  if (!getCleanWaPhone(rawPhone)) {
    const entered = prompt(`Nomor WhatsApp ${log.coachName} belum tercatat.\nMasukkan No. WA untuk mengirim pengingat absen (contoh: 081234567890):`);
    if (!entered || !getCleanWaPhone(entered)) {
      if (entered !== null) showToast("Nomor WhatsApp pelatih belum valid.", "error");
      return false;
    }
    rawPhone = entered;
    saveCoachPhoneToRecord(loginDate, logId, entered);
  }

  return openWhatsAppCoachWarning(log.coachName, rawPhone, log.loginDate, log.loginTime, customNote);
}

function onCoachWaTargetChange() {
  const targetVal = document.getElementById("coach-wa-target")?.value || "manual";
  const manualFields = document.getElementById("coach-wa-manual-fields");
  if (manualFields) {
    manualFields.style.display = targetVal === "manual" ? "contents" : "none";
  }
}

function sendCustomCoachWhatsAppFromForm(event) {
  if (event) event.preventDefault();
  const targetVal = document.getElementById("coach-wa-target")?.value || "manual";
  const customNote = document.getElementById("coach-wa-custom-msg")?.value || "";

  if (targetVal !== "manual" && targetVal.includes("::")) {
    const idx = targetVal.indexOf("::");
    const loginDate = targetVal.slice(0, idx);
    const logId = targetVal.slice(idx + 2);
    return sendCoachWhatsAppRingbell(loginDate, logId, customNote);
  }

  const manualName = (document.getElementById("coach-wa-manual-name")?.value || "").trim() || "Pelatih";
  const manualPhone = (document.getElementById("coach-wa-manual-phone")?.value || "").trim();
  if (!getCleanWaPhone(manualPhone)) {
    showToast("Harap masukkan Nomor WhatsApp pelatih terlebih dahulu!", "error");
    return false;
  }

  return openWhatsAppCoachWarning(manualName, manualPhone, getLocalTodaySafe(), "", customNote);
}

function renderCoachNotificationsHistory() {
  const container = document.getElementById("coach-notif-history-list");
  if (!container) return;

  const list = Object.values(latestCoachNotifications || {})
    .filter(n => n && typeof n === "object")
    .sort((a, b) => (Number(b.sentAt) || 0) - (Number(a.sentAt) || 0))
    .slice(0, 8);

  if (list.length === 0) {
    container.innerHTML = `<div style="font-size:0.8rem;color:var(--slate-500);padding:8px 0;">Belum ada riwayat pengingat WhatsApp yang dikirim ke pelatih.</div>`;
    return;
  }

  container.innerHTML = list.map(n => {
    const dateLbl = typeof formatDateIndo === "function" && n.sentDate ? formatDateIndo(n.sentDate) : (n.sentDate || "-");
    const phoneBadge = n.targetPhone ? ` (${escapeMonitorHtml(n.targetPhone)})` : "";
    const modeLabel = n.channel === "whatsapp_auto" ? "⚡ Terkirim Otomatis (WA Gateway)" : "📲 Dikirim via Link WA";
    return `
      <div class="coach-notif-history-item">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <strong style="color:var(--navy-950);font-size:0.82rem;">📲 WA ke ${escapeMonitorHtml(n.targetCoachName || "Pelatih")}${phoneBadge}</strong>
          <span style="font-size:0.74rem;color:var(--slate-500);">${escapeMonitorHtml(dateLbl)} • ${escapeMonitorHtml(n.sentTime || "-")} (oleh ${escapeMonitorHtml(n.sentBy || "Admin")})</span>
        </div>
        <div style="font-size:0.76rem;color:var(--emerald-600);font-weight:600;margin-top:3px;">✓ ${modeLabel} • Link Absensi disertakan (${escapeMonitorHtml(n.linkUrl || getCoachAttendanceLink())})</div>
      </div>
    `;
  }).join("");
}
