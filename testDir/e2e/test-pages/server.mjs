import { createServer } from 'http';
import { readFileSync } from 'fs';
import { resolve, relative, isAbsolute, extname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const PORT = 8080;
// testDir/e2e/test-pages -> repo root, for serving dist/ artifacts.
const ROOT_DIR = resolve(__dirname, '..', '..', '..');
const DIST_DIR = resolve(ROOT_DIR, 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' };

/** Resolve a URL path inside baseDir, rejecting traversal outside it. */
function resolveWithin(baseDir, relativePath) {
  const resolved = resolve(baseDir, relativePath);
  const rel = relative(baseDir, resolved);
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) {
    return null;
  }
  return resolved;
}

createServer((req, res) => {
  // Strip the query string before mapping to a file path (e.g. probe pages
  // pass worker URLs via ?worker=...).
  let pathOnly;
  try {
    pathOnly = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }
  const filePath = pathOnly.startsWith('/dist/')
    // Serve the built extension under /dist/* so smoke tests can drive real
    // dist artifacts (built workers, wasm) from the same origin.
    ? resolveWithin(DIST_DIR, pathOnly.slice('/dist/'.length))
    : resolveWithin(__dirname, pathOnly === '/' ? 'long-page.html' : pathOnly.replace(/^\/+/, ''));
  if (!filePath) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }
  try {
    const content = readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'text/plain' });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not Found');
  }
}).listen(PORT, () => console.log(`Test server on http://localhost:${PORT}`));
