/**
 * Aqua Spartan Swimming Club - Secure WhatsApp Gateway Proxy (Cloudflare Worker)
 * Keeps Fonnte / Webhook API tokens exclusively on server-side Secrets.
 * Verifies every request using Firebase Auth ID Token + active Admin role in RTDB.
 *
 * Environment Variables / Secrets to set in Cloudflare Worker:
 * - WA_API_TOKEN (Secret): Fonnte API Token or Webhook Bearer Token
 * - WA_PROVIDER (optional): "fonnte" (default) or "webhook"
 * - WA_ENDPOINT_URL (optional): default "https://api.fonnte.com/send"
 * - FIREBASE_WEB_API_KEY: Firebase Web API Key for token lookup
 * - FIREBASE_DB_URL: "https://pembayaran-aquaspartan-default-rtdb.asia-southeast1.firebasedatabase.app"
 * - ALLOWED_ORIGINS: comma-separated list, e.g. "https://nakanomikuchan.github.io,http://localhost:8080,http://127.0.0.1:8080"
 */

const DEFAULT_ALLOWED_ORIGINS = [
  "https://nakanomikuchan.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080"
];
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const BLOCKED_SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "goo.gl", "shorturl.at", "s.id", "cutt.ly", "rb.gy", "is.gd", "ow.ly"]);

function normalizeHost(hostname) {
  return String(hostname || "").trim().toLowerCase().replace(/\.+$/, "");
}

function isPrivateOrReservedIpHost(hostname) {
  const clean = normalizeHost(hostname);
  if (!clean) return true;
  if (/^\d+$/.test(clean) || /^0x[0-9a-f]+$/i.test(clean)) return true;
  if (clean.startsWith("[") || clean.includes(":")) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(clean);
  if (!m) return false;
  const octets = m.slice(1).map(n => parseInt(n, 10));
  if (octets.some(n => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = octets;
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a === 192 && b === 0 ||
    a >= 224
  );
}

function validateUpstreamEndpoint(rawUrl, provider, env) {
  const clean = String(rawUrl || "").trim();
  let parsed;
  try {
    parsed = new URL(clean);
  } catch (e) {
    return { valid: false, reason: "WA_ENDPOINT_URL tidak valid." };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: "WA_ENDPOINT_URL tidak boleh berisi kredensial." };
  }
  const host = normalizeHost(parsed.hostname);
  const allowLocal = String(env.ALLOW_LOCAL_UPSTREAM || "").toLowerCase() === "true";
  if ((host === "localhost" || host === "127.0.0.1") && allowLocal &&
      /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:[/?#]|$)/i.test(clean) &&
      (parsed.protocol === "http:" || parsed.protocol === "https:")) {
    return { valid: true, url: parsed.href };
  }
  if (parsed.protocol !== "https:") {
    return { valid: false, reason: "WA_ENDPOINT_URL wajib menggunakan HTTPS." };
  }
  if (isPrivateOrReservedIpHost(host)) {
    return { valid: false, reason: "WA_ENDPOINT_URL diblokir (IP privat/metadata tidak diizinkan)." };
  }
  if (host.includes("xn--") || /\.(local|internal|localhost|arpa|onion)$/i.test(host) || BLOCKED_SHORTENERS.has(host)) {
    return { valid: false, reason: "Domain WA_ENDPOINT_URL diblokir oleh Web & Domain Filtering." };
  }
  const customAllowed = String(env.ALLOWED_UPSTREAM_HOSTS || "")
    .split(",").map(s => normalizeHost(s)).filter(Boolean);
  if (customAllowed.length > 0) {
    const matched = customAllowed.some(allowed => host === allowed || host.endsWith(`.${allowed}`));
    if (!matched) {
      return { valid: false, reason: `Host upstream "${host}" tidak ada dalam ALLOWED_UPSTREAM_HOSTS.` };
    }
  } else if (provider === "fonnte" && host !== "api.fonnte.com" && !host.endsWith(".fonnte.com")) {
    return { valid: false, reason: "Endpoint provider Fonnte harus mengarah ke *.fonnte.com." };
  }
  return { valid: true, url: parsed.href };
}

function validatePayloadLinkUrl(linkUrl, env) {
  if (!linkUrl) return { valid: true };
  let parsed;
  try {
    parsed = new URL(String(linkUrl).trim());
  } catch (e) {
    return { valid: false, reason: "linkUrl tidak valid." };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: "linkUrl tidak boleh berisi kredensial." };
  }
  const allowed = getAllowedOrigins(env);
  if (!allowed.includes(parsed.origin)) {
    return { valid: false, reason: "linkUrl diblokir karena domain tidak sesuai ALLOWED_ORIGINS." };
  }
  return { valid: true };
}

