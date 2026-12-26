// Explicit, read-only OS trust preflight. Run on the native signing host after signing, before final checksums.
// The expected team or certificate fingerprint comes from independent release policy, never from the artifact.
import { execFileSync } from 'node:child_process';
import { lstatSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const checkWindows = `
$ErrorActionPreference = 'Stop'
$s = Get-AuthenticodeSignature -LiteralPath $env:QU_FILE
if ($s.Status -ne 'Valid' -or !$s.SignerCertificate -or !$s.TimeStamperCertificate) { throw 'Expected a valid timestamped Authenticode signature' }
$hash = [Security.Cryptography.SHA256]::Create()
$fingerprint = [BitConverter]::ToString($hash.ComputeHash($s.SignerCertificate.RawData)).Replace('-', '')
if ($fingerprint -ne $env:QU_CERT_SHA256) { throw 'Unexpected publisher certificate' }
`;

export function preflight(platform, identity, file, run = execFileSync) {
  const path = resolve(file);
  const options = { stdio: 'inherit' };
  if (platform === 'darwin') {
    if (!/^[A-Z0-9]{10}$/.test(identity) || !path.endsWith('.app') || !lstatSync(path).isDirectory())
      throw new Error('Provide the expected 10-character Team ID and the extracted Quinvium.app');
    const req = `anchor apple generic and identifier "org.aether.desktop" and certificate leaf[subject.OU] = "${identity}"`;
    run('/usr/bin/codesign', ['--verify', '--strict', '--deep', path], options);
    run('/usr/bin/codesign', ['--verify', '-R', req, path], options);
    run('/usr/sbin/spctl', ['--assess', '--type', 'execute', path], options);
    run('/usr/bin/xcrun', ['stapler', 'validate', path], options);
  } else if (platform === 'win32') {
    if (!/^[a-f0-9]{64}$/i.test(identity) || !/\.exe$/i.test(path) || !lstatSync(path).isFile())
      throw new Error('Provide the expected SHA-256 certificate fingerprint and an executable');
    run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', checkWindows], {
      ...options, env: { ...process.env, QU_FILE: path, QU_CERT_SHA256: identity },
    });
  } else throw new Error('Run platform verification on macOS or Windows');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [, , identity, ...files] = process.argv;
  if (!files.length) throw new Error('Usage: node scripts/release-platform.mjs <expected-identity> <file> [...]');
  for (const file of files) {
    preflight(process.platform, identity, file);
    console.log(`Platform signature checked: ${file}`);
  }
}
