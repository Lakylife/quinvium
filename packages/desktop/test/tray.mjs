// Tray and background running (2.15.0): closing the window keeps the node running, the tray menu controls the app,
// mainnet is the default network outside tests, the remembered network wins and Quit ends the node cleanly.
// Quit in the Dock, Cmd+Q and Quit or Exit in the window's menu only close the window like its close button; only Quit
// Quinvium in the tray menu, the end of the system session and a signal (an install script) end the node and mining too.
// Runs next to the user's app on its own ports, without a GPU and without the real network.
import { _electron as electron } from 'playwright';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const electronPath = createRequire(import.meta.url)('electron');
const RPC_PORT = 18766;
const mac = process.platform === 'darwin';
let failed = 0;
const step = async (name, fn) => {
  try { const note = await fn(); console.log(`[OK  ] ${name}${note ? `: ${note}` : ''}`); } catch (e) { failed += 1; console.log(`[FAIL] ${name}: ${e.message.split('\n')[0]}`); }
};
const until = async (fn, ms = 30000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn().catch(() => false)) return; await new Promise((r) => setTimeout(r, 250)); }
  throw new Error('vypršel čas');
};
const rpcAlive = () => fetch(`http://127.0.0.1:${RPC_PORT}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}', signal: AbortSignal.timeout(1500) }).then((r) => r.ok, () => false);
const ended = (a) => a.ended === true;   // set by the 'close' event below: Playwright drops the process of a closed app
const visible = (a) => a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible());

const userData = mkdtempSync(join(tmpdir(), 'aether-tray-'));
const launch = async (extra = []) => {
  const a = await electron.launch({
    // QUINVIUM_APP=<path to the built app binary> checks the packaged app instead of the sources.
    executablePath: process.env.QUINVIUM_APP ?? electronPath, args: process.env.QUINVIUM_APP ? extra : [join(here, '..'), ...extra],
    env: { ...process.env, AETHER_NO_SEEDS: '1', AETHER_USER_DATA: userData, AETHER_SHELL_PROFILE: join(userData, 'zshrc'), AETHER_LAN_PORT: '30690', AETHER_P2P_PORT: '30691', AETHER_RPC_PORT: String(RPC_PORT), AETHER_STRATUM_PORT: '13396' },
  });
  a.on('close', () => { a.ended = true; });
  return a;
};
/** Ends the test app for good, also after a failed step: Quit Quinvium in the tray menu, as a person does. */
const close = async (a) => {
  await a.evaluate(() => globalThis.quinviumTray?.click('quit')).catch(() => {});
  await a.close().catch(() => {});
};

const app = await launch();
try {
  const win = await app.firstWindow();
  await win.waitForLoadState('domcontentloaded');

  await step('the test app starts its node on testnet and remembers nothing for the user', async () => {
    await win.waitForFunction(() => /testnet · block/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
    await until(rpcAlive);
  });

  await step('Mainnet is first in the list; the test app stays on testnet', async () => {
    const order = await win.$$eval('#n-network option', (o) => o.map((x) => x.value));
    assert.deepEqual(order, ['mainnet', 'testnet']);
    assert.equal(await win.evaluate(() => window.desktop.state().then((s) => s.node.preferred)), 'testnet');
  });

  await step('the tray menu shows the state and controls the app', async () => {
    assert.equal(await app.evaluate(() => globalThis.quinviumTray.iconEmpty()), false, 'the tray icon file is packaged');
    const labels = await app.evaluate(() => globalThis.quinviumTray.labels());
    for (const want of [/^(Network|Síť): Testnet · (block|blok) /, /^(Mining is off|Těžba je vypnutá)$/, /^(Start mining|Spustit těžbu)$/, /^(Open Quinvium|Otevřít Quinvium)$/, /^(Start at login|Spouštět po přihlášení)$/, /^(Quit Quinvium|Ukončit Quinvium)$/]) {
      assert.ok(labels.some((l) => want.test(l)), `${want} in ${labels.join(' | ')}`);
    }
    return labels.join(' | ');
  });

  await step('closing the window hides it; the node keeps running', async () => {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
    await until(async () => !(await visible(app)), 10000);
    assert.equal(await rpcAlive(), true);
    const settings = JSON.parse(readFileSync(join(userData, 'settings.json'), 'utf8'));
    assert.equal(settings.trayNoticeShown, true, 'the notice is shown once');
  });

  await step('a second start of the app shows the hidden window again', async () => {
    await app.evaluate(({ app: a }) => a.emit('second-instance'));
    await until(() => visible(app), 10000);
  });

  // Quit or Exit in the window's menu calls app.quit(); on macOS Quit in the Dock and Cmd+Q ask the app to terminate.
  const quits = { 'Quit or Exit in the window menu': ({ app: a }) => a.quit() };
  if (mac) quits['Quit in the Dock and Cmd+Q'] = ({ Menu }) => Menu.sendActionToFirstResponder('terminate:');
  for (const [name, quit] of Object.entries(quits)) {
    await step(`${name} only closes the window; the app, its node and the tray keep running`, async () => {
      await app.evaluate(quit);
      await until(async () => !(await visible(app)), 10000);
      // Electron hides the Dock icon only a second after it was shown, so the app tries again: wait for it.
      if (mac) await until(async () => !(await app.evaluate(({ app: a }) => a.dock.isVisible())), 5000).catch(() => { throw new Error('the Dock icon stays after the window closed'); });
      await new Promise((r) => setTimeout(r, 3000));
      assert.equal(ended(app), false, 'the app still runs');
      assert.equal(await rpcAlive(), true, 'the node still answers');
      assert.equal(await app.evaluate(() => globalThis.quinviumTray.labels().length > 0), true, 'the tray menu is still there');
    });
    await step('Open Quinvium shows the window again', async () => {
      await app.evaluate(({ app: a }) => a.emit('second-instance'));
      await until(() => visible(app), 10000);
    });
  }

  await step('Quit Quinvium in the tray menu ends the app and its node', async () => {
    await app.evaluate(() => globalThis.quinviumTray.click('quit'));
    await until(async () => !(await rpcAlive()), 20000);
    await until(async () => ended(app), 20000);
  });
} finally {
  await close(app);
}

// A start at login (--hidden, as the login item passes it): no window shows, the node still starts and the tray opens the window.
const hiddenApp = await launch(['--hidden']);
try {
  await hiddenApp.firstWindow();
  await step('a start at login stays in the menu bar and still starts the node', async () => {
    await until(rpcAlive);
    assert.equal(await visible(hiddenApp), false);
    const settings = JSON.parse(readFileSync(join(userData, 'settings.json'), 'utf8'));
    assert.equal(settings.startAtLoginSet, undefined, 'tests never register a login item');
  });
  await step('Open Quinvium shows the window of a start at login', async () => {
    await hiddenApp.evaluate(({ app: a }) => a.emit('second-instance'));
    await until(() => visible(hiddenApp), 10000);
  });
  if (mac) {
    // macOS announces a log out or shut down (powerMonitor 'shutdown') and then asks the app to terminate, as the Dock does.
    await step('a log out or shut down ends the app and its node, so it never holds the system up', async () => {
      await hiddenApp.evaluate(({ powerMonitor, Menu }) => { powerMonitor.emit('shutdown'); Menu.sendActionToFirstResponder('terminate:'); });
      await until(async () => !(await rpcAlive()), 20000);
      await until(async () => ended(hiddenApp), 20000);
    });
  } else {
    await step('Quit Quinvium in the tray menu ends a start at login', async () => {
      await hiddenApp.evaluate(() => globalThis.quinviumTray.click('quit'));
      await until(async () => !(await rpcAlive()), 20000);
      await until(async () => ended(hiddenApp), 20000);
    });
  }
} finally {
  await close(hiddenApp);
}

// SIGTERM (the system at log out or shut down on Linux, an install script that replaces the app) ends it completely.
if (process.platform !== 'win32') {
  const signalled = await launch();
  try {
    await signalled.firstWindow();
    await step('SIGTERM ends the app and its node', async () => {
      await until(rpcAlive);
      signalled.process().kill('SIGTERM');
      await until(async () => !(await rpcAlive()), 20000);
      await until(async () => ended(signalled), 20000);
    });
  } finally {
    await close(signalled);
  }
}
writeFileSync(join(userData, 'done'), '');
console.log(failed ? `SOUHRN: ${failed} selhalo` : 'Vše prošlo.');
process.exit(failed ? 1 : 0);
