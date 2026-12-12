#!/usr/bin/env python3
"""Manual cross-check of worker/qr.js with an independent decoder (OpenCV).

Not run in CI (needs opencv-python + numpy). Usage:
    node -e 'import("./worker/qr.js").then(...)'  # see qr_cases() below
    python3 scripts/verify-qr.py
It asks Node for matrices (all versions 1-10, all masks, UTF-8 text), renders
them and checks OpenCV decodes the exact original text. Exit code 1 on mismatch.
"""
import json, subprocess, sys
import numpy as np, cv2

NODE = r'''
import { qrMatrix } from "./worker/qr.js";
const texts = [process.argv[1] ?? ""];
const base = "https://crypt4.example.test/en/workspace/?invitation=";
for (const n of [1, 14, 26, 42, 62, 84, 106, 122, 152, 180, 213]) texts.push((base + "0123456789abcdef".repeat(20) + "é漢").slice(0, n));
const out = [];
for (const t of texts.filter(Boolean)) for (const mask of [undefined, 0, 1, 2, 3, 4, 5, 6, 7])
  out.push({ text: t, mask: mask ?? "auto", matrix: qrMatrix(t, { forceMask: mask }).map((r) => r.map((v) => (v ? 1 : 0))) });
process.stdout.write(JSON.stringify(out));
'''

def decode(matrix, text):
    m = np.array(matrix, dtype=np.uint8)
    for scale in (8, 6, 10, 12, 5):
        for qz in (4, 6):
            img = cv2.resize((np.pad(1 - m, qz, constant_values=1) * 255).astype(np.uint8), None,
                             fx=scale, fy=scale, interpolation=cv2.INTER_NEAREST)
            for det in (cv2.QRCodeDetector(), cv2.QRCodeDetectorAruco()):
                got, *_ = det.detectAndDecode(img)
                if got:
                    return got == text
    return False

cases = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", NODE, *sys.argv[1:]]))
failed = [(len(c["text"].encode()), c["mask"]) for c in cases if not decode(c["matrix"], c["text"])]
print(f"{len(cases) - len(failed)}/{len(cases)} decoded to the exact text", "failures:", failed)
sys.exit(1 if failed else 0)
