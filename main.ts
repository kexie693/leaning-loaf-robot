// The Leaning Loaf — one picture for the make.fun robot-bread bounty.
// Scene: a tiny flour-dusted robot hoists its leaning sourdough overhead.
// The program copies the bundled picture to /output/entry.png.
// The picture is a 1024x1024 JPEG (the gate accepts PNG or JPEG bytes),
// written byte-for-byte the same on every run: no clock, no randomness,
// no network, nothing read from the environment.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WIDTH = 1024;
const HEIGHT = 1024;
const MAX_BYTES = 1024 * 1024; // the gate's 1 MiB cap

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "picture.jpg");
const outputDir = "/output";
const output = join(outputDir, "entry.png");

function fail(message: string): never {
  throw new Error(`robot-bread: ${message}`);
}

// Read the JPEG's frame header so a wrong-sized picture fails loudly
// here instead of silently at the gate.
function jpegSize(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    fail("picture.jpg does not start with a JPEG signature");
  }
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) fail(`lost JPEG marker sync at ${offset}`);
    const marker = bytes[offset + 1];
    // Start-of-frame markers carry precision, height, then width.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = bytes.readUInt16BE(offset + 5);
      const width = bytes.readUInt16BE(offset + 7);
      return { width, height };
    }
    const segmentLength = bytes.readUInt16BE(offset + 2);
    if (segmentLength < 2) fail(`bad JPEG segment length at ${offset}`);
    offset += 2 + segmentLength;
  }
  fail("no JPEG frame header found");
}

const picture = readFileSync(source);
if (picture.length === 0) fail("picture.jpg is empty");
if (picture.length > MAX_BYTES) {
  fail(`picture.jpg is ${picture.length} bytes, over the ${MAX_BYTES} cap`);
}

const size = jpegSize(picture);
if (size.width !== WIDTH || size.height !== HEIGHT) {
  fail(`picture is ${size.width}x${size.height}, need ${WIDTH}x${HEIGHT}`);
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(output, picture);

// Read the result back: what landed on disk must be the picture itself,
// so two runs always hand the judge identical bytes.
const written = readFileSync(output);
if (!written.equals(picture)) fail("written entry differs from picture.jpg");
console.log(`wrote ${output}: ${size.width}x${size.height}, ${picture.length} bytes`);
