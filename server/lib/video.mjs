// Inspects an MP4/MOV (ISO base media) file: container brand, video codec, duration. No dependencies.
// Purpose: tell the user BEFORE import whether browsers can play it. H.264 (avc1) plays everywhere;
// HEVC (hvc1/hev1), which iPhones record by default, plays in Safari and some Chrome/Edge builds only.

import { openSync, readSync, closeSync, fstatSync } from 'node:fs';

function readAt(fd, pos, len) {
  const b = Buffer.alloc(len);
  const n = readSync(fd, b, 0, len, pos);
  return b.subarray(0, n);
}

/** Walks boxes in [start, end). Calls cb(type, bodyStart, bodyEnd). */
function walk(fd, start, end, cb, depth = 0) {
  let pos = start;
  while (pos + 8 <= end && depth < 8) {
    const h = readAt(fd, pos, 16);
    if (h.length < 8) return;
    let size = h.readUInt32BE(0);
    const type = h.toString('latin1', 4, 8);
    let headLen = 8;
    if (size === 1) { size = Number(h.readBigUInt64BE(8)); headLen = 16; }
    else if (size === 0) size = end - pos;
    if (size < headLen || pos + size > end + 1) return;
    cb(type, pos + headLen, pos + size, depth);
    pos += size;
  }
}

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

export function inspectVideo(path) {
  const fd = openSync(path, 'r');
  try {
    const total = fstatSync(fd).size;
    const info = { container: null, codec: null, durationSec: null, width: null, height: null, hasMoov: false, playableEverywhere: false, note: '' };
    const head = readAt(fd, 0, 12);
    if (head.length < 12 || head.toString('latin1', 4, 8) !== 'ftyp') {
      return { ...info, ok: false, error: 'Not an MP4/MOV file (no "ftyp" header). Export the walkthrough as MP4 (H.264).' };
    }
    info.container = head.toString('latin1', 8, 12).trim();
    const visit = (type, bs, be) => {
      if (type === 'moov') info.hasMoov = true;
      if (type === 'mvhd') {
        const b = readAt(fd, bs, 32);
        const v = b[0];
        const timescale = v === 1 ? b.readUInt32BE(20) : b.readUInt32BE(12);
        const dur = v === 1 ? Number(b.readBigUInt64BE(24)) : b.readUInt32BE(16);
        if (timescale > 0) info.durationSec = dur / timescale;
      }
      if (type === 'stsd') {
        const b = readAt(fd, bs, 100);
        const entry = b.toString('latin1', 12, 16);
        if (/^(avc1|avc3|hvc1|hev1|vp09|av01|mp4v|apch|apcn|apcs|ap4h)$/.test(entry) && !info.codec) {
          info.codec = entry;
          info.width = b.readUInt16BE(40);
          info.height = b.readUInt16BE(42);
        }
      }
      if (CONTAINERS.has(type)) walk(fd, bs, be, visit, 1);
    };
    walk(fd, 0, total, visit, 0);
    if (!info.hasMoov) return { ...info, ok: false, error: 'The video has no index (moov) data: the upload is incomplete or the file is damaged.' };
    if (!info.codec) return { ...info, ok: false, error: 'Could not find a video track in this file.' };
    if (/^avc/.test(info.codec)) { info.playableEverywhere = true; info.note = 'H.264: plays in all modern browsers.'; }
    else if (/^(hvc1|hev1)$/.test(info.codec)) info.note = 'HEVC (H.265): plays in Safari, and in Chrome/Edge only with hardware support. For all browsers, export as H.264 (iPhone: Settings > Camera > Formats > Most Compatible, or share via "Automatic" / convert to MP4).';
    else if (/^ap/.test(info.codec)) info.note = 'ProRes: browsers cannot play this. Re-export as H.264 MP4.';
    else info.note = `Codec ${info.codec} may not play in every browser.`;
    return { ...info, ok: true };
  } finally {
    closeSync(fd);
  }
}