function getAllowedOrigins(env) {
  const raw = (env && env.ALLOWED_ORIGINS) || "";
  if (!raw.trim()) return DEFAULT_ALLOWED_ORIGINS;
  return raw.split(",").map(s => s.trim()).filter(Boolean);
}

function buildCorsHeaders(origin, env) {
  const allowed = getAllowedOrigins(env);
  const matched = origin && allowed.includes(origin) ? origin : allowed[0];
  return {
    "Access-Control-Allow-Origin": matched,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff"
  };
}

function jsonResponse(status, data, origin, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, buildCorsHeaders(origin, env))
  });
}

async function verifyFirebaseAdminToken(idToken, env) {
  const apiKey = env.FIREBASE_WEB_API_KEY;
  const dbUrl = (env.FIREBASE_DB_URL || "").replace(/\/+$/, "");
  if (!apiKey || !dbUrl) {
    throw new Error("Server proxy belum dikonfigurasi (FIREBASE_WEB_API_KEY / FIREBASE_DB_URL).");
  }

  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken })
    }
  );
  if (!lookupRes.ok) {
    return { ok: false, status: 401, reason: "Token Firebase tidak valid atau kedaluwarsa." };
  }
  const lookupData = await lookupRes.json();
  const user = lookupData && Array.isArray(lookupData.users) ? lookupData.users[0] : null;
  if (!user || !user.localId || user.disabled) {
    return { ok: false, status: 401, reason: "Akun Firebase tidak ditemukan atau dinonaktifkan." };
  }

  const uid = user.localId;
  const roleRes = await fetch(
    `${dbUrl}/aquaSpartanSecurity/admins/${encodeURIComponent(uid)}/active.json?auth=${encodeURIComponent(idToken)}`
  );
  if (!roleRes.ok) {
    return { ok: false, status: 403, reason: "Gagal memverifikasi role Admin di Firebase Database." };
  }
  const isActiveAdmin = await roleRes.json();
  if (isActiveAdmin !== true) {
    return { ok: false, status: 403, reason: "Akses ditolak: bukan Admin aktif." };
  }

  return { ok: true, uid };
}

