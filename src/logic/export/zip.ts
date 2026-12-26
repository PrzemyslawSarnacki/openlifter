// vim: set ts=2 sts=2 sw=2 et:
//
// This file is part of OpenLifter, simple Powerlifting meet software.
// Copyright (C) 2019 The OpenPowerlifting Project.
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as
// published by the Free Software Foundation, either version 3 of the
// License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

// Writes a ZIP archive of small text files, stored without compression.
//
// A browser download can't create folders, but a ZIP can hold a whole folder
// tree in one file. Results files are a few kilobytes, so storing them
// uncompressed keeps this simple and dependency-free.

export type ZipFile = {
  path: string; // Like "federation/2026/meet-2026/entries.csv", with "/" separators.
  content: string | Uint8Array; // Text is stored as UTF-8; bytes as they are.
};

// UTF-8 bytes of a string. Written out because not every environment the
// app and its tests run in provides TextEncoder.
const utf8 = (s: string): Uint8Array => {
  const binary = unescape(encodeURIComponent(s));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

let crcTable: Uint32Array | null = null;

const crc32 = (bytes: Uint8Array): number => {
  if (crcTable === null) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

// The MS-DOS date and time that ZIP files use.
const dosDateTime = (date: Date): { time: number; date: number } => ({
  time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
  date: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
});

export const makeZip = (files: ReadonlyArray<ZipFile>, modified: Date = new Date()): Uint8Array => {
  const { time, date } = dosDateTime(modified);
  const UTF8_NAMES = 0x0800; // General purpose flag: names are UTF-8.

  const chunks: Array<Uint8Array> = [];
  const central: Array<Uint8Array> = [];
  let offset = 0;

  for (const file of files) {
    const name = utf8(file.path);
    const data = typeof file.content === "string" ? utf8(file.content) : file.content;
    const crc = crc32(data);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); // Local file header signature.
    local.setUint16(4, 20, true); // Version needed: 2.0.
    local.setUint16(6, UTF8_NAMES, true);
    local.setUint16(8, 0, true); // Stored, no compression.
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true); // Compressed size.
    local.setUint32(22, data.length, true); // Uncompressed size.
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true); // Extra field length.
    chunks.push(new Uint8Array(local.buffer), name, data);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true); // Central directory signature.
    entry.setUint16(4, 20, true); // Version made by.
    entry.setUint16(6, 20, true); // Version needed.
    entry.setUint16(8, UTF8_NAMES, true);
    entry.setUint16(10, 0, true);
    entry.setUint16(12, time, true);
    entry.setUint16(14, date, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true);
    // Extra, comment, disk number, internal and external attributes stay 0.
    entry.setUint32(42, offset, true); // Offset of the local header.
    central.push(new Uint8Array(entry.buffer), name);

    offset += 30 + name.length + data.length;
  }

  const centralSize = central.reduce((sum, c) => sum + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); // End of central directory signature.
  end.setUint16(8, files.length, true); // Entries on this disk.
  end.setUint16(10, files.length, true); // Entries in total.
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true); // Where the central directory starts.

  const parts = [...chunks, ...central, new Uint8Array(end.buffer)];
  const zip = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    zip.set(part, at);
    at += part.length;
  }
  return zip;
};
