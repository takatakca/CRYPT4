import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { qrMatrix, qrSvg } from "../worker/qr.js";

const bits = (m) => m.map((row) => row.map((v) => (v ? 1 : 0)).join("")).join("\n");
const digest = (m) => createHash("sha256").update(bits(m)).digest("hex").slice(0, 16);

// Matrices independently decoded to the exact text by OpenCV's QR detectors
// (scripts/verify-qr.py, 2026-12-11). Any change to the encoder must keep them.
const golden = [
  ["HELLO", 0, "b664c5ebcc2451fb"],
  ["https://crypt4.example.test/espace/?invitation=" + "ab12".repeat(16), 2, "3c4dd104481948e2"],
  ["x".repeat(213), 5, "919daa13cee1a6ec"],
  ["é漢", 7, "782567e102718642"],
];

test("matrices match the OpenCV-verified golden references", () => {
  for (const [text, mask, hash] of golden) assert.equal(digest(qrMatrix(text, { forceMask: mask })), hash, text.slice(0, 20));
});

test("version grows with the payload and stops at version 10 (213 bytes, level M)", () => {
  const size = (n) => qrMatrix("a".repeat(n)).length;
  assert.equal(size(1), 21);
  assert.equal(size(14), 21);
  assert.equal(size(15), 25);
  assert.equal(size(213), 57);
  assert.throws(() => qrMatrix("a".repeat(214)), /too long/);
  assert.equal(qrMatrix("é").length, 21, "UTF-8 bytes are counted");
});

test("finder, timing and format patterns are where the standard puts them", () => {
  const m = qrMatrix("https://crypt4.example.test/espace/?invitation=" + "f".repeat(64));
  const n = m.length;
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
    for (let d = -3; d <= 3; d++) {
      assert.equal(m[cy - 3][cx + d], true);
      assert.equal(m[cy + d][cx - 3], true);
    }
    assert.equal(m[cy][cx], true);
    assert.equal(m[cy - 2][cx], false);
  }
  for (let i = 8; i < n - 8; i++) {
    assert.equal(m[6][i], i % 2 === 0);
    assert.equal(m[i][6], i % 2 === 0);
  }
  assert.equal(m[n - 8][8], true, "dark module");
  // The two copies of the 15-bit format information must agree and be a valid BCH codeword for level M.
  const a = [], b = [];
  for (let i = 0; i <= 5; i++) a.push(m[i][8]);
  a.push(m[7][8], m[8][8], m[8][7]);
  for (let i = 9; i < 15; i++) a.push(m[8][14 - i]);
  for (let i = 0; i < 8; i++) b.push(m[8][n - 1 - i]);
  for (let i = 8; i < 15; i++) b.push(m[n - 15 + i][8]);
  assert.deepEqual(a, b);
  const word = a.reduce((v, bit, i) => v | ((bit ? 1 : 0) << i), 0) ^ 0x5412;
  assert.equal(word >>> 13, 0b00, "error correction level M");
  let rem = word >>> 10;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  assert.equal(rem, word & 0x3ff, "BCH check bits");
});

test("SVG output is self-contained and escapes its label", () => {
  const svg = qrSvg("HELLO", { label: 'Code "QR" <test>' });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 29 29"/);
  assert.match(svg, /aria-label="Code &quot;QR&quot; &lt;test&gt;"/);
  assert.doesNotMatch(svg, /<script|href=|xlink/);
});
