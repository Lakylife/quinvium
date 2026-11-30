// The DNS seed follows the network both ways: new nodes are added, a node gone in two runs in a row is removed.
import assert from 'node:assert/strict';
import { plan } from './sync-seeds.mjs';
const rec = (content, comment = 'quinvium-seed', id = content) => ({ id, content, comment });
const now = '2026-11-30T16:00:00.000Z';

// A new node is added, a known one stays.
let p = plan([rec('1.1.1.1')], ['1.1.1.1', '2.2.2.2'], { now });
assert.deepEqual(p.add, ['2.2.2.2']); assert.equal(p.remove.length, 0); assert.equal(p.mark.length, 0);
// A node missing once is only marked, missing twice is removed, and one that came back loses its mark.
p = plan([rec('1.1.1.1'), rec('2.2.2.2')], ['1.1.1.1'], { now });
assert.equal(p.mark[0].content, '2.2.2.2'); assert.ok(p.mark[0].comment.includes(now)); assert.equal(p.remove.length, 0);
p = plan([rec('1.1.1.1'), rec('2.2.2.2', `quinvium-seed missing-since=${now}`)], ['1.1.1.1'], { now });
assert.deepEqual(p.remove.map((r) => r.content), ['2.2.2.2']);
p = plan([rec('1.1.1.1', `quinvium-seed missing-since=${now}`)], ['1.1.1.1'], { now });
assert.deepEqual(p.unmark.map((r) => r.content), ['1.1.1.1']);
// A crawl that reached nobody changes nothing.
p = plan([rec('1.1.1.1', `quinvium-seed missing-since=${now}`)], [], { now });
assert.deepEqual(p, { add: [], remove: [], mark: [], unmark: [] });
// Records added by hand are never marked or removed, and their address is not added twice.
p = plan([rec('9.9.9.9', 'by hand')], ['1.1.1.1'], { now });
assert.deepEqual(p.add, ['1.1.1.1']); assert.equal(p.mark.length + p.remove.length, 0);
p = plan([rec('9.9.9.9', '')], ['9.9.9.9'], { now });
assert.equal(p.add.length, 0);
// At most `max` records.
p = plan([rec('1.1.1.1')], ['1.1.1.1', '2.2.2.2', '3.3.3.3', '4.4.4.4'], { now, max: 3 });
assert.equal(p.add.length, 2);
console.log('seeds ok');
