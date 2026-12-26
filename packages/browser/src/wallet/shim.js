// The wallet is the same code as the Chrome extension and the Quinvium app (copied to vendor/wallet by
// scripts/prepare.mjs). This layer gives it what Chrome would: storage in the browser's own file, websites through the
// main process (which determines the site, not the page), and approvals in this pane instead of popup windows.
// The encrypted vault is saved to the browser's file; the unlocked phrase stays only in this pane's memory.
(() => {
  const host = window.browserWallet;
  // The wallet speaks the browser's language (English unless the user picked another one). A language picked in the
  // wallet's own settings becomes the browser's language too, and a change in the browser's Settings reaches the
  // wallet: its screen is drawn again at once when the pane is closed, otherwise the next time it opens, so an
  // approval on screen is never replaced.
  const i18n = window.AetherI18n;
  let panelOpen = false;
  let redraw = false;
  if (i18n) {
    // The wallet's screens are drawn by script, so nothing else sets the page's language and direction: without
    // this, Arabic texts would be laid out left to right.
    const setLang = i18n.setLang.bind(i18n);
    const use = (code) => { setLang(code); i18n.apply(document); };
    use(host.lang || 'en');
    i18n.setLang = (code) => { use(code); host.setLang(i18n.lang()); };
    host.onLang((code) => {
      if (code === i18n.lang()) return;
      use(code);
      if (!panelOpen && typeof window.main === 'function') window.main().catch(() => {});
      else redraw = true;
    });
    host.onPanel((open) => {
      panelOpen = !!open;
      if (!panelOpen && redraw && typeof window.main === 'function') { redraw = false; window.main().catch(() => {}); }
    });
  }
  const listeners = { message: [], alarm: [], connect: [], removed: [] };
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
  const loaded = host.load().then((d) => { localData = d && typeof d === 'object' ? d : {}; });
  // The wallet core (background.js) and its screens (popup.js) load after this file; nothing reaches them before.
  const parsed = new Promise((resolve) => window.addEventListener('DOMContentLoaded', resolve, { once: true }));
  const started = Promise.all([loaded, parsed]);
  const persist = () => { saving = saving.then(() => host.save(localData)).catch(() => {}); return saving; };
  const SENDER = { id: 'quinvium-browser', url: 'chrome-extension://quinvium-browser/popup.html' };
  /** A command to the wallet core, the way the wallet's own screens send it. */
  const ask = (msg) => new Promise((resolve) => {
    started.then(() => { for (const fn of listeners.message) fn(msg, SENDER, (r) => resolve(r?.result)); });
  });

  // ---- the toolbar button shows whether the wallet is locked and the balance ----
  let reportTimer = null;
  async function report() {
    try {
      const s = await ask({ cmd: 'status' });
      if (!s?.unlocked) { host.status({ initialized: !!s?.initialized, unlocked: false }); return; }
      const o = await ask({ cmd: 'overview' });
      host.status({ initialized: true, unlocked: true, address: o?.address ?? null, balance: o?.balance ?? null, symbol: o?.network?.symbol ?? 'QU', p2p: p2pTurn });
    } catch { /* the next report tries again */ }
  }
  const reportSoon = () => { clearTimeout(reportTimer); reportTimer = setTimeout(report, 800); };
  setInterval(report, 60_000);
  // P2P trades where it is the wallet's turn: counted on the P2P button of the pane and on the wallet button of the
  // toolbar. The extension does this with an alarm of its own; a locked wallet keeps the last count, as there.
  let p2pTurn = 0;
  let countTimer = null;
  async function countTrades() {
    try {
      const s = await ask({ cmd: 'status' });
      if (!s?.unlocked) return;
      const d = await ask({ cmd: 'p2p' });
      if (!Array.isArray(d?.waiting)) return;
      p2pTurn = d.waiting.filter((x) => x.act).length;
      report();
    } catch { /* the next round tries again */ }
  }
  setInterval(countTrades, 5 * 60_000);

  // ---- websites: one port per site, as the browser determined it ----
  const ports = new Map();
  function portFor(origin) {
    if (ports.has(origin)) return ports.get(origin);
    const receivers = [];
    const port = {
      name: 'dapp',
      sender: { origin, url: `${origin}/` },
      postMessage: (m) => host.answer({ ...m, origin }),
      onMessage: { addListener: (fn) => receivers.push(fn) },
      onDisconnect: { addListener() {} },
      deliver: (m) => receivers.forEach((fn) => fn(m)),
    };
    ports.set(origin, port);
    listeners.connect.forEach((fn) => fn(port));
    return port;
  }
  host.onRequest((r) => {
    started.then(() => portFor(r.origin).deliver({ id: r.id, method: r.method, params: r.params }));
    // A step of a trade: the count of waiting trades is read again once its transaction can be in a block.
    if (r.origin === 'quinvium://p2p' && r.method === 'eth_sendTransaction') { clearTimeout(countTimer); countTimer = setTimeout(countTrades, 45_000); }
  });

  // ---- approvals: the extension opens a window for each; the browser shows them in this pane one after another ----
  const queue = [];
  async function showApproval() {
    const id = queue[0];
    const a = await ask({ cmd: 'approvalGet', id });
    host.show(a?.origin ?? null);
    approval(id);   // popup.js
  }
  window.approvalActive = () => queue.length > 0;
  window.onApprovalDone = () => {
    queue.shift();
    if (queue.length) { showApproval(); return; }
    host.done();
    start();        // popup.js: back to the wallet
    reportSoon();
  };
  // Closing the pane while a site waits is a refusal, as closing the extension's approval window is.
  host.onPanel((open) => {
    if (open || !queue.length) return;
    const pending = queue.splice(0);
    for (const id of pending) for (const fn of listeners.removed) fn(id);
    start();
  });

  // ---- "Send QU" on a .qu name page ----
  host.onSend(async ({ to, value }) => {
    await started;
    if (queue.length) return;   // an approval is on screen and goes first
    const s = await ask({ cmd: 'status' });
    const open = async () => send(await ask({ cmd: 'overview' }), { to, value });   // popup.js
    if (!s?.initialized) welcome();
    else if (!s.unlocked) unlockScreen(open);
    else open();
  });

  // Explorer pages the wallet links to open as tabs of the browser; P2P is the browser's own page.
  window.openAppTab = (name) => host.openTab(name === 'p2p' ? 'quinvium://p2p/' : `https://explorer.quinvium.com/${name}`);
  window.importScripts = () => {};
  window.chrome = {
    runtime: {
      id: SENDER.id,
      lastError: undefined,
      onMessage: { addListener: (fn) => listeners.message.push(fn) },
      onConnect: { addListener: (fn) => listeners.connect.push(fn) },
      sendMessage(msg, reply) { started.then(() => listeners.message.forEach((fn) => fn(msg, SENDER, reply))); },
    },
    storage: {
      local: {
        // This storage is already private to the wallet pane. Never grant a site access.
        async setAccessLevel({ accessLevel }) {
          if (accessLevel !== 'TRUSTED_CONTEXTS') throw new TypeError('Wallet storage is private');
        },
        get: async (k) => { await loaded; return pick(localData, k); },
        set: async (o) => { await loaded; Object.assign(localData, o); reportSoon(); await persist(); },
        remove: async (k) => { await loaded; for (const x of [k].flat()) delete localData[x]; reportSoon(); await persist(); },
        clear: async () => { localData = {}; reportSoon(); await persist(); },
      },
      session: {
        setAccessLevel() {},
        get: async (k) => pick(sessionData, k),
        set: async (o) => { Object.assign(sessionData, o); reportSoon(); },
        remove: async (k) => { for (const x of [k].flat()) delete sessionData[x]; reportSoon(); },
        clear: async () => { for (const x of Object.keys(sessionData)) delete sessionData[x]; reportSoon(); },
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
      create({ url }, callback) {
        const id = Number(/approval=(\d+)/.exec(String(url))?.[1]);
        if (!id) return;
        queue.push(id);
        callback?.({ id });     // the approval's "window" is its number: closing the pane rejects it
        if (queue.length === 1) showApproval();
      },
      // The approval shows in the pane beside the page, so there is no browser window to place it by.
      getLastFocused: async () => null,
      get: async () => null,
      update: async () => null,
      onRemoved: { addListener: (fn) => listeners.removed.push(fn) },
    },
    tabs: { create: ({ url }) => host.openTab(url) },
    // The toolbar badge of the P2P market exists only in the Chrome extension.
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {}, setBadgeTextColor: async () => {} },
  };

  started.then(() => { host.ready(); report(); setTimeout(countTrades, 15_000); });
})();
