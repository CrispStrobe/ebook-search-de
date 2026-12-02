import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(root, 'public');
const output = join(root, 'dist');

// Catch an incomplete checkout before replacing the previous build.
const html = await readFile(join(source, 'index.html'), 'utf8');
if (!/<html(?:\s|>)/i.test(html)) {
  throw new Error('public/index.html must contain the application document.');
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(source, output, { recursive: true, dereference: false });
await writeFile(join(output, '.nojekyll'), '');

// Every deployment includes its matching portable source download. The export
// script excludes dist/ and downloads/, so this never recursively archives itself.
execFileSync(process.execPath, [
  join(root, 'scripts', 'package.mjs'),
  join(output, 'downloads', 'kindle-finder-source.zip'),
], { cwd: root, stdio: 'inherit' });

const files = await readdir(output, { recursive: true, withFileTypes: true });
const count = files.filter((entry) => entry.isFile()).length;
console.log(`Built ${count} static files in ${relative(root, output)}/. No dependencies or network access required.`);
