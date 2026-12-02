import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const output = resolve(process.argv[2] || join(root, '..', 'kindle-finder-source.zip'));
const included = ['public', 'scripts', 'tests', 'docs', '.github'];
const rootFiles = ['package.json', 'package-lock.json', '.gitignore', 'vercel.json', 'README.md', 'LICENSE'];
const files = [];

async function collect(directory) {
  let entries;
  try { entries = await readdir(join(root, directory), { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    // Keep host credentials, nested export archives, and downloaded files out of the bundle.
    if (['downloads', 'node_modules', '.git', '.openai', '.vercel', '.DS_Store'].includes(entry.name) || /\.(zip|tgz|tar|log)$/i.test(entry.name)) continue;
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) await collect(path);
    else if (entry.isFile()) files.push(path);
  }
}
for (const directory of included) await collect(directory);
for (const path of rootFiles) {
  try { await readFile(join(root, path)); files.push(path); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
files.sort();

const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(data) {
  let value = 0xffffffff;
  for (const byte of data) value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

// A standard ZIP archive using DEFLATE, with a fixed date for reproducible exports.
const local = [];
const central = [];
let offset = 0;
for (const path of files) {
  const name = Buffer.from(`kindle-finder-de/${path}`);
  const data = await readFile(join(root, path));
  const compressed = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0x0800, 6);
  header.writeUInt16LE(8, 8);
  header.writeUInt16LE(0x0021, 12); // 1980-01-01
  header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(name.length, 26);
  local.push(header, name, compressed);

  const record = Buffer.alloc(46);
  record.writeUInt32LE(0x02014b50, 0);
  record.writeUInt16LE(20, 4);
  header.copy(record, 6, 4, 30);
  record.writeUInt32LE(offset, 42);
  central.push(record, name);
  offset += header.length + name.length + compressed.length;
}
const directory = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(directory.length, 12);
end.writeUInt32LE(offset, 16);
const archive = Buffer.concat([...local, directory, end]);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, archive);
console.log(`Exported ${files.length} source files (${archive.length.toLocaleString('en')} bytes): ${output}`);
