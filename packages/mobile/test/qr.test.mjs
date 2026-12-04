// The receive code carries the Quinvium mark in the middle and must still scan, whatever the camera makes of the mark.
import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { qrLayout, qrPixels } from '../src/core/qr.js';

const ADDRESSES = ['0x7ec85f6DFD7bAa9f4D0Ff93713a7297150a23E5a', '0x0000000000000000000000000000000000000001', '0xFFfFfFffFFfffFFfFFfFFFFFffFFFffffFfFFFfF'];

test('a code with the mark in the middle still scans', () => {
  for (const a of ADDRESSES) {
    for (const fill of [0, 255]) {
      const img = qrPixels(a, 6, fill);
      assert.equal(jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' })?.data, a, `${a} fill ${fill}`);
    }
  }
});

test('the drawing: dark modules as one path, the mark exactly in the middle', () => {
  const l = qrLayout(ADDRESSES[0]);
  assert.ok((l.path.match(/h1v1h-1z/g) ?? []).length > 300);
  assert.equal(l.box % 2, 1);
  assert.equal(l.start * 2 + l.box, l.size);
});
