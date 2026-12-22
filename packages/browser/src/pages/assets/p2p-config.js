// Settings of quinvium://p2p, served as the Explorer page's config.js: the whole P2P market, only that page, on mainnet.
// The language and the light or dark look are the browser's. Everything else is the Explorer's own code.
(() => {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const look = () => (dark.matches ? 'dark' : 'light');
  try {
    localStorage.setItem('aether.lang', window.quLang || 'en');
    localStorage.setItem('aether.theme', look());
  } catch { /* the page then uses its defaults */ }
  dark.addEventListener('change', () => document.documentElement.setAttribute('data-theme', look()));
  window.AETHER_CONFIG = {
    walletConnectProjectId: '',
    rpc: ['https://rpc.quinvium.com', 'https://rpc-backup.quinvium.com'],
    expect: { chainId: 52401, genesis: '0x49c889ad9d4f44869cf7f97a6e079a50dbf13974263b1afedec3b774ebeeac39' },
    p2pMarket: true,
    page: 'p2p',
    elsewhere: 'https://explorer.quinvium.com',
  };
})();
