/**
 * Aqua Spartan Swimming Club - Web & Domain Filtering Engine
 * Enforces strict domain allowlists, anti-SSRF / private-IP blocking,
 * URL shortener & unsafe-scheme filtering, and disposable/invalid email domain filtering.
 */

const ALLOWED_OUTBOUND_EXACT_HOSTS = new Set([
  "nominatim.openstreetmap.org",
  "api.bigdatacloud.net",
  "ipwho.is",
  "get.geojs.io",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "www.googleapis.com",
  "firebaseinstallations.googleapis.com",
  "firebase.googleapis.com",
  "pembayaran-aquaspartan.firebaseapp.com",
  "www.gstatic.com",
  "nakanomikuchan.github.io"
]);

const ALLOWED_OUTBOUND_HOST_SUFFIXES = [
  ".firebaseio.com",
  ".firebasedatabase.app",
  ".workers.dev"
];

const ALLOWED_WA_PROXY_HOST_SUFFIXES = [
  ".workers.dev"
];

const BLOCKED_URL_SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "shorturl.at",
  "s.id",
  "cutt.ly",
  "rb.gy",
  "is.gd",
  "ow.ly",
  "tiny.cc",
  "rebrand.ly",
  "bl.ink",
  "short.io",
  "linktr.ee"
]);

const RESERVED_INTERNAL_TLDS = new Set([
  "local",
  "internal",
  "localhost",
  "localdomain",
  "arpa",
  "onion",
  "lan",
  "home",
  "corp"
]);

const RESERVED_TEST_TLDS = new Set([
  "test",
  "invalid",
  "example"
]);

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "sharklasers.com",
  "grr.la",
  "10minutemail.com",
  "10minutemail.net",
  "10minemail.com",
  "throwawaymail.com",
  "trashmail.com",
  "trashmail.net",
  "trashmail.me",
  "getnada.com",
  "nada.email",
  "maildrop.cc",
  "dispostable.com",
  "fakeinbox.com",
  "mintemail.com",
  "mohmal.com",
  "emailondeck.com",
  "tempail.com",
  "burnermail.io",
  "mailnesia.com",
  "mytemp.email",
  "spamgourmet.com",
  "mailcatch.com",
  "inboxkitten.com",
  "tempmailo.com",
  "moakt.com",
  "anonbox.net",
  "dropmail.me",
  "tmpmail.org",
  "tmpmail.net"
]);

function normalizeFilterHostname(hostname) {
  return String(hostname || "")
    .trim()
    .toLowerCase()
    .replace(/\.+$/, "");
}

function hostMatchesDomainOrSubdomain(hostname, domainSet) {
  const clean = normalizeFilterHostname(hostname);
  if (!clean) return false;
  if (domainSet.has(clean)) return true;
  for (const d of domainSet) {
    if (clean.endsWith(`.${d}`)) return true;
  }
  return false;
}

function isLocalLoopbackHost(hostname) {
  const clean = normalizeFilterHostname(hostname);
  return clean === "localhost" || clean === "127.0.0.1";
}

function isIpLiteralHostname(hostname) {
  const clean = normalizeFilterHostname(hostname);
  if (!clean) return false;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(clean)) return true;
  if (/^\d+$/.test(clean) || /^0x[0-9a-f]+$/i.test(clean)) return true;
  if (clean.startsWith("[") || clean.includes(":")) return true;
  return false;
}

function isPrivateOrReservedIp(hostname) {
  const clean = normalizeFilterHostname(hostname);
  if (!clean) return true;

  // Obfuscated single-integer or hex IP representations (e.g. 2130706433, 0x7f000001)
  if (/^\d+$/.test(clean) || /^0x[0-9a-f]+$/i.test(clean)) {
    return true;
  }

  // IPv6 bracketed or raw forms
  if (clean.startsWith("[") || clean.includes(":")) {
    const bare = clean.replace(/^\[|\]$/g, "");
    if (
      bare === "::" ||
      bare === "::1" ||
      bare.startsWith("fe80:") ||
      bare.startsWith("fc") ||
      bare.startsWith("fd") ||
      bare.startsWith("::ffff:")
    ) {
      return true;
    }
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(clean);
  if (!ipv4Match) return false;

  const octets = ipv4Match.slice(1).map(n => parseInt(n, 10));
  if (octets.some(n => Number.isNaN(n) || n < 0 || n > 255)) return true;

  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19 || b === 51)) return true;
  if (a === 203 && b === 0) return true;
  if (a >= 224) return true;
  return false;
}

