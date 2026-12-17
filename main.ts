// SPDX-License-Identifier: MIT
// alarm-cat entry for make.fun "World's Worst Alarm Clock: Wake the Cat"
//
// The picture, no captions and no text anywhere in it: a huge orange
// tabby sleeps belly-up in earmuffs, one lazy paw squashing a tiny
// twin-bell alarm clock on the nightstand. The clock is frantic and
// sweating, shouting through a megaphone while banging a drum, its
// feather, trumpet and coffee already spent beside it. The cat does
// not care at all.
//
// The artwork ships in this repository as entry.png (JPEG bytes under
// a .png name; the gate reads the format from the first bytes and
// accepts PNG or JPEG, at most 1 MiB and 1024x1024). This program
// verifies the pinned image and copies it, byte for byte, to
// $MAKEFUN_OUTPUT_DIR/entry.png (or /output/entry.png on the grader).
// No network, no randomness: two runs produce identical bytes.
//
// Local run: MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_SHA256 =
  "6e128fad2891fe3dc54904d3cb1af87055564a217eee5bf24fc7bd048654bcd5";
const MAX_BYTES = 1_048_576; // gate cap: 1 MiB

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const dest = join(outDir, "entry.png");

const bytes = readFileSync(source);
if (bytes.length === 0 || bytes.length > MAX_BYTES) {
  throw new Error(`entry.png is ${bytes.length} bytes, outside the gate cap`);
}
// JPEG start-of-image marker; the gate accepts PNG or JPEG bytes.
if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
  throw new Error("entry.png does not start with the JPEG marker");
}
// And it must be whole: a truncated picture has no end-of-image marker.
if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
  throw new Error("entry.png is truncated: no JPEG end-of-image marker");
}
// Walk the JPEG markers to the start-of-frame segment and confirm the
// picture really is within the gate's 1024x1024 pixel cap.
function jpegSize(buf: Buffer): { width: number; height: number } {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) throw new Error("malformed JPEG marker stream");
    const marker = buf[i + 1];
    const length = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + length;
  }
  throw new Error("no JPEG start-of-frame segment found");
}
const { width, height } = jpegSize(bytes);
if (width > 1024 || height > 1024) {
  throw new Error(`entry.png is ${width}x${height}, over the 1024x1024 gate cap`);
}

const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== EXPECTED_SHA256) {
  throw new Error(`entry.png sha256 ${digest} does not match the pinned image`);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(source, dest);
console.log(
  `wrote ${dest} (${width}x${height}, ${bytes.length} bytes, sha256 ${digest})`,
);
