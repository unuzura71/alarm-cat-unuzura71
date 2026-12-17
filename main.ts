// SPDX-License-Identifier: MIT
// alarm-cat: one caption-free picture for the make.fun bounty
// "World's Worst Alarm Clock: Wake the Cat".
//
// What the judge sees: an enormous orange tabby asleep belly-up in
// fluffy earmuffs, blissfully pressing one paw down on a tiny
// twin-bell alarm clock. The clock, sweating and wide-eyed, shouts
// through a megaphone and beats a drum on the nightstand, surrounded
// by the feather, trumpet and coffee that already failed. There is
// no text anywhere in the image; the joke is the size gap between
// the cat's peace and the clock's panic.
//
// The picture itself is committed beside this file as entry.png. It
// holds JPEG bytes under a .png name, which the gate accepts: it
// sniffs the real format from the first bytes and allows PNG or
// JPEG, up to 1 MiB and 1024 by 1024 pixels. This program checks
// the committed picture against a pinned hash, then copies it
// unchanged into the output directory, so every run emits exactly
// the same bytes. It touches no network and uses no randomness.
//
// Run locally with: MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PINNED_SHA256 =
  "6e128fad2891fe3dc54904d3cb1af87055564a217eee5bf24fc7bd048654bcd5";
const GATE_MAX_BYTES = 1024 * 1024;
const GATE_MAX_EDGE = 1024;

function refuse(reason: string): never {
  throw new Error(`alarm-cat: ${reason}`);
}

// Pull the frame size out of a JPEG by scanning its marker segments
// until a start-of-frame marker (0xC0-0xCF, minus the three that are
// not frame headers) turns up; its payload carries height then width.
function frameSize(jpeg: Buffer): [number, number] {
  let offset = 2;
  while (offset + 9 < jpeg.length) {
    if (jpeg[offset] !== 0xff) refuse("broken JPEG marker stream");
    const marker = jpeg[offset + 1];
    const segment = jpeg.readUInt16BE(offset + 2);
    const isFrame =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isFrame) {
      return [jpeg.readUInt16BE(offset + 7), jpeg.readUInt16BE(offset + 5)];
    }
    offset += 2 + segment;
  }
  return refuse("no JPEG frame header found");
}

const repoDir = dirname(fileURLToPath(import.meta.url));
const picturePath = join(repoDir, "entry.png");
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const targetPath = join(outputDir, "entry.png");

const picture = readFileSync(picturePath);
if (picture.length === 0) refuse("entry.png is empty");
if (picture.length > GATE_MAX_BYTES) {
  refuse(`entry.png is ${picture.length} bytes, over the 1 MiB gate`);
}
const startsAsJpeg = picture[0] === 0xff && picture[1] === 0xd8;
const endsAsJpeg =
  picture[picture.length - 2] === 0xff &&
  picture[picture.length - 1] === 0xd9;
if (!startsAsJpeg) refuse("entry.png does not open with the JPEG marker");
if (!endsAsJpeg) refuse("entry.png is truncated, its JPEG end marker is gone");

const [pictureWidth, pictureHeight] = frameSize(picture);
if (pictureWidth > GATE_MAX_EDGE || pictureHeight > GATE_MAX_EDGE) {
  refuse(`picture is ${pictureWidth}x${pictureHeight}, past the pixel gate`);
}
// The gag was composed square; a swapped-in rectangle is the wrong art.
if (pictureWidth !== pictureHeight) {
  refuse(`picture is ${pictureWidth}x${pictureHeight}, not the square artwork`);
}

const actualSha = createHash("sha256").update(picture).digest("hex");
if (actualSha !== PINNED_SHA256) {
  refuse(`picture hash ${actualSha} is not the pinned artwork`);
}

mkdirSync(outputDir, { recursive: true });
copyFileSync(picturePath, targetPath);
console.log(
  `alarm-cat wrote ${targetPath}: ${pictureWidth}x${pictureHeight}, ` +
    `${picture.length} bytes, sha256 ${actualSha}`,
);
