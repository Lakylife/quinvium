// Site icons: the kinds the browser keeps, and an SVG check that takes a short, steady time whatever a website sends.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sniff, isSvg } = require('../src/icons.cjs');

test('icons are known by their first bytes, and an SVG only by its type and its <svg> root', () => {
  assert.equal(sniff(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]), 'image/png'), 'png');
  assert.equal(sniff(Buffer.from([0, 0, 1, 0, 1, 0]), 'image/x-icon'), 'x-icon');
  assert.equal(sniff(Buffer.from('GIF89a'), 'image/gif'), 'gif');
  assert.equal(sniff(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'), 'jpeg');
  assert.equal(sniff(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]), 'image/webp'), 'webp');
  const svg = '﻿<?xml version="1.0" encoding="UTF-8"?>\n<!-- logo -->\n<!---->\t<svg xmlns="http://www.w3.org/2000/svg"></svg>';
  assert.equal(sniff(Buffer.from(svg), 'image/svg+xml'), 'svg+xml');
  assert.equal(sniff(Buffer.from(svg), 'text/plain'), null, 'an SVG must also say it is one');
  assert.equal(sniff(Buffer.from('<html><svg></svg></html>'), 'image/svg+xml'), null);
  assert.equal(sniff(Buffer.from('<!-- never closed <svg>'), 'image/svg+xml'), null);
  assert.equal(sniff(Buffer.from('<?xml version="1.0"'), 'image/svg+xml'), null);
  assert.equal(sniff(Buffer.from('<script>alert(1)</script>'), 'image/svg+xml'), null);
  assert.equal(isSvg('  <SVG>'), true);
  assert.equal(isSvg('<svg\n viewBox="0 0 1 1">'), true);
  assert.equal(isSvg('<svgx>'), false);
  assert.equal(isSvg('<!-->'), false);
  assert.equal(isSvg(''), false);
});

test('an icon made to stall the check is answered at once', () => {
  // A backtracking pattern needed exponential time for this: 46 ms at 22 comment marks, hours at 40. The browser reads
  // up to 2,000 characters, room for 280 of them. Every window waits for the main process, so this must stay instant.
  const crafted = Buffer.from(`<!--${'--><!--'.repeat(280)}x`);
  const many = Buffer.from(`${'<!-- a -->'.repeat(190)}<svg>`);
  const start = process.hrtime.bigint();
  for (let i = 0; i < 100; i += 1) {
    assert.equal(sniff(crafted, 'image/svg+xml'), null);
    assert.equal(sniff(many, 'image/svg+xml'), 'svg+xml');
  }
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  assert.ok(ms < 2000, `100 rounds took ${ms} ms`);
});
