const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 8080;

// Get local IPv4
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

const localIP = getLocalIP();

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  let reqPath = req.url.split('?')[0];
  if (reqPath === '/' || reqPath === '') reqPath = '/index.html';

  const filePath = path.join(__dirname, reqPath);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*'
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('================================================================');
  console.log('  AQUA SPARTAN SWIMMING CLUB - SERVER LOKAL UNTUK HP / ANDROID  ');
  console.log('================================================================');
  console.log('');
  console.log('Pastikan HP Android Anda terhubung ke jaringan Wi-Fi yang sama:');
  console.log('');
  console.log(`👉 Link Akses di HP: http://${localIP}:${PORT}`);
  console.log('');
  console.log('Langkah Instal di HP Android (Tanpa perlu download APK manual):');
  console.log('1. Buka Google Chrome di HP Anda.');
  console.log(`2. Ketik alamat: http://${localIP}:${PORT}`);
  console.log('3. Tekan menu titik tiga (⋮) di Chrome > pilih "Instal Aplikasi"');
  console.log('   atau "Tambahkan ke Layar Utama".');
  console.log('4. Ikon Aqua Spartan akan langsung muncul di menu HP Anda!');
  console.log('================================================================');
});
