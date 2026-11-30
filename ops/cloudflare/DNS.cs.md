# DNS pro quinvium.com v Cloudflare (návrh, zatím nenasazeno)

Platí stav k 15. 11. 2026: nameservery `marjory.ns.cloudflare.com` a `nolan.ns.cloudflare.com`.

## Co zůstává „DNS only“ (šedý mráček)

| Název | Proč |
| --- | --- |
| `@`, `www`, `explorer`, `testnet` | GitHub Pages vydává certifikát jen bez proxy |
| `rpc`, `rpc1` | uzel na VPS má vlastní certifikát (Caddy) a limit podle IP návštěvníka |
| `seed` | P2P na portu 30524, Cloudflare proxy pouští jen web |
| `pool` | Stratum na portu 4444, totéž |

## Záložní RPC: rpc-backup.quinvium.com (Worker, v limitu zdarma)

`rpc.quinvium.com` je „Proxied“, ale **bez trasy Workeru**. Proxy bez Workeru se do denního limitu 100 000 požadavků nepočítá, takže běžný provoz (Explorer, web, peněženky, roboti) limit nevyčerpá. Worker `rpc-failover` (`ops/cloudflare/rpc-failover-worker.js`) běží jen na vlastní adrese `rpc-backup.quinvium.com`, kterou klienti použijí až jako druhou adresu RPC. Explorer, web a rozšíření do prohlížeče při výpadku přecházejí na uzly komunity samy.

1. Workers & Pages → `rpc-failover` → Settings → Domains & Routes: smazat trasu `rpc.quinvium.com/*`.
2. Tamtéž Add → Custom domain → `rpc-backup.quinvium.com`. Cloudflare sám založí záznam s oranžovým mráčkem jen pro tento název.
3. Edit code: vložit nový obsah `ops/cloudflare/rpc-failover-worker.js` a Deploy.
4. Volitelně Settings → Variables: `PRIMARY` = `https://rpc.quinvium.com/` (bez ní platí totéž).
5. DNS: záznamy `rpc` (A i AAAA) nechat „Proxied“, nic dalšího neměnit.
6. Ověření: `curl -s -X POST https://rpc-backup.quinvium.com -H 'content-type: application/json' --data '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}'` vrátí číslo bloku a hlavičku `x-quinvium-node: rpc.quinvium.com`.

## Bez vlastního serveru: rpc.quinvium.com z uzlů komunity

Až VPS skončí, obslouží `rpc.quinvium.com` přímo Worker `rpc-failover` z uzlů komunity. Zapojit se může kdokoli bez tokenu a bez schválení: v aplikaci zapne „Sdílet uzel veřejně“, uzel ohlásí svou https adresu (quick tunel), ostatní uzly ji ověří a web ji uloží do `nodes.json`. Worker žádnému uzlu nevěří na slovo a každou minutu sám kontroluje chain ID a genesis, výšku nejvýš 20 bloků za nejlepší hlavou a stejný usazený blok jako většina. Uzel, který neprojde nebo neodpoví, vypadne do další kontroly. Požadavky rozděluje náhodně mezi zdravé uzly.

1. Workers & Pages → `rpc-failover` → Edit code: vložit nový obsah `ops/cloudflare/rpc-failover-worker.js` a Deploy.
2. Settings → Variables: `PRIMARY` = `none`.
3. Settings → Domains & Routes → Add → Custom domain → `rpc.quinvium.com`. Předtím v DNS smazat záznamy `rpc` (A i AAAA), které ukazují na VPS.
4. Ověření: `curl -s https://rpc.quinvium.com/health` vrátí `ok: true`, seznam uzlů a výšku hlavy.

Limit: Workers Free má 100 000 požadavků denně pro všechny adresy Workeru dohromady. Po vyčerpání vrací Cloudflare chybu až do půlnoci UTC; Explorer, web a rozšíření pak čtou uzly komunity přímo z `nodes.json`.
