// Texts of the browser in English (the default) and Czech. The wallet pane has its own translations (extension/i18n.js).
// Shared by the main process (menus), the browser window and the built-in pages.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QuI18n = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const LANGUAGES = ['en', 'cs'];
  const TEXT = {
    'app.name': ['Quinvium Browser', 'Quinvium Browser'],

    'tab.new': ['New tab', 'Nová karta'],
    'tab.close': ['Close tab', 'Zavřít kartu'],
    'nav.back': ['Back', 'Zpět'],
    'nav.forward': ['Forward', 'Vpřed'],
    'nav.reload': ['Reload', 'Obnovit'],
    'nav.stop': ['Stop', 'Zastavit'],
    'nav.home': ['Home', 'Domů'],
    'address.placeholder': ['Search the web, or type an address, a .qu name or 0x…', 'Hledejte na webu, nebo zadejte adresu, jméno .qu či 0x…'],
    'address.label': ['Address and search', 'Adresa a hledání'],
    'badge.secure': ['Secure connection', 'Zabezpečené spojení'],
    'badge.insecure': ['Not secure', 'Nezabezpečeno'],
    'badge.local': ['This computer or home network', 'Tento počítač nebo domácí síť'],
    'badge.home': ['Quinvium', 'Quinvium'],
    'badge.name': ['Name on the Quinvium blockchain', 'Jméno na blockchainu Quinvium'],
    'badge.nameShort': ['On-chain name', 'Jméno z blockchainu'],
    'wallet.button': ['Wallet', 'Peněženka'],
    'wallet.locked': ['Locked', 'Zamčeno'],
    'wallet.create': ['Create a wallet', 'Vytvořit peněženku'],
    'theme.dark': ['Dark mode', 'Tmavý režim'],
    'theme.light': ['Light mode', 'Světlý režim'],
    'menu.more': ['More', 'Další'],

    'menu.file': ['File', 'Soubor'],
    'menu.newTab': ['New Tab', 'Nová karta'],
    'menu.closeTab': ['Close Tab', 'Zavřít kartu'],
    'menu.openLocation': ['Open Location…', 'Otevřít adresu…'],
    'menu.edit': ['Edit', 'Úpravy'],
    'menu.undo': ['Undo', 'Zpět'],
    'menu.redo': ['Redo', 'Znovu'],
    'menu.view': ['View', 'Zobrazení'],
    'menu.reload': ['Reload Page', 'Obnovit stránku'],
    'menu.forceReload': ['Reload Without Cache', 'Obnovit bez mezipaměti'],
    'menu.zoomIn': ['Zoom In', 'Přiblížit'],
    'menu.zoomOut': ['Zoom Out', 'Oddálit'],
    'menu.zoomReset': ['Actual Size', 'Skutečná velikost'],
    'menu.darkMode': ['Dark Mode', 'Tmavý režim'],
    'menu.fullscreen': ['Full Screen', 'Celá obrazovka'],
    'menu.devtools': ['Developer Tools for This Page', 'Nástroje pro vývojáře'],
    'menu.history': ['History', 'Historie'],
    'menu.wallet': ['Wallet', 'Peněženka'],
    'menu.toggleWallet': ['Show or Hide Wallet', 'Ukázat nebo skrýt peněženku'],
    'menu.window': ['Window', 'Okno'],
    'menu.nextTab': ['Next Tab', 'Další karta'],
    'menu.prevTab': ['Previous Tab', 'Předchozí karta'],
    'menu.minimize': ['Minimize', 'Minimalizovat'],
    'menu.help': ['Help', 'Nápověda'],
    'menu.about': ['About Quinvium Browser', 'O aplikaci Quinvium Browser'],
    'menu.source': ['Source Code on GitHub', 'Zdrojový kód na GitHubu'],
    'menu.hide': ['Hide Quinvium Browser', 'Skrýt Quinvium Browser'],
    'menu.hideOthers': ['Hide Others', 'Skrýt ostatní'],
    'menu.showAll': ['Show All', 'Zobrazit vše'],
    'menu.quit': ['Quit Quinvium Browser', 'Ukončit Quinvium Browser'],
    'about.detail': ['Version {v} (prototype)\nElectron {e}, Chromium {c}\n\nYour keys never leave this computer.', 'Verze {v} (prototyp)\nElectron {e}, Chromium {c}\n\nKlíče nikdy neopustí tento počítač.'],

    'ctx.openLinkTab': ['Open Link in New Tab', 'Otevřít odkaz v nové kartě'],
    'ctx.copyLink': ['Copy Link Address', 'Kopírovat adresu odkazu'],
    'ctx.openImageTab': ['Open Image in New Tab', 'Otevřít obrázek v nové kartě'],
    'ctx.copyImageAddress': ['Copy Image Address', 'Kopírovat adresu obrázku'],
    'ctx.cut': ['Cut', 'Vyjmout'],
    'ctx.copy': ['Copy', 'Kopírovat'],
    'ctx.paste': ['Paste', 'Vložit'],
    'ctx.selectAll': ['Select All', 'Vybrat vše'],
    'ctx.search': ['Search the Web for “{text}”', 'Hledat na webu „{text}“'],
    'ctx.inspect': ['Inspect', 'Prozkoumat'],

    'home.morning': ['Good morning', 'Dobré ráno'],
    'home.afternoon': ['Good afternoon', 'Dobré odpoledne'],
    'home.evening': ['Good evening', 'Dobrý večer'],
    'home.lead': ['The web, with your Quinvium wallet and .qu names built in.', 'Web s vestavěnou peněženkou Quinvium a jmény .qu.'],
    'home.search': ['Search the web, or type an address, a .qu name, a block number or 0x…', 'Hledejte na webu, nebo zadejte adresu, jméno .qu, číslo bloku či 0x…'],
    'home.go': ['Go', 'Otevřít'],
    'home.blocks': ['Latest blocks', 'Poslední bloky'],
    'home.height': ['Latest block', 'Poslední blok'],
    'home.blockTime': ['Block time', 'Čas bloku'],
    'home.blockTimeSub': ['average of the last {n} blocks', 'průměr posledních {n} bloků'],
    'home.hashrate': ['Network hashrate', 'Výkon sítě'],
    'home.hashrateSub': ['estimate from the difficulty', 'odhad z obtížnosti'],
    'home.node': ['Data from', 'Data z'],
    'home.nodeLocal': ['your Quinvium app', 'vaší aplikace Quinvium'],
    'home.nodeSub': ['checked: Quinvium mainnet', 'ověřeno: Quinvium mainnet'],
    'home.offline': ['No Quinvium node answers right now. The page tries again in a moment.', 'Teď neodpovídá žádný uzel Quinvia. Stránka to za chvíli zkusí znovu.'],
    'home.block': ['Block {n}: {txs} transactions, mined by {miner}', 'Blok {n}: transakcí {txs}, vytěžil {miner}'],
    'home.now': ['just now', 'právě teď'],
    'home.secondsAgo': ['{n} s ago', 'před {n} s'],
    'home.minutesAgo': ['{n} min ago', 'před {n} min'],
    'home.hoursAgo': ['{n} h ago', 'před {n} h'],
    'home.footer': ['Quinvium Browser {v}, a prototype. Your keys never leave this computer.', 'Quinvium Browser {v}, prototyp. Klíče nikdy neopustí tento počítač.'],
    'tile.explorer': ['Explorer', 'Explorer'],
    'tile.explorerSub': ['Blocks, transactions and addresses', 'Bloky, transakce a adresy'],
    'tile.p2p': ['P2P exchange', 'P2P výměna'],
    'tile.p2pSub': ['QU for USDT, person to person', 'QU za USDT, přímo mezi lidmi'],
    'tile.swap': ['Swap', 'Swap'],
    'tile.swapSub': ['Exchange tokens on Quinvium', 'Výměna tokenů na Quinviu'],
    'tile.pools': ['Mining pools', 'Těžební pooly'],
    'tile.poolsSub': ['Pools, their hashrate and fees', 'Pooly, jejich výkon a poplatky'],
    'tile.mining': ['Start mining', 'Začít těžit'],
    'tile.miningSub': ['The Quinvium app mines with your graphics card', 'Aplikace Quinvium těží s vaší grafickou kartou'],
    'tile.names': ['.qu names', 'Jména .qu'],
    'tile.namesSub': ['A short name instead of 0x…', 'Krátké jméno místo 0x…'],

    'name.loading': ['Checking the name on the blockchain…', 'Ověřuji jméno na blockchainu…'],
    'name.verified': ['Verified on the Quinvium blockchain, block {n}', 'Ověřeno na blockchainu Quinvium, blok {n}'],
    'name.address': ['Address', 'Adresa'],
    'name.balance': ['Balance', 'Zůstatek'],
    'name.expires': ['Registered until', 'Registrováno do'],
    'name.owner': ['Owner', 'Vlastník'],
    'name.ownerSame': ['the same address', 'stejná adresa'],
    'name.primary': ['Primary name', 'Hlavní jméno'],
    'name.primaryYes': ['yes, the address shows this name', 'ano, adresa ukazuje toto jméno'],
    'name.primaryNo': ['no, the address shows another name or none', 'ne, adresa ukazuje jiné jméno nebo žádné'],
    'name.send': ['Send QU', 'Poslat QU'],
    'name.explorer': ['Open in Explorer', 'Otevřít v Exploreru'],
    'name.copy': ['Copy address', 'Kopírovat adresu'],
    'name.copied': ['Copied', 'Zkopírováno'],
    'name.free': ['{name} is free', 'Jméno {name} je volné'],
    'name.freeSub': ['Nobody has registered it yet. It can be registered in the Explorer for {price} QU a year; the fee is burned.', 'Zatím ho nikdo nezaregistroval. Zaregistrovat ho jde v Exploreru za {price} QU ročně, poplatek se spálí.'],
    'name.register': ['Register in the Explorer', 'Zaregistrovat v Exploreru'],
    'name.expired': ['{name} has expired', 'Jméno {name} vypršelo'],
    'name.expiredSub': ['The owner can still renew it until {date}. After that anyone can register it.', 'Vlastník ho ještě může prodloužit do {date}. Potom ho může zaregistrovat kdokoli.'],
    'name.invalid': ['{name} is not a valid .qu name', '{name} není platné jméno .qu'],
    'name.invalidSub': ['A .qu name has 3 to 32 characters: lowercase letters a–z, digits and a hyphen, which may not be first or last.', 'Jméno .qu má 3 až 32 znaků: malá písmena a–z, číslice a pomlčku, která nesmí být první ani poslední.'],
    'name.error': ['The name could not be checked', 'Jméno se nepodařilo ověřit'],
    'name.errorSub': ['No Quinvium node answers right now. Try again in a moment.', 'Teď neodpovídá žádný uzel Quinvia. Zkuste to za chvíli znovu.'],
    'name.retry': ['Try again', 'Zkusit znovu'],
    'name.sites': ['Websites on .qu names come in a later version of the browser.', 'Weby na jménech .qu přijdou v další verzi prohlížeče.'],
    'name.node': ['Read from {node}', 'Načteno z {node}'],

    'err.title': ['This page could not be opened', 'Stránku se nepodařilo otevřít'],
    'err.sub': ['{host} did not answer. Check the address and your internet connection.', '{host} neodpovídá. Zkontrolujte adresu a připojení k internetu.'],
    'err.code': ['Error {code}', 'Chyba {code}'],
    'err.retry': ['Try again', 'Zkusit znovu'],
  };

  /** The first supported language from a list such as navigator.languages; English otherwise. */
  function pick(preferred) {
    for (const tag of [preferred].flat()) {
      const base = String(tag ?? '').toLowerCase().split(/[-_]/)[0];
      if (LANGUAGES.includes(base)) return base;
    }
    return 'en';
  }

  let lang = typeof navigator !== 'undefined' ? pick(navigator.languages ?? [navigator.language]) : 'en';

  function t(key, vars = {}, language = lang) {
    const entry = TEXT[key];
    let s = entry ? (entry[LANGUAGES.indexOf(language)] ?? entry[0]) : key;
    for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  }

  /** Fills elements marked data-i18n (text), data-i18n-placeholder, data-i18n-title and data-i18n-label (aria-label). */
  function apply(root) {
    for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of root.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
    for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
    for (const el of root.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
    if (root.documentElement) root.documentElement.lang = lang;
  }

  return {
    LANGUAGES, TEXT, pick, t, apply,
    get lang() { return lang; },
    setLang(l) { lang = pick(l); },
  };
});
