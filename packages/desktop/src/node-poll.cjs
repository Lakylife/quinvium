const { nextSyncSample } = require('./home-network.cjs');

/** Keep the progress poll independent of optional endpoint discovery. A reply
 * from a process that has since been replaced can never update its successor. */
function createNodePoll({ node, rpc, onStats, onFailure, onEndpoints, now = () => performance.now() }) {
  let proc, polling, readingEndpoints, statsAt, endpointsAt;
  async function updateEndpoints(current, syncing) {
    if (readingEndpoints === current || now() - endpointsAt < (syncing ? 15000 : 2900)) return;
    readingEndpoints = current;
    endpointsAt = now();
    try {
      const endpoints = await rpc('aether_endpoints');
      if (current !== node.proc || !endpoints || JSON.stringify(endpoints) === JSON.stringify(node.endpoints)) return;
      node.endpoints = endpoints;
      onEndpoints();
    } catch { /* A busy node keeps its last known endpoints until the next successful read. */ }
    finally { if (readingEndpoints === current) readingEndpoints = null; }
  }
  return async function poll() {
    const current = node.proc;
    if (!current || polling === current) return;
    if (proc !== current) {
      proc = current;
      statsAt = endpointsAt = -Infinity;
    }
    if (node.stats && now() - statsAt < 2900) return;
    polling = current;
    statsAt = now();
    let stats;
    try {
      stats = await rpc('aether_stats');
    } catch {
      if (current === node.proc) onFailure();
      return;
    } finally { if (polling === current) polling = null; }
    if (node.proc !== current) return;
    node.stats = stats;
    node.syncSample = nextSyncSample(node.syncSample, stats, now());
    onStats(stats);
    updateEndpoints(current, !!node.syncSample);
  };
}

module.exports = { createNodePoll };
