// Serves the demo page, and Peacock's built bundle under /dist.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pageDir = path.resolve(here, '../page');
const distDir = path.resolve(here, '../../../components/dist');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

export function distExists() {
  return readFile(path.join(distDir, 'agent.js')).then(
    () => true,
    () => false,
  );
}

export function serve() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let file;
    if (url.pathname.startsWith('/dist/')) {
      file = path.join(distDir, url.pathname.slice('/dist/'.length));
      if (!file.startsWith(distDir)) return void res.writeHead(403).end();
    } else {
      file = path.join(pageDir, url.pathname === '/' ? 'index.html' : url.pathname);
      if (!file.startsWith(pageDir)) return void res.writeHead(403).end();
    }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ url: `http://127.0.0.1:${port}/`, close: () => server.close() });
    });
  });
}