function isBlockedDomainOrHostname(hostname, options = {}) {
  const clean = normalizeFilterHostname(hostname);
  if (!clean || clean.length > 253) return true;
  if (/[\s\u0000-\u001F\u007F]/.test(clean)) return true;

  const labels = clean.split(".");
  if (labels.some(l => !l || l.length > 63 || !/^[a-z0-9-]+$/i.test(l) || l.startsWith("-") || l.endsWith("-"))) {
    return true;
  }
  if (labels.some(l => l.startsWith("xn--"))) {
    return true;
  }

  const tld = labels[labels.length - 1];
  if (RESERVED_INTERNAL_TLDS.has(tld)) return true;
  if (!options.allowTestTlds && RESERVED_TEST_TLDS.has(tld)) return true;
  if (!options.allowShorteners && hostMatchesDomainOrSubdomain(clean, BLOCKED_URL_SHORTENER_HOSTS)) {
    return true;
  }
  return false;
}

function validateSafeMapUrl(rawUrl) {
  const raw = String(rawUrl || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return "";
    if (parsed.username || parsed.password) return "";
    const host = normalizeFilterHostname(parsed.hostname);
    if (host === "maps.google.com") {
      if (parsed.pathname === "/" || parsed.pathname === "/maps" || parsed.pathname.startsWith("/maps/")) {
        return parsed.href;
      }
      return "";
    }
    if (host === "www.google.com" || host === "google.com") {
      if (parsed.pathname === "/maps" || parsed.pathname.startsWith("/maps/")) {
        return parsed.href;
      }
      return "";
    }
  } catch (e) {}
  return "";
}

function validateWaProxyUrl(rawUrl) {
  const clean = String(rawUrl || "").trim();
  if (!clean) {
    return { valid: false, url: "", reason: "URL Proxy WA Gateway wajib diisi." };
  }
  let parsed;
  try {
    parsed = new URL(clean);
  } catch (e) {
    return { valid: false, url: "", reason: "Format URL Proxy WA Gateway tidak valid." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, url: "", reason: "URL Proxy tidak boleh mengandung kredensial (user:password)." };
  }

  const host = normalizeFilterHostname(parsed.hostname);
  if (isLocalLoopbackHost(host)) {
    if (!/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:[/?#]|$)/i.test(clean)) {
      return { valid: false, url: "", reason: "Format host loopback tersamar (obfuscated IP) diblokir oleh Web & Domain Filtering." };
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, url: "", reason: "URL Proxy lokal harus menggunakan HTTP atau HTTPS." };
    }
    return { valid: true, url: parsed.href, reason: "" };
  }

  if (parsed.protocol !== "https:") {
    return { valid: false, url: "", reason: "URL Proxy eksternal wajib menggunakan HTTPS." };
  }

  if (isIpLiteralHostname(host) || isPrivateOrReservedIp(host)) {
    return { valid: false, url: "", reason: "Alamat IP langsung atau jaringan internal/metadata diblokir oleh Web & Domain Filtering." };
  }

  if (isBlockedDomainOrHostname(host)) {
    return { valid: false, url: "", reason: "Domain Proxy diblokir (domain internal, punycode, atau pemendek URL tidak diizinkan)." };
  }

  const isAllowlistedProxy = ALLOWED_WA_PROXY_HOST_SUFFIXES.some(suffix => host.endsWith(suffix));
  if (!isAllowlistedProxy) {
    return {
      valid: false,
      url: "",
      reason: "Domain Proxy belum masuk daftar izin CSP/Web Filter (gunakan Cloudflare Worker *.workers.dev atau http://127.0.0.1 / http://localhost)."
    };
  }

  return { valid: true, url: parsed.href, reason: "" };
}

function validateOutboundApiUrl(rawUrl) {
  const clean = String(rawUrl || "").trim();
  if (!clean) return { valid: false, url: "", reason: "URL kosong." };

  let parsed;
  try {
    parsed = new URL(clean);
  } catch (e) {
    return { valid: false, url: "", reason: "Format URL tidak valid." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, url: "", reason: "URL mengandung kredensial terlarang." };
  }

  const host = normalizeFilterHostname(parsed.hostname);
  if (isLocalLoopbackHost(host)) {
    if (!/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:[/?#]|$)/i.test(clean)) {
      return { valid: false, url: "", reason: "Format host loopback tersamar diblokir oleh Web & Domain Filtering." };
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, url: "", reason: "Protokol URL lokal ditolak." };
    }
    return { valid: true, url: parsed.href, reason: "" };
  }

  if (parsed.protocol !== "https:") {
    return { valid: false, url: "", reason: "Koneksi keluar wajib HTTPS." };
  }

  if (isIpLiteralHostname(host) || isPrivateOrReservedIp(host) || isBlockedDomainOrHostname(host)) {
    return { valid: false, url: "", reason: "Host/IP diblokir oleh Web & Domain Filtering." };
  }

  const allowed =
    ALLOWED_OUTBOUND_EXACT_HOSTS.has(host) ||
    ALLOWED_OUTBOUND_HOST_SUFFIXES.some(suffix => host.endsWith(suffix));
  if (!allowed) {
    return { valid: false, url: "", reason: `Domain "${host}" tidak masuk allowlist keamanan web.` };
  }

  return { valid: true, url: parsed.href, reason: "" };
}

