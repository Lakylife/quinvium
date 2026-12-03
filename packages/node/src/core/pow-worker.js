// Thread for Ethash light verification. During sync the node checks the proof of work of whole batches of blocks and of the
// pool shares inside them ahead of executing them, on several cores at once. The result is the same function as on the main thread.
import { parentPort } from 'node:worker_threads';
import { hashimotoLight } from '../crypto/ethash.js';

const caches = new Map();   // epoch -> Uint8Array over a SharedArrayBuffer from the main thread

parentPort.on('message', (m) => {
  if (m.cache) {
    caches.set(m.epoch, new Uint8Array(m.cache));
    for (const e of caches.keys()) if (e < m.epoch - 2) caches.delete(e);
    return;
  }
  const { id, epoch, fullSize, sealHash, nonce } = m;
  const cache = caches.get(epoch);
  if (!cache) { parentPort.postMessage({ id, error: 'no cache' }); return; }
  try {
    const { mixDigest, result } = hashimotoLight(cache, fullSize, sealHash, nonce);
    parentPort.postMessage({ id, mixDigest, result });
  } catch (e) {
    parentPort.postMessage({ id, error: e.message });
  }
});
