import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function findEocdOffset(buf) {
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      return i;
    }
  }
  throw new Error('Invalid ZIP file: End of Central Directory signature not found');
}

function dateToDos(date = new Date()) {
  const year = Math.max(1980, date.getUTCFullYear());
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);
  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

/**
 * Pure Node.js ZIP reader. Reads Central Directory entries so archives using
 * data descriptors (general purpose flag bit 0x0008) work reliably.
 * Supports Store (0) and Deflate (8). Returns Map<entryName, Buffer>.
 */
export function readZip(bufferOrPath) {
  const buf = Buffer.isBuffer(bufferOrPath)
    ? bufferOrPath
    : fs.readFileSync(bufferOrPath);

  const eocdOffset = findEocdOffset(buf);
  const diskNum = buf.readUInt16LE(eocdOffset + 4);
  const cdDiskNum = buf.readUInt16LE(eocdOffset + 6);
  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  const cdSize = buf.readUInt32LE(eocdOffset + 12);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  if (diskNum !== 0 || cdDiskNum !== 0 || entryCount === 0xffff || cdOffset === 0xffffffff) {
    throw new Error('ZIP64 and multi-disk ZIP archives are not supported');
  }

  const entries = new Map();
  let offset = cdOffset;
  const cdEnd = cdOffset + cdSize;

  for (let i = 0; i < entryCount; i++) {
    if (offset + 46 > cdEnd || buf.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error(`Invalid ZIP central directory header at offset ${offset}`);
    }

    const flags = buf.readUInt16LE(offset + 8);
    const method = buf.readUInt16LE(offset + 10);
    const expectedCrc = buf.readUInt32LE(offset + 16);
    const compressedSize = buf.readUInt32LE(offset + 20);
    const uncompressedSize = buf.readUInt32LE(offset + 24);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localHeaderOffset = buf.readUInt32LE(offset + 42);

    const nameBuf = buf.subarray(offset + 46, offset + 46 + nameLen);
    const isUtf8 = (flags & 0x0800) !== 0;
    const name = nameBuf.toString(isUtf8 ? 'utf8' : 'latin1');

    offset += 46 + nameLen + extraLen + commentLen;

    // Skip directory entries
    if (name.endsWith('/')) continue;

    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error(`Invalid ZIP local file header for "${name}" at offset ${localHeaderOffset}`);
    }

    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > buf.length) {
      throw new Error(`Truncated ZIP entry data for "${name}"`);
    }

    const compressedData = buf.subarray(dataStart, dataEnd);
    let data;
    if (method === 0) {
      data = Buffer.from(compressedData);
    } else if (method === 8) {
      data = zlib.inflateRawSync(compressedData);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for "${name}"`);
    }

    if (data.length !== uncompressedSize) {
      throw new Error(`Size mismatch for "${name}": expected ${uncompressedSize}, got ${data.length}`);
    }
    const actualCrc = crc32(data);
    if (actualCrc !== expectedCrc) {
      throw new Error(`CRC32 mismatch for "${name}": expected ${expectedCrc.toString(16)}, got ${actualCrc.toString(16)}`);
    }

    entries.set(name, data);
  }

  return entries;
}

/**
 * Pure Node.js ZIP writer. Writes files at ZIP root using UTF-8 flag (0x0800)
 * and Deflate (8) compression (falls back to Store if deflate doesn't shrink).
 */
export function writeZip(entriesMap, outputPath) {
  const entries = entriesMap instanceof Map ? [...entriesMap.entries()] : Object.entries(entriesMap);
  const { dosTime, dosDate } = dateToDos(new Date());

  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const [rawName, rawContent] of entries) {
    const name = rawName.replace(/^\/+/, '');
    if (name.endsWith('/')) continue;

    const nameBuf = Buffer.from(name, 'utf8');
    const data = Buffer.isBuffer(rawContent)
      ? rawContent
      : Buffer.from(String(rawContent), 'utf8');

    const checksum = crc32(data);
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? deflated : data;
    const flags = 0x0800; // UTF-8 filenames

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(flags, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(flags, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(localOffset, 42);

    centralParts.push(centralHeader, nameBuf);

    localOffset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // cd start disk
  const count = centralParts.length / 2;
  eocd.writeUInt16LE(count, 8);
  eocd.writeUInt16LE(count, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(localOffset, 16);
  eocd.writeUInt16LE(0, 20); // comment len

  const outputBuf = Buffer.concat([...localParts, centralBuf, eocd]);
  if (outputPath) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, outputBuf);
  }
  return outputBuf;
}