function validateAppOriginLink(rawUrl) {
  const clean = String(rawUrl || "").trim();
  if (!clean) return { valid: false, url: "", reason: "Link kosong." };

  let parsed;
  try {
    parsed = new URL(clean);
  } catch (e) {
    return { valid: false, url: "", reason: "Format link tidak valid." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, url: "", reason: "Link tidak boleh berisi kredensial." };
  }

  const host = normalizeFilterHostname(parsed.hostname);
  const currentOrigin = (typeof window !== "undefined" && window.location && /^https?:$/i.test(window.location.protocol))
    ? window.location.origin
    : "";

  if (currentOrigin && parsed.origin === currentOrigin) {
    return { valid: true, url: parsed.href, reason: "" };
  }

  if (parsed.protocol === "https:" && host === "nakanomikuchan.github.io") {
    return { valid: true, url: parsed.href, reason: "" };
  }

  if ((parsed.protocol === "http:" || parsed.protocol === "https:") && isLocalLoopbackHost(host)) {
    return { valid: true, url: parsed.href, reason: "" };
  }

  return { valid: false, url: "", reason: `Domain link "${host}" tidak diizinkan oleh Web Filtering.` };
}

function validateFilteredEmail(rawEmail, options = {}) {
  const normalized = String(rawEmail || "").trim().toLowerCase();
  if (!normalized) {
    return { valid: false, normalized: "", reason: "Email wajib diisi." };
  }
  if (normalized.length > 254 || /[\s\u0000-\u001F\u007F]/.test(normalized)) {
    return { valid: false, normalized, reason: "Format email mengandung karakter tidak valid." };
  }

  const atParts = normalized.split("@");
  if (atParts.length !== 2) {
    return { valid: false, normalized, reason: "Format email tidak valid." };
  }

  const [localPart, domainPart] = atParts;
  if (
    !localPart ||
    localPart.length > 64 ||
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..") ||
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(localPart)
  ) {
    return { valid: false, normalized, reason: "Bagian nama email tidak valid." };
  }

  if (!domainPart || !domainPart.includes(".") || isIpLiteralHostname(domainPart)) {
    return { valid: false, normalized, reason: "Domain email tidak valid atau memakai IP langsung." };
  }

  if (isBlockedDomainOrHostname(domainPart, { allowTestTlds: Boolean(options.allowTestTlds) })) {
    return {
      valid: false,
      normalized,
      reason: `Domain email "${domainPart}" diblokir oleh DNS/Domain Filtering (domain internal, punycode, atau tidak valid).`
    };
  }

  const labels = domainPart.split(".");
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,24}$/.test(tld)) {
    return { valid: false, normalized, reason: `Ekstensi domain ".${tld}" tidak valid.` };
  }

  if (options.blockDisposable !== false && hostMatchesDomainOrSubdomain(domainPart, DISPOSABLE_EMAIL_DOMAINS)) {
    return {
      valid: false,
      normalized,
      reason: `Domain email sementara/sekali pakai ("${domainPart}") diblokir oleh Domain Filtering.`
    };
  }

  return { valid: true, normalized, reason: "" };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    ALLOWED_OUTBOUND_EXACT_HOSTS,
    ALLOWED_OUTBOUND_HOST_SUFFIXES,
    ALLOWED_WA_PROXY_HOST_SUFFIXES,
    BLOCKED_URL_SHORTENER_HOSTS,
    DISPOSABLE_EMAIL_DOMAINS,
    normalizeFilterHostname,
    isLocalLoopbackHost,
    isIpLiteralHostname,
    isPrivateOrReservedIp,
    isBlockedDomainOrHostname,
    validateSafeMapUrl,
    validateWaProxyUrl,
    validateOutboundApiUrl,
    validateAppOriginLink,
    validateFilteredEmail
  };
}
