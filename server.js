import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import {
  AuthError,
  parseCookies,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SEC,
  StoryAuthStore
} from './server/authStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || process.argv[2] || 3001);
const DIST_DIR = path.join(__dirname, 'dist');
const DATA_DIR = path.join(__dirname, 'server-data');
const MAX_JSON_BYTES = 16 * 1024;
const gzipCache = new Map();

const authStore = new StoryAuthStore({ dataDir: DATA_DIR });

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.error(
    'Production bundle not found in dist/. Run "npm run build" first, or use "npm run dev" for Vite HMR.'
  );
  process.exit(1);
}

function sendJson(res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(payload);
}

function sessionCookieHeader(token, maxAge = SESSION_TTL_SEC) {
  const value = token ? encodeURIComponent(token) : '';
  return `${SESSION_COOKIE_NAME}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_JSON_BYTES) {
        reject(new AuthError(413, 'PAYLOAD_TOO_LARGE', 'Request payload too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new AuthError(400, 'INVALID_JSON', 'Malformed JSON body.'));
      }
    });
    req.on('error', () => reject(new AuthError(400, 'READ_ERROR', 'Failed to read request body.')));
  });
}

async function handleApi(req, res, reqPath) {
  const method = (req.method || 'GET').toUpperCase();
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME] || '';

  try {
    if (reqPath === '/api/auth/me' && method === 'GET') {
      const user = authStore.getUserFromToken(token);
      sendJson(res, 200, { authenticated: Boolean(user), user });
      return true;
    }

    if (reqPath === '/api/auth/signup' && method === 'POST') {
      const body = await readJsonBody(req);
      const { user, token: newToken } = await authStore.signUp({
        callsign: body.callsign,
        email: body.email,
        password: body.password
      });
      sendJson(
        res,
        201,
        { authenticated: true, user },
        { 'Set-Cookie': sessionCookieHeader(newToken, SESSION_TTL_SEC) }
      );
      return true;
    }

    if (reqPath === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(req);
      const { user, token: newToken } = await authStore.login({
        identifier: body.identifier ?? body.email ?? body.callsign,
        password: body.password
      });
      sendJson(
        res,
        200,
        { authenticated: true, user },
        { 'Set-Cookie': sessionCookieHeader(newToken, SESSION_TTL_SEC) }
      );
      return true;
    }

    if (reqPath === '/api/auth/logout' && method === 'POST') {
      sendJson(
        res,
        200,
        { authenticated: false, user: null },
        { 'Set-Cookie': sessionCookieHeader('', 0) }
      );
      return true;
    }

    if (reqPath === '/api/story/progress' && method === 'PUT') {
      const body = await readJsonBody(req);
      const user = await authStore.updateStoryProgress(token, body);
      sendJson(res, 200, { authenticated: true, user });
      return true;
    }

    sendJson(res, 404, { error: 'NOT_FOUND', message: `Unknown API route: ${method} ${reqPath}` });
    return true;
  } catch (err) {
    if (err instanceof AuthError) {
      sendJson(res, err.status, { error: err.code, message: err.message });
      return true;
    }
    console.error('API error:', err);
    sendJson(res, 500, { error: 'INTERNAL_ERROR', message: 'Authentication server error.' });
    return true;
  }
}

const server = http.createServer((req, res) => {
  let reqPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (reqPath.startsWith('/roadsterdash')) {
    reqPath = reqPath.slice('/roadsterdash'.length) || '/';
  }

  if (reqPath.startsWith('/api/')) {
    void handleApi(req, res, reqPath);
    return;
  }

  if (!reqPath || reqPath === '/' || reqPath === '/index.html') {
    reqPath = '/index.html';
  }

  const normalizedRel = reqPath.replace(/^\/+/, '');
  const resolved = path.resolve(DIST_DIR, normalizedRel);

  // Guard against directory traversal outside DIST_DIR
  if (!resolved.startsWith(DIST_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found: ' + reqPath);
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isImmutableAsset = reqPath.startsWith('/assets/');
  const compressible = /\.(html|js|mjs|css|json|webmanifest|svg)$/.test(ext);
  const acceptsGzip = compressible && /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));

  const headers = {
    'Content-Type': contentType,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': isImmutableAsset ? 'public, max-age=31536000, immutable' : 'no-cache'
  };

  if (acceptsGzip) {
    let gz = isImmutableAsset ? gzipCache.get(resolved) : null;
    if (!gz) {
      gz = zlib.gzipSync(fs.readFileSync(resolved), { level: 6 });
      if (isImmutableAsset) gzipCache.set(resolved, gz);
    }
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    headers['Content-Length'] = String(gz.length);
    res.writeHead(200, headers);
    res.end(gz);
    return;
  }

  res.writeHead(200, headers);
  fs.createReadStream(resolved).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Tesla-Dash production server running at:');
  console.log(`  > http://localhost:${PORT}/`);
  console.log(`  > http://127.0.0.1:${PORT}/`);
});