function base64ToUint8Array(b64) {
  const clean = String(b64 || "").replace(/^data:[^;]+;base64,/, "");
  const binStr = atob(clean);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = getAllowedOrigins(env);
    if (origin && !allowed.includes(origin)) {
      return jsonResponse(403, { status: false, error: "Origin tidak diizinkan." }, origin, env);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: buildCorsHeaders(origin, env) });
    }
    if (request.method !== "POST") {
      return jsonResponse(405, { status: false, error: "Method tidak diizinkan." }, origin, env);
    }

    const authHeader = request.headers.get("Authorization") || "";
    const bearerMatch = /^Bearer\s+([A-Za-z0-9._-]+)$/.exec(authHeader.trim());
    if (!bearerMatch) {
      return jsonResponse(401, { status: false, error: "Header Authorization Bearer wajib diisi." }, origin, env);
    }

    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse(413, { status: false, error: "Ukuran payload terlalu besar." }, origin, env);
    }

    let bodyText = "";
    try {
      bodyText = await request.text();
    } catch (e) {
      return jsonResponse(400, { status: false, error: "Gagal membaca body request." }, origin, env);
    }
    if (bodyText.length > MAX_BODY_BYTES) {
      return jsonResponse(413, { status: false, error: "Ukuran payload melebihi batas." }, origin, env);
    }

    let payload = null;
    try {
      payload = JSON.parse(bodyText);
    } catch (e) {
      return jsonResponse(400, { status: false, error: "Body harus berupa JSON valid." }, origin, env);
    }

    let authCheck;
    try {
      authCheck = await verifyFirebaseAdminToken(bearerMatch[1], env);
    } catch (err) {
      return jsonResponse(500, { status: false, error: err.message }, origin, env);
    }
    if (!authCheck.ok) {
      return jsonResponse(authCheck.status, { status: false, error: authCheck.reason }, origin, env);
    }

    const targetDigits = String(payload.target || payload.phone || "").replace(/[^0-9]/g, "");
    if (targetDigits.length < 8 || targetDigits.length > 16) {
      return jsonResponse(400, { status: false, error: "Nomor WhatsApp tujuan tidak valid." }, origin, env);
    }

    const waToken = env.WA_API_TOKEN || "";
    if (!waToken) {
      return jsonResponse(500, { status: false, error: "WA_API_TOKEN belum dikonfigurasi di server proxy." }, origin, env);
    }

    const provider = (payload.provider || env.WA_PROVIDER || "fonnte").toLowerCase();
    const rawEndpoint = env.WA_ENDPOINT_URL || (provider === "fonnte" ? "https://api.fonnte.com/send" : "");
    if (!rawEndpoint) {
      return jsonResponse(500, { status: false, error: "WA_ENDPOINT_URL belum dikonfigurasi di server proxy." }, origin, env);
    }
    const endpointCheck = validateUpstreamEndpoint(rawEndpoint, provider, env);
    if (!endpointCheck.valid) {
      return jsonResponse(403, { status: false, error: endpointCheck.reason }, origin, env);
    }
    const endpoint = endpointCheck.url;

    const linkCheck = validatePayloadLinkUrl(payload.linkUrl, env);
    if (!linkCheck.valid) {
      return jsonResponse(400, { status: false, error: linkCheck.reason }, origin, env);
    }
    const msgText = String(payload.message || "");
    if (msgText.length > 4096 || /(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/i.test(msgText)) {
      return jsonResponse(400, { status: false, error: "Pesan mengandung skema terlarang atau melebihi batas panjang." }, origin, env);
    }

    try {
      let upstreamRes;
      if (provider === "fonnte") {
        if (payload.action === "sendPdf" && payload.pdfBase64) {
          const fd = new FormData();
          fd.append("target", targetDigits);
          if (payload.message && String(payload.message).trim()) {
            fd.append("message", String(payload.message));
          }
          fd.append("countryCode", "62");
          const pdfBytes = base64ToUint8Array(payload.pdfBase64);
          const safeFilename = String(payload.filename || "kuitansi.pdf").replace(/[^a-zA-Z0-9._-]/g, "_");
          fd.append("file", new Blob([pdfBytes], { type: "application/pdf" }), safeFilename);
          upstreamRes = await fetch(endpoint, {
            method: "POST",
            headers: { Authorization: waToken },
            body: fd
          });
        } else {
          const form = new URLSearchParams({
            target: targetDigits,
            message: String(payload.message || ""),
            countryCode: "62"
          });
          upstreamRes = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              Authorization: waToken
            },
            body: form.toString()
          });
        }
      } else {
        upstreamRes = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: waToken.startsWith("Bearer ") ? waToken : `Bearer ${waToken}`
          },
          body: JSON.stringify({
            action: payload.action || "sendText",
            phone: targetDigits,
            target: targetDigits,
            message: String(payload.message || ""),
            filename: payload.filename || "",
            mimeType: payload.mimeType || "",
            pdfBase64: payload.pdfBase64 || "",
            requestedByUid: authCheck.uid
          })
        });
      }

      const upstreamText = await upstreamRes.text();
      let upstreamJson = null;
      try { upstreamJson = JSON.parse(upstreamText); } catch (e) {}
      if (!upstreamRes.ok || (upstreamJson && upstreamJson.status === false)) {
        return jsonResponse(502, {
          status: false,
          error: (upstreamJson && (upstreamJson.reason || upstreamJson.message)) || `Upstream error ${upstreamRes.status}`
        }, origin, env);
      }

      return jsonResponse(200, upstreamJson || { status: true }, origin, env);
    } catch (err) {
      return jsonResponse(502, { status: false, error: "Gagal menghubungi layanan WA Gateway." }, origin, env);
    }
  }
};
