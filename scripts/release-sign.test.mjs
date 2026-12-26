// Orchestration tests only. No signing identities, OS commands, real signatures or network requests.
import assert from 'node:assert/strict';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { nodeVersion } from './npm-node.mjs';
import { inventory } from './release-files.mjs';
import { signRelease } from './release-sign.mjs';

const version = nodeVersion();
const [installer, appZip, macZip, , nodeZip, minerZip] = inventory(version);
const marker = 'checked';
const put = (path, data = 'unsigned') => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, data); };
const get = path => readFileSync(path, 'utf8');
function fixture(t, mac = false) {
  const parent = mkdtempSync(join(tmpdir(), 'sign test-'));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const src = join(parent, 'source');
  const dest = join(parent, 'signed');
  mkdirSync(src);
  const args = mac ? ['macos', src, dest, '--sign-and-notarize'] : ['windows', src, dest, '--sign'];
  return { src, dest, args, parent };
}

test('wrong host, absent public settings, missing consent or existing destination fail before native tools', async t => {
  for (const mac of [true, false]) {
    const { args, dest, parent } = fixture(t, mac);
    const host = { platform: mac ? 'darwin' : 'win32', env: {}, run: () => assert.fail('native call') };
    await assert.rejects(signRelease(args.slice(0, 3), host), /explicit/);
    await assert.rejects(signRelease(args, { ...host, platform: 'linux' }), /native signing/);
    await assert.rejects(signRelease(args, host), /Missing or invalid/);
    assert.deepEqual(readdirSync(parent), ['source']);
    mkdirSync(dest);
    await assert.rejects(signRelease(args, host), /new output/);
  }
});

const winEnv = {
  QU_WIN_CERT_SHA256: 'A'.repeat(64), QU_SIGNTOOL_PATH: 'C:\\SDK\\signtool.exe',
  QU_WIN_TIMESTAMP_URL: 'https://tsa.invalid', SystemRoot: 'C:\\Windows',
};
const macEnv = { QU_MAC_TEAM_ID: 'TEST123456', QU_NOTARY_PROFILE: 'review' };

test('missing signing identity stops both hosts without producing a package', async t => {
  for (const mac of [false, true]) {
    const { args, parent } = fixture(t, mac);
    await assert.rejects(signRelease(args, {
      platform: mac ? 'darwin' : 'win32', env: mac ? macEnv : winEnv, run: () => '',
    }), /identity/);
    assert.deepEqual(readdirSync(parent), ['source']);
  }
});

function windows(t, failure) {
  const f = fixture(t);
  const events = [];
  const archive = (path, items) => put(path, JSON.stringify(items));
  const readArchive = path => JSON.parse(get(path));
  archive(join(f.src, appZip), { 'Aether.exe': 'app', 'resources/bin/quintium-miner.exe': 'miner' });
  archive(join(f.src, nodeZip), { 'quinvium-node/quinvium-node.exe': 'node' });
  archive(join(f.src, minerZip), { 'quintium/quintium-node.exe': 'node', 'quintium/quintium-miner.exe': 'miner' });
  const pack = (dir, zip) => archive(zip, Object.fromEntries(readdirSync(dir, { recursive: true })
    .filter(x => x.endsWith('.exe')).map(name => [name, get(join(dir, name))])));
  const host = {
    platform: 'win32', env: winEnv,
    run(exe, args, opts) {
      if (exe === 'powershell.exe') {
        if (args.at(-1).includes('Get-ChildItem')) return 'B'.repeat(40);
        if (args.at(-1).includes('Get-AuthenticodeSignature')) {
          assert.equal(opts.env.QU_CERT_SHA256, winEnv.QU_WIN_CERT_SHA256);
          assert.ok(get(opts.env.QU_FILE).endsWith(marker));
        }
      } else if (exe === winEnv.QU_SIGNTOOL_PATH) {
        const path = args.at(-1);
        if (args[0] === 'sign') {
          assert.deepEqual(args.slice(1, -1), ['/s', 'My', '/sha1', 'B'.repeat(40), '/fd', 'SHA256', '/tr', winEnv.QU_WIN_TIMESTAMP_URL, '/td', 'SHA256']);
          events.push(basename(path));
          if (failure === 'timestamp') throw new Error('timestamp failed');
          appendFileSync(path, marker);
        } else assert.deepEqual(args.slice(0, -1), ['verify', '/pa', '/v']);
      } else if (exe.endsWith('tar.exe') && args[0] === '-xf') {
        for (const [name, data] of Object.entries(readArchive(args[1]))) put(join(args[3], name), data);
      } else if (exe.endsWith('tar.exe') && args[0] === '-a') pack(args[4], args[2]);
      else assert.fail(exe);
    },
    async buildWindows({ prepackaged, publish, config }) {
      assert.equal(publish, 'never');
      assert.ok(config.forceCodeSigning && config.win.signAndEditExecutable);
      assert.equal(events.length, 5);
      const dir = config.directories.output;
      pack(prepackaged, join(dir, appZip));
      for (const name of ['test.__uninstaller.exe', installer]) {
        if (failure === 'skip' && name !== installer) continue;
        const path = join(dir, name);
        put(path);
        await config.win.signtoolOptions.sign({ path });
      }
      if (failure === 'tamper') archive(join(dir, appZip), readArchive(join(f.src, appZip)));
    },
  };
  return { ...f, events, host };
}

