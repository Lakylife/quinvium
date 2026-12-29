// Development fixture only. Neither a saved wallet setting nor a public RPC can turn this market on.
import { getAddress, isHexString, ZeroAddress, ZeroHash } from 'ethers';

export const QU_DEV = 52414;
export const OTHER_DEV = 52415;

export function localPair(raw, dev) {
  if (!dev || !raw) return null;
  const { rpc, counterRpc, genesis, counterGenesis, p2pExchange4, swap, token } = JSON.parse(raw);
  const local = (url) => typeof url === 'string' && /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(url) && Number(url.split(':').at(-1)) <= 65535;
  const hash = (h) => isHexString(h, 32) && h !== ZeroHash;
  if (!local(rpc) || !local(counterRpc) || rpc === counterRpc || !hash(genesis) || !hash(counterGenesis)
      || genesis.toLowerCase() === counterGenesis.toLowerCase()) throw Error('Expected two distinct local P2P test chains');
  const addresses = [p2pExchange4, swap, token].map((a) => getAddress(a));
  if (addresses.includes(ZeroAddress) || addresses[1] === addresses[2]) throw Error('Invalid local P2P contracts');
  const network = {
    chainId: QU_DEV, name: 'Quinvium Local 4', label: 'Local 4', symbol: 'dQU',
    rpc: [rpc], lists: [], genesis: genesis.toLowerCase(), explorer: rpc,
  };
  const pair = {
    chainId: OTHER_DEV, network: 'Local 52415', symbol: 'dUSDT', decimals: 18, rpc: [counterRpc],
    token: addresses[2], swap: addresses[1], genesis: counterGenesis.toLowerCase(),
  };
  return { network, market: { v4: true, held: true, exchange: addresses[0], network, pair } };
}

export const local4 = typeof __DEV__ !== 'undefined' && __DEV__
  ? localPair(process.env.EXPO_PUBLIC_P2P4_LOCAL, true) : null;
