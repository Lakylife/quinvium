// The wallet is the same code as the Chrome extension. This layer replaces the browser interface for it:
// the encrypted vault is saved to the app's file; the unlocked phrase only to the window's memory.
(() => {
  const listeners = { message: [], alarm: [], connect: [] };
  const sessionData = {};
  const timers = {};
  let localData = {};
  let saving = Promise.resolve();
  const pick = (data, keys) => {
    if (keys == null) return { ...data };
    const out = {};
    for (const k of [keys].flat()) if (k in data) out[k] = data[k];
    return out;
  };
  const persist = () => { saving = saving.then(() => window.desktop.saveWallet(localData)); return saving; };
  const ready = window.desktop.loadWallet().then((d) => { localData = d ?? {}; });
  const SENDER = { id: 'aether-desktop', url: 'chrome-extension://aether-desktop/desktop.html' };
  // Tests only: the test app has its node on its own port and the wallet must ask it, not the real node.
  if (window.desktop.testRpcPort) self.AETHER_TEST_RPC = `http://127.0.0.1:${window.desktop.testRpcPort}`;
  // The wallet uses the app's own node (mainnet 8545, testnet 8546, see main.cjs), never a public one: the app's CSP allows
  // only 127.0.0.1, and besides it the public BNB Chain nodes the P2P market locks USDT on (PUBLIC_NODES in background.js).
  self.AETHER_LOCAL_RPC = { 52401: 'http://127.0.0.1:8545', 52402: 'http://127.0.0.1:8546' };

  // The Explorer window talks to the wallet just as a page talks to the extension; instead of a browser port it goes through the main process.
  const ports = new Map();
  function dappPort(origin) {
    if (ports.has(origin)) return ports.get(origin);
    const receivers = [];
    const port = {
      name: 'dapp',
      sender: { origin },
      postMessage: (m) => window.desktop.walletAnswer(m),
      onMessage: { addListener: (fn) => receivers.push(fn) },
      onDisconnect: { addListener() {} },
      deliver: (m) => receivers.forEach((fn) => fn(m)),
    };
    ports.set(origin, port);
    listeners.connect.forEach((fn) => fn(port));
    return port;
  }
  window.desktop.onEvent((e) => {
    if (e.type === 'wallet-request') ready.then(() => dappPort(e.origin).deliver(e));
  });

  // The app's own pages (Mining → Run a pool) send a transaction like a page does: the wallet pane shows it for approval
  // and nothing is signed without it. They need no working Explorer for it (a pool operator could not withdraw the fee
  // while the embedded Explorer stayed blank, tester report of 18 December 2026).
  const appPorts = new Map();
  const appWaiting = new Map();
  let appCall = 1;
  window.appWalletRequest = async (origin, method, params = []) => {
    await ready;
    if (!appPorts.has(origin)) {
      const receivers = [];
      const port = {
        name: 'dapp',
        sender: { origin },
        // Events (accountsChanged…) carry no id and are not for these pages.
        postMessage: (m) => { if (m?.id != null && appWaiting.has(m.id)) { appWaiting.get(m.id)(m); appWaiting.delete(m.id); } },
        onMessage: { addListener: (fn) => receivers.push(fn) },
        onDisconnect: { addListener() {} },
        deliver: (m) => receivers.forEach((fn) => fn(m)),
      };
      appPorts.set(origin, port);
      listeners.connect.forEach((fn) => fn(port));
    }
    const id = `app-${appCall++}`;
    const answer = await new Promise((resolve) => { appWaiting.set(id, resolve); appPorts.get(origin).deliver({ id, method, params }); });
    if (answer.error) throw Object.assign(new Error(answer.error.message), { code: answer.error.code });
    return answer.result;
  };

  // The extension opens a window for each approval; the app shows them in the main window one after another.
  const approvalQueue = [];
  // After approval the user returns to where the request came from, for example Swap.
  let returnTab = null;
  const showApproval = () => {
    if (window.appLocked?.()) return;     // waits for the password, then resumeApproval starts it
    returnTab ??= window.currentTab?.() ?? null;
    window.showTab('wallet');
    approval(approvalQueue[0]);
  };
  window.approvalActive = () => approvalQueue.length > 0;
  window.resumeApproval = () => { if (approvalQueue.length) showApproval(); };
  window.onApprovalDone = () => {
    approvalQueue.shift();
    if (approvalQueue.length) { showApproval(); return; }
    start();
    if (returnTab && returnTab !== 'wallet') window.showTab(returnTab);
    returnTab = null;
  };

  window.importScripts = () => {};
  window.chrome = {
    runtime: {
      id: 'aether-desktop',
      lastError: undefined,
      onMessage: { addListener: (fn) => listeners.message.push(fn) },
      onConnect: { addListener: (fn) => listeners.connect.push(fn) },
      sendMessage(msg, reply) { ready.then(() => listeners.message.forEach((fn) => fn(msg, SENDER, reply))); },
    },
    storage: {
      local: {
        get: async (k) => { await ready; return pick(localData, k); },
        set: async (o) => { await ready; Object.assign(localData, o); await persist(); },
        remove: async (k) => { await ready; for (const x of [k].flat()) delete localData[x]; await persist(); },
        clear: async () => { localData = {}; await persist(); },
      },
      session: {
        setAccessLevel() {},
        get: async (k) => pick(sessionData, k),
        set: async (o) => { Object.assign(sessionData, o); },
        remove: async (k) => { for (const x of [k].flat()) delete sessionData[x]; },
        clear: async () => { for (const x of Object.keys(sessionData)) delete sessionData[x]; },
      },
    },
    alarms: {
      create(name, { delayInMinutes }) {
        clearTimeout(timers[name]);
        timers[name] = setTimeout(() => listeners.alarm.forEach((fn) => fn({ name })), delayInMinutes * 60000);
      },
      clear: async (name) => { clearTimeout(timers[name]); delete timers[name]; return true; },
      onAlarm: { addListener: (fn) => listeners.alarm.push(fn) },
    },
    windows: {
      create({ url }) {
        approvalQueue.push(Number(/approval=(\d+)/.exec(url)[1]));
        window.desktop.focusWallet();
        if (approvalQueue.length === 1) showApproval();
      },
      getLastFocused: async () => null,   // the approval shows in the wallet pane, not in a window of its own
      get: async () => null,
      update: async () => null,
      onRemoved: { addListener() {} },
    },
    // The toolbar badge of the P2P market exists only in the Chrome extension.
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {}, setBadgeTextColor: async () => {} },
  };
})();
