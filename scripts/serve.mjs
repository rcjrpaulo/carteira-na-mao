// npm run serve: serves dist/ under the basePath of site.config.json, as on GitHub Pages.
// Usage: node scripts/serve.mjs [port]   (default port: 8102)
// It only listens on 127.0.0.1 (does not open the site to the network) and sends the security headers
// of dist/_headers, to test the site as it would be on a host that applies them.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';
import { ROOT, loadConfig } from './lib/content.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

/** Reads the "/*" block of a _headers file. HSTS is left out: it makes no sense on http://localhost. */
export function readHeaders(text) {
  const output = {};
  let inside = false;
  for (const line of text.split('\n')) {
    if (/^\S/.test(line)) inside = line.trim() === '/*';
    else if (inside) {
      const m = /^\s+([A-Za-z-]+):\s*(.+)$/.exec(line);
      if (m && m[1].toLowerCase() !== 'strict-transport-security') output[m[1]] = m[2].trim();
    }
  }
  return output;
}

/** options: { dist, basePath }. By default, dist/ and the basePath of site.config.json. */
export function createSiteServer(options = {}) {
  const DIST = resolve(options.dist || join(ROOT, 'dist'));
  const base = (options.basePath ?? loadConfig().basePath ?? '').replace(/\/$/, '');
  const security = existsSync(join(DIST, '_headers')) ? readHeaders(readFileSync(join(DIST, '_headers'), 'utf8')) : {};
  return createServer(async (req, res) => {
    const send = async (file, status = 200) => {
      const data = await readFile(file);
      res.writeHead(status, {
        ...security,
        'content-type': TYPES[extname(file)] || 'application/octet-stream',
        'cache-control': 'no-store',
      });
      res.end(data);
    };
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { allow: 'GET, HEAD' });
        return res.end();
      }
      const url = new URL(req.url, 'http://localhost');
      let path = decodeURIComponent(url.pathname);
      if (base && path === '/') {
        res.writeHead(302, { location: `${base}/` });
        return res.end();
      }
      if (base && !path.startsWith(`${base}/`) && path !== base) throw new Error('outside the basePath');
      path = path.slice(base.length) || '/';
      // The requested file has to stay inside dist/ (no "../").
      let file = resolve(DIST, `.${path}`);
      if (file !== DIST && !file.startsWith(DIST + sep)) throw new Error('invalid path');
      const info = await stat(file);
      if (info.isDirectory()) {
        if (!url.pathname.endsWith('/')) {
          res.writeHead(301, { location: `${url.pathname}/${url.search}` });
          return res.end();
        }
        file = join(file, 'index.html');
      }
      await send(file);
    } catch {
      try {
        await send(join(DIST, '404.html'), 404);
      } catch {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('404: run "npm run build" before serving.');
      }
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.argv[2] || process.env.PORT || 8102);
  const base = (loadConfig().basePath || '').replace(/\/$/, '');
  createSiteServer().listen(port, '127.0.0.1', () =>
    console.log(`Serving dist/ at http://localhost:${port}${base}/ (PID ${process.pid})`)
  );
}
