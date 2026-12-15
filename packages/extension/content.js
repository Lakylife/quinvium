// Bridge between the page and the extension core. The browser determines where a request comes from, not the page.
let port = null;
const waiting = new Set();   // requests the core has not answered yet

const toPage = (m) => window.postMessage({ source: 'aether-content', ...m }, window.location.origin);

function connect() {
  const p = chrome.runtime.connect({ name: 'dapp' });
  p.onMessage.addListener((m) => { if (m.id !== undefined) waiting.delete(m.id); toPage(m); });
  p.onDisconnect.addListener(() => {
    if (port === p) port = null;
    // Chrome may stop the extension core while it waits; the page must hear about it instead of waiting forever.
    for (const id of waiting) toPage({ id, error: { code: 4900, message: 'The wallet restarted, please try again' } });
    waiting.clear();
  });
  port = p;
}

window.addEventListener('message', (e) => {
  if (e.source !== window || e.data?.source !== 'aether-inpage') return;
  const { id, method, params } = e.data;
  try {
    if (!port) connect();
    waiting.add(id);
    port.postMessage({ id, method, params });
  } catch {
    waiting.delete(id);
    toPage({ id, error: { code: 4900, message: 'The wallet was updated, reload the page' } });
  }
});
