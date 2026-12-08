const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.env.PORT || 8080);
const SAFE_ROOT = path.resolve(__dirname);

const ALLOWED_ROOT_FILES = new Set([
  'index.html',
  'manifest.json',
  'sw.js',
  'logo.png'
]);

const ALLOWED_SUBDIRS = new Set([
  'css',
  'js',
  'assets'
]);

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml'
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), payment=(), usb=()',
  'Cache-Control': 'no-cache, no-store, must-revalidate',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://www.gstatic.com https://*.firebaseio.com https://*.firebasedatabase.app",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https: http://localhost:* http://127.0.0.1:* wss://*.firebaseio.com wss://*.firebasedatabase.app",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; ')
};

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

function resolveAllowedStaticPath(rawUrl) {
  let reqPath = String(rawUrl || '/').split('?')[0].split('#')[0];
  try {
    reqPath = decodeURIComponent(reqPath);
  } catch (e) {
    return { allowed: false, status: 400, reason: 'Bad Request' };
  }

  if (reqPath.includes('\0') || reqPath.includes('\\')) {
    return { allowed: false, status: 403, reason: 'Forbidden' };
  }

  if (reqPath === '/' || reqPath === '') {
    reqPath = '/index.html';
  }

  const relPosix = reqPath.replace(/^\/+/, '');
  const segments = relPosix.split('/').filter(Boolean);
  if (segments.length === 0) {
    return { allowed: false, status: 403, reason: 'Forbidden' };
  }

  // Block hidden files/folders (.git, .env, etc.) and parent traversal segments
  if (segments.some(seg => seg === '.' || seg === '..' || seg.startsWith('.'))) {
    return { allowed: false, status: 403, reason: 'Forbidden' };
  }

  const isAllowedRootFile = segments.length === 1 && ALLOWED_ROOT_FILES.has(segments[0]);
  const isAllowedSubdirFile = segments.length >= 2 && ALLOWED_SUBDIRS.has(segments[0]);
  if (!isAllowedRootFile && !isAllowedSubdirFile) {
    return { allowed: false, status: 403, reason: 'Forbidden' };
  }

  const resolvedPath = path.resolve(SAFE_ROOT, ...segments);
  if (!resolvedPath.startsWith(SAFE_ROOT + path.sep)) {
    return { allowed: false, status: 403, reason: 'Forbidden' };
  }

  return { allowed: true, filePath: resolvedPath };
}

function createStaticServerHandler() {
  return (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, SECURITY_HEADERS));
      res.end('405 Method Not Allowed');
      return;
    }

    const check = resolveAllowedStaticPath(req.url);
    if (!check.allowed) {
      res.writeHead(check.status, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, SECURITY_HEADERS));
      res.end(`${check.status} ${check.reason}`);
      return;
    }

    fs.stat(check.filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.writeHead(404, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, SECURITY_HEADERS));
        res.end('404 Not Found');
        return;
      }

      const ext = path.extname(check.filePath).toLowerCase();
      const contentType = mimeTypes[ext] || 'application/octet-stream';

      res.writeHead(200, Object.assign({ 'Content-Type': contentType }, SECURITY_HEADERS));
      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(check.filePath);
      stream.on('error', () => {
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        }
        res.end('500 Internal Server Error');
      });
      stream.pipe(res);
    });
  };
}

if (require.main === module) {
  const isLocalOnly = process.argv.includes('--local') || process.env.HOST === '127.0.0.1';
  const bindHost = isLocalOnly ? '127.0.0.1' : '0.0.0.0';
  const localIP = getLocalIP();
  const server = http.createServer(createStaticServerHandler());

  server.listen(PORT, bindHost, () => {
    console.log('================================================================');
    console.log('  AQUA SPARTAN SWIMMING CLUB - SERVER AMAN                     ');
    console.log('================================================================');
    if (isLocalOnly) {
      console.log(`Mode Desktop Lokal: http://127.0.0.1:${PORT}`);
    } else {
      console.log(`Mode LAN Wi-Fi Pribadi: http://${localIP}:${PORT}`);
      console.log('PERINGATAN: Jalankan mode LAN hanya di Wi-Fi tepercaya/pribadi.');
    }
    console.log('================================================================');
  });
}

module.exports = {
  createStaticServerHandler,
  resolveAllowedStaticPath,
  SECURITY_HEADERS
};
