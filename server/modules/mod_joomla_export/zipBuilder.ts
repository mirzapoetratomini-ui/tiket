import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { ROOT_DIR } from '../../config/env.ts';

interface ZipEntry {
  name: string;
  data: Buffer;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: ZipEntry[]): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf-8');
    const raw = entry.data;
    const compressed = zlib.deflateRawSync(raw);
    const crc = crc32(raw);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8
    localHeader.writeUInt16LE(8, 8); // Deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralChunks);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDir.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDir, endRecord]);
}

function collectDirectoryEntries(baseDir: string, currentDir = baseDir): ZipEntry[] {
  const items: ZipEntry[] = [];
  const dirEntries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const dirent of dirEntries) {
    const resolved = path.resolve(currentDir, dirent.name);
    if (!resolved.startsWith(baseDir + path.sep)) continue;
    if (dirent.isDirectory()) {
      items.push(...collectDirectoryEntries(baseDir, resolved));
    } else if (dirent.isFile()) {
      const rel = path.relative(baseDir, resolved);
      items.push({ name: rel, data: fs.readFileSync(resolved) });
    }
  }
  return items;
}

export function buildJoomlaInstallPackageZip(): Buffer {
  const joomlaRoot = path.resolve(ROOT_DIR, 'joomla_extension');
  const compDir = path.resolve(joomlaRoot, 'com_donggalabahari');
  const modDir = path.resolve(joomlaRoot, 'mod_donggalabahari_jadwal');
  const pkgXmlPath = path.resolve(joomlaRoot, 'pkg_donggalabahari.xml');

  const compZip = buildZipBuffer(collectDirectoryEntries(compDir));
  const modZip = buildZipBuffer(collectDirectoryEntries(modDir));
  const pkgXml = fs.readFileSync(pkgXmlPath);

  return buildZipBuffer([
    { name: 'pkg_donggalabahari.xml', data: pkgXml },
    { name: 'packages/com_donggalabahari.zip', data: compZip },
    { name: 'packages/mod_donggalabahari_jadwal.zip', data: modZip },
  ]);
}
