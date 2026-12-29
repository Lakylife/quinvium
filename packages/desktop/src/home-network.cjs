// A computer's address on the home network can change, for example when switching from cable to Wi-Fi. Connections between nodes survive it,
// because they find each other, but a stored pool or update address would keep pointing into the void and mining would silently stop.
const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

/**
 * If the service at the stored address does not answer, it tries the same port on connected nodes in the private network.
 * A foreign machine gains nothing from it: updates must be signed and the contract verifies shares submitted to the pool.
 * @param {string} url stored address
 * @param {{ address: string }[]} peers connected nodes
 * @param {(url: string) => Promise<boolean>} alive is the service running there?
 * @returns {Promise<string>} a working address, or the original one when none answered
 */
async function followHost(url, peers, alive) {
  const original = new URL(url);
  if (!PRIVATE.test(original.hostname) || await alive(url)) return url;
  const hosts = new Set(peers.map((p) => p.address.replace(/:\d+$/, '')).filter((h) => PRIVATE.test(h) && h !== original.hostname));
  for (const host of hosts) {
    const candidate = url.replace(original.hostname, host);
    if (await alive(candidate)) return candidate;
  }
  return url;
}

const POW_THREADS = [1, 2, 4, 8, 12, 16];

/** Earlier versions stored LAN access as a boolean named share. */
function nodeOptions(settings = {}) {
  const access = ['off', 'lan', 'internet'].includes(settings.access)
    ? settings.access : settings.share === true ? 'lan' : 'off';
  const powThreads = POW_THREADS.includes(settings.powThreads) ? settings.powThreads : null;
  const p2pOutboundOnly = access === 'off' && settings.p2pOutboundOnly === true;
  return { access, share: access !== 'off', upnp: !p2pOutboundOnly && settings.upnp === true, p2pOutboundOnly, powThreads };
}

/** The two settings forms save independently. An omitted option keeps the
 * existing worker choice, while null explicitly restores CPU-based selection. */
function nodeOptionsChange(options = {}) {
  const changes = {};
  if (options.powThreads !== undefined) {
    if (options.powThreads !== null && !POW_THREADS.includes(options.powThreads)) throw new Error('Invalid PoW worker count.');
    changes.powThreads = options.powThreads;
  }
  if (['access', 'share', 'seed', 'publicHost'].some((key) => options[key] !== undefined)) {
    const seed = String(options.seed ?? '').trim();
    if (seed && !/^[A-Za-z0-9.-]+(:\d{1,5})?$/.test(seed)) throw new Error('Enter the computer address, for example 192.168.1.20');
    const publicHost = String(options.publicHost ?? '').trim();
    if (publicHost && !/^[A-Za-z0-9.-]{1,253}$/.test(publicHost)) throw new Error('Enter the public address, for example 203.0.113.7 or node.example.com');
    const { access, share } = nodeOptions(options);
    Object.assign(changes, { seed, share, access, publicHost });
  }
  if (typeof options.upnp === 'boolean') changes.upnp = options.upnp;
  if (typeof options.p2pOutboundOnly === 'boolean') changes.p2pOutboundOnly = options.p2pOutboundOnly;
  return changes;
}

function nodeArgs(settings = {}, { p2pPort, lanPort } = {}) {
  const { access, share, upnp, p2pOutboundOnly, powThreads } = nodeOptions(settings);
  const args = p2pOutboundOnly ? ['--p2p-outbound-only'] : ['--lan'];
  if (lanPort && !p2pOutboundOnly) args.push('--lan-port', lanPort);
  if (p2pPort) args.push('--p2p-port', p2pPort);
  if (powThreads !== null) args.push('--pow-threads', String(powThreads));
  if (share) args.push('--rpc-host', '0.0.0.0', '--stratum-host', '0.0.0.0', '--rate-limit', '6000');
  // Public access requests its own mappings. A private or LAN node only asks
  // for P2P forwarding if explicitly enabled. Tests use a custom P2P port.
  if (access === 'internet') {
    args.push('--public');
    if (settings.publicHost) args.push('--public-host', settings.publicHost);
  } else if (upnp && !p2pPort) args.push('--upnp');
  return args;
}

/** Local progress between two existing stats polls, independent of the network hashrate. */
function nextSyncSample(previous, stats, at = performance.now()) {
  if (!stats || !(stats.syncing || stats.behind > 3)) return null;
  const { network, chainId, height } = stats;
  if (!Number.isSafeInteger(height) || height < 0) return null;
  const sample = { network, chainId, height, at, rate: null };
  if (previous && network === previous.network && chainId === previous.chainId && height >= previous.height) {
    const elapsed = at - previous.at;
    // Drop a stale baseline after sleep or a long gap in replies.
    if (elapsed > 0 && elapsed <= 15000) sample.rate = (height - previous.height) * 1000 / elapsed;
  }
  return sample;
}

module.exports = { followHost, nodeOptions, nodeOptionsChange, nodeArgs, nextSyncSample };
