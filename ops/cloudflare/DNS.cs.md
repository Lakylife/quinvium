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

## Bez vlastního serveru: RPC z uzlů komunity

Až VPS skončí, ponesou RPC uzly komunity. Zapojit se může kdokoli bez tokenu a bez schválení: v aplikaci zapne „Sdílet uzel veřejně“, uzel ohlásí svou https adresu (quick tunel) a ostatní uzly ji ověří.

- **Seznam zdravých uzlů** staví `ops/pages/nodes.mjs` do `nodes.json` (Explorer každých 15 minut, web při každém nasazení). Bere jen uzly se správným chain ID a genesis, nejvýš 20 bloků za nejlepší hlavou a se stejným usazeným blokem jako většina. Explorer, web a rozšíření z něj vybírají samy, bez Workeru v cestě, takže žádný denní limit.
- **Worker `rpc-failover` zůstává jen na `rpc-backup.quinvium.com`**, nikdy na `rpc.quinvium.com`: 19. 11. 2026 trasa na `rpc.quinvium.com/*` vyčerpala limit 100 000 požadavků denně. Po vypnutí VPS v něm nastavit Settings → Variables `PRIMARY` = `none`, pak bere jen uzly komunity se stejnými kontrolami.
- **Pevná adresa `rpc.quinvium.com`** pro peněženky zdarma bez Workeru v cestě jde jen přes pojmenovaný Cloudflare Tunnel, jehož token mají jen důvěryhodní provozovatelé (token nesmí být veřejný). Bez nich ji smazat a peněženky nechat na `rpc-backup.quinvium.com`.
