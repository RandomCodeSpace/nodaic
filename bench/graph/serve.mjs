// Static server with the strict content policy.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
export const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const root = join(import.meta.dirname, 'dist');
export const server = createServer(async (req, res) => {
  const path = normalize(new URL(req.url, 'http://x').pathname).replace(/^[\\/]+/, '');
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': TYPE[extname(path)] ?? 'application/octet-stream', 'content-security-policy': POLICY });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-security-policy': POLICY }).end();
  }
});
export const start = (port = 0) => new Promise((r) => server.listen(port, '127.0.0.1', () => r(server.address().port)));
if (process.argv[1] === import.meta.filename) console.log(`http://127.0.0.1:${await start(4173)}/own.html?v=own-svg&n=500`);
