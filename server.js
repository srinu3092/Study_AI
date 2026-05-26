const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3001;
const BACKEND_URL = 'http://127.0.0.1:8001';

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  const url = req.url;

  // Check if request is for API or Media (proxy to Django)
  if (url.startsWith('/api/') || url.startsWith('/media/')) {
    const targetUrl = BACKEND_URL + url;
    const parsedUrl = new URL(targetUrl);
    
    // Copy incoming headers
    const headers = { ...req.headers };
    // Update Host header for backend
    headers['host'] = parsedUrl.host;

    const proxyReq = http.request({
      hostname: parsedUrl.hostname,
      port: parsedUrl.port,
      path: parsedUrl.pathname + parsedUrl.search,
      method: req.method,
      headers: headers
    }, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    });

    proxyReq.on('error', (err) => {
      console.error('Proxy error:', err);
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('Bad Gateway: Could not connect to Django backend.');
    });

    req.pipe(proxyReq, { end: true });
    return;
  }

  // Serve static files
  // Map "/" to "/index.html"
  let filePath = url === '/' ? '/index.html' : url;
  // Remove query parameters or hash
  filePath = filePath.split('?')[0].split('#')[0];
  
  const fullPath = path.join(__dirname, 'frontend', 'public', filePath);

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback to index.html for SPA routing
      const indexPath = path.join(__dirname, 'frontend', 'public', 'index.html');
      fs.readFile(indexPath, (err, data) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not Found');
        } else {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(data);
        }
      });
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(fullPath, (err, data) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Internal Server Error');
      } else {
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
      }
    });
  });
});

server.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
  console.log(`Proxying /api/ and /media/ to ${BACKEND_URL}`);
});
