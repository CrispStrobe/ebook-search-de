import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const options = {
  host: process.env.HOST || '127.0.0.1',
  port: process.env.PORT || '4173',
  dir: 'public',
  base: '/',
};

for (let index = 2; index < process.argv.length; index += 1) {
  const flag = process.argv[index];
  if (flag === '--') continue;
  // Preview runners commonly pass Vite's flag. This server already fails
  // rather than selecting another port, so its requested semantics are native.
  if (flag === '--strictPort') continue;
  if (flag === '--help' || flag === '-h') {
    console.log('Usage: npm run dev -- [--host 0.0.0.0] [--port 4173] [--dir public] [--base /repository/]');
    process.exit(0);
  }
  const [key, inline] = flag.replace(/^--/, '').split('=', 2);
  if (!flag.startsWith('--') || !Object.hasOwn(options, key)) throw new Error(`Unknown option: ${flag}`);
  const value = inline ?? process.argv[++index];
  if (value === undefined || value.startsWith('--')) throw new Error(`Missing value for ${flag}`);
  options[key] = value;
}

const port = Number(options.port);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Port must be an integer from 0 to 65535.');
if (!/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(options.base) || options.base.includes('/../')) {
  throw new Error('Base path must start and end with /, for example /kindle-finder/.');
}
const directory = await realpath(resolve(projectRoot, options.dir));
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.zip': 'application/zip', '.webmanifest': 'application/manifest+json',
};
const inside = (file) => {
  const path = relative(directory, file);
  return path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path);
};

const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'no-store');
  const send = (status, message) => {
    response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(request.method === 'HEAD' ? undefined : message);
  };
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.setHeader('Allow', 'GET, HEAD');
    return send(405, 'Method not allowed');
  }

  let url;
  let pathname;
  try {
    url = new URL(request.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return send(400, 'Invalid URL');
  }
  if (options.base !== '/' && pathname === options.base.slice(0, -1)) {
    response.writeHead(308, { Location: `${options.base}${url.search}` });
    return response.end();
  }
  if (!pathname.startsWith(options.base)) return send(404, 'Not found');
  const resource = pathname.slice(options.base.length);
  if (resource.includes('\0') || resource.includes('\\') || resource.split('/').some((part) => part.startsWith('.'))) {
    return send(404, 'Not found');
  }

  try {
    let file = resolve(directory, resource || 'index.html');
    if (!inside(file)) return send(404, 'Not found');
    let info = await stat(file);
    if (info.isDirectory()) {
      if (!pathname.endsWith('/')) {
        response.writeHead(308, { Location: `${url.pathname}/${url.search}` });
        return response.end();
      }
      file = resolve(file, 'index.html');
      info = await stat(file);
    }
    file = await realpath(file);
    if (!inside(file) || !info.isFile()) return send(404, 'Not found');
    response.writeHead(200, {
      'Content-Type': mime[extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': info.size,
    });
    if (request.method === 'HEAD') return response.end();
    createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EACCES'].includes(error.code)) return send(404, 'Not found');
    console.error(error.message);
    send(500, 'Unable to read the requested file');
  }
});

server.listen(port, options.host, () => {
  const address = server.address();
  const displayHost = ['0.0.0.0', '::'].includes(options.host) ? 'localhost' : options.host;
  console.log(`Local: http://${displayHost}:${address.port}${options.base}`);
  console.log(`Serving ${relative(projectRoot, directory) || '.'}/`);
});
server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
