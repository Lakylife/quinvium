// Rebuild the portable node archive twice offline. Optional output goes into a staging directory.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, PACKAGE_NAME } from './npm-node.mjs';

if (process.argv.length > 3) throw new Error('Usage: node scripts/release-node.mjs [output-directory]');
const work = mkdtempSync(join(tmpdir(), 'quinvium-pack-'));
try {
  function pack(id) {
    const dir = join(work, id);
    const { version, outDir } = build(join(dir, 'source'));
    writeFileSync(join(outDir, 'README.txt'), `Quinvium Node ${version}

Use Node.js 24 and npm. From this directory install the locked dependencies with
  npm ci --omit=dev --ignore-scripts
Then start the node with
  node src/cli.js
For all options use node src/cli.js --help. See README.md for details.
`);
    execFileSync('npm', ['pack', '--offline', '--ignore-scripts', '--silent', '--pack-destination', dir], {
      cwd: outDir, env: { ...process.env, TZ: 'UTC', npm_config_cache: join(dir, 'cache'), npm_config_update_notifier: 'false' },
    });
    const path = join(dir, `${PACKAGE_NAME}-${version}.tgz`);
    return { path, version, bytes: readFileSync(path) };
  }
  const first = pack('first');
  const second = pack('second');
  if (!first.bytes.equals(second.bytes)) throw new Error('Portable node builds differ');
  const archive = `Quinvium-Node-${first.version}.tar.gz`;
  if (process.argv[2]) {
    mkdirSync(process.argv[2], { recursive: true });
    copyFileSync(first.path, join(process.argv[2], archive), constants.COPYFILE_EXCL);
  }
  console.log(`Node ${process.version}, npm ${execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim()}, two local builds match`);
  console.log(`${createHash('sha256').update(first.bytes).digest('hex')}  ${archive}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
