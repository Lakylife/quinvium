// npm ci && npm run build: writes ../chain-crypto.js. test/other-chains.test.cjs checks the file against known vectors.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
await build({
  entryPoints: [at('index.mjs')], outfile: at('../chain-crypto.js'), bundle: true, format: 'iife', globalName: 'quinviumChainCrypto',
  target: 'chrome120', minify: true, legalComments: 'inline', charset: 'ascii',
  banner: { js: '// Built from packages/extension/chain-crypto-src (@noble/curves, @scure/btc-signer, @scure/base; MIT licence, Paul Miller). Do not edit.' },
});