test('Windows signs payloads first, requires NSIS signing and verifies the final ZIP contents', async t => {
  const { args, src, dest, host, events } = windows(t);
  await signRelease(args, host);
  assert.deepEqual(events.slice(-2), ['test.__uninstaller.exe', installer]);
  assert.deepEqual(readdirSync(dest).sort(), [installer, appZip, nodeZip, minerZip].sort());
  assert.ok(!get(join(src, appZip)).includes(marker));
});
for (const failure of ['timestamp', 'skip', 'tamper']) {
  test('Windows withholds the output directory on ' + failure, async t => {
    const { args, parent, host } = windows(t, failure);
    await assert.rejects(signRelease(args, host), failure === 'timestamp' ? /timestamp/ : failure === 'skip' ? /uninstaller/ : assert.AssertionError);
    assert.deepEqual(readdirSync(parent), ['source']);
  });
}

function macos(t, status) {
  const f = fixture(t, true);
  const events = [];
  for (const item of ['Info.plist', 'MacOS/Quinvium', 'Resources/bin/quintium-miner'])
    put(join(f.src, 'Quinvium.app/Contents', item));
  const host = {
    platform: 'darwin', env: macEnv,
    run(exe, args) {
      if (exe.endsWith('/security')) return '1) ' + 'A'.repeat(40) + ' "Developer ID Application: Example (TEST123456)"';
      if (exe.endsWith('/PlistBuddy')) return args[1].endsWith('Identifier') ? 'org.aether.desktop' : version;
      if (exe.endsWith('/ditto')) {
        if (args[0] === '-c') {
          const label = existsSync(join(args[3], 'ticket')) ? 'stapled' : 'submission';
          events.push(label);
          put(args[4], label);
        } else if (args[0] === '-x') {
          assert.equal(get(args[2]), 'stapled');
          mkdirSync(join(args[3], 'Quinvium.app'), { recursive: true });
        } else cpSync(args[0], args[1], { recursive: true });
      } else if (args[0] === 'notarytool') {
        events.push('submit');
        assert.equal(get(args[2]), 'submission');
        assert.ok(args.includes('--wait') && args.includes('--keychain-profile'));
        return JSON.stringify({ status, id: 'test-id' });
      } else if (args[0] === 'stapler') {
        events.push(args[1]);
        if (args[1] === 'staple') put(join(args[2], 'ticket'));
      } else assert.match(exe, /\/(codesign|spctl|lipo)$/);
    },
    async signMac(options) {
      events.push('sign');
      assert.equal(options.platform, 'darwin');
      assert.ok(options.optionsForFile(options.app).hardenedRuntime);
      assert.deepEqual(options.optionsForFile('quintium-miner').entitlements, []);
    },
  };
  return { ...f, events, host };
}
test('macOS creates a separate final ZIP after Apple acceptance and stapling', async t => {
  const { args, dest, src, events, host } = macos(t, 'Accepted');
  assert.equal(await signRelease(args, host), 'test-id');
  assert.deepEqual(events, ['sign', 'submission', 'submit', 'staple', 'stapled', 'validate']);
  assert.equal(get(join(dest, macZip)), 'stapled');
  assert.ok(!existsSync(join(src, 'Quinvium.app/ticket')));
});
test('a refused notarization leaves no distributable output', async t => {
  const { args, parent, events, host } = macos(t, 'Invalid');
  await assert.rejects(signRelease(args, host), /did not accept/);
  assert.deepEqual(events, ['sign', 'submission', 'submit']);
  assert.deepEqual(readdirSync(parent), ['source']);
});
