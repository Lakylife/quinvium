#!/usr/bin/env node
// Windows testnet update build only. Signing and staging are separate (offline-update.md).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { archiveName, manifest, fingerprint } from './offline-update.mjs';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { 'with-exe': { type: 'boolean' } } });
const [action, version, destination, notes = ''] = positionals;
if (action !== 'build' || !destination || positionals.length > 4)
  throw new Error('Usage: publish-update.mjs build <version> <new-directory> [notes] [--with-exe]');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const desktop = join(root, 'packages', 'desktop');
const file = archiveName(version);
if (JSON.parse(readFileSync(join(desktop, 'package.json'), 'utf8')).version !== version)
  throw new Error('Build from a checkout at the requested desktop version');
const out = resolve(destination);
mkdirSync(out, { mode: 0o700 });
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'inherit', 'inherit'] });

run('cargo', ['build', '--locked', '--release', '--target', 'x86_64-pc-windows-gnu'], join(root, 'packages', 'miner'));
run(process.execPath, ['scripts/prepare.mjs', 'win'], desktop);
run(process.execPath, [join(root, 'node_modules/electron-builder/cli.js'), '--win', 'dir', '--x64', '--publish', 'never'], desktop);

const unpacked = join(desktop, 'release', 'win-unpacked');
run('zip', ['-qr', '-MM', join(out, file), 'resources/app.asar', 'resources/bin', 'resources/explorer',
  ...(values['with-exe'] ? ['Aether.exe'] : [])], unpacked);
const bytes = await manifest(out, version, notes);
writeFileSync(join(out, 'manifest.json'), bytes, { flag: 'wx' });
console.log('Unsigned Windows update. SHA-256 of manifest.json:', fingerprint(bytes));
