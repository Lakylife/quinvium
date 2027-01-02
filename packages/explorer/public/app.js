/* Quinvium Explorer: a single-page app without dependencies except ethers.js. */
(() => {
  'use strict';
  const I18N = {
    cs: {
      'p2p.mineTitle': "Moje P2P obchody",
      'p2p.journal': 'Prohlížeč nemůže načíst nebo uložit stav obchodu. Nic se neodeslalo. Zkontrolujte úložiště webu a nemažte jeho data.',
      'p2p.mineSub': "P2P trh už na tomto webu není. Tady dokončíte rozběhnuté obchody a vezmete si zpět mince zamčené v nabídkách.",
      'p2p.connectMine': "Připojte peněženku, se kterou jste obchodovali. Uvidíte své obchody, nabídky a zamčené mince.",
      'p2p.prevMine': "Starší obchody a nabídky, i ty ze starších verzí aplikace, jsou na předchozí burze.",
      'p2p.prevHereMine': "Díváte se na předchozí verzi burzy. Své obchody tu můžete dokončit a nabídky zrušit.",
      'bell.emptyMine': "Žádný obchod na vás nečeká.",
      'p2p.stepReserved': "Rezervováno", 'p2p.stepCounter': "{symbol} zamčeno", 'p2p.stepQu': "{coin} zamčeno", 'p2p.stepDone': "Hotovo", 'p2p.yourTurn': "Jste na řadě", 'p2p.theirTurn': "Čeká se na druhou stranu", 'p2p.problem': "Vyžaduje pozornost", 'p2p.left': "zbývá {time}", 'bell.title': "Upozornění", 'bell.open': "Otevřít P2P", 'bell.empty': "Na P2P trhu na vás nic nečeká.", 'bell.lockQu': "Kupující pro vás zamkl {other} {symbol}. Pokračujte zamčením {qu} {coin}.", 'bell.commit': "Někdo přijal vaši nákupní nabídku: {qu} {coin} za {other} {symbol}. Potvrďte obchod.", 'bell.lockOther': "Zamkněte {other} {symbol} na síti {network} a dostanete {qu} {coin}.", 'bell.claimQu': "Prodávající pro vás zamkl {qu} {coin}. Vyzvedněte je.", 'bell.claimOther': "Kupující vyzvedl {coin}. Vyzvedněte svých {other} {symbol}.", 'bell.refundQu': "Kupující nevyzvedl {qu} {coin}. Vraťte si je.", 'bell.buyerComing': "Někdo od vás kupuje {qu} {coin} za {other} {symbol}. Čeká se, až zamkne {symbol}.", 'bell.waitSeller': "Vaše {symbol} jsou zamčené. Čeká se, až prodávající zamkne {qu} {coin}.", 'bell.waitClaim': "Vaše {coin} jsou zamčené. Čeká se, až je kupující vyzvedne.", 'bell.waitCommit': "Přijali jste nákupní nabídku na {qu} {coin}. Čeká se, až kupující obchod potvrdí.",
      'p2p.ohlc': 'O {o} · H {h} · L {l} · C {c}', 'p2p.candleVol': 'Objem {v} · obchodů {n}', 'p2p.live': 'Aktualizuje se s každým blokem', 'p2p.interval': 'Interval svíček', 'p2p.range': 'Rozpětí za 24 h', 'p2p.tradesShort': 'Obchody',
      'p2p.checkPrevious': 'Čeká se na ověření předchozího kroku v síti {network}. Další zámek se neodešle.',
      'p2p.refundDeposit': 'Pokud obchod neproběhne, od {time} můžete prostředky vrátit do zálohy nabídky. Vyberete je po odemčení zálohy.',
      'p2p.refundWallet': 'Pokud obchod neproběhne, od {time} můžete prostředky vrátit do peněženky.',
      'p2p.feeReserve': 'Odhad rezervy na poplatky · {qu} {coin} + {bnb} BNB',
      'p2p.sellerHistory': 'Poslední prodeje po nahlášení zámku platby · zamčeno QU {locked}× · vypršelo bez QU {expired}×',
      'p2p.newOffer': 'Nová nabídka', 'p2p.youGet': 'Dostanete {get}', 'p2p.youPayGet': 'Zaplatíte {pay} a dostanete {get}', 'p2p.youGetFor': 'Dostanete {get} za {give}', 'p2p.noTradesHint': 'Každá dokončená výměna se tu objeví s cenou, oběma částkami a oběma transakcemi.', 'p2p.title': 'P2P trh', 'p2p.postCost': 'zveřejnění stojí jen poplatek sítě', 'p2p.pairNote': '{symbol} na síti {network}', 'p2p.tradesTitle': 'Obchody', 'p2p.done': 'Dokončené', 'p2p.how1t': 'Nabídka a protistrana', 'p2p.how2t': 'Obě strany zamknou', 'p2p.how3t': 'Vyzvednutí tajemstvím', 'p2p.iSell': 'Prodávám {coin}', 'p2p.iBuy': 'Kupuji {coin}', 'p2p.amount': 'Množství {coin}', 'p2p.price': 'Cena za 1 {coin} v {symbol}', 'p2p.min': 'Nejmenší obchod v {coin} (nepovinné)', 'p2p.valid': 'Platnost nabídky', 'p2p.d1': '1 den', 'p2p.d7': '7 dní', 'p2p.d30': '30 dní', 'p2p.d90': '90 dní', 'p2p.totalIs': 'Celkem {amount} {symbol}', 'p2p.post': 'Zveřejnit nabídku', 'p2p.posted': 'Nabídka je v knize nabídek.', 'p2p.postNoteSell': '{coin} se teď nezamyká. Zamknete je, až kupující zamkne {symbol}, proto je mějte v peněžence.', 'p2p.postNoteBuy': 'Až někdo nabídku přijme, zamknete {symbol} na síti {network}. Mějte je tam připravené i s trochou {gas} na poplatek.', 'p2p.badNumber': 'Zadejte množství a cenu.', 'p2p.mine': 'Moje obchody', 'p2p.myOffers': 'Moje nabídky', 'p2p.connectHint': 'Připojte peněženku, uvidíte své nabídky a obchody a můžete obchodovat.', 'p2p.connect': 'Připojit peněženku', 'p2p.noMine': 'Zatím žádný obchod.', 'p2p.cancel': 'Zrušit', 'p2p.cancelled': 'Nabídka je zrušená.', 'p2p.sideSell': 'Prodej', 'p2p.sideBuy': 'Nákup', 'p2p.until': 'Platí do', 'p2p.youBuy': 'Kupujete {qu} {coin} za {other} {symbol}', 'p2p.youSell': 'Prodáváte {qu} {coin} za {other} {symbol}', 'p2p.sBuyCommit': 'Někdo přijal vaši nákupní nabídku. Potvrďte obchod do {time}.', 'p2p.aCommit': 'Potvrdit obchod', 'p2p.sLockOther': 'Krok 2 ze 3: zamkněte {other} {symbol} na síti {network} do {time}. Prodávající je dostane, jen když vy dostanete {coin}.', 'p2p.aLockOther': 'Zamknout {symbol}', 'p2p.sReport': '{symbol} jsou zamčené. Zbývá to zapsat na Quinvium, aby to prodávající viděl.', 'p2p.aReport': 'Dokončit krok 2', 'p2p.sending': 'Transakce tohoto kroku je odeslaná a čeká na blok. Nic dalšího neklikejte, karta se sama posune.', 'p2p.oneStep': 'Jiný krok ještě běží. Počkejte, až skončí, potom pokračujte.', 'p2p.sCheckLock': 'Zámek {symbol} z tohoto prohlížeče síť {network} zatím neukázala. Tlačítko ho zkontroluje znovu a zapíše na Quinvium (do {time}).', 'p2p.lockUnread': 'Síť {network} teď neodpovídá, proto se nic nezamklo ani neodeslalo. Zkuste to za chvíli znovu.', 'p2p.sWaitSellerLock': 'Čeká se, až prodávající zamkne {coin} (do {time}).', 'p2p.sClaimQu': 'Krok 3 ze 3: prodávající zamkl {coin}. Vyzvedněte je do {time}.', 'p2p.aClaimQu': 'Vyzvednout {coin}', 'p2p.sLateQu': 'Lhůta pro vyzvednutí {coin} vypršela, vrátí se prodávajícímu.', 'p2p.sDoneBuy': 'Hotovo, {qu} {coin} je ve vaší peněžence.', 'p2p.sDoneSell': 'Hotovo, {other} {symbol} je ve vaší peněžence na síti {network}.', 'p2p.sDoneQu': 'Kupující vyzvedl {coin}.', 'p2p.sWaitCommit': 'Čeká se, až kupující potvrdí obchod (do {time}).', 'p2p.sWaitOther': 'Čeká se, až kupující zamkne {other} {symbol} pro vás (do {time}). {coin} zatím zůstávají ve vaší peněžence.', 'p2p.sLockQu': 'Kupující zamkl {other} {symbol} pro vás do {until}. Teď zamkněte {qu} {coin} (do {time}).', 'p2p.aLockQu': 'Zamknout {coin}', 'p2p.sBadLock': 'Zámek {symbol} od kupujícího nesouhlasí ({why}). {coin} nezamykejte.', 'p2p.why.missing': 'zámek nenalezen', 'p2p.why.recipient': 'jiný příjemce', 'p2p.why.token': 'jiný token', 'p2p.why.amount': 'nižší částka', 'p2p.why.hash': 'jiné tajemství', 'p2p.why.time': 'příliš krátká lhůta', 'p2p.sWaitClaim': 'Čeká se, až kupující vyzvedne {coin} (do {time}). Tím zveřejní tajemství pro vaše {symbol}.', 'p2p.sRefundQu': 'Kupující {coin} nevyzvedl. Vraťte si je.', 'p2p.aRefundQu': 'Vrátit {coin}', 'p2p.sClaimOther': 'Kupující vyzvedl {coin}. Vyzvedněte {other} {symbol} do {time}.', 'p2p.aClaimOther': 'Vyzvednout {symbol}', 'p2p.sLateOther': 'Lhůta pro vyzvednutí {symbol} vypršela.', 'p2p.sExpired': 'Rezervace vypršela, nabídka dostane množství zpět.', 'p2p.aRelease': 'Uvolnit rezervaci', 'p2p.sReleased': 'Obchod se nedokončil a rezervace je uvolněná.', 'p2p.sFailed': 'Obchod se nedokončil, {coin} se vrátily prodávajícímu.', 'p2p.sFailedSeller': 'Obchod se nedokončil, {coin} jsou zpět ve vaší peněžence.', 'p2p.sRefundOther': 'Vaše {other} {symbol} jsou zamčené do {time}, potom si je vrátíte.', 'p2p.sRefundOtherNow': 'Vraťte si {other} {symbol}.', 'p2p.aRefundOther': 'Vrátit {symbol}', 'p2p.sRefundedOther': '{symbol} jsou vrácené.', 'p2p.noSecret': 'Tajný klíč tohoto obchodu není v tomto prohlížeči. Bez něj {coin} nevyzvednete; zamčené {symbol} se vám po lhůtě vrátí.', 'p2p.secretNote': 'Tajný klíč je jen v tomto prohlížeči. Do konce obchodu nemažte data prohlížeče, nebo si klíč zkopírujte.', 'p2p.copySecret': 'Zkopírovat tajný klíč', 'p2p.copied': 'Zkopírováno', 'p2p.take': 'Přijmout nabídku', 'p2p.takeTitle': 'Nabídky za {price} {symbol}', 'p2p.maker': 'Kdo nabízí', 'p2p.remaining': 'Zbývá', 'p2p.minShort': 'Nejméně', 'p2p.choose': 'Vybrat', 'p2p.yours': 'vaše', 'p2p.takeBuy': 'Koupit {coin}', 'p2p.takeSell': 'Prodat {coin}', 'p2p.takeNoteBuy': 'Obchod se rezervuje na 2 hodiny. Potom zamknete {symbol} na síti {network}; mějte tam i trochu {gas} na poplatek.', 'p2p.takeNoteSell': 'Obchod se rezervuje. Kupující zamkne {symbol} a vy potom zamknete {coin}. Do té doby {coin} zůstávají ve vaší peněžence.', 'p2p.taken': 'Obchod je rezervovaný. Pokračujte v Moje obchody.', 'p2p.noTrading': 'Obchodování tohoto páru se zapne, až bude kontrakt nasazený i na síti {network}.', 'p2p.lowOther': 'Na síti {network} nemáte dost {symbol}: máte {have}.', 'p2p.overBalance': 'Tato peněženka může nabídnout nejvýš {max} {coin}: to, co má, bez poplatků sítě a vašich dalších otevřených nabídek.', 'p2p.postNoteSellHeld': '{coin} jdou hned do kontraktu burzy a zůstanou tam zamčené až do konce platnosti nabídky; dřív ji zrušit nejde. Obchody kupujících se platí z nich a to, co nikdo nevezme, si potom vezmete zpět.', 'p2p.postNoteBuyHeld': '{symbol} jdou hned do zálohy na síti {network} a zůstanou zamčené až do konce platnosti nabídky; dřív ji zrušit nejde. Obchody se platí z ní a zbytek si potom vezmete zpět. Mějte tam i trochu {gas} na poplatky.', 'p2p.locked': 'Zamčeno', 'p2p.lockedUntil': 'Zamčeno do {time}; dřív zrušit nejde.', 'p2p.takeBack': 'Vzít zpět', 'p2p.deposits': 'Zálohy na síti {network}', 'p2p.depositsNote': '{symbol} v zálohách, ze kterých se neplatí žádná otevřená nabídka. Po odemčení si je vyberete zpět do peněženky.', 'p2p.depositId': 'Záloha #{id}', 'p2p.unlocks': 'Odemkne se', 'p2p.withdraw': 'Vybrat', 'p2p.withdrawn': '{symbol} jsou zpět ve vaší peněžence na síti {network}.', 'p2p.takenBack': 'To, co nikdo nevzal, je zpět ve vaší peněžence.', 'p2p.noDeposit': 'Záloha, ze které se tato nabídka platí na síti {network}, nemá dost {symbol}, proto se nic nezamklo.', 'p2p.sWaitOtherHeld': 'Čeká se, až kupující zamkne {other} {symbol} pro vás (do {time}). Vaše {coin} zatím čekají v nabídce.', 'p2p.sFailedOffer': 'Obchod se nedokončil, {coin} jsou zpět ve vaší nabídce, nebo v peněžence, pokud nabídka už skončila.', 'p2p.noBalance': 'Zůstatek peněženky se nepodařilo načíst, proto se nabídka nezveřejnila. Zkuste to za chvíli znovu.', 'p2p.prevOffers': 'Na předchozí verzi burzy je otevřených nabídek: {n}. Starší verze aplikací na ni pořád zveřejňují nové.', 'p2p.prevShow': 'Zobrazit je', 'p2p.prevHere': 'Díváte se na předchozí verzi burzy. Nabídky odsud můžete dál přijímat, zrušit i dokončit.', 'p2p.prevBack': 'Zpět na aktuální burzu', 'p2p.lowGas': 'Na poplatek za síť {network} potřebujete asi {need} {gas}, ale tato peněženka má jen {have} {gas}. Pošlete na ni trochu {gas} na síti {network} a zkuste to znovu.', 'p2p.clickHint': 'Kliknutím na cenu přijmete nabídku', 'p2p.working': 'Potvrďte v peněžence…', 'p2p.switching': 'Přepínám peněženku na síť {network}…', 'p2p.signing': 'Podepište v peněžence, nic se neplatí…', 'p2p.handed': 'Podepsáno a předáno síti. Prodávající krok odešle a poplatek {fee} {coin} si vezme z {coin}, které dostanete.', 'p2p.sWaitTakeSent': 'Váš podpis čeká, až ho prodávající odešle (do {time}). Potom zamknete {symbol}.', 'p2p.sTakeExpired': 'Prodávající váš podpis neodeslal včas a obchod nevznikl. Nic se nezamklo.', 'p2p.sWaitReportSent': 'Zámek {symbol} je podepsaný a čeká, až ho prodávající zapíše na Quinvium (do {time}).', 'p2p.sWaitClaimSent': 'Vyzvednutí {coin} je podepsané a čeká, až ho někdo odešle (do {time}). Raději ho hned odešlete sami, na poplatek stačí trochu {coin}.', 'p2p.relayHead': 'Prodej {qu} {coin}', 'p2p.relayTake': 'Kupující bez {coin} na poplatek přijal vaši nabídku a podepsal to (platí do {time}). Odešlete jeho krok; až obchod proběhne, dostanete {fee} {coin}.', 'p2p.relayReport': 'Kupující zamkl {other} {symbol} a podepsal to. Zapište to za něj na Quinvium; až obchod proběhne, dostanete {fee} {coin}.', 'p2p.relayClaim': 'Kupující podepsal vyzvednutí {coin}. Odešlete ho, dostanete {fee} {coin} a hned potom vyzvednete své {symbol}.', 'p2p.aRelay': 'Odeslat za kupujícího', 'p2p.noTrusted': 'Hlavní uzel teď neodpovídá a tento krok uzlu komunity nesvěříme. Nic se neodeslalo. Zkuste to později, nebo si na stránce Síť a uzly nastavte vlastní uzel.', 'p2p.notConfirmed': 'Hlavní uzel ukazuje tento obchod jinak, proto se nic neodeslalo. Načtěte stránku znovu a obchod zkontrolujte.', 'p2p.needQu': 'Na nákup potřebuje tato peněženka asi {fee} {coin} na poplatky v síti Quinvium. Nákup úplně bez {coin} je pozastavený do další verze burzy.', 'p2p.needQuClaim': 'Na vyzvednutí potřebuje tato peněženka asi {fee} {coin} na poplatek. Pošlete do ní trochu {coin} a zkuste to znovu. Když je nevyzvednete, zamčené {symbol} se vám po lhůtě vrátí.',
      'p2p.offers': 'Nabídek', 'p2p.offerCount': 'Nabídek: {n}', 'p2p.showAll': 'Zobrazit všechny cenové úrovně ({n})', 'p2p.showLess': 'Zobrazit méně', 'p2p.spread': 'rozdíl nákup/prodej {p} %', 'p2p.tradesTotal': 'celkem {n}',
      'nav.p2p': 'P2P', 'p2p.sub': 'Výměna {coin} mezi lidmi přímo z peněženek. Cenu si určují sami a mince drží jen kontrakty, nikdy provozovatel.', 'p2p.notReady': 'P2P výměna na této síti ještě neběží', 'p2p.notReadyBody': 'Kontrakty jsou hotové a otestované. Zapnou se po nasazení na tuto síť.', 'p2p.deployTitle': 'Nasadit kontrakt P2P výměny', 'p2p.deployHint': 'Kdokoli ho může nasadit jednou transakcí. Nemá vlastníka, nebere poplatky a nedá se zastavit.', 'p2p.deploy': 'Nasadit kontrakt', 'p2p.deployed': 'Kontrakt je nasazený. Jeho adresa se do Exploreru dostane s příští aktualizací.', 'p2p.noPairs': 'Zatím není nastavený žádný obchodní pár.', 'p2p.chartNote': 'Graf ukazuje jen skutečně dokončené výměny mezi uživateli. Quinvium cenu nestanovuje a nepůsobí jako burza.', 'p2p.chartEmpty': 'Graf se naplní prvním dokončeným obchodem.', 'p2p.trades': 'Dokončené obchody', 'p2p.noTrades': 'Zatím žádný dokončený obchod.', 'p2p.asks': 'Nabídky k prodeji', 'p2p.bids': 'Nabídky k nákupu', 'p2p.noOffers': 'Žádná otevřená nabídka.', 'p2p.open': 'Otevřené nabídky', 'p2p.total': 'Celkem', 'p2p.videos': 'Videonávody', 'p2p.videoTrade': 'Celý obchod krok za krokem', 'p2p.videoRefund': 'Vrácení zamčených USDT na BscScanu', 'p2p.videoNote': 'Komentář je v angličtině, s titulky.', 'p2p.howTitle': 'Jak výměna funguje', 'p2p.how1': 'Prodávající i kupující zadávají vlastní cenu. Nabídku přijímá konkrétní člověk, nic se nepáruje samo.', 'p2p.how2': 'Kupující zamkne {symbol} na síti {network}, prodávající pak zamkne {coin} na Quinviu. Obojí pod hash stejného tajemství.', 'p2p.how3': 'Kupující si vybere {coin} tajemstvím, a tím ho zveřejní. Prodávající s ním vybere {symbol}. Když jedna strana nedokončí, mince se po lhůtě vrátí.', 'p2p.contract': 'Kontrakt',
      'nav.swap': 'Swap', 'swap.sub': 'Okamžitá směna tokenů přes pooly likvidity. Kurz určuje poměr zásob v poolu a mince drží kontrakt, ne provozovatel.', 'swap.notReady': 'Swap na této síti ještě neběží', 'swap.notReadyBody': 'Kontrakty jsou hotové a otestované. Zapnou se po nasazení na tuto síť.', 'swap.tabSwap': 'Směna', 'swap.tabPools': 'Likvidita', 'swap.from': 'Z', 'swap.to': 'Na', 'swap.balance': 'Zůstatek', 'swap.max': 'Max', 'swap.rate': 'Kurz', 'swap.impact': 'Dopad na cenu', 'swap.min': 'Dostanete nejméně', 'swap.fee': 'Poplatek poolu', 'swap.route': 'Cesta', 'swap.slippage': 'Tolerance skluzu', 'swap.go': 'Směnit', 'swap.noPool': 'Pro tuto dvojici zatím není pool.', 'swap.enter': 'Zadejte částku', 'swap.same': 'Vyberte dva různé tokeny.', 'swap.done': 'Směna proběhla.', 'swap.high': 'Velký dopad na cenu: pool je pro tuto částku malý.', 'swap.flip': 'Prohodit', 'swap.pair': 'Dvojice', 'swap.reserves': 'Zásoby', 'swap.share': 'Můj podíl', 'swap.noPools': 'Zatím tu není žádný pool.', 'swap.add': 'Přidat likviditu', 'swap.addHelp': 'Poskytovatelé dostávají poplatek 0,3 % z každé směny podle svého podílu. Když se kurz změní, může být hodnota vkladu nižší, než kdyby mince jen drželi.', 'swap.tokenA': 'První token', 'swap.tokenB': 'Druhý token', 'swap.amountA': 'Částka prvního tokenu', 'swap.amountB': 'Částka druhého tokenu', 'swap.added': 'Likvidita je v poolu.', 'swap.remove': 'Vybrat vše', 'swap.removed': 'Likvidita je vybraná.', 'swap.test': 'Na testnetu mají tokeny nulovou hodnotu a kurzy jsou jen ukázkové.',
      'swap.searchToken': 'Název, zkratka nebo adresa', 'swap.pickToken': 'Vyberte token', 'swap.pay': 'Platíte', 'swap.receive': 'Dostanete', 'swap.noFunds': 'Nedostatek {symbol}', 'swap.noTrades': 'Zatím žádné směny.', 'swap.chartEmpty': 'Graf se naplní první směnou.', 'swap.trades': 'Poslední směny', 'swap.buy': 'Nákup', 'swap.sell': 'Prodej', 'swap.priceUnit': '{quote} za 1 {base}', 'swap.change': 'Změna za 24 h', 'swap.volume': 'Objem za 24 h', 'swap.count': 'Směny za 24 h', 'swap.viaHub': 'Přímý pool pro tuto dvojici není, směna vede přes {coin}. Níže je pool, přes který vede.', 'swap.priceChart': 'Vývoj ceny', 'swap.pools': 'Pooly likvidity', 'swap.poolShare': 'Podíl v poolu', 'swap.newPool': 'Nový pool, kurz určí tento vklad', 'swap.removeShort': 'Vybrat', 'pools.split': 'Rozdělení výkonu sítě', 'pools.soloMore': 'Dalších {n} sólo těžařů', 'pools.soloHint': 'těží sami bez poolu, seznam všech je v Těžařích', 'pools.activeNow': 'Těží (blok za poslední hodinu)', 'pools.idleNow': 'Za poslední hodinu bez bloku', 'pools.solo': 'Sólo těžaři', 'pools.soloCount': 'sólo adres: {n}', 'pools.soloOne': 'sólo těžař', 'pools.stratumOne': 'Stratum pool, vyplácí provozovatel', 'pools.stratumHint': 'Odměny jdou do peněženky provozovatele a ten je vyplácí těžařům. Na rozdíl od poolu v kontraktu mu musíte věřit.', 'pools.topNow': 'Největší podíl za hodinu', 'pools.top': 'Největší podíl', 'pools.count': 'Pooly', 'pools.hash': 'Průměrný výkon', 'pools.warn': '{name} má za poslední hodinu {p} % výkonu. Kdo má většinu, může přepisovat poslední bloky.', 'pools.splitNote': 'Počítá se z vytěžených bloků a jejich obtížnosti. Příjemce odměny je přímo v bloku, takže si podíl nikdo nevymyslí.', 'tokens.cap': 'Tržní hodnota', 'tokens.search': 'Hledat token', 'tokens.count': 'Ověřené tokeny', 'tokens.countSub': 'bez hlavní mince', 'tokens.totalLiq': 'Likvidita celkem', 'tokens.liqSub': 'v poolech s hlavní mincí', 'tokens.totalTransfers': 'Převody tokenů', 'tokens.transfersSub': 'za celou historii', 'tokens.priced': 'Tokeny s cenou', 'tokens.pricedSub': 'mají pool ve Swapu', 'bridge.transfer': 'Převod', 'bridge.rate': 'Kurz', 'bridge.time': 'Doba převodu', 'bridge.timeEvm': 'obvykle pár minut', 'bridge.timeBtc': 'obvykle hodina', 'bridge.closed': 'Zatím nejde použít', 'bridge.routes': 'Trasy', 'bridge.routeCount': 'Trasy', 'bridge.routeWay': 'Směr', 'bridge.minShort': 'Nejméně', 'bridge.validators': 'Validátoři', 'bridge.validatorsSub': 'potřebné podpisy', 'bridge.stateLabel': 'Stav', 'bridge.stateOpen': 'V provozu', 'bridge.stateClosed': 'Připravuje se', 'bridge.delay': 'Velké převody', 'bridge.delayValue': 'čekají 24 h', 'bridge.delaySub': 'strážce je může zastavit', 'bridge.backed': 'krytí originálem', 'bridge.bothWays': 'oběma směry', 'bridge.viaDeposit': 'přes vkladovou adresu', 'bridge.recipientSelf': 'Moje adresa', 'nav.blockchain': 'Blockchain', 'nav.more': 'Více', 'home.title': 'Quinvium Explorer', 'home.stalled': 'Nikdo teď netěží, výkon sítě je nula. Poslední blok: {t}.', 'home.next': 'Další blok', 'home.target': 'cíl {n} s', 'search.go': 'Hledat', 'charts.viewTable': 'Tabulka', 'charts.peak': 'Nejvyšší výkon', 'tokens.native': '{coin} · vlastní mince sítě', 'tokens.price': 'Cena', 'tokens.liquidity': 'Likvidita', 'tokens.holders': 'Držitelé', 'tokens.transfers': 'Převody', 'tokens.contract': 'Kontrakt', 'tokens.decimals': 'Desetinná místa', 'tokens.noPrice': 'Cenu tvoří pool s Quinviem ve Swapu. Dokud nevznikne, cena tokenu není známá.', 'tokens.noPool': 'zatím bez poolu', 'tokens.mint': 'Vydání', 'tokens.burn': 'Spálení', 'tokens.notListed': 'Neověřený', 'tokens.partial': 'Zobrazené údaje vycházejí jen z části adres, token jich má příliš mnoho.', 'nav.tokens': 'Tokeny', 'nav.bridge': 'Most', 'tokens.sub': 'Ověřené tokeny na této síti. Token se stejným názvem si může vytvořit kdokoli, rozhoduje adresa na tomto seznamu.', 'tokens.none': 'Na této síti zatím nejsou žádné ověřené tokeny.', 'tokens.ready': 'Síť je připravená na stablecoiny jako USDT, USDC nebo USD1. Vydavatel může svůj token vydat přímo tady, nebo přijde přes most krytý 1:1 originálem.', 't.kind': 'Druh', 't.token': 'Token', 't.supply': 'V oběhu', 't.issuer': 'Vydavatel', 'tokens.kind0': 'Vydaný', 'tokens.kind1': 'Přemostěný', 'tokens.kind2': 'Komunitní', 'tokens.check': 'Ověřit token', 'tokens.checkHelp': 'Vložte adresu tokenu a uvidíte, jestli je na seznamu.', 'tokens.address': 'Adresa tokenu', 'tokens.verify': 'Ověřit', 'tokens.listed': 'Ověřený token: {issuer}', 'tokens.unlisted': 'Tento token na seznamu není. Jeho název ani zkratka nic nedokazují.', 'tokens.badAddress': 'Neplatná adresa.', 'bridge.sub': 'Převod mincí mezi Quinviem a jinými sítěmi.', 'bridge.notReady': 'Most na této síti ještě neběží', 'bridge.notReadyBody': 'Kontrakty a validátoři jsou připravení a otestovaní. Most se otevře, až poběží nezávislí validátoři a proběhne nezávislý audit.', 'bridge.planned': 'Připravené trasy, oběma směry', 'bridge.onAether': 'Na Quinviu', 'bridge.needsValidators': 'Čeká na validátory', 'bridge.howTitle': 'Jak most funguje', 'bridge.how1': 'Na zdrojové síti se mince uzamknou v kontraktu, u Bitcoinu na vícepodpisové adrese.', 'bridge.how2': 'Validátoři převod potvrdí, až je v řetězci dost hluboko.', 'bridge.how3': 'Na cílové síti dostanete token krytý 1:1. Cestou zpět se token spálí a originál se uvolní.', 'bridge.trust': 'Most je tak bezpečný, jak nezávislí jsou jeho validátoři. Převod potvrzuje {threshold} z {count}. Velké částky čekají 24 hodin a strážce je může zastavit.', 'bridge.out': 'Z Quinvia', 'bridge.in': 'Na Quinvium', 'bridge.asset': 'Co a kam', 'bridge.amount': 'Částka', 'bridge.recipient': 'Příjemce', 'bridge.recipientBtc': 'Adresa Bitcoinu', 'bridge.send': 'Přemostit', 'bridge.min': 'Nejméně {min} {symbol}', 'bridge.sent': 'Převod je odeslaný. Validátoři ho potvrdí a mince dorazí na cílovou síť.', 'bridge.deposit': 'Vaše vkladová adresa', 'bridge.depositHelp': 'Adresa patří jen vám. Pošlete na ni Bitcoin z jakékoli peněženky nebo burzy. Po {n} potvrzeních se vám na Quinviu připíše {symbol}.', 'bridge.getAddress': 'Získat vkladovou adresu', 'bridge.paused': 'Most je dočasně zastavený.', 'bridge.history': 'Moje převody', 'bridge.noHistory': 'Zatím žádné převody.', 'bridge.waiting': 'Čeká na potvrzení', 'bridge.done': 'Doručeno', 'bridge.btcWaiting': 'Výplata v Bitcoinu', 'bridge.to': 'Cíl', 'bridge.badBtc': 'Tato adresa nepatří síti Bitcoin {net}.', 'bridge.noRoutes': 'Na této síti zatím není otevřená žádná trasa.',
      'nav.pools': 'Pooly', 'pools.sub': 'Pool spojí výkon více těžařů. Odměny přijímá kontrakt a rozdělí je podle odvedené práce, provozovatel na ně nedosáhne.', 'pools.pending': 'Pooly se v této síti zapnou v bloku {block}, zbývá {blocks} bloků.', 'pools.none': 'Zatím tu žádný pool není. Založte první.', 'pools.name': 'Název', 'pools.fee': 'Poplatek', 'pools.window': 'Dělí se za posledních', 'pools.paid': 'Vyplaceno těžařům', 'pools.minutes': '{n} min', 'pools.create': 'Založit pool', 'pools.createSub': 'Poplatek a pravidla rozdělení po založení nejde změnit. Těžaři to vidí, a proto vám nemusí věřit.', 'pools.fName': 'Název poolu', 'pools.fUrl': 'Adresa serveru, kam se připojí těžaři (http://…)', 'pools.fFee': 'Poplatek v procentech, nejvýše 5', 'pools.fRound': 'Délka kola v blocích', 'pools.fWindow': 'Kolik posledních kol se dělí o odměnu', 'pools.created': 'Pool je založený', 'pool.waiting': 'Čeká na rozdělení', 'pool.reserved': 'Patří těžařům, čeká na výplatu', 'pool.operator': 'Provozovatel', 'pool.opFee': 'Poplatek k výběru', 'pool.server': 'Server poolu', 'pool.rounds': 'Poslední kola', 'pool.round': 'Kolo', 'pool.work': 'Práce', 'pool.status': 'Stav', 'pool.settled': 'Rozděleno', 'pool.open': 'Běží', 'pool.connect': 'Jak se připojit', 'pool.connectApp': 'V aplikaci Quinvium otevřete Těžba, Nastavení těžby a vyberte tento pool.', 'pool.connectAsic': 'ASIC a další minery: adresa Stratum níže, jméno je vaše adresa s názvem zařízení, heslo může být libovolné.', 'pool.stratum': 'Stratum', 'pool.login': 'Jméno', 'pool.yourAddress': '0xVASE_ADRESA.nazev', 'pool.mine': 'Stav těžaře', 'pool.lookup': 'Adresa těžaře', 'pool.check': 'Zobrazit', 'pool.pendingAmount': 'K výběru', 'pool.share': 'Podíl v okně', 'pool.paidTo': 'Už vyplaceno', 'pool.claim': 'Vybrat', 'pool.feeWithdraw': 'Vybrat poplatek', 'pool.setUrl': 'Uložit adresu serveru', 'pool.notPool': 'Tato adresa není pool z továrny sítě. Netěžte do ní.', 'pool.safe': 'Kód tohoto poolu vznikl v továrně sítě, takže pravidla rozdělení jsou ověřená a provozovatel je nemůže změnit.', 'pool.noServer': 'Provozovatel neuvedl adresu serveru.', 'pool.unsafeUrl': 'Adresa serveru tohoto poolu obsahuje neobvyklé znaky, proto se příkazy nezobrazují. Než začnete těžit, ověřte provozovatele.',
      'time.now': 'právě teď', 'time.ago': '{t}', 'foot.peers': 'uzlů', 'bridge.refunding': 'Zrušeno, vrací se', 'bridge.refunded': 'Vráceno odesílateli', 'x.prev': '← Předchozí', 'x.next': 'Další →', 'f.resultsMore': 'Výsledků: více než {n}', 'miners.sub': 'Všichni, kdo kdy vytěžili blok, za celou historii sítě. Pool je jedna adresa příjemce odměny.', 'miners.total': 'Adresy s odměnou (celkem)', 'miners.active': 'Aktivní za 24 h', 'miners.blocks': 'Vytěžené bloky', 'miners.byBlocks': 'Podle bloků', 'miners.byLast': 'Podle poslední aktivity', 'miners.find': 'Najít těžaře podle adresy', 'miners.rank': 'Pořadí {rank} z {total}. Bloky: {blocks}, podíl {share}.', 'miners.notFound': 'Tato adresa zatím nevytěžila žádný blok.', 'miners.first': 'První blok', 'mp.sub': 'Transakce, které čekají na zápis do bloku. Těžař bere nejdřív ty s nejvyšším dýškem.', 'mp.count': 'Čeká transakcí', 'mp.countSub': 'fronta pojme {max}', 'mp.size': 'Velikost fronty', 'mp.tip': 'Dýško, medián', 'mp.tipRange': 'od {min} do {max} gwei', 'mp.oldest': 'Nejdéle čeká', 'mp.byFee': 'Podle dýška', 'mp.waiting': 'Čeká', 'mp.tipCol': 'Dýško (gwei)', 'mp.state': 'Stav', 'mp.ready': 'Do dalšího bloku', 'mp.gap': 'Chybí nonce {n}', 'mp.low': 'Nízký poplatek', 'tx.status': 'Stav', 'tx.confirmations': '{n} potvrzení', 'tx.time': 'Čas', 'tx.tokens': 'Převody tokenů', 'tx.gasPrice': 'Cena gasu', 'tx.gasPriceParts': 'základ {base} + dýško {tip} gwei', 'tx.maxFee': 'Nejvyšší poplatek', 'tx.gasUse': 'Gas: spotřeba a limit', 'tx.position': 'Nonce a pozice', 'tx.positionValue': 'nonce {nonce}, {index}. transakce v bloku', 'tx.events': 'Události', 'tx.input': 'Vstupní data', 'tx.format': 'Formát', 'tx.created': 'Vytvořený kontrakt', 'tx.unlimited': 'bez omezení', 'tx.failedNote': 'Transakce selhala, takže se nic nepřevedlo. Částka i tokeny zůstaly odesílateli, zaplatil se jen poplatek za spotřebovaný gas.', 'tx.gap': 'Transakce čeká na dřívější transakci z této adresy s pořadovým číslem (nonce) {n}, která v síti chybí. Dokud nepřijde, tahle se nevytěží. Peněženka ji nejspíš považuje za odeslanou: v MetaMasku pomůže Settings → Advanced → Clear activity tab data a nové odeslání.', 'tx.low': 'Nejvyšší poplatek je pod základním poplatkem sítě. Transakce počká, až základní poplatek klesne, nebo ji v peněžence urychlete.', 'tx.noMiner': 'Nikdo teď netěží. Transakce se potvrdí s dalším vytěženým blokem.', 'tx.unknown': 'Neznámá', 'charts.blockCount': 'Počet bloků', 'blk.minerReward': 'Odměna těžaře', 'addr.lastSent': 'Poslední odeslaná transakce', 'addr.firstSent': 'První odeslaná transakce', 'addr.fundedBy': 'Financováno z', 'blk.gasUsed': 'Spotřebovaný gas', 'blk.gasLimit': 'Limit gasu', 'blk.baseFee': 'Základní poplatek za gas', 'charts.active': 'Aktivní adresy', 'charts.fees': 'Poplatky celkem', 'charts.avgFee': 'Průměrný poplatek', 'charts.contracts': 'Nasazené kontrakty', 'charts.failed': 'Neúspěšné transakce', 'charts.transfers': 'Převody tokenů', 'charts.util': 'Vytížení sítě', 'home.chart': 'Transakce za 14 dní', 'home.final': 'nevratný', 'home.gas': 'Poplatek teď', 'home.gasParts': 'základ {base} + dýško: pomalu {slow}, běžně {normal}, rychle {fast} gwei', 'home.latestBlocks': 'Poslední bloky', 'home.latestTxs': 'Poslední transakce', 'home.miner': 'Těžař', 'home.rewardTitle': 'odměna za blok a všechny poplatky, nic se nepálí', 'home.safe': 'Poslední bezpečný blok', 'home.tps': '{tps} tx/s, za 24 h {day}', 'home.txs': 'Transakce celkem', 'home.txsIn': '{n} tx za {s} s', 'home.txsOnly': '{n} tx', 'm.avgFee24': 'Průměrný poplatek (24 h)', 'm.blocks24': '{n} bloků za 24 h', 'm.fees24': 'Poplatky sítě (24 h)', 'm.finalNote': 'nevratný {n}', 'm.pending1h': 'Čekající (poslední hodina)', 'm.pendingAll': 've frontě celkem {n}', 'm.poolBlocks24': 'Bloky poolů (24 h)', 'm.poolShare': '{p} všech bloků, zbytek sólo těžaři', 'm.rewards24': 'Odměny těžařům (24 h)', 'm.rewardsNote': 'odměny za bloky i poplatky, nic se nepálí', 'm.safe': 'Poslední bezpečný blok', 'm.tps': '{tps} za sekundu', 'm.txs24': 'Transakce (24 h)', 'm.util24': 'Vytížení sítě (24 h)', 't.method': 'Metoda', 'tx.openDetail': 'Detail transakce →', 'tx.preview': 'Rychlý náhled', 'tx.previewTitle': 'Transakce', 'pool.operatorNote': 'tvůrce poolu, dostává poplatek {fee} z každého rozdělení', 'pool.payer': 'Poplatky za podíly platí', 'pool.payerNote': 'účet serveru poolu, zůstatek {value}. Když dojde, podíly se přestanou zapisovat.', 'pool.money': 'Hospodaření poolu', 'pool.rewards': 'Odměny za bloky', 'pool.rewardBlocks': '{n} vytěžených bloků', 'pool.feeTotal': 'Poplatek provozovatele celkem', 'pool.feeParts': 'k výběru {owed}, vybráno {withdrawn}', 'pool.miners': 'Těžaři v okně poolu', 'pool.minersSub': 'podíly za posledních {n} min', 'pool.miner': 'Těžař', 'pool.sharesCol': 'Podíly', 'pool.lastShare': 'Poslední podíl', 'pool.noMiners': 'V okně poolu zatím nikdo neposlal podíl.', 'pool.devices': 'Připojená zařízení', 'pool.devicesSub': 'teď připojeno {n}', 'pool.device': 'Zařízení', 'pool.hashrate': 'Výkon', 'pool.seen': 'Naposledy', 'pool.noDevices': 'Teď není připojené žádné zařízení.', 'pool.minersNow': 'Těžaři v okně', 'pool.minersLast': 'Těžaři za posledních {n} min', 'addr.poolNote': 'Tohle je kontrakt těžebního poolu {name}. Odměny za bloky dostává přímo od sítě a těžařům je vyplácí uvnitř kontraktu, proto nejsou v seznamu transakcí ani v součtech přijato a odesláno v transakcích.', 'addr.poolNumbers': 'Vytěžil {blocks} bloků za {income}, těžařům vyplatil {paid}.', 'addr.poolOpen': 'Přehled poolu →', 'addr.pools': 'Provozuje pooly', 'addr.poolFeeOwed': 'Poplatek k výběru', 'type.transfer': 'Převod', 'type.tokenTransfer': 'Převod tokenu', 'type.approve': 'Schválení tokenu', 'type.mint': 'Ražba tokenu', 'type.swap': 'Swap', 'type.liqAdd': 'Přidání likvidity', 'type.liqRemove': 'Odebrání likvidity', 'type.bridgeOut': 'Most: odeslání', 'type.bridgeIn': 'Most: doručení', 'type.bridgeCancel': 'Most: zrušení', 'type.bridgeSign': 'Most: podpis validátora', 'type.wrap': 'Zabalení mince', 'type.unwrap': 'Rozbalení mince', 'type.poolShare': 'Pool: podíl těžaře', 'type.poolPayout': 'Pool: výplata', 'type.poolCreate': 'Založení poolu', 'type.name': 'Jméno .qu', 'type.notary': 'Notářský zápis', 'type.escrow': 'Úschova', 'type.tokenCreate': 'Vytvoření tokenu', 'type.create': 'Nasazení kontraktu', 'type.call': 'Volání kontraktu', 'dir.out': 'Odesláno', 'dir.in': 'Přijato', 'dir.self': 'Sám sobě', 'sum.transfer': '{amount} na {to}', 'sum.approve': '{who} smí utratit {amount}', 'sum.mint': '{amount} pro {to}', 'sum.swap': '{from} → {to}', 'sum.swapMin': '{from} → nejméně {to}', 'sum.bridge': '{amount} do sítě {chain}', 'addr.transfersTab': 'Převody tokenů', 'addr.noTransfers': 'Adresa zatím neposlala ani nedostala žádný token.', 'addr.counterparty': 'Protistrana', 'tx.unknownNote': 'Uzel tuto transakci nezná. Buď sem ještě nedorazila, nebo ji fronta zahodila, třeba po šesti hodinách čekání. Dokud není v bloku, nic se nepřevedlo: mince i tokeny zůstávají na účtu odesílatele. Peněženka Quinvium ji pošle znovu sama, v MetaMasku ji stačí zrychlit nebo odeslat znovu.', 'tx.next': 'Čeká na další blok, obvykle do {n} s.', 'blk.final': 'Nevratný', 'blk.confirmed': 'Potvrzený', 'blk.totalDifficulty': 'Celková obtížnost', 'blk.extra': 'Doplňující data', 'blk.none': 'Blok nemá žádné transakce.', 'blk.gasOf': '{used} z {limit} ({pct})', 'swap.impactWarn': 'Pool je pro tuto částku malý. Dostanete o {p} méně, než odpovídá současnému kurzu. Do 5 % ztráty se vejde asi {max} {symbol}.', 'swap.impactAck': 'Rozumím a chci směnit i tak', 'wallet.addToken': 'Přidat {symbol} do peněženky', 'wallet.tokenAdded': '{symbol} je v peněžence.', 'foot.about': 'Prohlížeč sítě Quinvium: bloky, transakce, adresy, tokeny a těžba. Data čte přímo z uzlu.', 'foot.tools': 'Nástroje', 'foot.status': 'Stav sítě', 'foot.top': 'Nahoru', 'foot.node': 'uzel {v}', 'tx.function': 'Funkce',
      'f.all': 'Vše', 'f.filter': 'Filtry', 'f.range': 'Období', 'f.r1h': 'Poslední hodina', 'f.r24h': '24 hodin', 'f.r7d': '7 dní', 'f.r30d': '30 dní', 'f.rCustom': 'Vlastní', 'f.from': 'Od', 'f.to': 'Do', 'f.time': 'Čas', 'f.miner': 'Těžař', 'f.address': 'Adresa', 'f.content': 'Obsah', 'f.withTx': 'S transakcemi', 'f.emptyOnly': 'Prázdné', 'f.order': 'Řazení', 'f.newest': 'Nejnovější', 'f.oldest': 'Nejstarší', 'f.kind': 'Druh', 'f.status': 'Stav', 'f.direction': 'Směr', 'f.in': 'Příchozí', 'f.out': 'Odchozí', 'f.minValue': 'Nejméně ({coin})', 'f.apply': 'Použít', 'f.reset': 'Zrušit filtry', 'f.results': 'Výsledků: {n}', 'f.none': 'Filtrům nic neodpovídá.', 'f.badAddress': 'To není platná adresa.', 'f.fromBlock': 'Od bloku', 'f.toBlock': 'Do bloku', 'x.page': 'Strana {n} z {of}', 'addr.poolTab': 'Výplaty z poolů', 'addr.poolTotal': 'Celkem z poolů', 'addr.first': 'První aktivita', 'addr.last': 'Poslední aktivita', 'addr.received': 'Přijato v transakcích', 'addr.sent': 'Odesláno v transakcích', 'addr.fees': 'Zaplacené poplatky', 'addr.mined': 'Vytěžené bloky', 'addr.code': 'Velikost kódu', 'addr.tokens': 'Tokeny', 'addr.noTokens': 'Tato adresa zatím žádné tokeny neměla.', 'addr.qr': 'QR kód adresy', 'addr.failed': 'Neúspěšné transakce', 'token.symbol': 'Zkratka', 'charts.sub': 'Historie sítě za zvolené období. Najetím na graf uvidíte přesné hodnoty.', 'charts.txs': 'Transakce', 'charts.gas': 'Využitý gas', 'charts.slowest': 'Nejpomalejší blok', 'charts.empty': 'V tomto období nejsou žádné bloky.', 'charts.blocks': '{n} bloků, #{from} až #{to}', 'pools.advanced': 'Pokročilé nastavení', 'pools.nextTitle': 'Co následuje', 'pools.next1': 'Potvrdíte založení v peněžence, kontrakt vznikne během chvíle.', 'pools.next2': 'V aplikaci Quinvium otevřete Pooly a spusťte server poolu s adresou nového kontraktu.', 'pools.next3': 'Pošlete malou částku na účet na gas, platí se z něj odesílání podílů a výplaty.', 'wallet.copy': 'Kopírovat adresu', 'wallet.copied': 'Adresa zkopírována', 'wallet.view': 'Zobrazit moji adresu', 'wallet.disconnect': 'Odpojit', 'connect.title': 'Připojit peněženku', 'connect.sub': 'Vyberte, čím se chcete přihlásit. Klíče zůstávají ve vaší peněžence, stránka je nikdy neuvidí.', 'connect.browser': 'Peněženka v prohlížeči', 'connect.browserNote': 'V tomto prohlížeči', 'connect.found': 'Nalezeno', 'connect.install': 'Nainstalovat do prohlížeče', 'connect.wcNote': 'Peněženka v telefonu přes QR kód', 'connect.appHint': 'Vlastní peněženku vytvoříte nebo obnovíte v aplikaci Quinvium.', 'connect.wcTitle': 'WalletConnect', 'connect.wcBody': 'Naskenujte kód peněženkou v telefonu.', 'connect.wcSetup': 'WalletConnect potřebuje Project ID ze služby cloud.reown.com. Je zdarma a není tajné.', 'connect.wcSave': 'Uložit a pokračovat', 'connect.wcMissing': 'Modul WalletConnect se nepodařilo načíst.',
      'side.network': 'Síť', 'nav.overview': 'Přehled', 'nav.blocks': 'Bloky', 'nav.txs': 'Transakce', 'nav.apps': 'Aplikace',
      'nav.mempool': 'Čekající transakce', 'nav.richlist': 'Žebříček adres', 'nav.network': 'Síť a uzly', 'nav.charts': 'Grafy', 'nav.miners': 'Těžaři',
      'nav.mining': 'Začít těžit', 'nav.api': 'Pro vývojáře', 'search.ph': 'Blok, transakce, adresa…', 'wallet.connect': 'Připojit peněženku',
      'wallet.close': 'Zavřít', 'wallet.retry': 'Zkusit znovu', 'wallet.cancelled': 'Připojení peněženky bylo zavřeno.', 'wallet.switchBtn': 'Přepnout síť', 'wallet.ready': 'Peněženka je připojená k síti',
      'wallet.generic': 'Peněženka', 'wallet.genericOf': 'peněženky', 'wallet.waiting': 'Čekám na potvrzení v peněžence…',
      'wallet.whereExt': 'Okno se neotevřelo? Vpravo nahoře v prohlížeči klikněte na ikonu {of}. Pokud ji tam nevidíte, je pod ikonou dílku skládačky.', 'wallet.whereApp': 'Žádost čeká v hlavním okně aplikace Quinvium.',
      'wallet.approveTitle': 'Potvrďte připojení', 'wallet.approveBody': 'V okně {of} potvrďte, že tato stránka smí vidět vaši adresu. Mince tím nikomu nedáváte, každou transakci schvalujete zvlášť.',
      'wallet.stuckTitle': '{w} čeká na vaše potvrzení', 'wallet.stuck1': 'Vpravo nahoře v prohlížeči klikněte na ikonu {of}. Pokud ji tam nevidíte, je pod ikonou dílku skládačky.', 'wallet.stuck2': 'Potvrďte žádost, která tam čeká.', 'wallet.stuck3': 'Tato stránka to pozná sama a bude pokračovat.',
      'wallet.netTitle': 'Přidejte síť {net}', 'wallet.netBody': 'Adresa je připojená, ale {w} je na jiné síti, a proto neukazuje vaše {coin}. Potvrďte v okně {of} přidání a přepnutí sítě.', 'wallet.netChain': 'Chain ID', 'wallet.netRpc': 'Uzel', 'wallet.netCoin': 'Mince',
      'wallet.rejectedTitle': 'Žádost byla odmítnuta', 'wallet.rejectedBody': 'Nic se nezměnilo. Můžete to zkusit znovu, nebo okno zavřít.', 'wallet.failedTitle': 'Nepovedlo se',
      'wallet.noneBody': 'Nejjednodušší je otevřít Explorer z aplikace Quinvium tlačítkem Explorer, peněženka je tam rovnou připravená. V prohlížeči můžete použít MetaMask nebo rozšíření Quinvium Wallet a pak tuto stránku obnovit.',
      'wallet.downTitle': 'Uzel neběží', 'err.down': 'Uzel na adrese {rpc} neodpovídá. Zkontrolujte, že je otevřená aplikace Quinvium. Stránka se obnoví sama, jakmile se uzel vrátí.', 'net.off': 'Síť {net} na tomto počítači neběží, zůstáváte na stávající síti.',
      'wallet.none': 'V tomto prohlížeči není peněženka', 'wallet.wrong': 'Přepněte peněženku na síť', 'wallet.add': 'Přidat síť do peněženky',
      'home.sub': 'Stav sítě Quinvium v reálném čase.', 'home.tip': 'Poslední blok', 'home.health': 'Stav sítě', 'home.ok': 'V pořádku', 'home.sync': 'Synchronizace',
      'm.height': 'Výška', 'm.supply': 'V oběhu', 'm.fees': 'Poplatky těžařům', 'm.reward': 'Odměna za blok', 'm.hashrate': 'Výkon sítě', 'm.difficulty': 'Obtížnost',
      'm.ofMax': 'z 64 mil.', 'm.feesSub': 'odměna navíc k emisi', 'f.age': 'Stáří', 'f.tx': 'Transakce', 'f.gas': 'Gas', 'f.size': 'Velikost',
      'watch.title': "Hlídání sítě", 'watch.sub': "Tento uzel se ptá ostatních uzlů na jejich blok a porovnává web a Explorer s GitHubem.", 'watch.peers': "Uzly se stejným blokem", 'watch.differ': "Uzly na jiné větvi", 'watch.incidents': "Hluboké přepisy za 24 h", 'watch.sites': "Web a Explorer", 'watch.siteOk': "Shoda s GitHubem", 'watch.siteChanged': "Změněno: {n}", 'watch.siteWait': "Zatím nezkontrolováno", 'watch.siteOff': "Kontrola vypnutá", 'watch.minority': "Většina uzlů má jiný blok než tento uzel. Tento uzel může být odříznutý od sítě.", 'watch.explorerNodes': "Uzly Exploreru se neshodují: {list} ukazuje jinou větev, Explorer ho nepoužívá.", 'nav.apiTop': "API", 'pools.noFee': "bez poplatku", 'pools.noFeeHint': "Sólo těžař si nechává celý blok a žádný poplatek neplatí.", 'sg.block': "Blok", 'sg.tx': "Transakce", 'sg.address': "Adresa", 'sg.token': "Token", 'sg.pool': "Pool", 'sg.name': "Jméno .qu", 'sg.contract': "kontrakt", 'sg.pending': "čeká na blok", 'sg.none': "Nic nenalezeno. Enter zkusí přesnou shodu.", 'sg.filter': "Filtr hledání", 'sg.f.all': "Vše", 'sg.f.addresses': "Adresy", 'sg.f.tokens': "Tokeny", 'sg.f.blocks': "Bloky", 'sg.f.txs': "Transakce", 'sg.f.pools': "Pooly", 'sg.f.names': "Jména .qu", 'sig.title': 'Signalizace forků', 'sig.sub': 'Těžaři mohou do bloku napsat QIP-n a vyjádřit tak podporu návrhu. Je to jen informace, nic se tím nezapíná. Posledních {n} bloků.', 'sig.none': 'Žádný blok v tomto období nesignalizuje žádný návrh.', 'sig.proposal': 'Návrh', 'sig.miners': 'Těžaři', 'sig.how': 'Jak signalizovat a jak se síť mění', 'nh.peers': 'Připojené uzly', 'nh.time': 'Průměrný čas bloku', 'nh.accounts': 'Účty', 'nh.mempool': 'Čekající transakce', 'nh.basefee': 'Základní poplatek', 'nh.tips': 'Dýško pomalu · běžně · rychle', 'nh.halving': 'Další půlení',
      'sec.viewAll': 'Zobrazit vše →', 't.block': 'Blok', 't.hash': 'Hash', 't.miner': 'Těžař', 't.tx': 'Tx', 't.age': 'Stáří', 't.gas': 'Gas', 't.from': 'Od', 't.to': 'Komu', 't.value': 'Částka',
      't.status': 'Stav', 't.balance': 'Zůstatek', 't.share': 'Podíl', 't.address': 'Adresa', 't.blocks': 'Bloky', 't.last': 'Poslední blok', 't.fee': 'Poplatek', 't.type': 'Typ',
      'x.noBlocks': 'Žádné bloky', 'x.noTxs': 'Zatím žádné transakce', 'x.empty': 'Žádné čekající transakce', 'x.newer': '← Novější', 'x.older': 'Starší →',
      'b.ok': 'úspěch', 'b.fail': 'selhala', 'b.pending': 'čeká', 'tx.create': 'Nasazení kontraktu', 'tx.call': 'Volání kontraktu', 'tx.transfer': 'Převod',
      'err.node': 'Uzel není dostupný', 'addr.contract': 'Kontrakt', 'addr.account': 'Účet', 'addr.system': 'Systémový kontrakt', 'addr.name': 'Jméno', 'addr.nonce': 'Počet transakcí',
      'mine.sub': 'Těžař dostane odměnu 4 QU za blok a všechny poplatky z transakcí v bloku.', 'b.reward': 'Odměna za blok', 'b.baseFees': 'Základní poplatky', 'b.tips': 'Dýška', 
      'mine.yourAddr': 'VAŠE_ADRESA', 'apps.sub': 'Hotové kontrakty sítě Quinvium pro různé obory. Čtení je zdarma, zápis podepisuje vaše peněženka.',
      'tool.read': 'Ověřit', 'tool.write': 'Zapsat do řetězce', 'tool.file': 'Nebo vyberte soubor (zůstává ve vašem počítači)', 'tool.sent': 'Transakce odeslána', 'txn.wait': 'Čeká na potvrzení v bloku.', 'txn.done': 'Transakce potvrzena', 'txn.block': 'Blok #{block}', 'txn.failed': 'Transakce selhala', 'txn.notSent': 'Transakce nebyla odeslána', 'txn.view': 'Zobrazit transakci', 'tool.done': 'Potvrzeno v bloku', 'tool.missing': 'Vyplňte pole', 'tool.failed': 'Transakce v bloku selhala', 'tool.nameStep1': 'Krok 1 ze 2: podepište závazek', 'tool.nameStep2': 'Čekám na ochrannou lhůtu, zbývá', 'tool.nameStep3': 'Krok 2 ze 2: podepište registraci', 'tool.namePrimary': 'Poslední krok: podepište, aby se jméno ukazovalo místo vaší adresy', 'tool.nameResume': 'Pokračuji v rozdělané registraci, závazek už je v řetězci.', 'tool.namePending': 'Registrace jména {name} není dokončená: krok 1 je v řetězci, krok 2 chybí. Klikněte na Dokončit registraci a podepište ho (závazek platí 24 hodin od odeslání).', 'tool.nameFinished': 'Jméno se teď ukazuje místo vaší adresy.', 'prof.currency': 'Měna', 'prof.symbol': 'symbol Quinvia', 'prof.avatar': 'Profilový obrázek (NFT)', 'prof.deploy1': '1. Nasadit Quinvium Avatars', 'prof.deploy2': '2. Nasadit Profily', 'prof.mintHint': 'Vyberte ikonu a barvu, vyrazte z nich vlastní NFT Quinvium Avatar jen za poplatek do sítě a nastavte ho jako profilový obrázek. Ukazuje se jen, dokud NFT patří vaší adrese.', 'prof.mint': 'Vyrazit avatar (krok 1 ze 2)', 'prof.use': 'Nastavit jako profilový obrázek', 'prof.minted': 'Avatar je vyražený. Teď ho nastavte jako profilový obrázek (krok 2 ze 2).', 'prof.removed': 'Profilový obrázek je odebraný.', 'prof.other': 'Použít jiné NFT, které vlastníte', 'prof.nft': 'Adresa kontraktu NFT', 'prof.tokenId': 'Číslo tokenu', 'prof.otherNote': 'Obrázek cizího NFT se ukáže, jen když je uložený přímo v řetězci. Obrázky z cizích serverů Explorer nenačítá, aby nikdo nesledoval, kdo stránku prohlíží.', 'prof.badNft': 'Zadejte adresu kontraktu a číslo tokenu.', 'prof.tag': 'Identita · Peněženky', 'prof.title': 'Profil', 'prof.desc': 'Profilový obrázek u vaší adresy a jména .qu a zobrazení měny.', 'prof.none': 'Kontrakty Quinvium Avatars a Profily na této síti ještě nejsou. Kdokoli je může nasadit dvěma transakcemi: nemají správce ani poplatky.', 'prof.badCode': 'Kód na nastavených adresách neodpovídá zveřejněným kontraktům, profilové obrázky se proto nepoužijí.', 'prof.source': 'Kód je přesně packages/contracts/dist/artifacts.json z repozitáře na GitHubu. Otisky SHA-256 si můžete porovnat před podpisem.', 'prof.address': 'Adresa kontraktu', 'prof.deployed': 'Kontrakt je nasazený. Adresy obou kontraktů se zapíšou do Exploreru při další aktualizaci, potom si profilový obrázek může nastavit každý.', 'prof.icon': 'Ikona', 'prof.color': 'Barva', 'prof.clear': 'Odebrat ikonu', 'prof.saved': 'Profilový obrázek je nastavený.', 'net.nodes': 'Kdo poskytuje data', 'net.keepAlive': 'Tato stránka čte řetězec z uzlů, které provozují lidé. Spusťte aplikaci Quinvium a zapněte Sdílet uzel veřejně: Váš uzel pak obslouží Explorer, web i peněženky, když hlavní servery nejedou.', 'net.communityCount': 'Známé uzly komunity: {n}', 'net.communityLive': 'Uzly komunity, které teď odpovídají: {n} z {total}', 'net.ownNode': 'Vlastní uzel (adresa RPC)', 'net.ownHint': 'Explorer pak čte nejdřív z Vašeho uzlu, třeba https://uzel.example.org nebo http://127.0.0.1:8545. Uzel musí být ve stejné síti (Chain ID a genesis se ověří). Uloží se jen v tomto prohlížeči.', 'net.ownSave': 'Použít můj uzel', 'net.ownReset': 'Zpět na výchozí uzly', 'net.ownBad': 'Na této adrese neodpovídá uzel této sítě.', 'pool.overview': 'Přehled', 'pool.relayer': 'Účet serveru poolu', 'pool.relayerNote': 'Gas za podíly a výplaty mu pool vrací z vytěžených odměn, nejvýš 1 % příjmu poolu.', 'pool.gasRefunded': 'Gas zaplacený poolem', 'pool.setRelayer': 'Změnit účet serveru', 'pools.fRelayer': 'Účet serveru poolu (gas mu pool vrací z vytěžených odměn)', 'pools.relayerHint': 'Účet, jehož klíč je na serveru poolu. Prázdné pole znamená vaši adresu. Změnit ho jde i později.', 'pools.v2Title': 'Pooly, které si gas platí z odměn', 'pools.v2Missing': 'Factory poolů, které serveru vrací gas z vytěžených odměn, na této síti ještě není. Kdokoli ji může nasadit jednou transakcí: nemá správce ani poplatky. Do té doby vznikají pooly v původní factory a gas platí server sám.', 'pools.v2Deploy': 'Nasadit factory poolů (verze 2)', 'pools.v3Title': "Pooly s jedním souhrnem za kolo", 'pools.v3Missing': "Factory poolů verze 3 na této síti ještě není. Její pooly neposílají každý podíl zvlášť: server za kolo zapíše jeden souhrn a dokáže ho 20 náhodně vybranými podíly, takže řetězec i data uzlů rostou mnohem pomaleji. Kdokoli ji může nasadit jednou transakcí: nemá správce ani poplatky.", 'pools.v3Deploy': "Nasadit factory poolů (verze 3)", 'pools.v3Deployed': "Factory je nasazená. Její adresa se zapíše do Exploreru a aplikace při další aktualizaci, potom půjde zakládat pooly verze 3.", 'pools.fBond': "Záloha (QU)", 'pools.bondHint': "Zůstává v poolu jako pojistka pro těžaře: když server kolo nedokáže, propadne jim. Vložíte ji hned po založení druhým podpisem a vzít zpět ji jde, když žádné kolo nečeká na důkaz.", 'pool.bond': "Záloha", 'pool.bondNote': "požadováno {bond}; když server kolo nedokáže, propadne těžařům", 'pool.depositBond': "Vložit zálohu", 'pool.withdrawBond': "Vybrat zálohu", 'pool.bondFailed': "Pool je založený, ale záloha se nevložila. Vložte ji na stránce poolu.", 'pools.v2Deployed': 'Factory je nasazená. Její adresa se zapíše do Exploreru při další aktualizaci, potom si nové pooly budou gas serveru platit z vytěžených odměn.', 'pool.charts': 'Grafy', 'pool.c.blocks': 'Vytěžené bloky', 'pool.c.share': 'Podíl na síti', 'pool.c.rate': 'Výkon poolu (odhad)', 'pool.c.miners': 'Aktivní těžaři', 'pool.c.shares': 'Přijaté podíly', 'pool.c.payouts': 'Výplaty těžařům', 'pool.c.paid': 'Vyplaceno těžařům', 'pool.c.income': 'Příjem z bloků', 'pool.c.every': 'Výplata průměrně každých', 'pool.c.capped': 'Počítá se nejvýše 5 000 posledních výplat', 'pool.c.unavailable': 'Uzel, ze kterého Explorer čte, grafy poolu zatím neumí. Zobrazí se po aktualizaci uzlu.', 'miners.status': 'Stav', 'miners.mining': 'Těží', 'miners.idle': 'Netěží', 'miners.inPool': 'Těží v poolu', 'miners.poolOn': 'Za poslední hodinu poslal podíly do poolu {pool}', 'miners.soloOn': 'Poslední blok je v obvyklém rozestupu tohoto těžaře', 'miners.soloOff': 'Od posledního bloku uplynulo mnohem déle, než je u tohoto těžaře obvyklé', 'src.tab': 'Kód', 'src.title': 'Ověřit zdrojový kód kontraktu', 'src.sub': 'Zdrojový kód se přeloží ve vašem prohlížeči oficiálním překladačem Solidity a porovná s kódem v řetězci. Nic se neposílá na server.', 'src.address': 'Adresa kontraktu', 'src.compiler': 'Překladač', 'src.optimizer': 'Optimalizace', 'src.runs': 'Počet běhů optimalizace', 'src.evm': 'Verze EVM', 'src.evmDefault': 'Výchozí podle překladače', 'src.source': 'Zdrojový kód Solidity (jeden soubor)', 'src.check': 'Přeložit a porovnat', 'src.loading': 'Stahuji překladač {v} a překládám…', 'src.exact': 'Zdrojový kód přesně odpovídá kódu v řetězci: {name}', 'src.partial': 'Zdrojový kód odpovídá kódu v řetězci, liší se jen metadata (komentáře nebo názvy souborů): {name}', 'src.noMatch': 'Žádný kontrakt z tohoto zdroje neodpovídá kódu v řetězci. Zkontrolujte verzi překladače, optimalizaci a verzi EVM.', 'src.errors': 'Překladač hlásí chyby', 'src.libraries': 'Kontrakty s propojenými knihovnami zatím nejsou podporované.', 'src.publish': 'Zveřejnit zdrojový kód v řetězci', 'src.published': 'Zdrojový kód je zveřejněný. Každý si ho teď může ověřit na stránce kontraktu.', 'src.noRegistry': 'Kontrakt Zdrojové kódy na této síti ještě není. Kdokoli ho může nasadit jednou transakcí: nemá správce ani poplatky.', 'src.deploy': 'Nasadit kontrakt Zdrojové kódy', 'src.deployed': 'Kontrakt je nasazený. Jeho adresa se zapíše do Exploreru při další aktualizaci, potom půjde zdrojové kódy zveřejňovat.', 'src.none': 'Zdrojový kód tohoto kontraktu zatím nikdo nezveřejnil.', 'src.verifyLink': 'Ověřit a zveřejnit zdrojový kód', 'src.available': 'Zveřejněné zdrojové kódy: {n}. Prohlížeč je ověří oficiálním překladačem (stažení asi 10 MB).', 'src.checkNow': 'Ověřit zdrojový kód', 'src.verified': 'Ověřeno ve vašem prohlížeči', 'src.notVerified': 'Žádný ze zveřejněných zdrojových kódů neodpovídá kódu v řetězci.', 'src.publisher': 'Zveřejnil', 'src.settings': 'Nastavení', 'src.abi': 'ABI', 'nav.verify': 'Ověřit kontrakt', 'net.peersTitle': 'Připojené uzly', 'net.behind': '{n} bloků pozadu', 'net.readsFrom': 'Tato stránka čte z', 'net.srcMain': 'uzel sítě', 'net.srcCommunity': 'uzel komunity', 'net.srcOwn': 'Váš uzel', 'net.srcLocal': 'uzel na Vašem počítači', 'net.communityOnline': 'Uzly komunity online', 'net.communityOf': '{n} z {total}', 'net.communityNote': 'sdílené z aplikace Quinvium', 'net.keepTitle': 'Udržte síť online', 'net.keepShort': 'Zapněte v aplikaci Sdílet uzel veřejně. Když servery nejedou, Váš uzel obslouží Explorer, web i peněženky.', 'net.getApp': 'Stáhnout aplikaci', 'net.ownSummary': 'Použít vlastní uzel', 'sig.checked': 'Prověřené bloky', 'sig.count': 'Návrhy se signálem', 'x.top': 'Zobrazeno prvních {n}. Jakoukoli další adresu najdete hledáním.', 'rich.find': 'Najít adresu', 'tx.waitPrev': 'Čeká se na předchozí transakci…', 'tx.waitPrevNote': 'Stejná transakce už čeká na vytěžení. Tlačítko se odemkne, až bude v bloku.', 'x.topAny': 'Zobrazeno prvních {n}. Další najdete hledáním nebo filtry.', 'net.community': 'Hlavní uzel neodpovídá, data teď poskytuje uzel komunity {host}, ověřený sítí.', 'coin.text': 'Měnu ukazovat jako QU', 'coin.symbol': 'Měnu ukazovat symbolem Quinvia', 'tool.nameReady': 'Krok 1 je v řetězci a ochranná lhůta uplynula. Klikněte na Dokončit registraci a potvrďte krok 2 v peněžence.', 'tool.nameFinish': 'Dokončit registraci (krok 2 ze 3)', 'addr.names': 'Jména .qu', 'addr.namesHint': 'Jméno zatím není hlavní, proto se místo adresy neukazuje.', 'addr.setPrimary': 'Nastavit jako hlavní jméno', 'net.title': 'Síť a uzly', 'net.rpcLan': 'RPC v domácí síti', 'net.rpcPublic': 'RPC z internetu', 'net.rpcPublicFwd': 'RPC z internetu (po přesměrování)', 'net.rpcOnlyHere': 'Uzel přijímá jen tento počítač. Sdílení se zapíná v aplikaci Quinvium v části Uzel, Spojení a přístup.', 'net.rpcHint': 'Do peněženky v telefonu zadejte RPC z domácí sítě, nebo z internetu, když je telefon na mobilních datech.', 'charts.time': 'Čas bloku', 'charts.diff': 'Obtížnost', 'charts.rate': 'Odhad výkonu', 'home.hideShares': 'Skrýt podíly poolu', 'home.showShares': 'Ukázat podíly poolu', 'home.noOtherTxs': 'Mezi posledními 100 transakcemi jsou jen podíly poolu.', 'nf.title': 'Stránka nenalezena', 'nf.body': 'Tato adresa v Exploreru neexistuje. Zkuste hledání nebo se vraťte na úvod.', 'nf.home': 'Zpět na úvod', 'nav.soon': 'brzy', 'net.local': 'Hlavní uzel neodpovídá, data teď poskytuje uzel na Vašem počítači.',
      'rich.sub': 'Adresy podle zůstatku. Většina velkých patří těžařům, kteří si vytěžené mince nechávají.', 'mem.sub': 'Transakce čekající na vytěžení', 'search.none': 'Nic nenalezeno pro',
      'swap.allTrades': 'Všechny směny →', 'swap.mine': 'Moje likvidita', 'swap.searchPair': 'Hledat dvojici', 'swap.linked': 'Částky jsou svázané kurzem poolu', 'swap.linkedRate': 'Svázáno kurzem poolu: 1 {a} = {rate} {b}', 'swap.newPoolRate': 'Nový pool: poměr částek určí počáteční kurz', 'swap.addMore': 'Přidat', 'swap.withdrawPart': 'Vybrat část', 'swap.youGet': 'Dostanete zpět asi {a} a {b}.', 'swap.everything': 'vše', 'swap.pickPart': 'Vyberte, kolik chcete vybrat.', 'swap.showMore': 'Zobrazit dalších {n} (celkem {total})', 'swap.noMatch': 'Hledání neodpovídá žádná dvojice.', 'bridge.step1': 'Uzamčení', 'bridge.step2': 'Potvrzení', 'bridge.step3': 'Připsání', 'bridge.how2n': 'Nezávislí validátoři počkají, až je převod v řetězci dost hluboko, a podepíšou ho. Potřeba je {threshold} z {count} podpisů.',
      'pool.verified': 'Server ověřen', 'pool.verifiedNote': 'Server na této adrese potvrdil, že těží pro tento pool.', 'pool.unverified': 'Server neověřen', 'pool.unverifiedNote': 'Server na této adrese neodpověděl na dotaz, pro který pool těží. Může běžet jiný program; než začnete těžit, ověřte provozovatele.', 'pool.mismatch': 'Server patří jinému poolu', 'pool.mismatchNote': 'Server na této adrese těží pro jiný pool ({other}). Netěžte přes něj: vaše práce by šla jinam.', 'pool.urlChanged': 'Adresa serveru změněna {ago}.', 'pool.majority': 'Tento pool vytěžil za 24 h víc než polovinu bloků sítě ({share}). Jeden server pak rozhoduje o pořadí transakcí a síť je zranitelnější. Zvažte menší pool nebo sólo těžbu.', 'pool.contractName': 'Název v kontraktu: {name}', 'pool.website': 'Web', 'pool.displayName': 'Zobrazovaný název', 'pool.setName': 'Uložit zobrazovaný název ({fee})', 'pool.nameNote': 'Poplatek zůstane navždy zamčený v registru, nikdo ho nedostane. Název jde změnit jednou za 30 dní a musí být jedinečný.', 'pool.nameNext': 'Další změna je možná od {date}.', 'pool.nameRule': 'Název musí mít 3 až 32 znaků: písmena bez diakritiky, číslice, mezera, tečka, pomlčka a podtržítko, bez mezery na začátku a konci a bez dvou mezer za sebou.', 'pools.namesTitle': 'Zobrazované názvy poolů', 'pools.namesMissing': 'Registr zobrazovaných názvů poolů na této síti ještě není. Kdokoli ho může nasadit jednou transakcí: nemá správce a jeho poplatky v něm zůstávají zamčené.', 'pools.namesDeploy': 'Nasadit registr názvů poolů', 'pools.namesDeployed': 'Registr je nasazený. Jeho adresa se zapíše do Exploreru při další aktualizaci, potom si provozovatelé poolů budou moci nastavit zobrazované názvy.', 'pools.online': 'Server zveřejněný', 'pools.noServerShort': 'Bez serveru', 'pools.idle': 'Nečinný 48 h', 'pools.hidden': 'Skryto poolů bez serveru nebo bez činnosti za posledních 48 hodin: {n}.', 'pools.hiddenShown': 'Zobrazeny jsou i pooly bez serveru nebo nečinné 48 hodin ({n}).', 'pools.showHidden': 'Zobrazit je', 'pools.hideIdle': 'Skrýt je', 'pool.asic': 'ASIC a jiné', 'pool.viaApp': 'V aplikaci Quinvium otevřete Těžba → Kam těžíte, najděte tento pool v seznamu a vyberte ho. Těžba pak poběží na vaši peněženku.', 'pool.asicUrl': 'Adresa poolu', 'pool.asicWorker': 'Pracovník (worker)', 'pool.password': 'Heslo', 'pool.loginNote': 'adresa peněženky pro výplaty, za tečkou název zařízení', 'pool.passwordNote': 'libovolné, pool ho nepoužívá', 'pool.algo': 'Algoritmus', 'pool.algoNote': 'standardní Ethash přes EthereumStratum/1.0.0 i ETHPROXY', 'pool.payout': 'Výplaty', 'pool.payoutNote': 'automaticky z kontraktu, PPLNS za posledních {n} min, poplatek provozovatele {fee}', 'pool.software': 'Program', 'pool.connectNote': 'Těžit jde přes server, který provozovatel zveřejnil. Odměny drží kontrakt: provozovatel si vezme jen poplatek a výplatu může každý těžař vybrat i sám tlačítkem Vybrat.', 'pool.share24': 'Podíl na blocích za 24 h', 'pool.blocks24': '{n} bloků za 24 h', 'pool.findMiner': 'Najít těžaře podle adresy', 'pool.minersTotal': 'celkem {n} těžařů', 'pool.minerNotFound': 'Tato adresa v okně poolu neposlala žádný podíl.', 'pool.allMiners': '← Všichni těžaři', 'pool.createdTitle': 'Pool je založený. Co dál:', 'pools.otherPools': 'Ostatní pooly', 'pools.otherCount': 'dalších poolů: {n}', 'pools.all': 'Všechny pooly ({n})', 'pools.find': 'Hledat pool podle jména nebo adresy', 'pools.minersCol': 'Těžaři', 'pools.createdCol': 'Založen', 'pools.noMatch': 'Hledání „{q}“ neodpovídá žádný pool.',
      'pool.windowSub': 'dělí se za posledních {n} min',
      'pool.asicNote': 'Stroj potřebuje firmware pro Ethash, ne pro Etchash. Skutečný ASIC na této síti zatím nikdo nezkoušel, před nákupem kvůli Quinviu je to potřeba ověřit.',
      'pool.after1': 'V aplikaci Quinvium otevřete Těžba → Kam těžíte → Provozovat pool, vložte adresu tohoto poolu a uložte. Uzel se spustí znovu i se serverem poolu.', 'pool.after2': 'V části Síť zapněte Zpřístupnit Explorer a těžbu ostatním počítačům v síti, aby se těžaři dostali ke Stratu.', 'pool.after3': 'Na účet na gas, který server u poolu ukáže, pošlete malou částku. Platí se z něj odesílání podílů a výplaty.', 'pool.after4': 'Níže v části Provozovatel uložte adresu serveru, třeba http://192.168.1.50:8546. Podle ní se těžaři připojí.',
      'tx.reason': 'Důvod', 'tx.tipSlippage': 'Nejčastěji ji způsobí jiná směna ve stejném poolu těsně před ní, třeba stejná směna odeslaná dvakrát za sebou. Swap teď další směnu pustí až po potvrzení předchozí.', 'tx.tipAllowance': 'Swap schválení posílá sám a čeká na jeho potvrzení. Tady schválení chybělo, nebo ho spotřebovala dřívější transakce.', 'tx.tipBalance': 'Tokeny mezitím mohla spotřebovat jiná transakce ze stejného účtu.', 'tx.tipExpired': 'Transakce čekala déle, než dovolila lhůta. Stačí ji odeslat znovu.', 'tx.outOfGas': 'Transakci došel gas, spotřebovala celý limit {limit}.', 'tx.tipGas': 'Při odeslání nechte peněženku gas odhadnout, nebo limit zvyšte.', 'tx.panic': 'Kontrakt skončil vnitřní chybou {code}.', 'tx.revertUnknown': 'Kontrakt transakci odmítl chybou, kterou Explorer nezná.', 'tx.revertEmpty': 'Kontrakt transakci odmítl bez udání důvodu.', 'swap.waitPrevious': 'Z tohoto účtu ještě čeká předchozí transakce. Počkejte na její potvrzení: kurz i zůstatek se po ní změní a další transakce by mohla selhat.', 'pool.placeholderNote': 'Místo {ph} vložte adresu peněženky, na kterou mají chodit výplaty.', 'bridge.tTime': 'Doba převodu', 'bridge.vTime': 'Pár minut', 'bridge.nTime': 'S Bitcoinem asi hodinu', 'bridge.tFee': 'Poplatek mostu', 'bridge.vFee': 'Žádný, kurz 1 : 1', 'bridge.nFee': 'Platí se jen poplatek sítě', 'bridge.tBig': 'Velké převody', 'bridge.vBig': 'Čekají 24 hodin', 'bridge.nBig': 'Strážce je může zastavit', 'bridge.tFail': 'Když převod neprojde', 'bridge.vFail': 'Vrátí se odesílateli', 'bridge.nFail': 'V Mých převodech je vidět kdy', 'bridge.fee': 'Poplatek', 'bridge.feeNone': 'žádný, jen poplatek sítě', 'bridge.feeBtc': 'poplatek sítě Bitcoin se odečte z částky',
      'home.gasCalm': 'nejnižší možná, bloky jsou plné z {p} %, cena roste až s plnými bloky', 'home.gasBusy': 'síť je vytížená, cena roste s každým plným blokem',
      'swap.goHigh': 'Směnit · velký dopad na cenu',
      'swap.limitBy': 'Vklad omezuje zůstatek {symbol}. Pool bere oba tokeny v poměru kurzu a na víc {other} by bylo potřeba víc {symbol}, než je k dispozici.', 'swap.coinLeft': 'Po vkladu zůstane {left} {coin} na poplatky sítě.',
      'tool.optional': 'nepovinné',
      'home.blockTime': '{s} s na blok, cíl {n} s',
      'home.gasShort': 'základ {base} + dýško {tip} gwei',
      'home.gasLow': 'nejnižší cena, bloky plné z {p} %',
      'home.eta': 'asi za {s} s',
      'home.any': 'každou chvíli',
      'home.rateTitle': 'Výkon sítě',
      'home.rateSub': 'denní průměr, 14 dní',
      'home.now': 'teď',
      'home.low': 'Nejnižší výkon',
      'foot.community': 'Komunita',
      'foot.open': 'Otevřený, decentralizovaný software. Žádná firma, žádný vlastník.',
      'nav.home': 'Úvod',
      'nav.crumbs': 'Drobečková navigace',
      'net.version': 'Verze',
      'net.nodesCol': 'Uzly',
      'net.sync': 'Synchronizace',
      'net.inSync': 'Synchronizovaný',
      'net.other': 'Ostatní',
      'net.behindTitle': 'Pozadu',
      'p2p.book': 'Kniha nabídek',
      'p2p.bookCount': '{a} prodej · {b} nákup',
      'p2p.bestSell': 'Nejlepší prodej',
      'p2p.bestBuy': 'Nejlepší nákup',
      'p2p.lastTrade': 'poslední obchod',
      'p2p.spreadShort': 'Rozpětí',
      'p2p.pickHint': 'Vyberte nabídku, uvidíte ji a můžete ji přijmout. Nic se nepáruje samo.',
      'txs.lede': 'Převody a volání kontraktů, nejnovější nahoře. Pooly posílají mnoho malých hlášení o podílech; jsou skrytá, dokud je nezapnete.',
      'txs.newest': 'Nejnovějších {n}',
      'txs.pool': 'Pool',
      'txs.transfers': 'Převody',
      'txs.shares': 'Podíly poolů',
      'txs.party': 'Adresa odesílatele nebo příjemce',
      'txs.foot': 'Seznamy ukazují nejnovějších 100. Jinou transakci najdete hledáním podle hashe nebo adresy.',
      'm.feesNote': 'všechno dostanou těžaři',
      'm.perTx': 'na transakci',
      'rich.shareCol': 'Podíl na vytěžených mincích',
      'rich.mined': 'Vytěženo',
      'rich.minedNote': 'bez předtěžby, {reward} za blok',
      'rich.holders': 'Adresy se zůstatkem',
      'rich.holdersNote': 'drží aspoň 1 wei',
      'rich.top10': 'Prvních 10 drží',
      'rich.top10Note': 'všech vytěžených mincí',
      'rich.largest': 'Největší zůstatek',
      'rich.topOf': 'Prvních {n} z {of}',
      'rich.noneFound': 'Seznamu neodpovídá žádná adresa',
      'tx.hashCol': 'Hash transakce',
      'qu.amount': 'Částka',
      'qu.trade': 'Obchodovat na P2P',
      'qu.addWallet': 'Přidat do peněženky',
      'qu.native': 'Vlastní mince sítě',
      'qu.noPremine': 'Těží se prací (proof of work), bez předtěžby',
      'qu.ofCap': '{p} z celkového stropu',
      'qu.holdersNote': 'adres se zůstatkem',
      'qu.reward': 'Odměna za blok',
      'qu.rewardNote': 'plus všechny poplatky v bloku',
      'qu.priceNote': 'určují ji lidé na trhu P2P',
      'qu.noContract': 'Žádný. {coin} je vlastní mince sítě, takže kontrakt tokenu nepotřebuje.',
      'qu.maxSupply': 'Maximální množství',
      'qu.forContracts': 'Pro kontrakty',
      'qu.wrapped': 'W{coin}, 1 W{coin} je vždy 1 {coin}',
      'qu.market': 'Trh',
      'qu.pair': '{coin} / USDT na BNB Chain',
      'qu.p2pNote': 'člověk s člověkem, bez burzy mezi nimi',
      'qu.largest': 'Největší držitelé',
      'qu.latest': 'Poslední převody',
      'qu.wholeList': 'Celý žebříček',
      'net.behindOne': '1 blok pozadu',
      'net.nodeId': 'ID uzlu',
      'net.oldNote': 'Uzlům na verzích před {v} chybí její nejnovější opravy. Aplikace se aktualizuje sama, uzel z příkazové řádky je potřeba aktualizovat ručně.',
      'net.atNewest': 'Na nejnovějším bloku',
      'net.nodesInSync': 'uzlů je synchronizovaných',
      'net.farBehind': '{n} víc než dva bloky pozadu',
      'net.catchingUp': 'o blok nebo dva, dohánějí',
      'net.noneBehind': 'všechny uzly mají nejnovější blok',
      'net.lede': 'Síť {name}, jak ji vidí uzel tohoto Exploreru.',
      'net.ledeIds': 'Uzly jsou uvedené jen podle ID a verze, nikdy podle adresy.',
      'miners.totalNote': 'které vytěžily aspoň jeden blok',
      'miners.activeNote': 'těží teď nebo během posledního dne',
      'miners.blocksNote': 'za celou historii sítě',
      'miners.allTime': ', za celou dobu',
      'miners.findAny': 'Najít adresu nebo pool',
      'miners.now': 'Těží teď',
      'miners.nowCount': '{n} za poslední hodinu',
      'miners.nowSub': 'Výkon za poslední hodinu, i když těžař ještě nevytěžil blok. Těžař v poolu je tu podle podílů v kontraktu poolu, sólo těžař z aplikace podle důkazů práce, které jeho uzel posílá síti. Každý podíl i důkaz síť ověřila, takže výkon nejde zfalšovat. Kdo důkazy neposílá, se ukáže až s blokem.',
      'miners.proofsN': '{n} důkazů práce',
      'miners.where': 'Kde těží',
      'miners.solo': 'Sólo',
      'miners.proof': 'Podle',
      'miners.sharesN': '{n} podílů',
      'miners.blocksN': '{n} bloků',
      'miners.fromBlocks': 'odhad',
      'miners.noneNow': 'Za poslední hodinu nikdo neposlal podíl do poolu ani nevytěžil blok.',
      'pools.rateNote': 'odhad z posledních bloků',
      'pools.blockEvery': 'zhruba jeden za {s} s',
      'pools.countNote': 'pooly s kontraktem: {c}, Stratum pooly: {s}',
      'pools.contract': 'Pooly s kontraktem',
      'pools.contractMeta': 'pravidla hlídá továrna poolů sítě',
      'pools.shareIn': 'Podíl ({range})',
      'pools.stratumTitle': 'Stratum pooly',
      'pools.stratumMeta': 'vyplácí provozovatel, ne kontrakt',
      'pools.stratumShare': '{p} výkonu za {range}',
      'x.copy': 'Kopírovat',
      'mine.noAccount': 'Quinvium nevyžaduje účet. Některé externí pooly ho vyžadují.',
      'mine.allPools': 'Všechny pooly',
      'mine.s1': 'Adresa vaší peněženky',
      'mine.s1Note': 'Příkazy níže použijí tuto adresu pro výplaty. U poolu s registrací ji nastavte na jeho webu.',
      'mine.noWallet': 'Ještě nemáte peněženku? {app} ji založí a umí i těžit.',
      'mine.app': 'Aplikace Quinvium',
      'mine.badAddr': 'Ještě to není celá adresa peněženky. Do té doby příkazy ukazují {ph}.',
      'mine.s2': 'Vyberte pool',
      'mine.s2Note': 'V poolu chodí odměny častěji. Když se těžaři rozloží do více poolů, síť zůstává bezpečná.',
      'mine.kindPool': 'Pool s kontraktem, těžařů: {n}',
      'mine.kindStratum': 'Stratum pool, vyplácí provozovatel',
      'mine.thisNode': 'Tento uzel',
      'mine.kindNode': 'Sólo, Stratum na portu {port}',
      'mine.soloNote': 'Celá odměna za každý blok, který najdete',
      'mine.share24': '{p} výkonu za 24 h',
      'mine.noPools': 'Za poslední den netěžil žádný pool s funkčním serverem.',
      'mine.s3': 'Spusťte těžaře',
      'mine.toolsNote': 'Quinvium Miner běží na Windows, macOS i Linuxu. lolMiner, T-Rex a TeamRedMiner se připojují přes Stratum.',
      'mine.stratumOnly': 'Server tohoto poolu nepotvrdil, pro který pool těží, proto jsou uvedené jen programy přes Stratum.',
      'mine.stratumOwn': '{name} provozuje vlastní Stratum servery',
      'mine.stratumOwnNote': 'Na jejich stránce vyberte server blízko vás a jako uživatelské jméno použijte adresu peněženky.',
      'mine.stratumAccount': 'Na webu poolu si vytvořte účet a vyberte QU. Pro těžbu použijte interní adresu poolu. Svou adresu 0x… tam nastavte jen pro výplaty.',
      'mine.setupOn': 'Návod na {site}',
      'mine.s4': 'Sledujte své podíly',
      'mine.s4Pool': 'Vaše adresa se do pár minut objeví v okně poolu. Výplaty posílá kontrakt poolu sám.',
      'mine.s4Stratum': 'Své podíly uvidíte na webu poolu. Výplaty posílá provozovatel ze své peněženky.',
      'mine.s4Node': 'Každý nalezený blok uvidíte na stránce Těžaři u své adresy.',
      'mine.openPool': 'Otevřít stránku poolu',
      'mine.know': 'Dobré vědět',
      'mine.blockTime': 'Čas bloku',
      'mine.target': 'cíl {s} s',
      'mine.plusFees': '{reward} plus poplatky',
      'mine.payPool': 'automaticky, PPLNS za {n} min',
      'mine.payStratum': 'z peněženky provozovatele',
      'mine.paySolo': 'celá odměna za blok vám',
      'mine.netRate': 'Výkon sítě',
      'mine.asicNote': 'ASIC potřebuje firmware pro Ethash, ne Etchash. Než ho pro Quinvium koupíte, ověřte si to.',
      'x.on': 'Zapnuto',
      'x.off': 'Vypnuto',
      'src.noList': 'Seznam verzí překladače se nenačetl. Zkuste stránku načíst znovu.',
      'src.filesPick': 'Nebo vyberte soubory .sol nebo Standard JSON input',
      'src.filesStay': 'Zůstanou ve vašem počítači',
      'src.download': 'Překladač se stáhne jednou, asi 10 MB.',
      'src.howTitle': 'Jak to funguje',
      'src.how1T': 'Překlad v prohlížeči',
      'src.how1': 'Oficiální překladač ze soliditylang.org běží přímo na této stránce s nastavením, které zvolíte.',
      'src.how2T': 'Porovnání s řetězcem',
      'src.how2': 'Výsledek se bajt po bajtu porovná s kódem na adrese, který se načte z uzlu.',
      'src.how3T': 'Zveřejnění, když souhlasí',
      'src.how3': 'Zdrojový kód pak jde zveřejnit v řetězci, takže si ho kdokoli ověří na stránce kontraktu.',
      'src.meansTitle': 'Co znamená výsledek',
      'src.exactT': 'Přesná shoda',
      'src.exactNote': 'Zdrojový kód je přesně to, co na adrese běží.',
      'src.partialT': 'Částečná shoda',
      'src.partialNote': 'Liší se jen metadata, třeba komentáře nebo názvy souborů. Kód, který běží, je stejný.',
      'src.noMatchT': 'Neshoda',
      'src.noMatchNote': 'Zkontrolujte verzi překladače, optimalizaci a verzi EVM.',
      'x.open': 'Otevřít',
      'x.close': 'Zavřít',
      'apps.note': 'Kontrakty za těmito aplikacemi nemají vlastníka ani správcovský klíč.',
      'x.overview': 'Přehled',
      'blk.safe': 'Bezpečný',
      'blk.safeAfter': 'bezpečný po {n}',
      'blk.finalAfter': 'definitivní po {n} blocích',
      'blk.height': 'Výška bloku',
      'blk.timestamp': 'Čas',
      'blk.minedBy': 'Vytěžil',
      'blk.in': 'za {s} s',
      'blk.incomeNote': '{reward} nových mincí + {fees} poplatky, poplatky se nespalují',
      'blk.lowest': 'nejnižší možný',
      'blk.rises': 'roste, když jsou bloky plné víc než napůl',
      'blk.parent': 'Hash předchozího bloku',
      'blk.more': 'Další podrobnosti',
      'blk.inBlock': 'v tomto bloku: {n}',
      'blk.noneNote': 'Těžař přesto dostane odměnu {reward} za blok.',
      'tx.details': 'Detail transakce',
      'tx.feeLabel': 'Poplatek za transakci',
      'tx.feeNote': 'dostane těžař bloku',
      'tx.tipMax': 'dýško nejvýše {tip} gwei',
      'tx.formatType': '(typ {n})',
      'tx.emitted': 'vyslal {who}',
      'tx.noEvents': 'Žádné události',
      'tx.noEventsTransfer': 'Prostý převod mezi dvěma adresami žádné události nezapisuje.',
      'tx.noEventsCall': 'Kontrakt v této transakci nezapsal žádnou událost.',
      'tx.noEventsFailed': 'Neúspěšná transakce žádné události neuchová.',
      'tx.noEventsPending': 'Události se objeví, až bude transakce v bloku.',
      'tx.bytes': '{n} B',
      'tx.inputNone': 'prázdná',
      'tx.paidOut': 'Vyplaceno',
      'tx.paidValue': 'Plateb: {n}, celkem {sum}',
      'tx.seeEvents': 'Zobrazit události',
      'addr.spendable': 'k dispozici hned',
      'addr.notPaid': 'zatím nevyplaceno',
      'addr.minedSub': 'těžbou získáno {amount}',
      'addr.neverMined': 'zatím nevytěžila žádný blok',
      'addr.payoutsSub': 'vyplatily kontrakty poolů',
      'addr.noneYet': 'zatím žádné',
      'addr.poolContract': 'Kontrakt poolu',
      'addr.poolPage': 'Stránka poolu',
      'addr.txTotal': 'celkem {n}',
      'tx.confirmation': '{n} potvrzení',
      'addr.noTxs': 'Zatím žádné transakce',
      'net.live': 'Živě',
      'net.syncing': 'Synchronizuje se',
      'net.waiting': 'Čeká na bloky',
      'net.currency': 'Měna',
      'net.decimals': '{n} desetinných míst',
      'net.genesis': 'Genesis blok',
      'net.thisNode': 'Tento uzel',
      'net.blockTime': 'Doba bloku',
      'net.target': 'cíl {s} s',
      'net.adjusts': 'obtížnost se upraví po každém bloku',
      'charts.span1h': 'za poslední hodinu',
      'charts.span24h': 'za posledních 24 hodin',
      'charts.span7d': 'za posledních 7 dní',
      'charts.span30d': 'za posledních 30 dní',
      'charts.since': 'od {date}',
      'charts.failedN': 'neúspěšných: {n}',
      'charts.failedDesc': 'bez podílů poolů po rozvětvení řetězu',
      'charts.reorgShares': 'Podíly poolů po rozvětvení',
      'charts.reorgDesc': 'podíly k bloku, který prohrál souboj o místo v řetězu, nejde o chybu sítě',
      'charts.reorgN': 'podílů poolů po rozvětvení: {n}',
      'p2p.history': 'Dřívější obchody',
      'p2p.stDone': 'Dokončený',
      'p2p.stOff': 'Nedokončený',
      'p2p.colTrade': 'Obchod',
      'charts.avgPer': 'průměr za {step}',
      'charts.maxPer': 'nejdelší za {step}',
      'charts.sumPer': 'za {step}',
      'charts.utilDesc': '% limitu gasu bloku',
      'charts.activeDesc': 'které poslaly transakci',
      'charts.feesDesc': '{coin}, vše těžařům',
      'charts.avgFeeDesc': '{coin} za transakci',
      'charts.highAt': 'nejvýš {v}, {at}',
      'charts.noneIn': 'žádné {span}',
    },
    en: {
      'p2p.mineTitle': "My P2P trades",
      'p2p.journal': 'The browser cannot read or save trade progress. Nothing was sent. Check site storage without clearing site data.',
      'p2p.mineSub': "The P2P market is no longer on this website. Here you finish trades you have started and take back coins locked in your offers.",
      'p2p.connectMine': "Connect the wallet you traded with to see your trades, offers and locked coins.",
      'p2p.prevMine': "Earlier trades and offers, also those from older versions of the app, are on the previous exchange.",
      'p2p.prevHereMine': "You are looking at the previous exchange. You can finish your trades and cancel your offers here.",
      'bell.emptyMine': "No trade is waiting for you.",
      'p2p.stepReserved': "Reserved", 'p2p.stepCounter': "{symbol} locked", 'p2p.stepQu': "{coin} locked", 'p2p.stepDone': "Done", 'p2p.yourTurn': "Your turn", 'p2p.theirTurn': "Waiting for the other side", 'p2p.problem': "Needs attention", 'p2p.left': "{time} left", 'bell.title': "Notifications", 'bell.open': "Open P2P", 'bell.empty': "Nothing waits for you on the P2P market.", 'bell.lockQu': "The buyer locked {other} {symbol} for you. Lock {qu} {coin} to continue.", 'bell.commit': "Someone took your buy offer: {qu} {coin} for {other} {symbol}. Confirm the trade.", 'bell.lockOther': "Lock {other} {symbol} on {network} to get {qu} {coin}.", 'bell.claimQu': "The seller locked {qu} {coin} for you. Claim it.", 'bell.claimOther': "The buyer claimed the {coin}. Claim your {other} {symbol}.", 'bell.refundQu': "The buyer did not claim {qu} {coin}. Take it back.", 'bell.buyerComing': "Someone is buying {qu} {coin} from you for {other} {symbol}. Waiting for them to lock the {symbol}.", 'bell.waitSeller': "Your {symbol} is locked. Waiting for the seller to lock {qu} {coin}.", 'bell.waitClaim': "Your {coin} is locked. Waiting for the buyer to claim it.", 'bell.waitCommit': "You took a buy offer for {qu} {coin}. Waiting for the buyer to confirm the trade.",
      'p2p.ohlc': 'O {o} · H {h} · L {l} · C {c}', 'p2p.candleVol': 'Volume {v} · {n} trades', 'p2p.live': 'Updates with every block', 'p2p.interval': 'Candle interval', 'p2p.range': '24h range', 'p2p.tradesShort': 'Trades',
      'p2p.checkPrevious': 'Waiting for {network} to verify the previous step. No new lock will be sent.',
      'p2p.refundDeposit': 'If unclaimed, refund to the offer deposit from {time}. Withdraw after the deposit unlocks.',
      'p2p.refundWallet': 'If unclaimed, refund to your wallet from {time}.',
      'p2p.feeReserve': 'Estimated fee reserve · {qu} {coin} + {bnb} BNB',
      'p2p.sellerHistory': 'Recent sales after a reported payment lock · QU locked {locked} · expired without QU {expired}',
      'p2p.newOffer': 'New offer', 'p2p.youGet': 'You receive {get}', 'p2p.youPayGet': 'You pay {pay} and receive {get}', 'p2p.youGetFor': 'You receive {get} for {give}', 'p2p.noTradesHint': 'Every finished swap shows here with its price, both amounts and the two transactions.', 'p2p.title': 'P2P market', 'p2p.postCost': 'posting costs only the network fee', 'p2p.pairNote': '{symbol} on {network}', 'p2p.tradesTitle': 'Trades', 'p2p.done': 'Completed', 'p2p.how1t': 'An offer and a taker', 'p2p.how2t': 'Both sides lock', 'p2p.how3t': 'Claim with the secret', 'p2p.iSell': 'I sell {coin}', 'p2p.iBuy': 'I buy {coin}', 'p2p.amount': 'Amount of {coin}', 'p2p.price': 'Price of 1 {coin} in {symbol}', 'p2p.min': 'Smallest trade in {coin} (optional)', 'p2p.valid': 'Offer valid for', 'p2p.d1': '1 day', 'p2p.d7': '7 days', 'p2p.d30': '30 days', 'p2p.d90': '90 days', 'p2p.totalIs': 'Total {amount} {symbol}', 'p2p.post': 'Post offer', 'p2p.posted': 'The offer is in the order book.', 'p2p.postNoteSell': 'The {coin} is not locked now. You lock it once a buyer has locked {symbol}, so keep it in your wallet.', 'p2p.postNoteBuy': 'When someone takes the offer, you lock {symbol} on {network}. Have it ready there with a little {gas} for the fee.', 'p2p.badNumber': 'Enter the amount and the price.', 'p2p.mine': 'My trades', 'p2p.myOffers': 'My offers', 'p2p.connectHint': 'Connect a wallet to see your offers and trades and to trade.', 'p2p.connect': 'Connect wallet', 'p2p.noMine': 'No trades yet.', 'p2p.cancel': 'Cancel', 'p2p.cancelled': 'The offer is cancelled.', 'p2p.sideSell': 'Sell', 'p2p.sideBuy': 'Buy', 'p2p.until': 'Valid until', 'p2p.youBuy': 'You buy {qu} {coin} for {other} {symbol}', 'p2p.youSell': 'You sell {qu} {coin} for {other} {symbol}', 'p2p.sBuyCommit': 'Someone took your buy offer. Confirm the trade by {time}.', 'p2p.aCommit': 'Confirm trade', 'p2p.sLockOther': 'Step 2 of 3: lock {other} {symbol} on {network} by {time}. The seller gets it only if you get the {coin}.', 'p2p.aLockOther': 'Lock {symbol}', 'p2p.sReport': 'The {symbol} is locked. It remains to record it on Quinvium so the seller sees it.', 'p2p.aReport': 'Finish step 2', 'p2p.sending': 'This step’s transaction is sent and waits for a block. Do not click anything else; the card moves on by itself.', 'p2p.oneStep': 'Another step is still running. Wait until it ends, then continue.', 'p2p.sCheckLock': 'Your {symbol} lock sent from this browser is not visible on {network} yet. The button checks it again and records it on Quinvium (by {time}).', 'p2p.lockUnread': '{network} is not answering right now, so nothing was locked or sent. Try again in a moment.', 'p2p.sWaitSellerLock': 'Waiting for the seller to lock {coin} by {time}.', 'p2p.sClaimQu': 'Step 3 of 3: the seller has locked the {coin}. Claim it by {time}.', 'p2p.aClaimQu': 'Claim {coin}', 'p2p.sLateQu': 'The time to claim the {coin} is over; it goes back to the seller.', 'p2p.sDoneBuy': 'Done, {qu} {coin} is in your wallet.', 'p2p.sDoneSell': 'Done, {other} {symbol} is in your wallet on {network}.', 'p2p.sDoneQu': 'The buyer has claimed the {coin}.', 'p2p.sWaitCommit': 'Waiting for the buyer to confirm the trade (until {time}).', 'p2p.sWaitOther': 'Waiting for the buyer to lock {other} {symbol} for you (until {time}). The {coin} stays in your wallet until then.', 'p2p.sLockQu': 'The buyer has locked {other} {symbol} for you until {until}. Now lock {qu} {coin} (by {time}).', 'p2p.aLockQu': 'Lock {coin}', 'p2p.sBadLock': 'The buyer’s {symbol} lock does not match ({why}). Do not lock the {coin}.', 'p2p.why.missing': 'lock not found', 'p2p.why.recipient': 'another recipient', 'p2p.why.token': 'another token', 'p2p.why.amount': 'smaller amount', 'p2p.why.hash': 'another secret', 'p2p.why.time': 'deadline too short', 'p2p.sWaitClaim': 'Waiting for the buyer to claim the {coin} (until {time}). That reveals the secret for your {symbol}.', 'p2p.sRefundQu': 'The buyer did not claim the {coin}. Take it back.', 'p2p.aRefundQu': 'Take back {coin}', 'p2p.sClaimOther': 'The buyer has claimed the {coin}. Claim {other} {symbol} by {time}.', 'p2p.aClaimOther': 'Claim {symbol}', 'p2p.sLateOther': 'The time to claim the {symbol} is over.', 'p2p.sExpired': 'The reservation has expired; the offer gets its amount back.', 'p2p.aRelease': 'Release reservation', 'p2p.sReleased': 'The trade did not finish and the reservation is released.', 'p2p.sFailed': 'The trade did not finish; the {coin} went back to the seller.', 'p2p.sFailedSeller': 'The trade did not finish; the {coin} is back in your wallet.', 'p2p.sRefundOther': 'Your {other} {symbol} is locked until {time}; then you take it back.', 'p2p.sRefundOtherNow': 'Take back your {other} {symbol}.', 'p2p.aRefundOther': 'Take back {symbol}', 'p2p.sRefundedOther': 'The {symbol} is back.', 'p2p.noSecret': 'The secret key of this trade is not in this browser. Without it you cannot claim the {coin}; locked {symbol} comes back after the deadline.', 'p2p.secretNote': 'The secret key is only in this browser. Do not clear the browser data until the trade ends, or copy the key.', 'p2p.copySecret': 'Copy secret key', 'p2p.copied': 'Copied', 'p2p.take': 'Take offer', 'p2p.takeTitle': 'Offers at {price} {symbol}', 'p2p.maker': 'Offered by', 'p2p.remaining': 'Available', 'p2p.minShort': 'Minimum', 'p2p.choose': 'Choose', 'p2p.yours': 'yours', 'p2p.takeBuy': 'Buy {coin}', 'p2p.takeSell': 'Sell {coin}', 'p2p.takeNoteBuy': 'The trade is reserved for 2 hours. Then you lock {symbol} on {network}; have a little {gas} there for the fee.', 'p2p.takeNoteSell': 'The trade is reserved. The buyer locks {symbol}, then you lock the {coin}. Until then the {coin} stays in your wallet.', 'p2p.taken': 'The trade is reserved. Continue in My trades.', 'p2p.noTrading': 'Trading this pair starts once the contract is deployed on {network} too.', 'p2p.lowOther': 'You do not have enough {symbol} on {network}: you have {have}.', 'p2p.overBalance': 'This wallet can offer at most {max} {coin}: what it holds less the network fees and your other open offers.', 'p2p.postNoteSellHeld': 'The {coin} goes into the exchange contract now and stays locked there until the offer expires; it cannot be cancelled earlier. A buyer’s trade is paid from it, and what nobody takes you take back after that.', 'p2p.postNoteBuyHeld': 'The {symbol} goes into a deposit on {network} now and stays locked until the offer expires; it cannot be cancelled earlier. Trades are paid from it, and you take back the rest after that. Have a little {gas} there for the fees.', 'p2p.locked': 'Locked', 'p2p.lockedUntil': 'Locked until {time}; it cannot be cancelled earlier.', 'p2p.takeBack': 'Take back', 'p2p.deposits': 'Deposits on {network}', 'p2p.depositsNote': '{symbol} in deposits that no open offer pays from. Once a deposit unlocks, withdraw it back to your wallet.', 'p2p.depositId': 'Deposit #{id}', 'p2p.unlocks': 'Unlocks', 'p2p.withdraw': 'Withdraw', 'p2p.withdrawn': 'The {symbol} is back in your wallet on {network}.', 'p2p.takenBack': 'What nobody took is back in your wallet.', 'p2p.noDeposit': 'The deposit that pays for this offer on {network} does not hold enough {symbol}, so nothing was locked.', 'p2p.sWaitOtherHeld': 'Waiting for the buyer to lock {other} {symbol} for you (until {time}). Your {coin} waits in the offer until then.', 'p2p.sFailedOffer': 'The trade did not finish; the {coin} is back in your offer, or in your wallet if the offer has ended.', 'p2p.noBalance': 'The balance of this wallet could not be read, so the offer was not posted. Try again in a moment.', 'p2p.prevOffers': 'Open offers on the previous exchange: {n}. Older versions of the apps still post new ones there.', 'p2p.prevShow': 'Show them', 'p2p.prevHere': 'You are looking at the previous exchange. You can still take, cancel and finish offers here.', 'p2p.prevBack': 'Back to the current exchange', 'p2p.lowGas': 'The network fee on {network} needs about {need} {gas}, but this wallet has only {have} {gas}. Send a little {gas} to it on {network} and try again.', 'p2p.clickHint': 'Click a price to take an offer', 'p2p.working': 'Confirm in your wallet…', 'p2p.switching': 'Switching the wallet to {network}…', 'p2p.signing': 'Sign in your wallet; it costs nothing…', 'p2p.handed': 'Signed and handed to the network. The seller sends the step and takes the {fee} {coin} fee from the {coin} you receive.', 'p2p.sWaitTakeSent': 'Your signature waits for the seller to send it (until {time}). Then you lock the {symbol}.', 'p2p.sTakeExpired': 'The seller did not send your signature in time and no trade was made. Nothing was locked.', 'p2p.sWaitReportSent': 'The {symbol} lock is signed and waits for the seller to record it on Quinvium (until {time}).', 'p2p.sWaitClaimSent': 'Claiming the {coin} is signed and waits for someone to send it (until {time}). Better send it yourself now; the fee takes a little {coin}.', 'p2p.relayHead': 'Sale of {qu} {coin}', 'p2p.relayTake': 'A buyer with no {coin} for the fee took your offer and signed it (valid until {time}). Send their step; when the trade completes you get {fee} {coin}.', 'p2p.relayReport': 'The buyer locked {other} {symbol} and signed it. Record it on Quinvium for them; when the trade completes you get {fee} {coin}.', 'p2p.relayClaim': 'The buyer signed the claim of the {coin}. Send it, you get {fee} {coin}, and right after that you claim your {symbol}.', 'p2p.aRelay': 'Send for the buyer', 'p2p.noTrusted': 'The main node does not answer right now, and this step is not left to a community node. Nothing was sent. Try again later, or add your own node on the Network page.', 'p2p.notConfirmed': 'The main node shows this trade differently, so nothing was sent. Reload the page and check the trade.', 'p2p.needQu': 'To buy, this wallet needs about {fee} {coin} for the fees on Quinvium. Buying with no {coin} at all is paused until the next version of the exchange.', 'p2p.needQuClaim': 'Claiming needs about {fee} {coin} in this wallet for the fee. Send a little {coin} to it and try again; if you do not claim, your locked {symbol} comes back after the deadline.',
      'p2p.offers': 'Offers', 'p2p.offerCount': 'Offers: {n}', 'p2p.showAll': 'Show all price levels ({n})', 'p2p.showLess': 'Show less', 'p2p.spread': 'bid/ask spread {p} %', 'p2p.tradesTotal': '{n} in total',
      'nav.p2p': 'P2P', 'p2p.sub': 'People swap {coin} directly from their wallets. They set the price themselves and only contracts hold the coins, never an operator.', 'p2p.notReady': 'P2P exchange is not running on this network yet', 'p2p.notReadyBody': 'The contracts are finished and tested. They switch on once deployed to this network.', 'p2p.deployTitle': 'Deploy the P2P exchange contract', 'p2p.deployHint': 'Anyone can deploy it with one transaction. It has no owner, takes no fees and cannot be stopped.', 'p2p.deploy': 'Deploy contract', 'p2p.deployed': 'The contract is deployed. Its address enters the Explorer with the next update.', 'p2p.noPairs': 'No trading pair is set up yet.', 'p2p.chartNote': 'The chart shows only swaps users actually completed. Quinvium does not set the price and is not an exchange.', 'p2p.chartEmpty': 'The chart fills up with the first completed trade.', 'p2p.trades': 'Completed trades', 'p2p.noTrades': 'No completed trade yet.', 'p2p.asks': 'Offers to sell', 'p2p.bids': 'Offers to buy', 'p2p.noOffers': 'No open offer.', 'p2p.open': 'Open offers', 'p2p.total': 'Total', 'p2p.videos': 'Video guides', 'p2p.videoTrade': 'A whole trade, step by step', 'p2p.videoRefund': 'Take back locked USDT on BscScan', 'p2p.videoNote': 'Spoken in English, with subtitles.', 'p2p.howTitle': 'How a swap works', 'p2p.how1': 'Sellers and buyers set their own price. A specific person takes an offer; nothing is matched automatically.', 'p2p.how2': 'The buyer locks {symbol} on {network}, then the seller locks {coin} on Quinvium, both under the hash of the same secret.', 'p2p.how3': 'The buyer claims {coin} with the secret and so reveals it. The seller uses it to claim {symbol}. If one side does not finish, the coins go back after the deadline.', 'p2p.contract': 'Contract',
      'nav.swap': 'Swap', 'swap.sub': 'Instant token exchange through liquidity pools. The rate comes from the pool reserves and a contract holds the coins, not an operator.', 'swap.notReady': 'Swap is not running on this network yet', 'swap.notReadyBody': 'The contracts are finished and tested. They switch on once deployed to this network.', 'swap.tabSwap': 'Swap', 'swap.tabPools': 'Liquidity', 'swap.from': 'From', 'swap.to': 'To', 'swap.balance': 'Balance', 'swap.max': 'Max', 'swap.rate': 'Rate', 'swap.impact': 'Price impact', 'swap.min': 'You receive at least', 'swap.fee': 'Pool fee', 'swap.route': 'Route', 'swap.slippage': 'Slippage tolerance', 'swap.go': 'Swap', 'swap.noPool': 'There is no pool for this pair yet.', 'swap.enter': 'Enter an amount', 'swap.same': 'Choose two different tokens.', 'swap.done': 'Swap complete.', 'swap.high': 'High price impact: the pool is small for this amount.', 'swap.flip': 'Flip', 'swap.pair': 'Pair', 'swap.reserves': 'Reserves', 'swap.share': 'My share', 'swap.noPools': 'There are no pools yet.', 'swap.add': 'Add liquidity', 'swap.addHelp': 'Providers earn the 0.3% fee from every swap according to their share. If the rate moves, the deposit can be worth less than simply holding the coins.', 'swap.tokenA': 'First token', 'swap.tokenB': 'Second token', 'swap.amountA': 'First token amount', 'swap.amountB': 'Second token amount', 'swap.added': 'Liquidity is in the pool.', 'swap.remove': 'Withdraw all', 'swap.removed': 'Liquidity withdrawn.', 'swap.test': 'On testnet tokens have no value and rates are only examples.',
      'swap.searchToken': 'Name, symbol or address', 'swap.pickToken': 'Select a token', 'swap.pay': 'You pay', 'swap.receive': 'You receive', 'swap.noFunds': 'Not enough {symbol}', 'swap.noTrades': 'No swaps yet.', 'swap.chartEmpty': 'The chart fills up with the first swap.', 'swap.trades': 'Recent swaps', 'swap.buy': 'Buy', 'swap.sell': 'Sell', 'swap.priceUnit': '{quote} per 1 {base}', 'swap.change': '24h change', 'swap.volume': '24h volume', 'swap.count': '24h swaps', 'swap.viaHub': 'There is no direct pool for this pair, the swap goes through {coin}. Shown below is the pool it uses.', 'swap.priceChart': 'Price history', 'swap.pools': 'Liquidity pools', 'swap.poolShare': 'Pool share', 'swap.newPool': 'New pool, this deposit sets the rate', 'swap.removeShort': 'Withdraw', 'pools.split': 'Network hashrate distribution', 'pools.soloMore': '{n} more solo miners', 'pools.soloHint': 'mining on their own without a pool; all of them are listed under Miners', 'pools.activeNow': 'Mining (block in the last hour)', 'pools.idleNow': 'No block in the last hour', 'pools.solo': 'Solo miners', 'pools.soloCount': 'solo addresses: {n}', 'pools.soloOne': 'solo miner', 'pools.stratumOne': 'Stratum pool, paid out by its operator', 'pools.stratumHint': 'Rewards go to the operator’s wallet and the operator pays miners. Unlike a contract pool, you have to trust the operator.', 'pools.topNow': 'Largest share, last hour', 'pools.top': 'Largest share', 'pools.count': 'Pools', 'pools.hash': 'Average hashrate', 'pools.warn': '{name} has {p} % of the hashrate in the last hour. A majority can rewrite the latest blocks.', 'pools.splitNote': 'Calculated from mined blocks and their difficulty. The reward recipient is written in the block, so nobody can fake a share.', 'tokens.cap': 'Market value', 'tokens.search': 'Search tokens', 'tokens.count': 'Verified tokens', 'tokens.countSub': 'excluding the main coin', 'tokens.totalLiq': 'Total liquidity', 'tokens.liqSub': 'in pools with the main coin', 'tokens.totalTransfers': 'Token transfers', 'tokens.transfersSub': 'all time', 'tokens.priced': 'Tokens with a price', 'tokens.pricedSub': 'have a pool in Swap', 'bridge.transfer': 'Transfer', 'bridge.rate': 'Rate', 'bridge.time': 'Transfer time', 'bridge.timeEvm': 'usually a few minutes', 'bridge.timeBtc': 'usually an hour', 'bridge.closed': 'Not available yet', 'bridge.routes': 'Routes', 'bridge.routeCount': 'Routes', 'bridge.routeWay': 'Direction', 'bridge.minShort': 'Minimum', 'bridge.validators': 'Validators', 'bridge.validatorsSub': 'signatures required', 'bridge.stateLabel': 'Status', 'bridge.stateOpen': 'Running', 'bridge.stateClosed': 'In preparation', 'bridge.delay': 'Large transfers', 'bridge.delayValue': 'wait 24 h', 'bridge.delaySub': 'a guardian can stop them', 'bridge.backed': 'backed by the original', 'bridge.bothWays': 'both directions', 'bridge.viaDeposit': 'through a deposit address', 'bridge.recipientSelf': 'My address', 'nav.blockchain': 'Blockchain', 'nav.more': 'More', 'home.title': 'Quinvium Explorer', 'home.stalled': 'Nobody is mining right now, so the hashrate is zero. Latest block: {t}.', 'home.next': 'Next block', 'home.target': 'target {n} s', 'search.go': 'Search', 'charts.viewTable': 'Table', 'charts.peak': 'Peak hashrate', 'tokens.native': '{coin} · native coin', 'tokens.price': 'Price', 'tokens.liquidity': 'Liquidity', 'tokens.holders': 'Holders', 'tokens.transfers': 'Transfers', 'tokens.contract': 'Contract', 'tokens.decimals': 'Decimals', 'tokens.noPrice': 'The price comes from a pool with Quinvium in Swap. Until one exists, the token has no known price.', 'tokens.noPool': 'no pool yet', 'tokens.mint': 'Mint', 'tokens.burn': 'Burn', 'tokens.notListed': 'Not verified', 'tokens.partial': 'These figures cover only part of the addresses, this token has too many.', 'nav.tokens': 'Tokens', 'nav.bridge': 'Bridge', 'tokens.sub': 'Verified tokens on this network. Anyone can create a token with the same name, the address on this list is what counts.', 'tokens.none': 'There are no verified tokens on this network yet.', 'tokens.ready': 'The network is ready for stablecoins such as USDT, USDC and USD1. An issuer can launch its token directly here, or it can arrive through the bridge backed 1:1 by the original.', 't.kind': 'Kind', 't.token': 'Token', 't.supply': 'Supply', 't.issuer': 'Issuer', 'tokens.kind0': 'Issued', 'tokens.kind1': 'Bridged', 'tokens.kind2': 'Community', 'tokens.check': 'Check a token', 'tokens.checkHelp': 'Paste a token address to see whether it is on the list.', 'tokens.address': 'Token address', 'tokens.verify': 'Check', 'tokens.listed': 'Verified token: {issuer}', 'tokens.unlisted': 'This token is not on the list. Its name and symbol prove nothing.', 'tokens.badAddress': 'Invalid address.', 'bridge.sub': 'Move coins between Quinvium and other networks.', 'bridge.notReady': 'The bridge is not running on this network yet', 'bridge.notReadyBody': 'The contracts and validator software are ready and tested. The bridge opens once independent validators are running and an independent audit is done.', 'bridge.planned': 'Prepared routes, both directions', 'bridge.onAether': 'On Quinvium', 'bridge.needsValidators': 'Waiting for validators', 'bridge.howTitle': 'How the bridge works', 'bridge.how1': 'On the source network your coins are locked in a contract, for Bitcoin at a multisig address.', 'bridge.how2': 'Validators confirm the transfer once it is deep enough in the chain.', 'bridge.how3': 'On the destination network you receive a token backed 1:1. On the way back the token is burned and the original is released.', 'bridge.trust': 'The bridge is only as safe as its validators are independent. A transfer needs {threshold} of {count}. Large amounts wait 24 hours and a guardian can stop them.', 'bridge.out': 'From Quinvium', 'bridge.in': 'To Quinvium', 'bridge.asset': 'What and where', 'bridge.amount': 'Amount', 'bridge.recipient': 'Recipient', 'bridge.recipientBtc': 'Bitcoin address', 'bridge.send': 'Bridge', 'bridge.min': 'At least {min} {symbol}', 'bridge.sent': 'Transfer sent. Validators will confirm it and the coins will arrive on the destination network.', 'bridge.deposit': 'Your deposit address', 'bridge.depositHelp': 'This address belongs only to you. Send Bitcoin to it from any wallet or exchange. After {n} confirmations {symbol} is credited on Quinvium.', 'bridge.getAddress': 'Get deposit address', 'bridge.paused': 'The bridge is temporarily stopped.', 'bridge.history': 'My transfers', 'bridge.noHistory': 'No transfers yet.', 'bridge.waiting': 'Waiting for confirmation', 'bridge.done': 'Delivered', 'bridge.btcWaiting': 'Bitcoin payout', 'bridge.to': 'To', 'bridge.badBtc': 'This address does not belong to the Bitcoin {net} network.', 'bridge.noRoutes': 'No route is open on this network yet.',
      'nav.pools': 'Pools', 'pools.sub': 'A pool combines the power of many miners. Rewards go to a contract that splits them by proven work, so the operator cannot touch them.', 'pools.pending': 'Pools start on this network at block {block}, {blocks} blocks to go.', 'pools.none': 'There are no pools yet. Create the first one.', 'pools.name': 'Name', 'pools.fee': 'Fee', 'pools.window': 'Rewards split over', 'pools.paid': 'Paid to miners', 'pools.minutes': '{n} min', 'pools.create': 'Create a pool', 'pools.createSub': 'The fee and the split rules cannot be changed after creation. Miners can see that, so they do not have to trust you.', 'pools.fName': 'Pool name', 'pools.fUrl': 'Server address miners connect to (http://…)', 'pools.fFee': 'Fee in percent, at most 5', 'pools.fRound': 'Round length in blocks', 'pools.fWindow': 'How many recent rounds share a reward', 'pools.created': 'The pool is ready', 'pool.waiting': 'Waiting to be split', 'pool.reserved': 'Owed to miners, awaiting payout', 'pool.operator': 'Operator', 'pool.opFee': 'Fee to withdraw', 'pool.server': 'Pool server', 'pool.rounds': 'Recent rounds', 'pool.round': 'Round', 'pool.work': 'Work', 'pool.status': 'Status', 'pool.settled': 'Split', 'pool.open': 'Running', 'pool.connect': 'How to connect', 'pool.connectApp': 'In the Quinvium app open Mining, Mining settings and choose this pool.', 'pool.connectAsic': 'ASICs and other miners: use the Stratum address below, the user name is your address with a device name, any password works.', 'pool.stratum': 'Stratum', 'pool.login': 'User name', 'pool.yourAddress': '0xYOUR_ADDRESS.device', 'pool.mine': 'Miner status', 'pool.lookup': 'Miner address', 'pool.check': 'Show', 'pool.pendingAmount': 'Ready to withdraw', 'pool.share': 'Share of the window', 'pool.paidTo': 'Paid so far', 'pool.claim': 'Withdraw', 'pool.feeWithdraw': 'Withdraw fee', 'pool.setUrl': 'Save server address', 'pool.notPool': 'This address is not a pool from the network factory. Do not mine to it.', 'pool.safe': 'This pool was created by the network factory, so its split rules are verified and the operator cannot change them.', 'pool.noServer': 'The operator has not published a server address.', 'pool.unsafeUrl': "This pool's server address contains unusual characters, so no commands are shown. Check the operator before you mine.",
      'time.now': 'just now', 'time.ago': '{t} ago', 'foot.peers': 'peers', 'bridge.refunding': 'Cancelled, returning', 'bridge.refunded': 'Returned to sender', 'x.prev': '← Previous', 'x.next': 'Next →', 'f.resultsMore': 'Results: more than {n}', 'miners.sub': 'Everyone who has ever mined a block, over the whole history of the network. A pool is one reward address.', 'miners.total': 'Reward addresses (all time)', 'miners.active': 'Active in 24 h', 'miners.blocks': 'Mined blocks', 'miners.byBlocks': 'By blocks', 'miners.byLast': 'By latest activity', 'miners.find': 'Find a miner by address', 'miners.rank': 'Rank {rank} of {total}. Blocks: {blocks}, share {share}.', 'miners.notFound': 'This address has not mined a block yet.', 'miners.first': 'First block', 'mp.sub': 'Transactions waiting to be written into a block. Miners take the highest tips first.', 'mp.count': 'Waiting', 'mp.countSub': 'the queue holds {max}', 'mp.size': 'Queue size', 'mp.tip': 'Median tip', 'mp.tipRange': '{min} to {max} gwei', 'mp.oldest': 'Waiting longest', 'mp.byFee': 'By tip', 'mp.waiting': 'Waiting', 'mp.tipCol': 'Tip (gwei)', 'mp.state': 'Status', 'mp.ready': 'Next block', 'mp.gap': 'Missing nonce {n}', 'mp.low': 'Fee too low', 'tx.status': 'Status', 'tx.confirmations': '{n} confirmations', 'tx.time': 'Time', 'tx.tokens': 'Token transfers', 'tx.gasPrice': 'Gas price', 'tx.gasPriceParts': 'base {base} + tip {tip} gwei', 'tx.maxFee': 'Max fee', 'tx.gasUse': 'Gas used and limit', 'tx.position': 'Nonce and position', 'tx.positionValue': 'nonce {nonce}, transaction {index} in the block', 'tx.events': 'Events', 'tx.input': 'Input data', 'tx.format': 'Format', 'tx.created': 'Created contract', 'tx.unlimited': 'unlimited', 'tx.failedNote': 'The transaction failed, so nothing was transferred. The amount and any tokens stayed with the sender; only the fee for the gas used was paid.', 'tx.gap': 'This transaction waits for an earlier one from the same address with nonce {n}, which the network does not have. Until it arrives, this one cannot be mined. The wallet probably believes it was sent: in MetaMask, Settings → Advanced → Clear activity tab data and sending again fixes it.', 'tx.low': 'The max fee is below the network base fee. The transaction waits until the base fee drops, or speed it up in your wallet.', 'tx.noMiner': 'Nobody is mining right now. The transaction confirms with the next mined block.', 'tx.unknown': 'Unknown', 'charts.blockCount': 'Blocks', 'blk.minerReward': 'Miner reward', 'addr.lastSent': 'Latest transaction sent', 'addr.firstSent': 'First transaction sent', 'addr.fundedBy': 'Funded by', 'blk.gasUsed': 'Gas used', 'blk.gasLimit': 'Gas limit', 'blk.baseFee': 'Base fee per gas', 'charts.active': 'Active addresses', 'charts.fees': 'Transaction fees', 'charts.avgFee': 'Average fee', 'charts.contracts': 'Contracts deployed', 'charts.failed': 'Failed transactions', 'charts.transfers': 'Token transfers', 'charts.util': 'Network utilization', 'home.chart': 'Transaction history in 14 days', 'home.final': 'finalized', 'home.gas': 'Gas price now', 'home.gasParts': 'base {base} + tip: slow {slow}, normal {normal}, fast {fast} gwei', 'home.latestBlocks': 'Latest blocks', 'home.latestTxs': 'Latest transactions', 'home.miner': 'Miner', 'home.rewardTitle': 'block reward plus all fees, nothing is burned', 'home.safe': 'Last safe block', 'home.tps': '{tps} TPS, {day} in 24 h', 'home.txs': 'Transactions', 'home.txsIn': '{n} txns in {s} secs', 'home.txsOnly': '{n} txns', 'm.avgFee24': 'Average fee (24h)', 'm.blocks24': '{n} blocks in 24 h', 'm.fees24': 'Network fees (24h)', 'm.finalNote': 'finalized {n}', 'm.pending1h': 'Pending (last hour)', 'm.pendingAll': '{n} in the queue', 'm.poolBlocks24': 'Blocks by pools (24h)', 'm.poolShare': '{p} of all blocks, the rest solo miners', 'm.rewards24': 'Miner rewards (24h)', 'm.rewardsNote': 'block rewards and fees, nothing is burned', 'm.safe': 'Last safe block', 'm.tps': '{tps} per second', 'm.txs24': 'Transactions (24h)', 'm.util24': 'Network utilization (24h)', 't.method': 'Method', 'tx.openDetail': 'Transaction details →', 'tx.preview': 'Quick preview', 'tx.previewTitle': 'Transaction', 'pool.operatorNote': 'created the pool and receives a {fee} fee from every split', 'pool.payer': 'Share fees paid by', 'pool.payerNote': 'the pool server account, balance {value}. When it runs out, shares stop being recorded.', 'pool.money': 'Pool accounts', 'pool.rewards': 'Block rewards', 'pool.rewardBlocks': '{n} blocks mined', 'pool.feeTotal': 'Operator fee in total', 'pool.feeParts': '{owed} to withdraw, {withdrawn} withdrawn', 'pool.miners': 'Miners in the pool window', 'pool.minersSub': 'shares from the last {n} min', 'pool.miner': 'Miner', 'pool.sharesCol': 'Shares', 'pool.lastShare': 'Last share', 'pool.noMiners': 'Nobody has sent a share in the pool window yet.', 'pool.devices': 'Connected devices', 'pool.devicesSub': '{n} connected now', 'pool.device': 'Device', 'pool.hashrate': 'Hashrate', 'pool.seen': 'Last seen', 'pool.noDevices': 'No device is connected right now.', 'pool.minersNow': 'Miners in the window', 'pool.minersLast': 'Miners in the last {n} min', 'addr.poolNote': 'This is the contract of the mining pool {name}. It receives block rewards straight from the network and pays miners inside the contract, so they are not in the transaction list or in the totals received and sent in transactions.', 'addr.poolNumbers': 'It mined {blocks} blocks for {income} and paid {paid} to miners.', 'addr.poolOpen': 'Pool overview →', 'addr.pools': 'Operates pools', 'addr.poolFeeOwed': 'Fee to withdraw', 'type.transfer': 'Transfer', 'type.tokenTransfer': 'Token transfer', 'type.approve': 'Token approval', 'type.mint': 'Token mint', 'type.swap': 'Swap', 'type.liqAdd': 'Add liquidity', 'type.liqRemove': 'Remove liquidity', 'type.bridgeOut': 'Bridge: send', 'type.bridgeIn': 'Bridge: delivery', 'type.bridgeCancel': 'Bridge: cancellation', 'type.bridgeSign': 'Bridge: validator signature', 'type.wrap': 'Wrap coin', 'type.unwrap': 'Unwrap coin', 'type.poolShare': 'Pool: miner share', 'type.poolPayout': 'Pool: payout', 'type.poolCreate': 'Pool created', 'type.name': '.qu name', 'type.notary': 'Notary record', 'type.escrow': 'Escrow', 'type.tokenCreate': 'Token created', 'type.create': 'Contract deployment', 'type.call': 'Contract call', 'dir.out': 'Sent', 'dir.in': 'Received', 'dir.self': 'To self', 'sum.transfer': '{amount} to {to}', 'sum.approve': '{who} may spend {amount}', 'sum.mint': '{amount} for {to}', 'sum.swap': '{from} → {to}', 'sum.swapMin': '{from} → at least {to}', 'sum.bridge': '{amount} to the {chain} network', 'addr.transfersTab': 'Token transfers', 'addr.noTransfers': 'This address has not sent or received any token yet.', 'addr.counterparty': 'Counterparty', 'tx.unknownNote': 'The node does not know this transaction. Either it has not arrived yet, or the queue dropped it, for example after six hours of waiting. Until it is in a block, nothing has been transferred: the coins and tokens stay in the sender’s account. The Quinvium wallet sends it again by itself; in MetaMask, speed it up or send it again.', 'tx.next': 'Waiting for the next block, usually within {n} s.', 'blk.final': 'Final', 'blk.confirmed': 'Confirmed', 'blk.totalDifficulty': 'Total difficulty', 'blk.extra': 'Extra data', 'blk.none': 'This block has no transactions.', 'blk.gasOf': '{used} of {limit} ({pct})', 'swap.impactWarn': 'The pool is small for this amount. You would receive {p} less than the current rate. About {max} {symbol} stays within a 5% loss.', 'swap.impactAck': 'I understand and want to swap anyway', 'wallet.addToken': 'Add {symbol} to wallet', 'wallet.tokenAdded': '{symbol} is in your wallet.', 'foot.about': 'Explorer for the Quinvium network: blocks, transactions, addresses, tokens and mining. Data comes straight from the node.', 'foot.tools': 'Tools', 'foot.status': 'Network status', 'foot.top': 'Back to top', 'foot.node': 'node {v}', 'tx.function': 'Function',
      'f.all': 'All', 'f.filter': 'Filters', 'f.range': 'Period', 'f.r1h': 'Last hour', 'f.r24h': '24 hours', 'f.r7d': '7 days', 'f.r30d': '30 days', 'f.rCustom': 'Custom', 'f.from': 'From', 'f.to': 'To', 'f.time': 'Time', 'f.miner': 'Miner', 'f.address': 'Address', 'f.content': 'Content', 'f.withTx': 'With transactions', 'f.emptyOnly': 'Empty', 'f.order': 'Sort', 'f.newest': 'Newest first', 'f.oldest': 'Oldest first', 'f.kind': 'Type', 'f.status': 'Status', 'f.direction': 'Direction', 'f.in': 'Incoming', 'f.out': 'Outgoing', 'f.minValue': 'At least ({coin})', 'f.apply': 'Apply', 'f.reset': 'Clear filters', 'f.results': 'Results: {n}', 'f.none': 'Nothing matches these filters.', 'f.badAddress': 'That is not a valid address.', 'f.fromBlock': 'From block', 'f.toBlock': 'To block', 'x.page': 'Page {n} of {of}', 'addr.poolTab': 'Pool payouts', 'addr.poolTotal': 'Total from pools', 'addr.first': 'First seen', 'addr.last': 'Last active', 'addr.received': 'Received in transactions', 'addr.sent': 'Sent in transactions', 'addr.fees': 'Fees paid', 'addr.mined': 'Blocks mined', 'addr.code': 'Code size', 'addr.tokens': 'Tokens', 'addr.noTokens': 'This address has not held any tokens yet.', 'addr.qr': 'Address QR code', 'addr.failed': 'Failed transactions', 'token.symbol': 'Symbol', 'charts.sub': 'Network history for the selected period. Hover over a chart to see exact values.', 'charts.txs': 'Transactions', 'charts.gas': 'Gas used', 'charts.slowest': 'Slowest block', 'charts.empty': 'There are no blocks in this period.', 'charts.blocks': '{n} blocks, #{from} to #{to}', 'pools.advanced': 'Advanced settings', 'pools.nextTitle': 'What happens next', 'pools.next1': 'You confirm the creation in your wallet and the contract appears in a moment.', 'pools.next2': 'In the Quinvium app open Pools and start the pool server with the new contract address.', 'pools.next3': 'Send a small amount to the gas account, it pays for submitting shares and payouts.', 'wallet.copy': 'Copy address', 'wallet.copied': 'Address copied', 'wallet.view': 'View my address', 'wallet.disconnect': 'Disconnect', 'connect.title': 'Connect a wallet', 'connect.sub': 'Choose how you want to sign in. Your keys stay in your wallet, this page never sees them.', 'connect.browser': 'Browser wallet', 'connect.browserNote': 'In this browser', 'connect.found': 'Detected', 'connect.install': 'Install in your browser', 'connect.wcNote': 'Phone wallet with a QR code', 'connect.appHint': 'You can create or restore your own wallet in the Quinvium app.', 'connect.wcTitle': 'WalletConnect', 'connect.wcBody': 'Scan the code with your phone wallet.', 'connect.wcSetup': 'WalletConnect needs a Project ID from cloud.reown.com. It is free and not secret.', 'connect.wcSave': 'Save and continue', 'connect.wcMissing': 'The WalletConnect module could not be loaded.',
      'side.network': 'Network', 'nav.overview': 'Overview', 'nav.blocks': 'Blocks', 'nav.txs': 'Transactions', 'nav.apps': 'Apps',
      'nav.mempool': 'Pending', 'nav.richlist': 'Rich list', 'nav.network': 'Network', 'nav.charts': 'Charts', 'nav.miners': 'Miners',
      'nav.mining': 'Start mining', 'nav.api': 'Developers', 'search.ph': 'Block, transaction, address…', 'wallet.connect': 'Connect wallet',
      'wallet.close': 'Close', 'wallet.retry': 'Try again', 'wallet.cancelled': 'Wallet connection was closed.', 'wallet.switchBtn': 'Switch network', 'wallet.ready': 'Wallet connected to',
      'wallet.generic': 'Your wallet', 'wallet.genericOf': 'your wallet', 'wallet.waiting': 'Waiting for confirmation in your wallet…',
      'wallet.whereExt': 'No window? Click the {of} icon at the top right of your browser. If it is not there, look under the puzzle piece icon.', 'wallet.whereApp': 'The request is waiting in the main Quinvium app window.',
      'wallet.approveTitle': 'Confirm the connection', 'wallet.approveBody': 'In the {of} window, confirm that this page may see your address. This gives nobody your coins, every transaction is approved separately.',
      'wallet.stuckTitle': '{w} is waiting for you', 'wallet.stuck1': 'Click the {of} icon at the top right of your browser. If it is not there, look under the puzzle piece icon.', 'wallet.stuck2': 'Confirm the request waiting there.', 'wallet.stuck3': 'This page notices and continues on its own.',
      'wallet.netTitle': 'Add the {net} network', 'wallet.netBody': 'Your address is connected, but {w} is on another network, so it does not show your {coin}. Confirm adding and switching the network in the {of} window.', 'wallet.netChain': 'Chain ID', 'wallet.netRpc': 'Node', 'wallet.netCoin': 'Coin',
      'wallet.rejectedTitle': 'The request was rejected', 'wallet.rejectedBody': 'Nothing changed. You can try again or close this window.', 'wallet.failedTitle': 'That did not work',
      'wallet.noneBody': 'The easiest way is to open the Explorer from the Quinvium app with its Explorer button, the wallet is ready there. In a browser you can use MetaMask or the Quinvium Wallet extension, then reload this page.',
      'wallet.downTitle': 'The node is not running', 'err.down': 'The node at {rpc} does not respond. Check that the Quinvium app is open. This page recovers on its own once the node is back.', 'net.off': 'The {net} network is not running on this computer, you stay on the current one.',
      'wallet.none': 'No wallet in this browser', 'wallet.wrong': 'Switch your wallet to', 'wallet.add': 'Add network to wallet',
      'home.sub': 'Real-time state of the Quinvium network.', 'home.tip': 'Latest block', 'home.health': 'Network status', 'home.ok': 'Healthy', 'home.sync': 'Syncing',
      'm.height': 'Height', 'm.supply': 'Supply', 'm.fees': 'Fees to miners', 'm.reward': 'Block reward', 'm.hashrate': 'Hashrate', 'm.difficulty': 'Difficulty',
      'm.ofMax': 'of 64M', 'm.feesSub': 'on top of block rewards', 'f.age': 'Age', 'f.tx': 'Transactions', 'f.gas': 'Gas', 'f.size': 'Size',
      'watch.title': "Network watch", 'watch.sub': "This node asks its peers for their block and compares the website and the Explorer with GitHub.", 'watch.peers': "Peers with the same block", 'watch.differ': "Peers on another branch", 'watch.incidents': "Deep reorganisations in 24 h", 'watch.sites': "Website and Explorer", 'watch.siteOk': "Match GitHub", 'watch.siteChanged': "Changed: {n}", 'watch.siteWait': "Not checked yet", 'watch.siteOff': "Check off", 'watch.minority': "Most peers have a different block than this node. This node may be cut off from the network.", 'watch.explorerNodes': "The Explorer’s nodes disagree: {list} shows another branch; the Explorer does not use it.", 'nav.apiTop': "API", 'pools.noFee': "no fee", 'pools.noFeeHint': "A solo miner keeps the whole block and pays no fee.", 'sg.block': "Block", 'sg.tx': "Transaction", 'sg.address': "Address", 'sg.token': "Token", 'sg.pool': "Pool", 'sg.name': ".qu name", 'sg.contract': "contract", 'sg.pending': "pending", 'sg.none': "No matches. Press Enter for an exact search.", 'sg.filter': "Search filter", 'sg.f.all': "All filters", 'sg.f.addresses': "Addresses", 'sg.f.tokens': "Tokens", 'sg.f.blocks': "Blocks", 'sg.f.txs': "Txns", 'sg.f.pools': "Pools", 'sg.f.names': ".qu names", 'sig.title': 'Fork signalling', 'sig.sub': 'Miners can write QIP-n into a block to show support for a proposal. It is informative only and activates nothing. Last {n} blocks.', 'sig.none': 'No block in this period signals a proposal.', 'sig.proposal': 'Proposal', 'sig.miners': 'Miners', 'sig.how': 'How to signal and how the network changes', 'nh.peers': 'Connected peers', 'nh.time': 'Average block time', 'nh.accounts': 'Accounts', 'nh.mempool': 'Pending', 'nh.basefee': 'Base fee', 'nh.tips': 'Tip slow · normal · fast', 'nh.halving': 'Next halving',
      'sec.viewAll': 'View all →', 't.block': 'Block', 't.hash': 'Hash', 't.miner': 'Miner', 't.tx': 'Tx', 't.age': 'Age', 't.gas': 'Gas', 't.from': 'From', 't.to': 'To', 't.value': 'Value',
      't.status': 'Status', 't.balance': 'Balance', 't.share': 'Share', 't.address': 'Address', 't.blocks': 'Blocks', 't.last': 'Last block', 't.fee': 'Fee', 't.type': 'Type',
      'x.noBlocks': 'No blocks', 'x.noTxs': 'No transactions yet', 'x.empty': 'No pending transactions', 'x.newer': '← Newer', 'x.older': 'Older →',
      'b.ok': 'success', 'b.fail': 'failed', 'b.pending': 'pending', 'tx.create': 'Contract creation', 'tx.call': 'Contract call', 'tx.transfer': 'Transfer',
      'err.node': 'Node unreachable', 'addr.contract': 'Contract', 'addr.account': 'Account', 'addr.system': 'System contract', 'addr.name': 'Name', 'addr.nonce': 'Transaction count',
      'mine.sub': 'The miner gets a 4 QU block reward plus all transaction fees in the block.', 'b.reward': 'Block reward', 'b.baseFees': 'Base fees', 'b.tips': 'Tips', 
      'mine.yourAddr': 'YOUR_ADDRESS', 'apps.sub': 'Ready-made Quinvium contracts for many industries. Reading is free, writing is signed by your wallet.',
      'tool.read': 'Verify', 'tool.write': 'Write to chain', 'tool.file': 'Or choose a file (stays on your computer)', 'tool.sent': 'Transaction sent', 'txn.wait': 'Waiting for confirmation in a block.', 'txn.done': 'Transaction confirmed', 'txn.block': 'Block #{block}', 'txn.failed': 'Transaction failed', 'txn.notSent': 'Transaction not sent', 'txn.view': 'View transaction', 'tool.done': 'Confirmed in block', 'tool.missing': 'Fill in', 'tool.failed': 'The transaction failed in the block', 'tool.nameStep1': 'Step 1 of 2: sign the commitment', 'tool.nameStep2': 'Waiting for the protection period, left', 'tool.nameStep3': 'Step 2 of 2: sign the registration', 'tool.namePrimary': 'Last step: sign so the name is shown instead of your address', 'tool.nameResume': 'Continuing an unfinished registration; the commitment is already on chain.', 'tool.namePending': 'The registration of {name} is not finished: step 1 is on chain, step 2 is missing. Click Finish registration and sign it (the commitment is valid for 24 hours after it was sent).', 'tool.nameFinished': 'The name is now shown instead of your address.', 'prof.currency': 'Currency', 'prof.symbol': 'Quinvium symbol', 'prof.avatar': 'Profile picture (NFT)', 'prof.deploy1': '1. Deploy Quinvium Avatars', 'prof.deploy2': '2. Deploy Profiles', 'prof.mintHint': 'Choose an icon and a colour, mint your own Quinvium Avatar NFT for the network fee only and set it as your profile picture. It shows only while the NFT belongs to your address.', 'prof.mint': 'Mint avatar (step 1 of 2)', 'prof.use': 'Set as profile picture', 'prof.minted': 'The avatar is minted. Now set it as your profile picture (step 2 of 2).', 'prof.removed': 'The profile picture is removed.', 'prof.other': 'Use another NFT you own', 'prof.nft': 'NFT contract address', 'prof.tokenId': 'Token number', 'prof.otherNote': 'A foreign NFT picture shows only when it is stored on chain. The Explorer loads no images from foreign servers, so nobody can track who views the page.', 'prof.badNft': 'Enter the contract address and the token number.', 'prof.tag': 'Identity · Wallets', 'prof.title': 'Profile', 'prof.desc': 'The profile picture next to your address and .qu name, and how the currency is shown.', 'prof.none': 'The Quinvium Avatars and Profiles contracts are not on this network yet. Anyone can deploy them with two transactions: they have no owner and no fees.', 'prof.badCode': 'The code at the configured addresses does not match the published contracts, so profile pictures are not used.', 'prof.source': 'The code is exactly packages/contracts/dist/artifacts.json from the GitHub repository. You can compare the SHA-256 hashes before signing.', 'prof.address': 'Contract address', 'prof.deployed': 'The contract is deployed. The addresses of both contracts go into the Explorer with the next update; then everyone can set a profile picture.', 'prof.icon': 'Icon', 'prof.color': 'Colour', 'prof.clear': 'Remove icon', 'prof.saved': 'The profile picture is set.', 'net.nodes': 'Who serves the data', 'net.keepAlive': 'This page reads the chain from nodes that people run. Run the Quinvium app and turn on Share node publicly: your node then serves the Explorer, the website and wallets when the main servers are down.', 'net.communityCount': 'Known community nodes: {n}', 'net.communityLive': 'Community nodes answering now: {n} of {total}', 'net.ownNode': 'Your own node (RPC address)', 'net.ownHint': 'The Explorer then reads from your node first, for example https://node.example.org or http://127.0.0.1:8545. The node must be on the same network (the chain ID and genesis are checked). It is saved only in this browser.', 'net.ownSave': 'Use my node', 'net.ownReset': 'Back to the default nodes', 'net.ownBad': 'No node of this network answers at this address.', 'pool.overview': 'Overview', 'pool.relayer': 'Pool server account', 'pool.relayerNote': 'The pool pays back its gas for shares and payouts from mined rewards, at most 1 % of the pool’s income.', 'pool.gasRefunded': 'Gas paid by the pool', 'pool.setRelayer': 'Change server account', 'pools.fRelayer': 'Pool server account (the pool pays back its gas from mined rewards)', 'pools.relayerHint': 'The account whose key is on the pool server. Empty means your own address. It can be changed later.', 'pools.v2Title': 'Pools that pay their gas from rewards', 'pools.v2Missing': 'The pool factory whose pools pay back their server gas from mined rewards is not on this network yet. Anyone can deploy it with one transaction: it has no owner and no fees. Until then new pools use the original factory and the server pays its own gas.', 'pools.v2Deploy': 'Deploy the pool factory (version 2)', 'pools.v3Title': "Pools with one summary per round", 'pools.v3Missing': "The version 3 pool factory is not on this network yet. Its pools do not send every share: the server commits one summary per round and proves it with 20 randomly picked shares, so the chain and every node’s data grow far more slowly. Anyone can deploy it with one transaction: it has no owner and no fees.", 'pools.v3Deploy': "Deploy the pool factory (version 3)", 'pools.v3Deployed': "The factory is deployed. Its address goes into the Explorer and the app with the next update; then version 3 pools can be created.", 'pools.fBond': "Bond (QU)", 'pools.bondHint': "It stays in the pool as a guarantee for miners: when the server fails to prove a round, it goes to them. You deposit it right after creating the pool with a second signature and can take it back whenever no round waits for its proof.", 'pool.bond': "Bond", 'pool.bondNote': "{bond} required; it goes to the miners when the server fails to prove a round", 'pool.depositBond': "Deposit bond", 'pool.withdrawBond': "Withdraw bond", 'pool.bondFailed': "The pool is created, but the bond was not deposited. Deposit it on the pool page.", 'pools.v2Deployed': 'The factory is deployed. Its address goes into the Explorer with the next update; then new pools pay their server gas from mined rewards.', 'pool.charts': 'Charts', 'pool.c.blocks': 'Blocks mined', 'pool.c.share': 'Share of the network', 'pool.c.rate': 'Pool hashrate (estimate)', 'pool.c.miners': 'Active miners', 'pool.c.shares': 'Accepted shares', 'pool.c.payouts': 'Payouts to miners', 'pool.c.paid': 'Paid to miners', 'pool.c.income': 'Block income', 'pool.c.every': 'Average time between payouts', 'pool.c.capped': 'Counts at most the last 5,000 payouts', 'pool.c.unavailable': 'The node this Explorer reads from cannot show pool charts yet. They appear once the node is updated.', 'miners.status': 'Status', 'miners.mining': 'Mining', 'miners.idle': 'Idle', 'miners.inPool': 'Mining in a pool', 'miners.poolOn': 'Sent shares to {pool} in the last hour', 'miners.soloOn': 'The latest block is within this miner’s usual gap between blocks', 'miners.soloOff': 'Much longer than usual for this miner since its latest block', 'src.tab': 'Code', 'src.title': 'Verify contract source', 'src.sub': 'The source is compiled in your browser with the official Solidity compiler and compared with the code on chain. Nothing is uploaded to a server.', 'src.address': 'Contract address', 'src.compiler': 'Compiler', 'src.optimizer': 'Optimizer', 'src.runs': 'Optimizer runs', 'src.evm': 'EVM version', 'src.evmDefault': 'Compiler default', 'src.source': 'Solidity source (one file)', 'src.check': 'Compile and compare', 'src.loading': 'Downloading the compiler {v} and compiling…', 'src.exact': 'The source matches the code on chain exactly: {name}', 'src.partial': 'The source matches the code on chain; only the metadata (comments or file names) differs: {name}', 'src.noMatch': 'No contract from this source matches the code on chain. Check the compiler version, the optimizer and the EVM version.', 'src.errors': 'The compiler reported errors', 'src.libraries': 'Contracts with linked libraries are not supported yet.', 'src.publish': 'Publish the source on chain', 'src.published': 'The source is published. Everyone can now check it on the contract page.', 'src.noRegistry': 'The Source registry contract is not on this network yet. Anyone can deploy it with one transaction: it has no owner and no fees.', 'src.deploy': 'Deploy the Source registry', 'src.deployed': 'The contract is deployed. Its address goes into the Explorer with the next update; then sources can be published.', 'src.none': 'The source of this contract has not been published.', 'src.verifyLink': 'Verify and publish the source', 'src.available': 'Published sources: {n}. Your browser checks them with the official compiler (a download of about 10 MB).', 'src.checkNow': 'Check the source', 'src.verified': 'Verified in your browser', 'src.notVerified': 'None of the published sources matches the code on chain.', 'src.publisher': 'Published by', 'src.settings': 'Settings', 'src.abi': 'ABI', 'nav.verify': 'Verify contract', 'net.peersTitle': 'Connected nodes', 'net.behind': '{n} blocks behind', 'net.readsFrom': 'This page reads from', 'net.srcMain': 'the network’s node', 'net.srcCommunity': 'a community node', 'net.srcOwn': 'your node', 'net.srcLocal': 'the node on your computer', 'net.communityOnline': 'Community nodes online', 'net.communityOf': '{n} of {total}', 'net.communityNote': 'shared from the Quinvium app', 'net.keepTitle': 'Keep it online', 'net.keepShort': 'Turn on Share node publicly in the app. When the servers are down, your node serves the Explorer, the website and wallets.', 'net.getApp': 'Get the app', 'net.ownSummary': 'Use your own node', 'sig.checked': 'Blocks checked', 'sig.count': 'Proposals signalled', 'x.top': 'Showing the top {n}. Find any other address with the search.', 'rich.find': 'Find an address', 'tx.waitPrev': 'Waiting for the previous transaction…', 'tx.waitPrevNote': 'The same transaction is already waiting to be mined. The button unlocks once it is in a block.', 'x.topAny': 'Showing the first {n}. Use the search or the filters to find the rest.', 'net.community': 'The main node does not answer; data now comes from the community node {host}, verified by the network.', 'coin.text': 'Show the currency as QU', 'coin.symbol': 'Show the currency as the Quinvium symbol', 'tool.nameReady': 'Step 1 is on chain and the protection period is over. Click Finish registration and confirm step 2 in your wallet.', 'tool.nameFinish': 'Finish registration (step 2 of 3)', 'addr.names': '.qu names', 'addr.namesHint': 'The name is not primary yet, so it is not shown instead of the address.', 'addr.setPrimary': 'Set as primary name', 'net.title': 'Network', 'net.rpcLan': 'RPC on the home network', 'net.rpcPublic': 'RPC from the internet', 'net.rpcPublicFwd': 'RPC from the internet (after forwarding)', 'net.rpcOnlyHere': 'The node accepts only this computer. Turn on sharing in the Quinvium app under Node, Connections and access.', 'net.rpcHint': 'In a phone wallet, enter the home network RPC, or the internet RPC when the phone is on mobile data.', 'charts.time': 'Block time', 'charts.diff': 'Difficulty', 'charts.rate': 'Estimated hashrate', 'home.hideShares': 'Hide pool shares', 'home.showShares': 'Show pool shares', 'home.noOtherTxs': 'The latest 100 transactions are all pool shares.', 'nf.title': 'Page not found', 'nf.body': 'This address does not exist in the Explorer. Try the search or go back to the home page.', 'nf.home': 'Back to the home page', 'nav.soon': 'soon', 'net.local': 'The main node does not answer; data now comes from the node on your computer.',
      'rich.sub': 'Addresses by balance. Most of the large ones are miners who keep what they mined.', 'mem.sub': 'Transactions waiting to be mined', 'search.none': 'Nothing found for',
      'swap.allTrades': 'All swaps →', 'swap.mine': 'My liquidity', 'swap.searchPair': 'Search pair', 'swap.linked': 'The amounts are linked by the pool rate', 'swap.linkedRate': 'Linked by the pool rate: 1 {a} = {rate} {b}', 'swap.newPoolRate': 'New pool: the ratio of the amounts sets the starting rate', 'swap.addMore': 'Add more', 'swap.withdrawPart': 'Withdraw', 'swap.youGet': 'You get back about {a} and {b}.', 'swap.everything': 'all', 'swap.pickPart': 'Choose how much to withdraw.', 'swap.showMore': 'Show {n} more ({total} in total)', 'swap.noMatch': 'No pair matches the search.', 'bridge.step1': 'Lock', 'bridge.step2': 'Confirm', 'bridge.step3': 'Receive', 'bridge.how2n': 'Independent validators wait until the transfer is deep enough in the chain and sign it. {threshold} of {count} signatures are needed.',
      'pool.verified': 'Server verified', 'pool.verifiedNote': 'The server at this address confirmed that it mines for this pool.', 'pool.unverified': 'Server not verified', 'pool.unverifiedNote': 'The server at this address did not say which pool it mines for. It may run other software; check the operator before you mine.', 'pool.mismatch': 'Server belongs to another pool', 'pool.mismatchNote': 'The server at this address mines for another pool ({other}). Do not mine through it: your work would go elsewhere.', 'pool.urlChanged': 'Server address changed {ago}.', 'pool.majority': 'This pool mined more than half of the network’s blocks in 24 h ({share}). One server then decides the order of transactions and the network is more vulnerable. Consider a smaller pool or solo mining.', 'pool.contractName': 'Name in the contract: {name}', 'pool.website': 'Website', 'pool.displayName': 'Display name', 'pool.setName': 'Save display name ({fee})', 'pool.nameNote': 'The fee stays locked in the registry forever; nobody receives it. The name can change once every 30 days and must be unique.', 'pool.nameNext': 'The next change is possible from {date}.', 'pool.nameRule': 'The name needs 3 to 32 characters: letters without accents, digits, space, dot, dash and underscore, no space at the start or end and no two spaces in a row.', 'pools.namesTitle': 'Pool display names', 'pools.namesMissing': 'The registry of pool display names is not on this network yet. Anyone can deploy it with one transaction: it has no owner, and its fees stay locked in it.', 'pools.namesDeploy': 'Deploy the pool name registry', 'pools.namesDeployed': 'The registry is deployed. Its address goes into the Explorer with the next update; then pool operators can set display names.', 'pools.online': 'Server published', 'pools.noServerShort': 'No server', 'pools.idle': 'Idle 48 h', 'pools.hidden': 'Pools without a server or without activity in the last 48 hours are hidden: {n}.', 'pools.hiddenShown': 'Pools without a server or idle for 48 hours are shown too ({n}).', 'pools.showHidden': 'Show them', 'pools.hideIdle': 'Hide them', 'pool.asic': 'ASIC and others', 'pool.viaApp': 'In the Quinvium app open Mining → Where you mine, find this pool in the list and choose it. Mining then runs for your wallet.', 'pool.asicUrl': 'Pool URL', 'pool.asicWorker': 'Worker', 'pool.password': 'Password', 'pool.loginNote': 'your payout wallet address, then a dot and a device name', 'pool.passwordNote': 'anything, the pool ignores it', 'pool.algo': 'Algorithm', 'pool.algoNote': 'standard Ethash over EthereumStratum/1.0.0 or ETHPROXY', 'pool.payout': 'Payouts', 'pool.payoutNote': 'automatic from the contract, PPLNS over the last {n} min, operator fee {fee}', 'pool.software': 'Software', 'pool.connectNote': 'Mining goes through the server the operator published. The contract holds the rewards: the operator only takes the fee, and every miner can also withdraw on their own with the Withdraw button.', 'pool.share24': 'Block share in 24 h', 'pool.blocks24': '{n} blocks in 24 h', 'pool.findMiner': 'Find a miner by address', 'pool.minersTotal': '{n} miners in total', 'pool.minerNotFound': 'This address sent no share in the pool window.', 'pool.allMiners': '← All miners', 'pool.createdTitle': 'Your pool is created. What next:', 'pools.otherPools': 'Other pools', 'pools.otherCount': '{n} more pools', 'pools.all': 'All pools ({n})', 'pools.find': 'Search pools by name or address', 'pools.minersCol': 'Miners', 'pools.createdCol': 'Created', 'pools.noMatch': 'No pool matches “{q}”.',
      'pool.windowSub': 'split over the last {n} min',
      'pool.asicNote': 'The machine needs Ethash firmware, not Etchash. Nobody has tried a real ASIC on this network yet, so check it before buying one for Quinvium.',
      'pool.after1': 'In the Quinvium app open Mining → Where you mine → Run a pool, paste this pool’s address and save. The node restarts with the pool server.', 'pool.after2': 'Under Network turn on Share the Explorer and mining with other computers on this network, so miners can reach Stratum.', 'pool.after3': 'Send a small amount to the gas account the server shows for the pool. It pays for submitting shares and payouts.', 'pool.after4': 'Below under Operator, save the server address, for example http://192.168.1.50:8546. Miners connect with it.',
      'tx.reason': 'Reason', 'tx.tipSlippage': 'This usually happens when another swap in the same pool comes just before it, for example the same swap sent twice in a row. Swap now lets the next swap go only after the previous one is confirmed.', 'tx.tipAllowance': 'Swap sends the approval itself and waits for it to be confirmed. Here the approval was missing, or an earlier transaction used it up.', 'tx.tipBalance': 'Another transaction from the same account may have used up the tokens in the meantime.', 'tx.tipExpired': 'The transaction waited longer than its deadline allowed. Just send it again.', 'tx.outOfGas': 'The transaction ran out of gas and used its whole limit of {limit}.', 'tx.tipGas': 'Let the wallet estimate the gas when sending, or raise the limit.', 'tx.panic': 'The contract stopped with internal error {code}.', 'tx.revertUnknown': 'The contract rejected the transaction with an error the Explorer does not know.', 'tx.revertEmpty': 'The contract rejected the transaction without giving a reason.', 'swap.waitPrevious': 'A previous transaction from this account is still waiting. Wait until it is confirmed: the rate and the balance change after it, and the next one could fail.', 'pool.placeholderNote': 'Replace {ph} with the wallet address that should receive the payouts.', 'bridge.tTime': 'Transfer time', 'bridge.vTime': 'A few minutes', 'bridge.nTime': 'About an hour with Bitcoin', 'bridge.tFee': 'Bridge fee', 'bridge.vFee': 'None, rate 1 : 1', 'bridge.nFee': 'You only pay the network fee', 'bridge.tBig': 'Large transfers', 'bridge.vBig': 'Wait 24 hours', 'bridge.nBig': 'A guardian can stop them', 'bridge.tFail': 'If a transfer fails', 'bridge.vFail': 'It goes back to the sender', 'bridge.nFail': 'My transfers shows when', 'bridge.fee': 'Fee', 'bridge.feeNone': 'none, only the network fee', 'bridge.feeBtc': 'the Bitcoin network fee is taken from the amount',
      'home.gasCalm': 'the lowest possible, blocks are {p} % full, the price rises only with full blocks', 'home.gasBusy': 'the network is busy, the price rises with every full block',
      'swap.goHigh': 'Swap · high price impact',
      'swap.limitBy': 'Your {symbol} balance limits the deposit. The pool takes both tokens at its rate, and more {other} would need more {symbol} than is available.', 'swap.coinLeft': 'After the deposit, {left} {coin} stays for network fees.',
      'tool.optional': 'optional',
      'home.blockTime': '{s} s per block, target {n} s',
      'home.gasShort': 'base {base} + tip {tip} gwei',
      'home.gasLow': 'lowest price, blocks {p} % full',
      'home.eta': 'about {s} s',
      'home.any': 'any moment now',
      'home.rateTitle': 'Network hashrate',
      'home.rateSub': 'daily average, 14 days',
      'home.now': 'now',
      'home.low': 'Lowest hashrate',
      'foot.community': 'Community',
      'foot.open': 'Open, decentralised software. No company, no owner.',
      'nav.home': 'Home',
      'nav.crumbs': 'Breadcrumb',
      'net.version': 'Version',
      'net.nodesCol': 'Nodes',
      'net.sync': 'Sync',
      'net.inSync': 'In sync',
      'net.other': 'Other',
      'net.behindTitle': 'Behind',
      'p2p.book': 'Order book',
      'p2p.bookCount': '{a} sell · {b} buy',
      'p2p.bestSell': 'Best sell',
      'p2p.bestBuy': 'Best buy',
      'p2p.lastTrade': 'last trade',
      'p2p.spreadShort': 'Spread',
      'p2p.pickHint': 'Choose an offer to see it and take it. Nothing is matched automatically.',
      'txs.lede': 'Transfers and contract calls, newest first. Pools send many small share reports; they are hidden unless you turn them on.',
      'txs.newest': 'Newest {n}',
      'txs.pool': 'Pool',
      'txs.transfers': 'Transfers',
      'txs.shares': 'Pool shares',
      'txs.party': 'Address, sender or recipient',
      'txs.foot': 'Lists show the newest 100. Search for a hash or an address to find any other transaction.',
      'm.feesNote': 'all of it goes to miners',
      'm.perTx': 'per transaction',
      'rich.shareCol': 'Share of mined coins',
      'rich.mined': 'Mined supply',
      'rich.minedNote': 'no premine, {reward} per block',
      'rich.holders': 'Addresses with a balance',
      'rich.holdersNote': 'holding at least 1 wei',
      'rich.top10': 'Top 10 hold',
      'rich.top10Note': 'of all mined coins',
      'rich.largest': 'Largest balance',
      'rich.topOf': 'Top {n} of {of}',
      'rich.noneFound': 'No address in the list matches',
      'tx.hashCol': 'Transaction hash',
      'qu.amount': 'Amount',
      'qu.trade': 'Trade on P2P',
      'qu.addWallet': 'Add to wallet',
      'qu.native': 'Native coin',
      'qu.noPremine': 'Mined by proof of work, no premine',
      'qu.ofCap': '{p} of the cap',
      'qu.holdersNote': 'addresses with a balance',
      'qu.reward': 'Block reward',
      'qu.rewardNote': 'plus all fees in the block',
      'qu.priceNote': 'set by people on the P2P market',
      'qu.noContract': 'None. {coin} is the network’s own coin, so it needs no token contract.',
      'qu.maxSupply': 'Maximum supply',
      'qu.forContracts': 'For contracts',
      'qu.wrapped': 'W{coin}, 1 W{coin} is always 1 {coin}',
      'qu.market': 'Market',
      'qu.pair': '{coin} / USDT on BNB Chain',
      'qu.p2pNote': 'person to person, no exchange in between',
      'qu.largest': 'Largest holders',
      'qu.latest': 'Latest transfers',
      'qu.wholeList': 'The whole rich list',
      'net.behindOne': '1 block behind',
      'net.nodeId': 'Node ID',
      'net.oldNote': 'Nodes on versions before {v} miss its newest fixes. The app updates itself; a node from the command line needs a manual update.',
      'net.atNewest': 'At the newest block',
      'net.nodesInSync': 'nodes in sync',
      'net.farBehind': '{n} more than two blocks behind',
      'net.catchingUp': 'by a block or two, catching up',
      'net.noneBehind': 'every node has the newest block',
      'net.lede': 'The {name} as this Explorer’s node sees it.',
      'net.ledeIds': 'Nodes are listed by their ID and version only, never by their address.',
      'miners.totalNote': 'that mined at least one block',
      'miners.activeNote': 'mining now or in the last day',
      'miners.blocksNote': 'the whole history of the network',
      'miners.allTime': ', all time',
      'miners.findAny': 'Find an address or pool',
      'miners.now': 'Mining now',
      'miners.nowCount': '{n} in the last hour',
      'miners.nowSub': 'Hashrate over the last hour, even before a miner finds a block. A pool miner shows up from its shares in the pool contract, a solo miner in the app from the proofs of work its node sends to the network. The network verified every share and proof, so the hashrate cannot be faked. A miner that sends no proofs shows up once it mines a block.',
      'miners.proofsN': '{n} proofs of work',
      'miners.where': 'Where',
      'miners.solo': 'Solo',
      'miners.proof': 'Based on',
      'miners.sharesN': '{n} shares',
      'miners.blocksN': '{n} blocks',
      'miners.fromBlocks': 'estimate',
      'miners.noneNow': 'Nobody sent a pool share or mined a block in the last hour.',
      'pools.rateNote': 'estimated from the recent blocks',
      'pools.blockEvery': 'about one every {s} s',
      'pools.countNote': '{c} contract pools, {s} Stratum pools',
      'pools.contract': 'Contract pools',
      'pools.contractMeta': 'rules checked by the network’s pool factory',
      'pools.shareIn': 'Share ({range})',
      'pools.stratumTitle': 'Stratum pools',
      'pools.stratumMeta': 'paid out by the operator, not by a contract',
      'pools.stratumShare': '{p} of the hashrate in {range}',
      'x.copy': 'Copy',
      'mine.noAccount': 'Quinvium works without an account. Some external pools require one.',
      'mine.allPools': 'All pools',
      'mine.s1': 'Your wallet address',
      'mine.s1Note': 'The commands below use this payout address. If your pool requires an account, set the address on its website.',
      'mine.noWallet': 'No wallet yet? The {app} creates one, and it can mine too.',
      'mine.app': 'Quinvium app',
      'mine.badAddr': 'Not a whole wallet address yet. The commands keep {ph} until it is.',
      'mine.s2': 'Choose a pool',
      'mine.s2Note': 'Rewards come more often in a pool. Spreading miners over several pools keeps the network safe.',
      'mine.kindPool': 'Contract pool, {n} miners',
      'mine.kindStratum': 'Stratum pool, paid by its operator',
      'mine.thisNode': 'This node',
      'mine.kindNode': 'Solo, Stratum on port {port}',
      'mine.soloNote': 'The whole reward of every block you find',
      'mine.share24': '{p} of the hashrate in 24 h',
      'mine.noPools': 'No pool with a working server mined in the last day.',
      'mine.s3': 'Run the miner',
      'mine.toolsNote': 'Quinvium Miner runs on Windows, macOS and Linux. lolMiner, T-Rex and TeamRedMiner connect over Stratum.',
      'mine.stratumOnly': 'This pool’s server did not confirm which pool it mines for, so only Stratum programs are listed.',
      'mine.stratumOwn': '{name} runs its own Stratum servers',
      'mine.stratumOwnNote': 'Pick the server near you on their page and use your wallet address as the user name.',
      'mine.stratumAccount': 'Create an account on the pool’s website and select QU. Mine with the internal address the pool gives you. Set your 0x address there for payouts only.',
      'mine.setupOn': 'Setup on {site}',
      'mine.s4': 'Watch your shares',
      'mine.s4Pool': 'Your address shows in the pool window within a few minutes. Payouts come from the pool contract on their own.',
      'mine.s4Stratum': 'Your shares show on the pool’s own website. Its operator pays out from their own wallet.',
      'mine.s4Node': 'Every block you find shows on the Miners page under your address.',
      'mine.openPool': 'Open the pool page',
      'mine.know': 'Good to know',
      'mine.blockTime': 'Block time',
      'mine.target': '{s} s target',
      'mine.plusFees': '{reward} plus fees',
      'mine.payPool': 'automatic, PPLNS over {n} min',
      'mine.payStratum': 'from the operator’s wallet',
      'mine.paySolo': 'the whole block reward to you',
      'mine.netRate': 'Network hashrate',
      'mine.asicNote': 'An ASIC needs Ethash firmware, not Etchash. Check that before buying one for Quinvium.',
      'x.on': 'On',
      'x.off': 'Off',
      'src.noList': 'The list of compiler releases did not load. Reload the page to try again.',
      'src.filesPick': 'Or choose .sol files or a Standard JSON input',
      'src.filesStay': 'They stay on your computer',
      'src.download': 'The compiler downloads once, about 10 MB.',
      'src.howTitle': 'How it works',
      'src.how1T': 'Compile in the browser',
      'src.how1': 'The official compiler from soliditylang.org runs on this page with the settings you chose.',
      'src.how2T': 'Compare with the chain',
      'src.how2': 'The result is compared byte by byte with the code at the address, read from the node.',
      'src.how3T': 'Publish if it matches',
      'src.how3': 'The source can then be published on chain, so anyone can check it on the contract page.',
      'src.meansTitle': 'What the result means',
      'src.exactT': 'Exact match',
      'src.exactNote': 'The source is exactly what runs at the address.',
      'src.partialT': 'Partial match',
      'src.partialNote': 'Only the metadata differs, such as comments or file names. The code that runs is the same.',
      'src.noMatchT': 'No match',
      'src.noMatchNote': 'Check the compiler version, the optimizer and the EVM version.',
      'x.open': 'Open',
      'x.close': 'Close',
      'apps.note': 'The contracts behind these apps have no owner and no admin key.',
      'x.overview': 'Overview',
      'blk.safe': 'Safe',
      'blk.safeAfter': 'safe after {n}',
      'blk.finalAfter': 'final after {n} blocks',
      'blk.height': 'Block height',
      'blk.timestamp': 'Timestamp',
      'blk.minedBy': 'Mined by',
      'blk.in': 'in {s} s',
      'blk.incomeNote': '{reward} new coins + {fees} fees, fees are not burned',
      'blk.lowest': 'the lowest possible',
      'blk.rises': 'rises when blocks are more than half full',
      'blk.parent': 'Parent hash',
      'blk.more': 'More details',
      'blk.inBlock': '{n} in this block',
      'blk.noneNote': 'The miner still gets the {reward} block reward.',
      'tx.details': 'Transaction details',
      'tx.feeLabel': 'Transaction fee',
      'tx.feeNote': 'goes to the miner of the block',
      'tx.tipMax': 'tip at most {tip} gwei',
      'tx.formatType': '(type {n})',
      'tx.emitted': 'emitted by {who}',
      'tx.noEvents': 'No events',
      'tx.noEventsTransfer': 'A plain transfer between two addresses writes no events.',
      'tx.noEventsCall': 'The contract wrote no events in this transaction.',
      'tx.noEventsFailed': 'A failed transaction keeps no events.',
      'tx.noEventsPending': 'Events appear once the transaction is in a block.',
      'tx.bytes': '{n} bytes',
      'tx.inputNone': 'empty',
      'tx.paidOut': 'Paid out',
      'tx.paidValue': 'Payments: {n}, {sum} in total',
      'tx.seeEvents': 'See the events',
      'addr.spendable': 'spendable now',
      'addr.notPaid': 'not paid out yet',
      'addr.minedSub': '{amount} earned by mining',
      'addr.neverMined': 'never mined a block',
      'addr.payoutsSub': 'paid by pool contracts',
      'addr.noneYet': 'none yet',
      'addr.poolContract': 'Pool contract',
      'addr.poolPage': 'Pool page',
      'addr.txTotal': '{n} in total',
      'tx.confirmation': '{n} confirmation',
      'addr.noTxs': 'No transactions yet',
      'net.live': 'Live',
      'net.syncing': 'Syncing',
      'net.waiting': 'Waiting for blocks',
      'net.currency': 'Currency',
      'net.decimals': '{n} decimals',
      'net.genesis': 'Genesis block',
      'net.thisNode': 'This node',
      'net.blockTime': 'Block time',
      'net.target': '{s} s target',
      'net.adjusts': 'difficulty adjusts after every block',
      'charts.span1h': 'in the last hour',
      'charts.span24h': 'in the last 24 hours',
      'charts.span7d': 'in the last 7 days',
      'charts.span30d': 'in the last 30 days',
      'charts.since': 'since {date}',
      'charts.failedN': '{n} failed',
      'charts.failedDesc': 'without pool shares after a chain reorg',
      'charts.reorgShares': 'Pool shares after a reorg',
      'charts.reorgDesc': 'shares for a block that lost the race for its place in the chain, not a network error',
      'charts.reorgN': '{n} pool shares after a reorg',
      'p2p.history': 'Earlier trades',
      'p2p.stDone': 'Completed',
      'p2p.stOff': 'Not completed',
      'p2p.colTrade': 'Trade',
      'charts.avgPer': 'average per {step}',
      'charts.maxPer': 'longest per {step}',
      'charts.sumPer': 'per {step}',
      'charts.utilDesc': '% of the block gas limit',
      'charts.activeDesc': 'that sent a transaction',
      'charts.feesDesc': '{coin}, all to miners',
      'charts.avgFeeDesc': '{coin} per transaction',
      'charts.highAt': 'high {v}, {at}',
      'charts.noneIn': 'none {span}',
    },
  };
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* private window */ } },
  };
  // German, Spanish and French are in i18n.js, Japanese, Chinese and Arabic in i18n-more.js. The Quinvium app also sets the language code.
  const LANGUAGES = { en: 'English', cs: 'Čeština', de: 'Deutsch', es: 'Español', fr: 'Français', ja: '日本語', zh: '中文', ar: 'العربية' };
  const LOCALES = { en: 'en-US', cs: 'cs-CZ', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', ja: 'ja-JP', zh: 'zh-CN', ar: 'ar-u-nu-latn' };
  const RTL = new Set(['ar']);
  const EXTRA_SETS = [
    [['de', 'es', 'fr'], window.AetherExplorerText],
    [['ja', 'zh', 'ar'], window.AetherExplorerText2],
  ];
  /** Language code -> [set, index in its rows]. */
  const FOREIGN = {};
  for (const [codes, set] of EXTRA_SETS) {
    const data = set ?? { keys: {}, texts: {} };
    codes.forEach((code, i) => {
      FOREIGN[code] = [data, i];
      I18N[code] = Object.fromEntries(Object.entries(data.keys).map(([k, v]) => [k, v[i]]));
    });
  }
  // The Quinvium app controls the language and theme itself and passes them in the page address.
  const params = new URLSearchParams(location.search);
  // Quinvium Browser shows only one page of the Explorer, P2P, as a page of its own (AETHER_CONFIG.page); every other link
  // opens at AETHER_CONFIG.elsewhere in a new tab.
  const ONLY_PAGE = window.AETHER_CONFIG?.page ?? null;
  const embedded = !!window.aether?.isDesktop || !!ONLY_PAGE || params.has('embedded');
  if (params.get('lang')) store.set('aether.lang', params.get('lang'));
  if (params.get('theme')) store.set('aether.theme', params.get('theme'));
  const saved = store.get('aether.lang');
  let lang = LANGUAGES[saved] ? saved : 'en';
  const locale = () => LOCALES[lang];
  const t = (k) => I18N[lang]?.[k] ?? I18N.en[k] ?? I18N.cs[k] ?? k;
  /** Tool and error texts are Czech and English pairs; other languages fall back to English. */
  const pick = (o) => {
    const f = FOREIGN[lang];
    return (f ? f[0].texts[o.en]?.[f[1]] : o[lang]) ?? o.en ?? o.cs;
  };
  const fill = (k, vars) => t(k).replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? '');
  let fitNav = () => {};
  const applyLang = () => {
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    document.querySelectorAll('[data-t-ph]').forEach((el) => { el.placeholder = t(el.dataset.tPh); });
    document.querySelectorAll('[data-t-title]').forEach((el) => { el.title = t(el.dataset.tTitle); el.setAttribute('aria-label', el.title); });
    $('lang-label').textContent = lang.toUpperCase();
    document.querySelectorAll('#lang-pop button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.lang === lang)));
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
    fitNav();
    renderWallet();
  };

  const $ = (id) => document.getElementById(id);
  const app = $('app');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const short = (h, n = 8) => { h = String(h ?? ''); return h.length > n + 6 ? `${h.slice(0, n)}…${h.slice(-4)}` : h; };
  const num = (n) => Number(n ?? 0).toLocaleString(locale());
  const big = (v) => BigInt(v ?? 0);
  function aet(wei, digits = 6) {
    const v = big(wei);
    const whole = v / 10n ** 18n;
    const frac = (v % 10n ** 18n).toString().padStart(18, '0').slice(0, digits).replace(/0+$/, '');
    const point = (1.5).toLocaleString(locale())[1];
    return `${whole.toLocaleString(locale())}${frac ? `${point}${frac}` : ''}`;
  }
  function gwei(wei) { return (Number(big(wei)) / 1e9).toLocaleString(locale(), { maximumFractionDigits: 3 }); }
  function rate(h) {
    let v = Number(big(h));
    for (const u of ['H/s', 'kH/s', 'MH/s', 'GH/s', 'TH/s']) { if (v < 1000) return `${v.toFixed(v < 10 ? 2 : 1)} ${u}`; v /= 1000; }
    return `${v.toFixed(1)} PH/s`;
  }
  function compact(h) {
    const v = Number(big(h));
    if (v >= 1e12) return `${(v / 1e12).toFixed(2)} T`;
    if (v >= 1e9) return `${(v / 1e9).toFixed(2)} G`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(2)} M`;
    return num(v);
  }
  function ago(sec) {
    const s = Math.floor(Date.now() / 1000 - Number(sec));
    if (s < 5) return t('time.now');
    const span = s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h` : `${Math.floor(s / 86400)} d`;
    return fill('time.ago', { t: span });
  }
  const when = (sec) => new Date(Number(sec) * 1000).toLocaleString(locale());
  /** Time left as "1 h 47 min left"; browsers without Intl.DurationFormat say "in 2 hours". */
  function timeLeft(sec) {
    const s = Math.max(0, Math.round(sec));
    const h = Math.floor(s / 3600);
    const m = Math.max(h ? 0 : 1, Math.floor((s % 3600) / 60));
    try {
      if (Intl.DurationFormat) return fill('p2p.left', { time: new Intl.DurationFormat(locale(), { style: 'narrow' }).format(h ? { hours: h, minutes: m } : { minutes: m }) });
    } catch { /* an unknown locale: the plain form below */ }
    const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: 'always' });
    return h ? rtf.format(h, 'hour') : rtf.format(m, 'minute');
  }
  /** A coloured square derived from the address: the same address always looks the same. */
  /**
   * The picture an address chose in the Profiles contract (an NFT it owns now) replaces the generated square; fillNames fills it in.
   * Quinvium Avatars are drawn from their two numbers; another NFT only when its picture is stored on chain (a data: image),
   * because loading a picture from a foreign server would tell that server who looks at the page.
   */
  const profileCache = new Map();   // address -> { html } or null
  const profileSvg = (a) => profileCache.get(String(a).toLowerCase())?.html ?? null;
  const avatar = (a, cls = '') => {
    const icon = profileSvg(a);
    if (icon) return `<i class="avatar profile ${cls}" data-addr="${esc(String(a).toLowerCase())}">${icon}</i>`;
    // Without a chosen picture: a small mirrored pattern made from the address itself, so the same address always looks the same.
    const hex = String(a).toLowerCase().replace(/^0x/, '').padEnd(40, '0');
    const hue = parseInt(hex.slice(0, 3), 16) % 360;
    const bits = parseInt(hex.slice(3, 11), 16) || 0;
    let cells = '';
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 3; x++) {
        if (!((bits >>> (y * 3 + x)) & 1)) continue;
        cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
        if (x < 2) cells += `<rect x="${4 - x}" y="${y}" width="1" height="1"/>`;
      }
    }
    return `<i class="avatar ident ${cls}" data-addr="${esc(String(a).toLowerCase())}" style="background:hsl(${(hue + 180) % 360} 40% 92%)"><svg viewBox="-1 -1 7 7" aria-hidden="true"><g fill="hsl(${hue} 62% 52%)">${cells}</g></svg></i>`;
  };
  const BLOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 8 4.500v9L12 21l-8-4.500v-9L12 3Zm0 9 8-4.500M12 12v9m0-9L4 7.500"/></svg>';
  const EYE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const TX_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>';
  const SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.800-3.800"/></svg>';
  const CHEVRON = '<svg class="chev" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2 3.500 3 3 3-3"/></svg>';
  const copyBtn = (v) => `<button type="button" class="copy-btn" data-copy="${esc(v)}" title="${esc(t('x.copy'))}" aria-label="${esc(t('x.copy'))}">${IC.copy}</button>`;
  const addrLink = (a) => (a ? `<a class="hash" href="/address/${esc(a)}">${esc(labelOf(a) ?? short(a, 8))}</a>` : '—');
  const txLink = (h) => `<a class="hash" href="/tx/${esc(h)}">${esc(short(h, 10))}</a>`;
  const blockLink = (n) => `<a href="/block/${esc(n)}">#${num(n)}</a>`;
  /**
   * Where a page sits: Home, its menu group and, on a detail page, the list it belongs to. The texts come from the menu itself,
   * so they are always in the chosen language. The last item is the page.
   */
  function crumbs(title) {
    const r = route();
    if (r.name === 'home') return '';
    const parent = NAV_PARENT[r.name];
    const link = document.querySelector(`.main-nav a[data-nav="${parent ?? r.name}"]`);
    // A page without its own menu item (an address) sits in the menu group that lists it, under a plain name of its kind.
    const box = link?.closest('.nav-group') ?? [...document.querySelectorAll('.main-nav .nav-group')].find((g) => g.dataset.group.split(',').includes(r.name));
    const group = box?.querySelector('.nav-link > span')?.textContent;
    const here = new DOMParser().parseFromString(String(title), 'text/html').body.textContent.trim();
    const items = [`<a href="/">${t('nav.home')}</a>`];
    if (group) items.push(`<span>${esc(group)}</span>`);
    if (parent && link) items.push(`<a href="${esc(link.getAttribute('href'))}">${esc(link.textContent.trim())}</a>`);
    else if (CRUMB_KIND[r.name]) items.push(`<span>${esc(t(CRUMB_KIND[r.name]))}</span>`);
    items.push(`<span aria-current="page">${esc(/^0x[0-9a-f]{24,}$/i.test(here) ? short(here, 10) : here)}</span>`);
    return `<nav class="crumbs" aria-label="${t('nav.crumbs')}">${items.join('<i aria-hidden="true">/</i>')}</nav>`;
  }
  /**
   * Page heading: breadcrumbs, the title with one line about the page beside it and buttons on the right.
   * @param {{ icon?: string, pic?: string, after?: string, line?: string, crumb?: string, cls?: string }} [o] a picture before the title (a key of IC,
   *   or HTML), something right after the title (a badge), a whole line under it (an address with copy buttons), a shorter last breadcrumb
   *   and a class of the heading
   */
  const head = (title, sub = '', right = '', o = {}) => `${crumbs(o.crumb ?? title)}<div class="page-head${o.cls ? ` ${o.cls}` : ''}"><div class="pg-title">${o.pic ?? (o.icon ? `<span class="pg-ic">${IC[o.icon]}</span>` : '')}<div class="pg-tt"><h1>${title}</h1>${o.after ?? ''}${sub ? `<p class="sub">${sub}</p>` : ''}${o.line ? `<div class="h-line">${o.line}</div>` : ''}</div></div>${right ? `<div class="page-head-right">${right}</div>` : ''}</div>`;
  const metric = (label, value, sub = '', icon = '') => `<div class="metric-card${icon ? ' has-icon' : ''}">${icon ? `<i class="stat-icon">${STAT_ICONS[icon]}</i>` : ''}<span>${label}</span><strong>${value}</strong>${sub ? `<small>${sub}</small>` : ''}</div>`;
  /** A figure with the same small picture as the figures on the home page (a key of STAT_ICONS). */
  const metricWith = (icon, label, value, sub = '') => metric(label, value, sub, icon);
  /** Line pictures for buttons, badges and empty lists: a 24-pixel grid drawn in the colour of the text around them. */
  const IC = Object.fromEntries(Object.entries({
    left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    x: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    filter: '<path d="M4 5h16l-6 7v6l-4 2v-8z"/>', plus: '<path d="M12 5v14M5 12h14"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>', wallet: '<path d="M4 7a2 2 0 0 1 2-2h12v4"/><path d="M4 7v10a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2z"/><path d="M16 14h.01"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M21.5 20a6.5 6.5 0 0 0-4-6"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    code: '<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"/>', book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    fileCheck: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 15l2 2 4-4"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>', qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
    coins: '<ellipse cx="9" cy="6.5" rx="6" ry="2.5"/><path d="M3 6.5v4c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-4"/><path d="M9 15.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-4c0-1.4-2.7-2.5-6-2.5M3 10.5v4c0 1.4 2.7 2.5 6 2.5"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>', at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>', scale: '<path d="M12 3v18M7 21h10M4 7h16M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z"/>',
    vote: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V4h8v7M10 7.5l1.5 1.5L14 6"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>', pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>', hash: '<path d="M5 9h14M5 15h14M10 3L8 21M16 3l-2 18"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>', done: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', truck: '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  }).map(([k, d]) => [k, `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`]));
  /** A badge: ok (green), bad (red), pending (amber) or neutral, with an optional picture. */
  const badge = (kind, text, icon = '') => `<span class="badge${kind ? ` ${kind}` : ''}">${icon ? IC[icon] : ''}${text}</span>`;
  /** A share of a whole as a number with a short bar beside it. */
  const cellBar = (pct, text) => `<span class="cellbar"><span>${text}</span><span class="mini" aria-hidden="true"><i style="width:${Math.max(1.5, Math.min(100, pct)).toFixed(1)}%"></i></span></span>`;
  /** A place in a ranking. */
  const rankN = (n) => `<span class="rank-n">${num(n)}</span>`;
  /** An empty list or page: a picture, one line in bold and what to do next. */
  const emptyState = (icon, title, text = '', action = '') => `<div class="empty empty-state"><span class="empty-ic">${IC[icon]}</span><b>${title}</b>${text ? `<p>${text}</p>` : ''}${action}</div>`;
  /** Choices kept in the page address (a view of a list), drawn as a segmented control. */
  const segLinks = (base, q, key, options, current, label) => `<div class="seg" role="group" aria-label="${esc(label)}">${options.map(([v, l]) => {
    const p = new URLSearchParams(q);
    if (v) p.set(key, v); else p.delete(key);
    p.delete('page');
    const text = p.toString();
    return `<a href="${esc(`${base}${text ? `?${text}` : ''}`)}"${String(v) === String(current) ? ' class="active" aria-current="true"' : ''}>${esc(l)}</a>`;
  }).join('')}</div>`;
  /** A number written inside a share bar shows only where its segment is wide enough for it. */
  const fitBars = (root = app) => root.querySelectorAll('.label-bar i').forEach((i) => { const label = i.querySelector('span'); i.classList.toggle('narrow', !label || label.offsetWidth + 14 > i.clientWidth); });
  /** A search box inside a list's toolbar. */
  const findBox = (id, placeholder, value = '') => `<label class="find">${IC.search}<input id="${id}" type="search" value="${esc(value)}" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" autocomplete="off" spellcheck="false"></label>`;
  let pageFailed = false;
  /** The error page recovers by itself when the node is back, see refreshStats. */
  const errorBox = (m) => {
    pageFailed = true;
    const down = /failed to fetch|networkerror|load failed/i.test(m);
    return `<div class="error-box">${down ? fill('err.down', { rpc: esc(rpcBase) }) : `${t('err.node')}: ${esc(m)}`}</div>`;
  };
  const skeleton = () => `<div class="card">${'<div class="skel skel-row"></div>'.repeat(8)}</div>`;

  document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-toggle-shares]')) { store.set(SHARES_KEY, showShares() ? '0' : '1'); pageHome(true); return; }
    const table = e.target.closest('[data-rate-table]');
    if (table) { toggleRateTable(table); return; }
    // An open filter panel closes with a click anywhere else, like any other menu.
    document.querySelectorAll('.filter-box[open]').forEach((box) => { if (!box.contains(e.target)) box.open = false; });
    const b = e.target.closest('.copy-btn');
    if (b) {
      e.stopPropagation();
      try { await navigator.clipboard.writeText(b.dataset.copy); b.innerHTML = IC.done; b.classList.add('done'); setTimeout(() => { b.innerHTML = IC.copy; b.classList.remove('done'); }, 1200); } catch { /* blocked */ }
    }
    const row = e.target.closest('[data-href]');
    if (row && !e.target.closest('a,button')) navigate(row.dataset.href);
  });

  // ------------------------------------------------------------- connection to the node
  const PORTS = { mainnet: 8545, testnet: 8546 };
  // An Explorer on a domain can have several nodes in config.js (rpc: [...]). It picks the one that answers and is not behind,
  // and switches to the next one on failure. The page keeps working as long as at least one of them runs.
  // A node the visitor chose on the Network page comes first. It is set only there, after its chain ID and genesis were checked;
  // a link cannot set it, so nobody can slip a node of their own into someone else's Explorer.
  const USER_NODE_KEY = `quinvium.userNode.${location.hostname}`;
  const USER_NODE_URL = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?)$/i;
  const userNode = USER_NODE_URL.test(store.get(USER_NODE_KEY) ?? '') ? store.get(USER_NODE_KEY) : null;
  const NODES = [...new Set([userNode, ...(window.AETHER_CONFIG?.rpc ?? [])].map((u) => String(u ?? '').trim().replace(/\/+$/, '')).filter(Boolean))];
  // The chain this domain shows (config.js). A node that is not one of the configured ones must show the same chain ID and genesis.
  const EXPECT = window.AETHER_CONFIG?.expect ?? null;
  const chainChecked = new Map();
  function sameChain(url) {
    if (NODES.includes(url) || !EXPECT) return Promise.resolve(true);
    if (!chainChecked.has(url)) {
      chainChecked.set(url, Promise.all([post(url, 'eth_chainId'), post(url, 'eth_getBlockByNumber', ['0x0', false])])
        .then(([id, block]) => Number(BigInt(id)) === EXPECT.chainId && String(block?.hash).toLowerCase() === EXPECT.genesis.toLowerCase())
        .catch(() => { chainChecked.delete(url); return false; }));
    }
    return chainChecked.get(url);
  }
  const MAX_BEHIND = 3;
  const NODE_PROBE_MS = 4000;
  // Public nodes of the community (the app's "Share node publicly"), as the network's own nodes verified them
  // (quinvium_publicNodes). Kept in this browser, so the Explorer still knows them when its configured nodes are down.
  // They are used only when none of the configured nodes answers, and only when they agree with each other on the chain.
  const COMMUNITY_KEY = `quinvium.publicNodes.${location.hostname}`;
  const COMMUNITY_URL = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/;
  // safePoolUrl:start
  /**
   * A pool's server address comes from the operator, on chain, and goes into commands a miner copies into a terminal.
   * Only a plain address is used: http or https, a host of letters, digits, dots and dashes (or a bracketed IPv6
   * address), an optional port and an optional path of letters, digits and / . - _ ~; no query, fragment, spaces or
   * credentials, at most 128 characters. Anything else gives null, and no command is built from it. An address without
   * a scheme, such as 203.0.113.7:8545, means http:// and comes back with it.
   */
  const POOL_URL = /^https?:\/\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:.]*:[0-9a-f:.]*\])(?::(\d{1,5}))?(?:\/[a-z0-9/._~-]*)?$/i;
  function safePoolUrl(url) {
    if (typeof url !== 'string' || url.length > 128) return null;
    const full = url.includes('://') ? url : `http://${url}`;
    const m = POOL_URL.exec(full);
    if (!m || (m[1] !== undefined && Number(m[1]) > 65535)) return null;
    return full;
  }
  /** The host of a pool's server address, only for an address safePoolUrl accepts. */
  function poolHost(url) {
    const safe = safePoolUrl(url);
    if (!safe) return null;
    try { return new URL(safe).hostname || null; } catch { return null; }
  }
  // safePoolUrl:end
  /**
   * The server address an operator types: empty stays empty, 203.0.113.7:8545 is saved as http://203.0.113.7:8545, and an
   * address miners could not use is refused before it costs a transaction.
   */
  function poolUrlInput(value) {
    const text = String(value ?? '').trim().replace(/\/$/, '');
    if (!text) return '';
    const url = safePoolUrl(text);
    if (!url) throw new Error(t('pools.fUrl'));
    return url;
  }
  let community = (() => { try { return (JSON.parse(store.get(COMMUNITY_KEY) ?? '[]') ?? []).filter((u) => COMMUNITY_URL.test(u)).slice(0, 8); } catch { return []; } })();
  // A node on the visitor's own computer (the Quinvium app or quinvium-node), on the default port of this network.
  // It is asked only after none of the network's own nodes answered, so ordinary visitors never see the browser's question
  // about local network access. Like a community node it must show the same chain ID and genesis.
  const LOCAL_PORTS = { 52401: 8545, 52402: 8546, 52403: 8547 };
  const LOCAL = EXPECT && LOCAL_PORTS[EXPECT.chainId] && !/^(127\.0\.0\.1|localhost)$/.test(location.hostname)
    ? [`http://127.0.0.1:${LOCAL_PORTS[EXPECT.chainId]}`].filter((u) => !NODES.includes(u)) : [];
  let localWanted = false;
  const isLocal = (url) => LOCAL.includes(url);
  // A configured node that did not answer is left out for a few minutes, also after a reload of the tab: a server that is off
  // behind a proxy does not refuse the request, it lets it hang, and every page would wait for it again.
  // Only the fact that a node is down is remembered. The node that replaces it is checked again each time.
  const DEAD_MS = 180_000;
  const DEAD_KEY = `quinvium.deadNodes.${location.hostname}`;
  const dead = (() => { try { return new Map(Object.entries(JSON.parse(sessionStorage.getItem(DEAD_KEY) ?? '{}') ?? {})); } catch { return new Map(); } })();
  const isDead = (url) => Number(dead.get(url) ?? 0) > Date.now();
  function setDead(url, down) {
    if (!NODES.includes(url) || (!down && !dead.has(url))) return;
    if (down) dead.set(url, Date.now() + DEAD_MS); else dead.delete(url);
    try { sessionStorage.setItem(DEAD_KEY, JSON.stringify(Object.fromEntries(dead))); } catch { /* private window */ }
  }
  const candidates = () => (NODES.length ? [...new Set([...NODES, ...(localWanted ? LOCAL : []), ...community])] : []);
  const savedRpc = store.get('aether.rpc');
  let rpcBase = NODES.length ? (NODES.includes(savedRpc) ? savedRpc : NODES[0]) : savedRpc || location.origin;
  let stats = null;
  let contracts = {};
  let reqId = 1;
  let picking = null;

  const SETTLED = 6;
  /** What the Explorer saw when it compared its nodes: which of them show another branch than the majority. */
  let nodeCheck = { checked: 0, height: null, outliers: [] };
  const post = (url, method, params = []) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(NODE_PROBE_MS) })
    .then((r) => r.json()).then((d) => d.result);

  // The release a node runs (web3_clientVersion, such as "quintium-node/2.17.0"). The node with the newest release is
  // preferred; a version counts only up to the newest release named in nodes.json, so a node cannot win by claiming a
  // version that does not exist. Asked again every ten minutes.
  const versionOf = (client) => { const m = /(\d{1,4})\.(\d{1,4})\.(\d{1,4})/.exec(String(client ?? '')); return m ? `${+m[1]}.${+m[2]}.${+m[3]}` : null; };
  const compareVersions = (a, b) => { const x = a.split('.').map(Number); const y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
  const newestVersion = (list) => list.filter(Boolean).reduce((top, v) => (!top || compareVersions(v, top) > 0 ? v : top), null);
  let release = null;
  const versionSeen = new Map();
  async function nodeVersion(url) {
    const seen = versionSeen.get(url);
    if (seen && Date.now() - seen.at < 600_000) return seen.v;
    const v = await post(url, 'web3_clientVersion').then(versionOf, () => null);
    versionSeen.set(url, { v, at: Date.now() });
    return v;
  }

  /**
   * Takes a node from the list: the newest release first, then the network's own nodes, then the highest block. The current
   * one stays while it is among the best and not behind.
   * Nodes are also compared with each other: each one is asked for its block a few blocks below the lowest head.
   * A node whose block differs from the majority follows another branch (or lies); the Explorer does not use it and says so.
   * While a network's own node answers, only the network's own nodes are used. A community node reports its release itself
   * and can show the right old block while it lies about new ones, so it is used only when none of the network's nodes
   * answers.
   * With `skipDead` nodes that just failed are not asked again, so the switch does not wait for them.
   */
  function pickNode(skipDead = false) {
    let LIST = candidates();
    if (LIST.length < 2 && !LOCAL.length) return Promise.resolve(false);
    picking ??= (async () => {
      const probe = async (url) => (!(skipDead && isDead(url)) && (await sameChain(url)) ? post(url, 'eth_blockNumber').then((h) => Number(BigInt(h))).catch(() => -1) : -1);
      // The block of each node and, once it answers on the right chain, the release it runs.
      const look = async (url) => { const h = await probe(url); return [h, h >= 0 ? await nodeVersion(url) : null]; };
      const seen = await Promise.all(LIST.map(look));
      const heights = seen.map(([h]) => h);
      const versions = seen.map(([, v]) => v);
      heights.forEach((h, i) => { if (h >= 0) setDead(LIST[i], false); });
      // None of the network's own nodes answers: from now on the visitor's own node is a candidate too.
      if (!localWanted && LOCAL.length && !LIST.some((url, i) => heights[i] >= 0 && NODES.includes(url))) {
        localWanted = true;
        LIST = [...LIST, ...LOCAL];
        for (const [h, v] of await Promise.all(LOCAL.map(look))) { heights.push(h); versions.push(v); }
      }
      // Community nodes never vote against the network's own nodes: anyone can announce several of them, and a majority
      // of announced nodes must not be able to declare the network's own node an outlier. They count only among themselves,
      // when none of the network's own nodes answers.
      const ownAlive = LIST.some((url, i) => heights[i] >= 0 && NODES.includes(url));
      const voters = (i) => heights[i] >= 0 && (!ownAlive || NODES.includes(LIST[i]));
      // A release newer than the newest published one is not believed.
      const cap = release ?? newestVersion(versions.filter((_, i) => voters(i) && NODES.includes(LIST[i])));
      const ver = (i) => (versions[i] && cap && compareVersions(versions[i], cap) <= 0 ? versions[i] : null);
      const alive = heights.filter((h, i) => voters(i));
      const settled = alive.length ? Math.min(...alive) - SETTLED : -1;
      let outliers = [];
      if (alive.length >= 2 && settled >= 1) {
        const hashes = await Promise.all(LIST.map((url, i) => (!voters(i) ? null : post(url, 'eth_getBlockByNumber', [`0x${settled.toString(16)}`, false]).then((b) => b?.hash ?? null).catch(() => null))));
        const votes = new Map();
        hashes.forEach((h, i) => { if (h && voters(i)) votes.set(h, (votes.get(h) ?? 0) + 1); });
        const [top, count] = [...votes.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
        // Only a real majority decides. Two nodes against each other: both stay, the page warns.
        const majority = count * 2 > [...votes.values()].reduce((x, y) => x + y, 0) ? top : null;
        outliers = LIST.filter((_, i) => voters(i) && hashes[i] && (majority ? hashes[i] !== majority : votes.size > 1));
        nodeCheck = { checked: votes.size ? [...votes.values()].reduce((x, y) => x + y, 0) : 0, height: settled, outliers, majority: !!majority, warned: nodeCheck.warned };
        if (outliers.length && !nodeCheck.warned) { nodeCheck.warned = true; toast(esc(fill('watch.explorerNodes', { list: outliers.map((u) => new URL(u).host).join(', ') }))); }
      }
      const usable = (i) => heights[i] >= 0 && !(nodeCheck.majority && outliers.includes(LIST[i]));
      // The network's own nodes; community nodes only when none of the network's nodes answers.
      const own = (i) => usable(i) && NODES.includes(LIST[i]);
      const ownAny = LIST.some((_, i) => own(i));
      const allowed = ownAny ? own : usable;
      // Of those, the newest release; at the same release the network's own nodes first.
      const top = newestVersion(LIST.map((_, i) => (allowed(i) ? ver(i) : null)));
      const newest = (i) => allowed(i) && (!top || ver(i) === top);
      const pool = LIST.some((_, i) => newest(i) && NODES.includes(LIST[i])) ? (i) => newest(i) && NODES.includes(LIST[i]) : newest;
      const best = Math.max(-1, ...heights.filter((_, i) => pool(i)));
      const index = LIST.indexOf(rpcBase);
      const here = index >= 0 && pool(index) ? heights[index] : -1;
      if (best < 0 || (here >= 0 && best - here <= MAX_BEHIND)) return false;
      rpcBase = LIST[heights.findIndex((h, i) => h === best && pool(i))];
      // Only the network's own nodes are remembered; a community node is used for this visit.
      if (NODES.includes(rpcBase)) store.set('aether.rpc', rpcBase);
      else if (!ownAny) toast(esc(isLocal(rpcBase) ? t('net.local') : fill('net.community', { host: new URL(rpcBase).host })));
      live();
      return true;
    })().finally(() => { picking = null; });
    return picking;
  }

  // A request that takes longer is not given up as long as the node answers a simple question meanwhile.
  const SLOW_MS = 1500;
  const MAX_WAIT_MS = 45_000;
  /** One request to one node. It fails when the node is down or silent, not when a query merely takes long. */
  async function ask(base, body, method) {
    const stop = new AbortController();
    let done = false;
    const answer = fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: stop.signal })
      .then(async (r) => ({ status: r.status, text: await r.text() })).finally(() => { done = true; });
    // Without other nodes (the Explorer in the app or on one's own node) there is nowhere to switch to.
    if (!NODES.length) {
      // A stalled overview read must eventually release the live refresh slot.
      // Keep wallet submissions, batch requests and other queries untouched.
      if (!overviewReads.has(method)) return answer;
      const timer = setTimeout(() => stop.abort(), MAX_WAIT_MS);
      return answer.finally(() => clearTimeout(timer));
    }
    const silent = (async () => {
      await sleep(SLOW_MS);
      if (done) return;
      const alive = await post(base, 'eth_blockNumber').then((h) => h != null, () => false);
      if (alive && !done) await sleep(MAX_WAIT_MS);
      if (done) return;
      stop.abort();
      throw new Error('Failed to fetch: the node does not answer');
    })();
    return Promise.race([answer, silent.then(() => answer)]);
  }
  let siteLoad = null;
  /** nodes.json, read once per page load; a failed read is tried again at the next switch. */
  const savedNodes = () => (siteLoad ??= loadSavedNodes().then((ok) => { if (!ok) siteLoad = null; }));
  /** A JSON-RPC body sent to the node in use; when it does not answer, to the node that replaces it. */
  async function nodeFetch(body, method) {
    const move = async (from) => {
      await savedNodes();
      // The list of a live node replaces the known one (refreshCommunity) and may be empty by the time that node goes down.
      community = [...new Set([...community, ...siteNodes])].slice(0, 16);
      return rpcBase !== from || pickNode(true);
    };
    if (isDead(rpcBase) && !(await move(rpcBase))) setDead(rpcBase, false);
    const base = rpcBase;
    let res = null;
    let error = null;
    try { res = await ask(base, body, method); } catch (e) { error = e; }
    if (res && res.status < 500 && res.status !== 429) return res;
    // An overloaded node is only compared with the others; a broken or silent one is left out for a while.
    if (NODES.length && res?.status === 429) return (await pickNode()) ? ask(rpcBase, body) : res;
    setDead(base, true);
    if (!(await move(base))) {
      setDead(base, false);
      if (error) throw error;
      return res;
    }
    return ask(rpcBase, body);
  }

  const overviewReads = new Set(['aether_stats', 'aether_recentBlocks', 'aether_recentTxs', 'aether_txs',
    'aether_activity', 'aether_chartSeries', 'aether_pools', 'aether_minerShares']);
  async function rpc(method, params = []) {
    const call = async () => JSON.parse((await nodeFetch(JSON.stringify({ jsonrpc: '2.0', id: reqId++, method, params }), method)).text);
    let data = await call();
    // The node's per-address limit was reached (other tabs, a wallet on the same connection): wait a little and try again
    // instead of showing an error.
    for (let wait = 700; busy(data) && wait <= 6000; wait *= 2) {
      await sleep(wait + Math.random() * 300);
      data = await call();
    }
    if (data.error) throw new Error(data.error.message);
    return data.result;
  }
  const BUSY = -32005;
  // -32005 also means a query over too many blocks; waiting does not help that one, so it is not retried.
  const busy = (r) => r.error?.code === BUSY && !/range|rozsah/i.test(r.error?.message ?? '');
  /** The node answers eth_getLogs over at most 10 000 blocks: a query from block 0 is split into windows. */
  const LOG_WINDOW = 10000;
  async function logsFromStart(filter) {
    const tip = await provider().getBlockNumber();
    const windows = [];
    for (let from = 0; from <= tip; from += LOG_WINDOW) windows.push(provider().getLogs({ ...filter, fromBlock: from, toBlock: Math.min(tip, from + LOG_WINDOW - 1) }));
    return (await Promise.all(windows)).flat();
  }
  const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
  /** One provider per node for contract reads; it batches calls made together and waits out the node's limit like rpc(). */
  class PatientProvider extends ethers.JsonRpcProvider {
    // The same request path as rpc(): a contract read on a silent node moves to another one instead of hanging.
    async _post(payload) {
      const r = await nodeFetch(JSON.stringify(payload));
      if (r.status >= 400) throw new Error(`HTTP ${r.status}`);
      const out = JSON.parse(r.text);
      return Array.isArray(out) ? out : [out];
    }
    async _send(payload) {
      let out = await this._post(payload);
      for (let wait = 700; out.some(busy) && wait <= 6000; wait *= 2) {
        await sleep(wait + Math.random() * 300);
        out = await this._post(payload);
      }
      return out;
    }
  }
  let sharedProvider = null;
  const provider = () => {
    if (sharedProvider?.base !== rpcBase) sharedProvider = { base: rpcBase, p: new PatientProvider(rpcBase, undefined, { staticNetwork: true, batchMaxCount: 20 }) };
    return sharedProvider.p;
  };
  /**
   * A provider bound to one of the network's own nodes (config.js, or the node the visitor chose on the Network page), or to
   * the visitor's own node once the page found it; never to a community node. The P2P steps that lock coins or reveal a
   * buyer's secret rest on it: anyone can announce a community node, and such a node could show a trade or a lock that is
   * not the real one. Null when none of them answers.
   */
  const trustedProviders = new Map();
  async function trustedProvider() {
    // The Explorer in the app or on a node reads only from the node it was loaded from.
    if (!NODES.length) return provider();
    const own = [...NODES, ...(localWanted ? LOCAL : [])];
    for (const url of new Set([...(own.includes(rpcBase) ? [rpcBase] : []), ...own])) {
      if (!(await sameChain(url)) || (await post(url, 'eth_blockNumber').catch(() => null)) == null) continue;
      if (!trustedProviders.has(url)) trustedProviders.set(url, new ethers.JsonRpcProvider(url, undefined, { staticNetwork: true }));
      return trustedProviders.get(url);
    }
    return null;
  }
  // Ticker by network: QU on mainnet, tQU on testnet, so a test coin is not confused with a real one.
  /** The currency for display: QU (tQU, dQU), or with the Quinvium symbol (U+E000 from quinvium-symbol.ttf) when chosen in the footer. */
  const nameCache = new Map();   // address -> primary .qu name ('' none), for lists and the header
  let coinStyle = store.get('quinvium.coin') === 'symbol' ? 'symbol' : 'text';
  const coin = () => { const c = stats?.currency ?? 'QU'; return coinStyle === 'symbol' ? c.replace(/QU$/, '\uE000') : c; };
  // Contract names are stored in genesis. The user sees the network's name, not the internal name.
  const CONTRACT_LABELS = { WAET: 'Wrapped QU', AetherNames: 'Quinvium Names' };
  // Contracts deployed after the network started (Swap, bridge, token list) have their address in deployments.json, not in genesis.
  const extraLabels = new Map();
  /**
   * Stratum pools that are not pool contracts (deployments.json stratumPools): the block reward goes to the operator's wallet and
   * the operator pays miners from it. The Explorer names that wallet so its blocks are not shown as a solo miner. It appears in the
   * hashrate split only once it mines blocks, so a pool without a working server is never shown.
   */
  const stratumPools = new Map();
  /**
   * The network's wrapped coin still has the old name and symbol in genesis. It is shown under the network's name: Wrapped QU (WQU),
   * on testnet Wrapped tQU (WtQU). Other tokens have a name and symbol exactly as in their contract.
   */
  const tokenFace = (address, name, symbol) => (contracts.WAET && String(address).toLowerCase() === contracts.WAET.address.toLowerCase()
    ? { name: `Wrapped ${coin()}`, symbol: `W${coin()}` } : { name, symbol });
  const labelOf = (a) => {
    const lower = String(a).toLowerCase();
    for (const [name, c] of Object.entries(contracts)) if (c.address?.toLowerCase() === lower) return CONTRACT_LABELS[name] ?? name;
    return extraLabels.get(lower) ?? null;
  };

  let nodeDown = false;
  let pageTick = null;      // a page puts here what should refresh on a new block
  // The P2P step that runs now, kept outside the page: the desktop app opens the P2P page again after the wallet confirms,
  // and a new page must not offer the same step while its transaction still waits for a block (21 December 2026).
  let p2pRunning = null;
  // false on the public Explorer (config.js): /p2p is then only the visitor's own trades and offers.
  const P2P_MARKET = window.AETHER_CONFIG?.p2pMarket !== false;
  let walletTick = null;    // and here what should refresh when the wallet in the header connects or changes account
  let walletSeen = null;
  let communityAt = 0;
  /** nodes.json is saved with the site at each deploy (ops/pages/nodes.mjs): a first visit during an outage knows community nodes too. */
  let siteNodes = [];
  async function loadSavedNodes() {
    if (!EXPECT) return true;
    try {
      const d = await (await fetch('/nodes.json', { signal: AbortSignal.timeout(4000) })).json();
      release = versionOf(d?.release) ?? release;
      const urls = (Array.isArray(d?.[EXPECT.chainId]) ? d[EXPECT.chainId] : []).map(String).filter((u) => COMMUNITY_URL.test(u));
      siteNodes = urls.slice(0, 16);
      community = [...new Set([...community, ...siteNodes])].slice(0, 16);
      return true;
    } catch { return false; /* not published here */ }
  }
  /** Refreshes the list of verified community nodes from the node in use, at most every ten minutes. */
  function refreshCommunity() {
    if (!NODES.length || Date.now() - communityAt < 600_000) return;
    communityAt = Date.now();
    rpc('quinvium_publicNodes').then((list) => {
      const urls = (Array.isArray(list) ? list : []).map((n) => String(n?.url ?? '')).filter((u) => COMMUNITY_URL.test(u)).slice(0, 8);
      // The node's list is current: it already left out nodes that stopped answering, so it replaces the remembered one.
      community = urls;
      store.set(COMMUNITY_KEY, JSON.stringify(community));
    }).catch(() => {});
  }

  let statsRun = null;
  function refreshStats() {
    if (statsRun?.base === rpcBase) return statsRun.promise;
    const job = { base: rpcBase };
    statsRun = job;
    job.promise = readStats(job).finally(() => { if (statsRun === job) statsRun = null; });
    return job.promise;
  }

  async function readStats(job) {
    try {
      const result = await rpc('aether_stats');
      // nodeFetch can successfully retry the read on a replacement node.
      if (statsRun !== job) return null;
      stats = result;
      refreshCommunity();
      nodeDown = false;
      $('footer-net').textContent = stats.network;
      $('footer-status').innerHTML = `<b>#${num(stats.height)}</b> · ${num(stats.peers)} ${t('foot.peers')} · ${num(stats.mempool)} tx`;
      $('footer-chain').textContent = `Chain ID ${stats.chainId}`;
      $('footer-ver').textContent = fill('foot.node', { v: String(stats.version ?? '').split('/').pop() });
      $('node-dot').style.background = '';
      pageMeta();
      $('hnet-label').textContent = stats.network === 'mainnet' ? 'Mainnet' : stats.network === 'testnet' ? 'Testnet' : stats.network;
      $('hnet-dot').classList.toggle('testnet', stats.network !== 'mainnet');
      // The top bar: the newest block, the gas price a normal transaction pays now and the network hashrate.
      $('tb-height').textContent = `#${num(stats.height)}`;
      $('tb-height').href = `/block/${stats.height}`;
      $('tb-gas').textContent = `${gwei(BigInt(stats.baseFee ?? 0) + BigInt(stats.tips?.normal ?? 0))} gwei`;
      $('tb-rate').textContent = rate(stats.hashrate);
      $('hnet-btn').title = $('hnet-label').textContent;
      document.querySelectorAll('.net-pop [data-net]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.net === stats.network)));
      renderWallet();
      if (pageFailed) { pageFailed = false; render(); }
    } catch (e) {
      if (statsRun !== job || job.base !== rpcBase) return null;
      nodeDown = true;
      $('footer-status').textContent = t('err.node');
      $('node-dot').style.background = 'var(--danger)';
    }
    return stats;
  }

  let ws = null;
  function live() {
    try { ws?.close(); } catch { /* closed */ }
    ws = new WebSocket(rpcBase.replace(/^http/, 'ws'));
    const mine = ws;
    ws.onopen = () => {
      if (mine !== ws) return;
      mine.send(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_subscribe', params: ['newHeads'] }));
      if (pageFailed) refreshStats();
    };
    ws.onclose = () => { if (mine === ws) setTimeout(() => { if (mine === ws) live(); }, 4000); };
    ws.onerror = () => mine.close();
    ws.onmessage = (ev) => {
      if (mine !== ws) return;
      const m = JSON.parse(ev.data);
      if (m.method !== 'eth_subscription') return;
      // A tab in the background shows nobody anything: new blocks are only noted and the page catches up when it is shown.
      if (hiddenTab()) { missedBlocks = true; return; }
      queueLiveTick();
    };
  }

  /** Every request costs the public RPC (and its daily limit), so a tab in the background does not ask the node anything. */
  const hiddenTab = () => document.visibilityState === 'hidden';
  let missedBlocks = false;
  let liveSeq = null;
  let liveTimer = null;
  let lastLiveStart = -Infinity;
  const catchingUp = (s) => !!s?.syncing || s?.behind > 3;

  // A burst of head notifications needs one current view. Keep one trailing
  // refresh, even if the last block arrived while a slow chart was loading.
  function queueLiveTick() {
    missedBlocks = true;
    if (hiddenTab() || liveSeq === renderSeq || liveTimer !== null) return;
    const interval = catchingUp(stats) ? 3000 : 300;
    const wait = Math.max(0, lastLiveStart + interval - performance.now());
    liveTimer = setTimeout(async () => {
      liveTimer = null;
      if (hiddenTab()) return;
      const seq = renderSeq;
      liveSeq = seq;
      missedBlocks = false;
      lastLiveStart = performance.now();
      try {
        const s = await refreshStats();
        if (seq !== renderSeq) return;
        if (hiddenTab()) { missedBlocks = true; return; }
        if (nodeDown || !s) return;
        if (route().name === 'home') await pageHome(true, s);
        if (seq !== renderSeq || hiddenTab()) return;
        await pageTick?.();
        if (seq === renderSeq) fillNames().catch(() => {});
      } catch { /* a page may have gone away during the refresh */ }
      finally {
        // A slow request on a previous page cannot release the current page's slot.
        if (liveSeq === seq) {
          liveSeq = null;
          if (missedBlocks) queueLiveTick();
        }
      }
    }, wait);
  }
  document.addEventListener('visibilitychange', () => {
    if (hiddenTab() || !stats) return;
    if (missedBlocks) queueLiveTick();
    else if (liveSeq !== renderSeq && liveTimer === null) refreshStats();
  });

  function toast(html, href) {
    const box = $('toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = html;
    el.addEventListener('click', () => { if (href) navigate(href); el.remove(); });
    box.appendChild(el);
    setTimeout(() => el.remove(), 4500);
    while (box.children.length > 3) box.firstChild.remove();
  }

  // ------------------------------------------------------------- wallet
  let account = null;
  let walletChain = null;
  // Browser wallets announce themselves (EIP-6963), older ones only through window.ethereum. Mobile ones connect through WalletConnect.
  let chosen = null;
  const announced = new Map();
  window.addEventListener('eip6963:announceProvider', (e) => { announced.set(e.detail.info.uuid, e.detail); });
  window.dispatchEvent(new Event('eip6963:requestProvider'));

  function detectedWallets() {
    const list = [...announced.values()].map((d) => ({ id: d.info.rdns || d.info.uuid, name: d.info.name, icon: d.info.icon, provider: d.provider }));
    if (window.aether && !list.some((x) => x.provider === window.aether)) list.unshift({ id: 'aether', name: 'Quinvium Wallet', provider: window.aether });
    if (window.ethereum && !list.some((x) => x.provider === window.ethereum)) list.push({ id: 'injected', name: window.ethereum.isMetaMask ? 'MetaMask' : t('connect.browser'), provider: window.ethereum });
    return list;
  }

  function useWallet(entry) {
    chosen = entry;
    store.set('aether.wallet', entry.id);
    entry.provider.on?.('accountsChanged', (a) => { account = a[0] ?? null; renderWallet(); });
    entry.provider.on?.('chainChanged', (c) => { walletChain = c; renderWallet(); });
  }

  /** A previously chosen wallet connects without asking after the page loads. */
  function restoreWallet() {
    if (chosen) return;
    if (embedded && window.aether) { useWallet({ id: 'aether', name: 'Quinvium Wallet', provider: window.aether }); return; }
    const entry = detectedWallets().find((x) => x.id === store.get('aether.wallet'));
    if (entry) useWallet(entry);
  }

  const wallet = () => chosen?.provider ?? null;
  const walletNames = () => {
    const name = chosen?.name ?? null;
    return { w: name ?? t('wallet.generic'), of: name ?? t('wallet.genericOf') };
  };
  const chainHex = () => `0x${stats.chainId.toString(16)}`;
  const networkLabel = () => (stats.network === 'mainnet' ? 'Quinvium' : `Quinvium ${stats.network[0].toUpperCase()}${stats.network.slice(1)}`);
  const wrongNetwork = () => !!(account && walletChain && stats && BigInt(walletChain) !== BigInt(stats.chainId));

  function renderWallet() {
    const b = $('login-btn');
    const wrong = wrongNetwork();
    const shown = !!account && !wrong;
    if ((shown ? account : null) !== walletSeen) { walletSeen = shown ? account : null; walletTick?.(); bellWatch(); }
    const own = account ? nameCache.get(account.toLowerCase()) : '';
    if (account && !wrong && own === undefined) lookupOwnName(account);
    if (!account) b.textContent = t('wallet.connect');
    else if (wrong) b.textContent = t('wallet.switchBtn');
    else b.innerHTML = `${avatar(account)}<span>${esc(own ? `${own}.qu` : short(account, 6))}</span>${CHEVRON}`;
    b.classList.toggle('connected', shown);
    b.classList.toggle('wrong-network', wrong);
    const pop = $('account-pop');
    pop.classList.remove('open');
    pop.innerHTML = shown ? `<div class="pop-head">${avatar(account, 'large')}<div>${own ? `<strong class="pop-name">${esc(own)}.qu</strong>` : ''}<strong>${esc(short(account, 8))}</strong><small>${esc(walletNames().w)}</small></div></div>
      <button id="account-copy">${t('wallet.copy')}</button><a href="/address/${esc(account)}">${t('wallet.view')}</a>${embedded ? '' : `<button id="account-off">${t('wallet.disconnect')}</button>`}` : '';
    if (!shown) return;
    $('account-copy').onclick = async () => { await navigator.clipboard.writeText(account); toast(t('wallet.copied')); };
    if ($('account-off')) $('account-off').onclick = disconnect;
  }

  /** The primary .qu name of the connected account for the header; the button is redrawn once it is known. */
  async function lookupOwnName(a) {
    const key = a.toLowerCase();
    nameCache.set(key, '');
    try {
      const n = await new ethers.Contract(contracts.AetherNames.address, contracts.AetherNames.abi, provider()).nameOf(a);
      nameCache.set(key, n);
      if (n && account?.toLowerCase() === key) renderWallet();
      fillNames(document.querySelector('header')).catch(() => {});
    } catch { nameCache.delete(key); }
  }

  /** The page forgets the connection. A wallet that supports it also revokes its permission. */
  async function disconnect() {
    await wallet()?.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }).catch(() => {});
    await wallet()?.disconnect?.().catch(() => {});
    store.set('aether.wallet', 'off');
    chosen = null;
    account = null;
    renderWallet();
    if (route().name === 'address') render();
  }

  // The wallet's first detection after load. Pages that show their own address (pool connection guide) briefly wait for it.
  let walletReady = Promise.resolve();
  const walletKnown = () => Promise.race([walletReady, new Promise((r) => { setTimeout(r, 1500); })]);
  /** Finds out the wallet state without any window. */
  async function syncWallet() {
    restoreWallet();
    const w = wallet();
    if (!w) return;
    try {
      const [list, chain] = await Promise.all([w.request({ method: 'eth_accounts' }), w.request({ method: 'eth_chainId' })]);
      account = list?.[0] ?? null;
      walletChain = chain;
      renderWallet();
    } catch { /* the wallet is not answering now; the state stays */ }
  }

  async function addNetwork() {
    const w = wallet();
    if (!w) { toast(t('wallet.none')); return; }
    // The wallet keeps this address for good and sends every transaction through it: the network's public node from
    // config.js, never a community node the page happens to read from now. Without configured nodes (the Explorer in the
    // app or on a node), the node the page was loaded from.
    const official = (window.AETHER_CONFIG?.rpc ?? []).map((u) => String(u ?? '').trim().replace(/\/+$/, '')).filter(Boolean);
    const chain = {
      chainId: chainHex(), chainName: networkLabel(), rpcUrls: official.length ? official : [rpcBase.replace(/\/$/, '')],
      nativeCurrency: { name: 'Quinvium', symbol: stats.currency, decimals: 18 },
    };
    try {
      await w.request({ method: 'wallet_addEthereumChain', params: [{ ...chain, blockExplorerUrls: [location.origin] }] });
    } catch (e) {
      // The wallet may refuse a link to the local Explorer; it must not be left without a network because of that.
      if (e.code !== -32602) throw e;
      await w.request({ method: 'wallet_addEthereumChain', params: [chain] });
    }
  }

  async function switchNetwork() {
    try {
      await wallet().request({ method: 'wallet_switchEthereumChain', params: [{ chainId: chainHex() }] });
    } catch (e) {
      // A rejection or an already pending request does not mean the wallet does not know the network.
      if (e.code === 4001 || e.code === -32002) throw e;
      await addNetwork();
    }
  }

  // Connecting is a guide. The window stays open and says what to do until it succeeds or the user closes it.
  const WALLET_POLL_MS = 1500;
  let walletFlow = null;

  function walletClose() {
    clearInterval(walletFlow?.timer);
    walletFlow = null;
    $('wallet-dialog')?.remove();
  }

  function walletCancel() {
    const flow = walletFlow;
    if (!flow) return;
    walletClose();
    flow.reject(Object.assign(new Error(t('wallet.cancelled')), { code: 4001 }));
  }

  function walletShow(kind, detail = '') {
    const v = { ...walletNames(), net: stats ? esc(networkLabel()) : '', coin: esc(coin()) };
    const where = ONLY_PAGE ? '' : `<p class="wallet-hint">${window.aether?.isDesktop ? t('wallet.whereApp') : fill('wallet.whereExt', v)}</p>`;
    const waiting = `<div class="wallet-wait"><span></span>${t('wallet.waiting')}</div>`;
    const list = (keys) => `<ol class="wallet-steps">${keys.map((k) => `<li>${fill(k, v)}</li>`).join('')}</ol>`;
    const [title, body, retry] = {
      approve: () => [t('wallet.approveTitle'), `<p>${fill('wallet.approveBody', v)}</p>${waiting}${where}`],
      stuck: () => [fill('wallet.stuckTitle', v), `${list(['wallet.stuck1', 'wallet.stuck2', 'wallet.stuck3'])}${waiting}`, true],
      network: () => [fill('wallet.netTitle', v), `<p>${fill('wallet.netBody', v)}</p>${kv([[t('wallet.netChain'), num(stats.chainId)], [t('wallet.netRpc'), `<span class="hash">${esc(rpcBase)}</span>`], [t('wallet.netCoin'), esc(coin())]])}${waiting}${where}`],
      rejected: () => [t('wallet.rejectedTitle'), `<p>${t('wallet.rejectedBody')}</p>`, true],
      failed: () => [t('wallet.failedTitle'), `<p>${esc(detail)}</p>`, true],
      pick: () => [t('connect.title'), `<p>${t('connect.sub')}</p>${walletPicker()}`],
      wc: () => [t('connect.wcTitle'), `<p>${t('connect.wcBody')}</p><div class="wc-qr">${qrTag(detail)}<span class="wallet-wait"><span></span>${t('wallet.waiting')}</span></div>`],
      wcSetup: () => [t('connect.wcTitle'), `<p>${t('connect.wcSetup')}</p><form class="tool-form" id="wc-form"><label>Project ID<input name="project" autocomplete="off" spellcheck="false" required></label><button class="primary-btn" type="submit">${t('connect.wcSave')}</button></form>`],
      none: () => [t('wallet.none'), `<p>${t('wallet.noneBody')}</p>`],
      down: () => [t('wallet.downTitle'), `<p>${fill('err.down', { rpc: esc(rpcBase) })}</p>`, true],
    }[kind]();
    let box = $('wallet-dialog');
    if (!box) {
      box = document.createElement('div');
      box.id = 'wallet-dialog';
      box.className = 'modal-backdrop';
      box.addEventListener('click', (e) => {
        if (e.target === box || e.target.closest('[data-wallet-close]')) walletCancel();
        else if (e.target.closest('[data-wallet-retry]')) walletAdvance();
        const option = e.target.closest('[data-wallet]');
        if (option) pickWallet(option.dataset.wallet);
      });
      box.addEventListener('submit', (e) => {
        e.preventDefault();
        store.set('aether.wcProject', new FormData(e.target).get('project').trim());
        pickWallet('walletconnect');
      });
      document.body.appendChild(box);
    }
    box.dataset.step = kind;
    box.innerHTML = `<div class="modal wallet-card" role="dialog" aria-modal="true" aria-labelledby="wallet-title">
      <button class="wallet-x" data-wallet-close aria-label="${t('wallet.close')}">×</button>
      <h2 id="wallet-title">${title}</h2>${body}
      <div class="wallet-actions">${retry ? `<button class="primary-btn" data-wallet-retry>${t('wallet.retry')}</button>` : ''}<button class="ghost-btn" data-wallet-close>${t('wallet.close')}</button></div>
    </div>`;
  }

  const WALLET_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h15a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7Zm0 0 2-3h12v3M16 14h.01"/></svg>';
  const PHONE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/></svg>';
  const qrTag = (text) => {
    const code = window.qrcode(0, 'M');
    code.addData(text);
    code.make();
    return code.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  };

  function walletPicker() {
    const found = detectedWallets();
    const row = (id, icon, name, note, tag = '') => `<button class="wallet-option" data-wallet="${esc(id)}"><span class="wallet-icon">${icon}</span><span><strong>${esc(name)}</strong><small>${esc(note)}</small></span>${tag ? `<span class="tag">${esc(tag)}</span>` : ''}</button>`;
    const picture = (x) => (/^data:image\//.test(x.icon ?? '') ? `<img src="${esc(x.icon)}" alt="">` : WALLET_ICON);
    return `<div class="wallet-options">${found.map((x) => row(x.id, picture(x), x.name, t('connect.browserNote'), t('connect.found'))).join('')}
      ${found.length ? '' : `<a class="wallet-option" href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer"><span class="wallet-icon">${WALLET_ICON}</span><span><strong>MetaMask</strong><small>${t('connect.install')}</small></span></a>`}
      ${row('walletconnect', PHONE_ICON, 'WalletConnect', t('connect.wcNote'))}</div><p class="wallet-hint">${t('connect.appHint')}</p>`;
  }

  async function pickWallet(id) {
    const flow = walletFlow;
    if (id !== 'walletconnect') {
      const entry = detectedWallets().find((x) => x.id === id);
      if (entry) { useWallet(entry); walletAdvance(); }
      return;
    }
    const project = window.AETHER_CONFIG?.walletConnectProjectId || store.get('aether.wcProject');
    if (!project) { walletShow('wcSetup'); return; }
    try {
      if (!window.AetherWalletConnect) {
        await new Promise((resolve, reject) => {
          const tag = document.createElement('script');
          tag.src = '/walletconnect.js';
          tag.onload = resolve;
          tag.onerror = () => reject(new Error(t('connect.wcMissing')));
          document.head.appendChild(tag);
        });
      }
      await refreshStats();
      const provider = await window.AetherWalletConnect.init({
        projectId: project, chainId: stats.chainId, rpcUrl: rpcBase,
        metadata: { name: 'Quinvium Explorer', description: 'Quinvium network explorer', url: location.origin, icons: [] },
      });
      provider.on('display_uri', (uri) => { if (walletFlow === flow) walletShow('wc', uri); });
      await provider.connect();
      useWallet({ id: 'walletconnect', name: 'WalletConnect', provider });
      walletAdvance();
    } catch (e) {
      if (walletFlow === flow) walletShow('failed', e.message);
    }
  }

  /** The next step according to the actual state of the wallet, so an approval of an earlier request is also recognised. */
  async function walletAdvance() {
    const flow = walletFlow;
    if (!flow) return;
    clearInterval(flow.timer);
    flow.step = null;
    restoreWallet();
    const w = wallet();
    if (!w) { walletShow('pick'); return; }
    await refreshStats();
    if (walletFlow !== flow) return;
    if (nodeDown) { walletShow('down'); return; }
    await syncWallet();
    if (walletFlow !== flow) return;
    account ??= flow.granted ?? null;
    const step = !account ? 'approve' : wrongNetwork() ? 'network' : null;
    if (!step) {
      walletClose();
      renderWallet();
      toast(`${t('wallet.ready')} <b>${esc(networkLabel())}</b>`);
      flow.resolve(account);
      return;
    }
    flow.step = step;
    const cleared = () => (step === 'approve' ? !!account : !wrongNetwork());
    flow.timer = setInterval(async () => {
      await syncWallet();
      if (walletFlow === flow && flow.step === step && cleared()) walletAdvance();
    }, WALLET_POLL_MS);
    walletShow(step);
    try {
      if (step === 'approve') flow.granted = (await w.request({ method: 'eth_requestAccounts' }))?.[0];
      else await switchNetwork();
    } catch (e) {
      if (walletFlow !== flow || flow.step !== step) return;
      // The wallet already has a request from earlier and will not open a new window. We wait until the user handles it.
      if (e.code === -32002) { walletShow('stuck'); return; }
      clearInterval(flow.timer);
      walletShow(e.code === 4001 ? 'rejected' : 'failed', e.message);
      return;
    }
    if (walletFlow === flow && flow.step === step) walletAdvance();
  }

  async function connect() {
    if (store.get('aether.wallet') === 'off') store.set('aether.wallet', '');
    await syncWallet();
    if (account && !wrongNetwork()) return account;
    if (!walletFlow) {
      walletFlow = {};
      walletFlow.promise = new Promise((resolve, reject) => Object.assign(walletFlow, { resolve, reject }));
      walletAdvance();
    }
    return walletFlow.promise;
  }

  async function signer() {
    await connect();
    return new ethers.BrowserProvider(wallet()).getSigner();
  }

  // ------------------------------------------------------------- overview
  const blockRows = (list) => (list.length ? `<div class="activity-list">${list.map((b) => `
    <div class="activity-row rowlink" data-href="/block/${b.number}">
      <span class="row-icon">${BLOCK_ICON}</span>
      <strong>#${num(b.number)}</strong>
      <span class="row-who hash">${esc(labelOf(b.miner) ?? short(b.miner, 6))}</span>
      <span class="row-value">${aet(b.reward, 2)} ${esc(coin())}</span>
      <span class="row-age">${ago(b.timestamp)}</span>
    </div>`).join('')}</div>` : `<div class="empty">${t('x.noBlocks')}</div>`);


  // ------------------------------------------------------------- typ transakce
  // What a transaction did, in plain words: by the target contract and the called function. The transaction is enough; deployed contracts
  // and the pool list, both from the cache. For a transfer the direction relative to the viewed address is shown.
  const CALL_TYPES = {
    SwapRouter: { swapExactTokensForTokens: 'swap', swapExactNativeForTokens: 'swap', swapExactTokensForNative: 'swap', addLiquidity: 'liqAdd', addLiquidityNative: 'liqAdd', removeLiquidity: 'liqRemove', removeLiquidityNative: 'liqRemove' },
    BridgeGateway: { send: 'bridgeOut', requestBitcoinDeposit: 'bridgeOut', deliver: 'bridgeIn', executeQueued: 'bridgeIn', cancelDelivery: 'bridgeCancel', cancelQueued: 'bridgeCancel', attest: 'bridgeSign', post: 'bridgeSign' },
    WAET: { deposit: 'wrap', withdraw: 'unwrap' },
    AetherPool: { submitShare: 'poolShare', submitShares: 'poolShare', claim: 'poolPayout', payout: 'poolPayout', settle: 'poolPayout', withdrawFee: 'poolPayout' },
    PoolFactory: { createPool: 'poolCreate' },
    AetherNames: { '*': 'name' },
    Notary: { '*': 'notary' },
    Escrow: { '*': 'escrow' },
    TokenFactory: { create: 'tokenCreate' },
  };
  const TOKEN_TYPES = { transfer: 'tokenTransfer', transferFrom: 'tokenTransfer', approve: 'approve', mint: 'mint' };
  const callInterfaces = new Map();
  const callInterface = (name) => {
    if (!callInterfaces.has(name)) {
      let i = null;
      try { i = contracts[name]?.abi ? new ethers.Interface(contracts[name].abi) : null; } catch { i = null; }
      callInterfaces.set(name, i);
    }
    return callInterfaces.get(name);
  };
  let tokenCalls = null;
  let typeCtx = {};
  /** Deployed network contracts and pools for determining the type. The page lists can then determine the type without another query. */
  async function typeContext() {
    const base = rpcBase, chain = stats?.chainId;
    const [d, pools] = await Promise.all([deployment().catch(() => null), poolNames().catch(() => new Map())]);
    const ctx = { d, pools };
    if (base === rpcBase && chain === stats?.chainId) typeCtx = ctx;
    return ctx;
  }

  // Pool labels are optional on the overview. A slow contract batch must not
  // block the next refresh or cause a new lookup on every block.
  let homeLabels = null;
  function homeTypeContext() {
    const base = rpcBase, chain = stats?.chainId;
    if (homeLabels?.base === base && homeLabels.chain === chain) return homeLabels.ready;
    const job = { base, chain };
    homeLabels = job;
    let timer;
    const deadline = new Promise(resolve => { timer = setTimeout(resolve, SLOW_MS); });
    const read = typeContext().catch(() => {}).finally(() => {
      clearTimeout(timer);
      if (homeLabels === job) homeLabels = null;
    });
    job.ready = Promise.race([read, deadline]);
    return job.ready;
  }
  /** @returns {{ kind: string, call?: object, contract?: string }} */
  function txType(x, ctx = typeCtx) {
    if (!x.to) return { kind: 'create' };
    const input = x.input ?? '0x';
    if (input === '0x') return { kind: 'transfer' };
    const to = x.to.toLowerCase();
    const d = ctx?.d;
    const contract = Object.entries(contracts).find(([, v]) => v.address && v.address.toLowerCase() === to)?.[0]
      ?? (d?.swap?.router?.toLowerCase() === to ? 'SwapRouter' : d?.gateway?.toLowerCase() === to ? 'BridgeGateway' : ctx?.pools?.has(to) ? 'AetherPool' : null);
    if (contract && CALL_TYPES[contract]) {
      try {
        const call = callInterface(contract)?.parseTransaction({ data: input, value: x.value });
        const kind = call && (CALL_TYPES[contract][call.name] ?? CALL_TYPES[contract]['*']);
        if (kind) return { kind, call, contract };
      } catch { /* another function */ }
    }
    tokenCalls ??= new ethers.Interface(['function transfer(address to, uint256 amount)', 'function approve(address spender, uint256 amount)', 'function transferFrom(address from, address to, uint256 amount)', 'function mint(address to, uint256 amount)']);
    try {
      const call = tokenCalls.parseTransaction({ data: input });
      if (call && TOKEN_TYPES[call.name]) return { kind: TOKEN_TYPES[call.name], call };
    } catch { /* not a token */ }
    return { kind: 'call' };
  }
  /** Direction relative to the viewed address. For a token transfer the token's sender and recipient decide, not the contract address. */
  function txDirection(x, type, viewer) {
    if (!viewer) return null;
    const v = viewer.toLowerCase();
    let from = x.from?.toLowerCase() === v;
    let to = x.to?.toLowerCase() === v;
    if (type.kind === 'tokenTransfer' && type.call) {
      const transferFrom = type.call.name === 'transferFrom';
      if (transferFrom) from = type.call.args.from.toLowerCase() === v;
      to = (transferFrom ? type.call.args.to : type.call.args[0]).toLowerCase() === v;
    }
    if (from && to) return 'self';
    return from ? 'out' : to ? 'in' : null;
  }
  /** Method: the called function name, Transfer for a transfer, Contract deployment for a deployment. */
  const humanize = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
  let methodInterfaces = null;
  function methodName(x) {
    if (!x.to) return t('type.create');
    const input = x.input ?? '0x';
    if (input === '0x') return t('type.transfer');
    const type = txType(x);
    if (type.call) return humanize(type.call.name);
    methodInterfaces ??= [ERC20_CALLS, ...Object.values(contracts).map((c) => { try { return c.abi ? new ethers.Interface(c.abi) : null; } catch { return null; } }).filter(Boolean)];
    for (const i of methodInterfaces) {
      try {
        const f = i.getFunction(input.slice(0, 10));
        if (f) return humanize(f.name);
      } catch { /* another contract */ }
    }
    return input.slice(0, 10);
  }
  /** Fee paid: gas used times the actual price. A pending transaction does not have it yet. */
  const txFee = (x) => (x.gasUsed !== undefined && x.gasUsed !== null && x.gasPrice ? BigInt(x.gasUsed) * BigInt(x.gasPrice) : null);
  const previews = new Map();
  const eyeButton = (hash) => `<button type="button" class="eye-btn" data-preview="${esc(hash)}" title="${t('tx.preview')}" aria-label="${t('tx.preview')}">${EYE_ICON}</button>`;
  /** Quick transaction preview from a list row, without another node query. */
  function previewHtml(x) {
    const fee = txFee(x);
    const status = x.status === undefined || x.status === null ? (x.blockNumber ? '' : `<span class="badge pending">${t('b.pending')}</span>`) : txStatus(x);
    // One line per value, like in the design: a short label column and values cut with an ellipsis, never wrapped.
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    return `<div class="preview-head"><strong>${t('tx.previewTitle')}</strong>${status}</div><dl class="peek-kv">${[
      row(t('t.hash'), `<span class="mono-sm" title="${esc(x.hash)}">${esc(short(x.hash, 10))}</span>`),
      row(t('t.method'), `<span class="method">${esc(methodName(x))}</span>`),
      row(t('t.from'), addrLink(x.from)), row(t('t.to'), x.to ? addrLink(x.to) : '—'),
      row(t('t.value'), `${aet(x.value, 6)} ${esc(coin())}`),
      row(t('t.fee'), fee === null ? '—' : `${aet(fee, 8)} ${esc(coin())}`),
      row(t('t.block'), x.blockNumber ? `${blockLink(Number(x.blockNumber))}${x.timestamp ? ` <span class="muted" title="${esc(when(x.timestamp))}">· ${esc(ago(x.timestamp))}</span>` : ''}` : t('b.pending')),
    ].join('')}</dl><a class="peek-f" href="/tx/${esc(x.hash)}">${t('tx.openDetail')}</a>`;
  }
  let previewBox = null;
  let previewTimer = null;
  function showPreview(button) {
    const x = previews.get(button.dataset.preview.toLowerCase());
    if (!x) return;
    clearTimeout(previewTimer);
    if (previewBox?.dataset.hash === x.hash) return;
    previewBox?.remove();
    previewBox = document.createElement('div');
    previewBox.className = 'tx-preview';
    previewBox.dataset.hash = x.hash;
    previewBox.setAttribute('role', 'dialog');
    previewBox.innerHTML = previewHtml(x);
    document.body.appendChild(previewBox);
    // Next to the eye: below it, or above it when the window has no room under it.
    const r = button.getBoundingClientRect();
    const width = Math.min(330, window.innerWidth - 24);
    previewBox.style.width = `${width}px`;
    previewBox.style.left = `${Math.max(12, Math.min(r.left - 8, window.innerWidth - width - 12)) + window.scrollX}px`;
    const below = r.bottom + 8 + previewBox.offsetHeight < window.innerHeight || r.top - 8 - previewBox.offsetHeight < 0;
    previewBox.style.top = `${(below ? r.bottom + 8 : r.top - previewBox.offsetHeight - 8) + window.scrollY}px`;
    previewBox.addEventListener('mouseenter', () => clearTimeout(previewTimer));
    previewBox.addEventListener('mouseleave', hidePreviewSoon);
  }
  const hidePreview = () => { clearTimeout(previewTimer); previewBox?.remove(); previewBox = null; };
  const hidePreviewSoon = () => { clearTimeout(previewTimer); previewTimer = setTimeout(hidePreview, 250); };
  document.addEventListener('mouseover', (e) => { const b = e.target.closest?.('[data-preview]'); if (b && window.matchMedia('(hover: hover)').matches) showPreview(b); });
  document.addEventListener('mouseout', (e) => { if (e.target.closest?.('[data-preview]')) hidePreviewSoon(); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preview]');
    if (b) { e.preventDefault(); e.stopPropagation(); showPreview(b); return; }
    if (previewBox && !e.target.closest('.tx-preview')) hidePreview();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    hidePreview();
    document.querySelectorAll('.filter-box[open]').forEach((box) => { box.open = false; box.querySelector('summary').focus(); });
  });

  const dirBadge = (dir) => (dir ? `<span class="dir dir-${dir}">${t(`dir.${dir}`)}</span>` : '');
  const typeCell = (x, viewer) => {
    const type = txType(x);
    return `<span class="tx-type">${dirBadge(txDirection(x, type, viewer))}<span>${t(`type.${type.kind}`)}</span></span>`;
  };
  const txRows = (list) => (list.length ? `<div class="activity-list">${list.map((x) => `
    <div class="activity-row rowlink" data-href="/tx/${esc(x.hash)}">
      <span class="row-icon">${TX_ICON}</span>
      <strong class="hash">${esc(short(x.hash, 8))}</strong>
      <span class="row-who">${t(`type.${txType(x).kind}`)}</span>
      <span class="row-value">${aet(x.value, 4)} ${esc(coin())}</span>
      <span class="row-age">${x.timestamp ? ago(x.timestamp) : t('b.pending')}</span>
    </div>`).join('')}</div>` : `<div class="empty">${t('x.noTxs')}</div>`);

  // Without a miner no blocks are created. The overview says so directly; the same limit applies to the node's hashrate estimate.
  const STALLED_S = 180;
  const RIBBON_BLOCKS = 4;
  const HOME_ROWS = 6;

  /** The newest blocks as a short chain in the band. The newest comes first in the page and is drawn at the end of the chain. */
  const ribbon = (blocks) => `<div class="ribbon" aria-label="${t('nav.blocks')}">${blocks.map((b, i) => `<a class="ribbon-item${i === 0 ? ' newest' : ''}" href="/block/${b.number}"><strong>#${num(b.number)}</strong><span>${esc(fill('home.txsOnly', { n: num(b.txCount) }))}</span><small data-ago="${b.timestamp}">${ago(b.timestamp)}</small></a>`).join('')}</div>`;

  /** How far the next block is: the target block time minus the time since the newest one. */
  const nextBlock = (tip) => {
    const since = Math.max(0, Date.now() / 1000 - tip.timestamp);
    const target = stats?.blockTimeTarget || 15;
    const rest = target - since;
    return { width: Math.min(100, (since / target) * 100), text: rest > 1 ? fill('home.eta', { s: num(Math.round(rest)) }) : t('home.any') };
  };

  /** The live line under the search: the network, the newest block and the next one. The search stays outside so a query being typed does not disappear. */
  function homePulse(s, tip) {
    const syncing = catchingUp(s);
    const stalled = !syncing && tip && Date.now() / 1000 - tip.timestamp > STALLED_S;
    const net = s.network === 'mainnet' ? 'Mainnet' : s.network === 'testnet' ? 'Testnet' : s.network;
    const next = tip && !stalled && !syncing ? nextBlock(tip) : null;
    return `<div class="pulse"><span class="live${stalled ? ' stalled' : ''}"><i></i>${esc(net)}</span>
      ${tip ? `<span>${t('t.block')} <a href="/block/${tip.number}">#${num(tip.number)}</a> · <span data-ago="${tip.timestamp}">${ago(tip.timestamp)}</span></span>` : ''}
      ${syncing ? `<span data-sync-status>${esc(t('net.syncing'))}${s.behind > 0 ? ` · ${esc(t('net.behindTitle'))} ${num(s.behind)}` : ''}</span>` : ''}
      ${next ? `<span class="next"><span>${t('home.next')}</span><span class="next-bar" aria-hidden="true"><i id="next-bar" style="width:${next.width.toFixed(1)}%"></i></span><span id="next-left">${esc(next.text)}</span></span>` : ''}
    </div>${stalled ? `<p class="notice">${esc(fill('home.stalled', { t: ago(tip.timestamp) }))}</p>` : ''}`;
  }

  // Once a second: ages on the overview and the bar to the next block. Only the overview has them; other pages cost nothing.
  let homeTip = null;
  let homeClock = null;
  function homeSecond() {
    if (route().name !== 'home' || hiddenTab()) return;
    document.querySelectorAll('#app [data-ago]').forEach((el) => { el.textContent = ago(Number(el.dataset.ago)); });
    const bar = $('next-bar');
    if (!bar || !homeTip) return;
    const next = nextBlock(homeTip);
    bar.style.width = `${next.width.toFixed(1)}%`;
    $('next-left').textContent = next.text;
  }

  /** The gas price changes with block utilisation (EIP-1559). In a quiet network it is at the minimum; the home page says so, so it does not look fixed. */
  // The node calls the network busy from half-full blocks, which pool share batches alone reach. The price only matters once the base fee
  // has really risen, so the home page says busy only above 1.5 gwei.
  const BUSY_BASE_FEE = 1_500_000_000n;
  const gasState = (s) => {
    if (s.fullness === undefined) return '';
    if (s.congested && BigInt(s.baseFee ?? 0) > BUSY_BASE_FEE) return `<small>${esc(t('home.gasBusy'))}</small>`;
    const p = (s.fullness * 100).toLocaleString(locale(), { maximumFractionDigits: 1 });
    return `<small title="${esc(fill('home.gasCalm', { p }))}">${esc(fill('home.gasLow', { p }))}</small>`;
  };

  const STAT_ICON = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const STAT_ICONS = {
    supply: STAT_ICON('<circle cx="9" cy="9" r="6"/><path d="M15.5 9.5a6 6 0 1 1-6 6"/>'),
    height: STAT_ICON('<path d="M12 2l9 5v10l-9 5-9-5V7l9-5zM3 7l9 5 9-5M12 12v10"/>'),
    txs: STAT_ICON('<path d="M7 7h11l-3-3M17 17H6l3 3"/>'),
    gas: STAT_ICON('<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="M12 14l3.5-4.5"/><circle cx="12" cy="14" r="1.2"/>'),
    rate: STAT_ICON('<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>'),
    safe: STAT_ICON('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>'),
    wallet: STAT_ICON('<path d="M19 7V5.5A1.5 1.5 0 0 0 17.5 4h-12A2.5 2.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"/><path d="M21 11h-4a2 2 0 0 0 0 4h4v-4z"/>'),
    users: STAT_ICON('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-3-5.5"/>'),
    pool: STAT_ICON('<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z"/><path d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5"/>'),
    clock: STAT_ICON('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    pie: STAT_ICON('<path d="M12 3a9 9 0 1 0 9 9h-9V3z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15V3.5z"/>'),
    fee: STAT_ICON('<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>'),
    pending: STAT_ICON('<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>'),
    size: STAT_ICON('<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>'),
    chart: STAT_ICON('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
  };
  const stat = (key, label, value, more = '') => `<div class="home-stat stat-${key}"><span class="stat-icon">${STAT_ICONS[key]}</span><div><span>${label}</span><strong>${value}</strong>${more}</div></div>`;

  /** Summary: supply, height, transactions, gas price, hashrate, the safe block and a 14-day transaction chart. */
  function homeStats(s, a, days) {
    const base = BigInt(s.baseFee ?? 0);
    const tip = BigInt(s.tips?.normal ?? 0);
    const cap = BigInt(s.maxSupply ?? 0);
    const share = cap ? Number((BigInt(s.supply ?? 0) * 1_000_000n) / cap) / 10_000 : null;
    return `<section class="card home-stats" aria-label="${t('nav.overview')}">
      <div class="stat-col">
        ${stat('supply', t('m.supply'), `${aet(s.supply, 0)} ${esc(coin())}`, share === null ? '' : `<small>${share.toLocaleString(locale(), { maximumFractionDigits: 2 })} % ${esc(t('m.ofMax'))}</small>`)}
        ${stat('height', t('m.height'), `<a href="/block/${s.height}">${num(s.height)}</a>`, `<small>${esc(fill('home.blockTime', { s: (s.avgBlockTime ?? 0).toLocaleString(locale(), { maximumFractionDigits: 1 }), n: num(s.blockTimeTarget ?? 15) }))}</small>`)}
      </div>
      <div class="stat-col">
        ${stat('txs', t('home.txs'), num(s.txCount ?? a?.txCount ?? 0), `<small>${esc(fill('home.tps', { tps: (a?.tps ?? 0).toLocaleString(locale(), { maximumFractionDigits: 3 }), day: num(a?.txs ?? 0) }))}</small>`)}
        ${stat('gas', t('home.gas'), `${gwei(base + tip)} gwei`, `<small title="${esc(fill('home.gasParts', { base: gwei(base), slow: gwei(BigInt(s.tips?.slow ?? 0)), normal: gwei(tip), fast: gwei(BigInt(s.tips?.fast ?? 0)) }))}">${esc(fill('home.gasShort', { base: gwei(base), tip: gwei(tip) }))}</small>${gasState(s)}`)}
      </div>
      <div class="stat-col">
        ${stat('rate', t('m.hashrate'), rate(s.hashrate), `<small>${t('m.difficulty')} ${compact(s.difficulty)}</small>`)}
        ${stat('safe', t('home.safe'), a ? blockLink(a.safe) : '—', a ? `<small>${esc(t('home.final'))} ${blockLink(a.finalized)}</small>` : '')}
      </div>
      <div class="home-chart"><div class="chart-head">${t('home.chart')}</div><div class="plot plot-small" id="home-plot"></div></div>
    </section>`;
  }

  /** Latest blocks: who mined it, how many transactions, in how many seconds and the actual reward including fees. */
  const latestBlocks = (list) => (list.length ? `<div class="latest-list">${list.slice(0, HOME_ROWS).map((b, i) => {
    const prev = list[i + 1];
    const solve = prev ? b.timestamp - prev.timestamp : null;
    return `<div class="latest-row rowlink" data-href="/block/${b.number}">
      <span class="row-icon">${BLOCK_ICON}</span>
      <div class="latest-main">${blockLink(b.number)}<small data-ago="${b.timestamp}">${ago(b.timestamp)}</small></div>
      <div class="latest-mid"><span>${t('home.miner')} ${whoLink(b.miner, typeCtx.pools ?? new Map())}</span><small>${esc(fill(solve === null ? 'home.txsOnly' : 'home.txsIn', { n: num(b.txCount), s: num(solve ?? 0) }))}</small></div>
      <span class="latest-value" title="${esc(t('home.rewardTitle'))}">${aet(b.income ?? b.reward, 4)} ${esc(coin())}</span>
    </div>`;
  }).join('')}</div>` : `<div class="empty">${t('x.noBlocks')}</div>`);

  /** Latest transactions: from, to, amount and method. */
  // Pool shares are most of the transactions of a small network; the home page hides them unless the visitor wants them.
  const SHARES_KEY = 'quinvium.showShares';
  const showShares = () => store.get(SHARES_KEY) === '1';
  const latestTxs = (all) => {
    // Without pool shares the latest 100 can hold only a few others; the latest plain transfers from the index fill the list.
    const others = [...new Map(all.filter((x) => txType(x).kind !== 'poolShare').map((x) => [x.hash, x])).values()]
      .sort((a, b) => Number(BigInt(b.blockNumber ?? 0) - BigInt(a.blockNumber ?? 0)) || Number(b.transactionIndex ?? 0) - Number(a.transactionIndex ?? 0));
    const list = showShares() ? all.slice(0, HOME_ROWS) : others.slice(0, HOME_ROWS);
    for (const x of list) previews.set(x.hash.toLowerCase(), x);
    if (!list.length && all.length) return `<div class="empty">${t('home.noOtherTxs')}</div>`;
    return list.length ? `<div class="latest-list">${list.map((x) => `<div class="latest-row rowlink" data-href="/tx/${esc(x.hash)}">
      <span class="row-icon round">${TX_ICON}</span>
      <div class="latest-main">${txLink(x.hash)}<span class="sub-line"><span class="method">${esc(methodName(x))}</span><small data-ago="${x.timestamp}">${ago(x.timestamp)}</small></span></div>
      <div class="latest-mid"><span>${t('t.from')} ${addrLink(x.from)}</span><span>${t('t.to')} ${x.to ? addrLink(x.to) : '—'}</span></div>
      <span class="latest-value">${aet(x.value, 4)} ${esc(coin())}</span>
    </div>`).join('')}</div>` : `<div class="empty">${t('x.noTxs')}</div>`;
  };

  /**
   * Who mined the last 24 hours: pools by name, Stratum pools by their operator's wallet, solo miners as one group. The split changes
   * slowly, so it is read again only every 20 blocks; the overview itself refreshes with every block.
   */
  const SPLIT_EVERY = 20;
  const SPLIT_ROWS = 5;
  let splitCache = null;
  async function homeSplit(height) {
    const base = rpcBase;
    const network = stats?.network;
    // Give wallet labels the same bounded wait as transaction labels before grouping solo miners.
    const labels = homeTypeContext();
    if (splitCache && splitCache.base === base && splitCache.network === network && height - splitCache.height < SPLIT_EVERY && height >= splitCache.height) {
      await labels;
      if (splitCache.stratumCount === stratumPools.size) return splitCache.data;
    }
    const now = Math.floor(Date.now() / 1000);
    const [top, shares] = await Promise.all([
      rpc('aether_pools', [{ limit: TOP_POOLS, seconds: 86400 }]).catch(() => ({ items: [] })),
      rpc('aether_minerShares', [{ from: now - 86400, to: now }]),
      labels,
    ]);
    const total = shares.work || 1;
    const named = new Map(top.items.filter((p) => p.work > 0).map((p) => [p.address.toLowerCase(), p]));
    const rows = [];
    const solo = { name: t('pools.solo'), slot: 0, blocks: 0, work: 0, hashrate: 0, count: 0, href: '/miners' };
    const rest = { name: t('pools.otherPools'), slot: 0, blocks: 0, work: 0, hashrate: 0, count: 0, href: '/pools#all-pools' };
    for (const x of shares.items) {
      const lower = x.address.toLowerCase();
      const pool = named.get(lower);
      const sp = !x.pool && stratumPools.get(lower);
      const part = { blocks: x.blocks, work: x.work, hashrate: x.hashrate };
      if (pool) rows.push({ ...part, name: String(pool.name), sub: `<span class="hash">${esc(short(pool.address, 8))}</span>`, slot: pool.order < SHARE_SLOTS - 1 ? pool.order + 1 : 0, fee: percent(pool.feeBps), href: `/pool/${pool.address}` });
      else if (sp) rows.push({ ...part, name: sp.name, sub: esc([sp.website ? sp.website.replace(/^https:\/\//, '') : t('pools.stratumOne'), sp.payout].filter(Boolean).join(' · ')), slot: 0, fee: sp.fee ?? '—', href: `/address/${x.address}` });
      else {
        const group = x.pool ? rest : solo;
        group.blocks += x.blocks; group.work += x.work; group.hashrate += x.hashrate; group.count += 1;
      }
    }
    rows.sort((a, b) => b.work - a.work);
    // More named pools than fit are folded into Other pools, like on the pools page.
    for (const r of rows.splice(SPLIT_ROWS)) { rest.blocks += r.blocks; rest.work += r.work; rest.hashrate += r.hashrate; rest.count += 1; }
    if (solo.work) rows.push({ ...solo, sub: esc(fill('pools.soloCount', { n: num(solo.count) })), fee: '—' });
    if (rest.work) rows.push({ ...rest, sub: esc(fill('pools.otherCount', { n: num(rest.count) })), fee: '—' });
    const data = { blocks: shares.blocks, rows: rows.map((r) => ({ ...r, share: r.work / total })) };
    if (base === rpcBase && network === stats?.network) splitCache = { base, network, height, stratumCount: stratumPools.size, data };
    return data;
  }

  const splitPct = (v) => (v * 100).toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: v > 0 && v < 0.1 ? 2 : 1 });
  function homeSplitCard(split) {
    const header = `<div class="card-header"><h2>${t('pools.split')}<span class="card-sub">${t('f.r24h')}</span></h2><a class="text-link" href="/pools">${t('sec.viewAll')}</a></div>`;
    if (!split?.blocks) return `<div class="card home-split">${header}<div class="empty">${t('charts.empty')}</div></div>`;
    const bar = split.rows.filter((r) => r.share > 0).map((r) => `<i class="series-${r.slot}" style="flex:${r.share.toFixed(5)} 1 0" title="${esc(r.name)}: ${splitPct(r.share)} %"></i>`).join('');
    const body = split.rows.map((r) => `<tr class="rowlink" data-href="${esc(r.href)}">
      <td><div class="share-name"><i class="series-dot series-${r.slot}"></i><div><a href="${esc(r.href)}">${esc(r.name)}</a><small>${r.sub}</small></div></div></td>
      <td class="num"><b>${splitPct(r.share)} %</b></td><td class="num hide-sm">${num(r.blocks)}</td><td class="num hide-sm">${rate(BigInt(Math.round(r.hashrate)))}</td><td class="num">${esc(r.fee)}</td></tr>`).join('');
    return `<div class="card home-split">${header}
      <div class="share-bar home-bar" role="img" aria-label="${esc(split.rows.map((r) => `${r.name} ${splitPct(r.share)} %`).join(', '))}">${bar}</div>
      <div class="table-wrap"><table><thead><tr><th>${t('pools.name')}</th><th class="num">${t('t.share')}</th><th class="num hide-sm">${t('t.blocks')}</th><th class="num hide-sm">${t('pools.hash')}</th><th class="num">${t('pools.fee')}</th></tr></thead><tbody>${body}</tbody></table></div>
      <p class="split-note">${t('pools.splitNote')}</p></div>`;
  }

  /** The network's hashrate over 14 days, a day per point, and the same numbers as a table. */
  let rateTable = false;
  let rateDays = null;
  const dayLabel = (sec) => new Date(sec * 1000).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
  const drawRate = () => {
    if (rateDays?.items.length && $('rate-plot') && !rateTable) lineChart($('rate-plot'), rateDays.items, rateDays.bucket, (p) => p.hashrate, (v) => rate(BigInt(Math.round(v))));
  };
  /** The table and the chart are two views of the same days; switching does not ask the node again. */
  function toggleRateTable(button) {
    rateTable = !rateTable;
    button.setAttribute('aria-pressed', String(rateTable));
    $('rate-plot').hidden = rateTable;
    document.querySelector('.rate-table').hidden = !rateTable;
    drawRate();
  }
  function homeRateCard(s, days) {
    const list = days.filter((p) => p.blocks > 0);
    const peak = list.reduce((a, p) => (!a || p.hashrate > a.hashrate ? p : a), null);
    const low = list.reduce((a, p) => (!a || p.hashrate < a.hashrate ? p : a), null);
    const hr = (v) => rate(BigInt(Math.round(v)));
    return `<div class="card home-rate">
      <div class="card-header"><h2>${t('home.rateTitle')}<span class="card-sub">${t('home.rateSub')}</span></h2><button type="button" class="text-link" data-rate-table aria-pressed="${rateTable}">${t('charts.viewTable')}</button></div>
      <div class="rate-now">${rate(s.hashrate)}<small>${t('home.now')}</small></div>
      <div class="plot plot-rate" id="rate-plot"${rateTable ? ' hidden' : ''}></div>
      <div class="table-wrap rate-table"${rateTable ? '' : ' hidden'}><table><thead><tr><th>${t('f.time')}</th><th class="num">${t('m.hashrate')}</th><th class="num">${t('t.blocks')}</th></tr></thead><tbody>${[...list].reverse().map((p) => `<tr><td>${esc(dayLabel(p.day))}</td><td class="num">${hr(p.hashrate)}</td><td class="num">${num(p.blocks)}</td></tr>`).join('')}</tbody></table></div>
      <dl class="rate-facts">
        <div><dt>${t('charts.peak')}</dt><dd>${peak ? `${hr(peak.hashrate)} <small>${esc(dayLabel(peak.day))}</small>` : '—'}</dd></div>
        <div><dt>${t('home.low')}</dt><dd>${low ? `${hr(low.hashrate)} <small>${esc(dayLabel(low.day))}</small>` : '—'}</dd></div>
        <div><dt>${t('m.difficulty')}</dt><dd>${compact(s.difficulty)}</dd></div>
      </dl></div>`;
  }

  function homeLive(s, blocks, txs, a, days, split) {
    return `${homeStats(s, a, days)}
      <div class="two-col home-lists">
        <div class="card"><div class="card-header"><h2>${t('home.latestBlocks')}</h2></div>${latestBlocks(blocks)}<a class="card-foot" href="/blocks">${t('sec.viewAll')}</a></div>
        <div class="card"><div class="card-header"><h2>${t('home.latestTxs')}</h2><button type="button" class="switch" role="switch" aria-checked="${showShares()}" data-toggle-shares><i aria-hidden="true"></i>${t('home.showShares')}</button></div>${latestTxs(txs)}<a class="card-foot" href="/txs">${t('sec.viewAll')}</a></div>
      </div>
      <div class="two-col home-mining">${homeSplitCard(split)}${homeRateCard(s, days)}</div>`;
  }

  function homeShell() {
    app.innerHTML = `<section class="hero"><div class="hero-inner"><div class="hero-main"><h1>${t('home.title')}</h1><p class="hero-sub">${t('home.sub')}</p>
          <form class="hero-search js-search has-filter" role="search">${filterSelect()}<input type="text" autocomplete="off" spellcheck="false" placeholder="${t('search.ph')}" aria-label="${t('search.ph')}"><button type="submit" title="${t('search.go')}" aria-label="${t('search.go')}">${SEARCH_ICON}</button></form>
          <div id="home-pulse"></div></div><div id="home-ribbon"></div></div></section><div id="home-live">${skeleton()}</div>`;
    const hero = app.querySelector('.hero-search');
    hero.dataset.language = lang;
    attachSuggest(hero);
  }

  // Keep the search and latest block links usable while the node is reading
  // history. A late reply must never replace a different page or network.
  let homeRun = null;
  function pageHome(silent, snapshot) {
    const seq = renderSeq;
    if (silent && homeRun?.seq === seq) {
      missedBlocks = true;
      return homeRun.promise;
    }
    const job = { seq };
    homeRun = job;
    job.promise = updateHome(silent, snapshot, seq).finally(() => {
      if (homeRun !== job) return;
      homeRun = null;
      if (missedBlocks) queueLiveTick();
    });
    return job.promise;
  }

  async function updateHome(silent, snapshot, seq) {
    if (!silent && (!$('home-live') || app.querySelector('.hero-search')?.dataset.language !== lang)) homeShell();
    const base = rpcBase;
    const current = () => seq === renderSeq && route().name === 'home' && base === rpcBase;
    try {
      const now = Math.floor(Date.now() / 1000);
      const [s, blocks] = await Promise.all([snapshot || rpc('aether_stats'), rpc('aether_recentBlocks', [HOME_ROWS + 1, 0])]);
      if (!current()) return;
      if (!snapshot) stats = s;
      homeTip = blocks[0] ?? null;
      $('home-pulse').innerHTML = homePulse(s, homeTip);
      $('home-ribbon').innerHTML = ribbon(blocks.slice(0, RIBBON_BLOCKS));
      homeClock ??= setInterval(homeSecond, 1000);
      // The history and mining cards can take much longer than the header.
      const [txs, a, history, split] = await Promise.all([
        rpc('aether_recentTxs', [showShares() ? HOME_ROWS : 100]).then(async (recent) => (showShares() ? recent : [...recent, ...((await rpc('aether_txs', [{ kind: 'transfer', limit: HOME_ROWS }]).catch(() => null))?.items ?? [])])),
        rpc('aether_activity').catch(() => null),
        rpc('aether_chartSeries', [{ from: now - 14 * 86400, to: now - 1, bucket: 86400 }]).catch(() => null),
        homeSplit(Number(s.height)).catch(() => null),
      ]);
      if (!current()) return;
      // A point is the 24 hours that end at its date; the last one ends now.
      const days = (history?.items ?? []).map((p) => ({ ...p, day: history.from + (Math.floor((p.time - history.from) / history.bucket) + 1) * history.bucket }));
      rateDays = { items: days.filter((p) => p.blocks > 0), bucket: history?.bucket ?? 86400 };
      previews.clear(); // keep only transactions that still have a row on screen
      $('home-live').innerHTML = homeLive(s, blocks, txs, a, days, split);
      if (days.length && $('home-plot')) lineChart($('home-plot'), days, history.bucket, (p) => p.txs, (v) => num(Math.round(v)));
      drawRate();
    } catch (e) {
      if (!silent && current() && $('home-live')) $('home-live').innerHTML = errorBox(e.message);
    } finally {
      if (seq === renderSeq && base !== rpcBase && route().name === 'home') queueLiveTick();
    }
  }

  // ------------------------------------------------------------- filtry
  const PAGE = 25;
  // Every list shows at most the first 100 records by pages; the search and the filters find any other one.
  const TOP = 100;
  const RANGES = { '1h': 3600, '24h': 86400, '7d': 604800, '30d': 2592000 };
  const rangeOptions = () => [['', t('f.all')], ['1h', t('f.r1h')], ['24h', t('f.r24h')], ['7d', t('f.r7d')], ['30d', t('f.r30d')], ['custom', t('f.rCustom')]];
  const pageOf = (q) => Math.min(Math.ceil(TOP / PAGE), Math.max(1, Number(q.get('page')) || 1));

  function timeFilter(q) {
    const range = q.get('range');
    if (RANGES[range]) return { fromTime: Math.floor(Date.now() / 1000) - RANGES[range] };
    if (range !== 'custom') return {};
    const day = (v) => { const ms = Date.parse(`${v}T00:00:00`); return Number.isNaN(ms) ? undefined : Math.floor(ms / 1000); };
    const to = day(q.get('to'));
    return { fromTime: day(q.get('from')), toTime: to === undefined ? undefined : to + 86399 };
  }

  const select = (name, label, options, q) => `<label>${label}<select name="${name}">${options.map(([v, l]) => `<option value="${esc(v)}" ${v === (q.get(name) ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const rangeFields = (q) => `${select('range', t('f.range'), rangeOptions(), q)}${q.get('range') === 'custom' ? `<label>${t('f.from')}<input type="date" name="from" value="${esc(q.get('from') ?? '')}"></label><label>${t('f.to')}<input type="date" name="to" value="${esc(q.get('to') ?? '')}"></label>` : ''}`;
  const orderField = (q) => select('order', t('f.order'), [['', t('f.newest')], ['asc', t('f.oldest')]], q);
  /**
   * Filters wait behind one button in the list's toolbar and open as a panel under it. An active filter marks the button
   * with a dot and the count above the list says how many records match, so the panel does not cover the results.
   */
  const filterForm = (fields, q, views = []) => {
    const active = [...q.keys()].some((k) => k !== 'tab' && k !== 'page' && !views.includes(k));
    return `<details class="filter-box"><summary>${t('f.filter')}${active ? `<i class="filter-dot" title="${esc(t('f.reset'))}"></i>` : ''}${CHEVRON}</summary><form class="filters" id="filters">${fields}<button type="submit" class="primary-btn">${t('f.apply')}</button>${active ? `<button type="button" class="ghost-btn" id="filters-reset">${t('f.reset')}</button>` : ''}</form></details>`;
  };

  /** Filters live in the page address, so they can be bookmarked, shared and the back button works. */
  function bindFilters(base, keep = {}) {
    const form = $('filters');
    if (!form) return;
    const apply = () => {
      const p = new URLSearchParams(keep);
      for (const [k, v] of new FormData(form)) if (String(v).trim()) p.set(k, String(v).trim());
      const text = p.toString();
      navigate(`${base}${text ? `?${text}` : ''}`);
    };
    form.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT' || e.target.type === 'date') apply(); });
    form.addEventListener('submit', (e) => { e.preventDefault(); apply(); });
    if ($('filters-reset')) $('filters-reset').onclick = () => { const p = new URLSearchParams(keep).toString(); navigate(`${base}${p ? `?${p}` : ''}`); };
  }

  /** Arrows either side of "Page n of N". Rankings and the queue have no "newer and older", so they have neutral labels. */
  function pagerNav(base, q, page, last, neutral = false, cls = 'pgr') {
    if (last <= 1) return '';
    const link = (n) => { const p = new URLSearchParams(q); if (n > 1) p.set('page', n); else p.delete('page'); const text = p.toString(); return `${base}${text ? `?${text}` : ''}`; };
    const [prev, next] = (neutral ? [t('x.prev'), t('x.next')] : [t('x.newer'), t('x.older')]).map((s) => s.replace(/[←→]/g, '').trim());
    const arrow = (n, label, icon, on) => (on ? `<a class="icon-btn" href="${esc(link(n))}" aria-label="${esc(label)}" title="${esc(label)}">${IC[icon]}</a>` : `<span class="icon-btn" aria-disabled="true">${IC[icon]}</span>`);
    return `<nav class="${cls}" aria-label="${esc(fill('x.page', { n: num(page), of: num(last) }))}">${arrow(page - 1, prev, 'left', page > 1)}<span>${fill('x.page', { n: `<b>${num(page)}</b>`, of: num(last) })}</span>${arrow(page + 1, next, 'right', page < last)}</nav>`;
  }
  const lastPage = (total, size = PAGE) => Math.max(1, Math.ceil(Math.min(total, TOP) / size));
  /** The pages in a list's toolbar, above the table. */
  const pagerTop = (base, q, total, neutral = false, size = PAGE) => pagerNav(base, q, pageOf(q), lastPage(total, size), neutral);
  /** The tinted foot of a list: what the list leaves out on the left, the pages on the right. */
  function pagerLinks(base, q, total, neutral = false, size = PAGE, note = '') {
    const text = note || (total > TOP ? fill('x.topAny', { n: num(TOP) }) : '');
    const nav = pagerNav(base, q, pageOf(q), lastPage(total, size), neutral, 'pgr pager');
    return text || nav ? `<div class="tbl-foot"><span>${text}</span>${nav}</div>` : '';
  }

  /** A list in a card: the result count and the filters in a row on top, then the table and the pages. */
  const listCard = (tools, body) => `<div class="card list-card"><div class="list-tools">${tools}</div>${body}</div>`;
  /** The node counts results only up to 100,000; pagination needs no more. Above this limit the page says so. */
  const countLine = (n, capped = false) => `<p class="result-count">${fill(capped ? 'f.resultsMore' : 'f.results', { n: num(n) })}</p>`;
  /** Blocks: miner with the pool name, gas used with utilisation, base fee and the actual reward including fees. */
  const blockTable = (list) => `<div class="table-wrap"><table><thead><tr><th>${t('t.block')}</th><th>${t('t.age')}</th><th class="num">${t('t.tx')}</th><th>${t('t.miner')}</th><th>${t('blk.gasUsed')}</th><th class="num">${t('blk.gasLimit')}</th><th class="num">${t('blk.baseFee')}</th><th class="num" title="${esc(t('home.rewardTitle'))}">${t('blk.minerReward')}</th></tr></thead><tbody>
    ${list.map((b) => {
      const used = Number(b.gasUsed ?? 0);
      const limit = Number(b.gasLimit ?? 0);
      const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
      return `<tr class="rowlink" data-href="/block/${b.number}"><td>${blockLink(b.number)}</td><td title="${esc(when(b.timestamp))}">${ago(b.timestamp)}</td><td class="num">${num(b.txCount)}</td>
        <td>${whoLink(b.miner, typeCtx.pools ?? new Map())}</td>
        <td><span class="gas-cell">${num(used)}<span class="muted">${pctOf(used, limit)}</span><span class="gas-mini" aria-hidden="true"><span style="width:${pct.toFixed(1)}%"></span></span></span></td>
        <td class="num">${num(limit)}</td><td class="num">${b.baseFee !== undefined ? `${gwei(b.baseFee)} gwei` : '—'}</td><td class="num">${aet(b.income ?? b.reward, 4)} ${esc(coin())}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  const txStatus = (x) => (x.status === 0 ? `<span class="badge bad">${t('b.fail')}</span>` : `<span class="badge ok">${t('b.ok')}</span>`);
  /**
   * Transactions: an eye with a quick preview, method, block, age, from, to, amount and fee.
   * @param {string} [viewer] address whose page shows the list: each transaction then shows whether it was sent or received
   */
  const txTable = (list, viewer) => {
    for (const x of list) previews.set(x.hash.toLowerCase(), x);
    return `<div class="table-wrap"><table class="tx-table"><thead><tr><th class="eye-col c-md"><span class="sr-only">${t('tx.preview')}</span></th><th>${t('tx.hashCol')}</th><th>${t('t.method')}</th><th class="c-sm">${t('t.block')}</th><th>${t('t.age')}</th><th>${t('t.from')}</th><th class="flow-col c-sm"></th><th>${t('t.to')}</th><th class="num">${t('t.value')}</th><th class="num c-lg">${t('t.fee')}</th></tr></thead><tbody>
    ${list.map((x) => {
      const fee = txFee(x);
      const method = methodName(x);
      const dir = viewer ? dirBadge(txDirection(x, txType(x), viewer)) : '';
      return `<tr class="rowlink" data-href="/tx/${esc(x.hash)}"><td class="eye-col c-md">${eyeButton(x.hash)}</td><td>${x.status === 0 ? `<span class="tx-fail" title="${esc(t('b.fail'))}">${IC.x}<span class="sr-only">${t('b.fail')}</span></span>` : ''}<a class="hash mono" href="/tx/${esc(x.hash)}">${esc(short(x.hash, 10))}</a></td>
        <td><span class="method" title="${esc(method)}">${esc(method)}</span></td><td class="c-sm">${x.blockNumber ? `<a href="/block/${Number(x.blockNumber)}">${num(Number(x.blockNumber))}</a>` : `<span class="badge pending">${t('b.pending')}</span>`}</td>
        <td title="${esc(when(x.timestamp))}">${x.timestamp ? ago(x.timestamp) : '—'}</td><td>${addrLink(x.from)}</td><td class="flow-col c-sm">${viewer ? dir : `<span class="flow" aria-hidden="true">${IC.arrow}</span>`}</td>
        <td>${x.to ? addrLink(x.to) : '—'}</td><td class="num">${aet(x.value, 4)} ${esc(coin())}</td><td class="num muted c-lg"><small>${fee === null ? '—' : aet(fee, 8)}</small></td></tr>`;
    }).join('')}</tbody></table></div>`;
  };
  const noResults = () => `<div class="empty">${t('f.none')}</div>`;

  async function pageBlocks(q) {
    const seq = renderSeq;
    app.innerHTML = skeleton();
    const miner = q.get('miner')?.trim();
    const bad = miner && !ethers.isAddress(miner);
    const content = q.get('txs') ?? '';
    // The blocks, the summary above them and the pool names are asked for together: one after another they cost three waits.
    const [res, a] = await Promise.all([bad ? { total: 0, items: [] } : rpc('aether_blocks', [{
      limit: PAGE, offset: (pageOf(q) - 1) * PAGE, miner: miner || undefined, minTxs: content === 'with' ? 1 : undefined, onlyEmpty: content === 'empty' || undefined,
      fromBlock: q.get('fromBlock') || undefined, toBlock: q.get('toBlock') || undefined, order: q.get('order') || undefined, ...timeFilter(q),
    }]), rpc('aether_activity').catch(() => null), typeContext()]);
    if (seq !== renderSeq) return;
    app.innerHTML = `${head(t('nav.blocks'))}${blockSummary(a)}
      ${listCard(`${countLine(res.total, res.capped)}${filterForm(`<label>${t('f.miner')}<input class="wide" name="miner" value="${esc(miner ?? '')}" placeholder="0x…" spellcheck="false" autocomplete="off"></label>
        <label>${t('f.fromBlock')}<input class="narrow" name="fromBlock" inputmode="numeric" value="${esc(q.get('fromBlock') ?? '')}" autocomplete="off"></label>
        <label>${t('f.toBlock')}<input class="narrow" name="toBlock" inputmode="numeric" value="${esc(q.get('toBlock') ?? '')}" autocomplete="off"></label>
        ${select('txs', t('f.content'), [['', t('f.all')], ['with', t('f.withTx')], ['empty', t('f.emptyOnly')]], q)}${rangeFields(q)}${orderField(q)}${bad ? `<span class="filter-error">${t('f.badAddress')}</span>` : ''}`, q)}`,
        `${res.items.length ? blockTable(res.items) : noResults()}${pagerLinks('/blocks', q, res.total)}`)}`;
    bindFilters('/blocks');
  }

  /** Label and value rows. The word 'gap' between rows starts a new group, separated by a band of the page colour. */
  const kv = (rows) => `<div class="kv">${rows.filter(Boolean).map((r) => (r === 'gap' ? '<div class="kv-gap" aria-hidden="true"></div>' : `<div class="kv-row"><span>${r[0]}</span><div>${r[1]}</div></div>`)).join('')}</div>`;

  /** Text in the block's extra data, if it is readable. */
  const extraText = (hex) => {
    try {
      const text = ethers.toUtf8String(hex);
      return text.trim() && !/[\u0000-\u001f\u007f�]/.test(text) ? text : null;
    } catch { return null; }
  };
  const pctOf = (part, whole) => `${(whole ? (Number(part) / Number(whole)) * 100 : 0).toLocaleString(locale(), { maximumFractionDigits: 2 })} %`;
  const hashRow = (label, h) => h && [label, `<span class="hash">${esc(h)}</span>${copyBtn(h)}`];

  // Pool names from the factory. To miners a pool is just the reward recipient address; the name helps recognise it.
  let poolCache = null;
  async function poolNames() {
    const base = rpcBase, chain = stats?.chainId;
    if (poolCache?.base === base && poolCache.chain === chain && Date.now() - poolCache.at < 60_000) return poolCache.names;
    let names = new Map();
    try {
      const [f2, f3] = await Promise.all([poolFactory2(), poolFactory3()]);
      const [list, list2, list3] = await Promise.all([
        contract('PoolFactory').list(0, 200).catch(() => []),
        f2 ? factory2(f2).list(0, 200).catch(() => []) : [],
        f3 ? factory3(f3).list(0, 200).catch(() => []) : [],
      ]);
      const rows = await Promise.all([...list, ...list2, ...list3].map((a) => poolContract(a).name().then((n) => [a.toLowerCase(), n], () => null)));
      names = new Map(rows.filter(Boolean));
    } catch { /* there are no pools on this network */ }
    if (base === rpcBase && chain === stats?.chainId) poolCache = { at: Date.now(), names, base, chain };
    return names;
  }
  /** An address with the name of a pool or system contract, otherwise shortened. */
  const whoLink = (a, names, suffix = '') => {
    const name = names?.get(a.toLowerCase()) ?? labelOf(a);
    return name ? `<a href="/address/${esc(a)}${suffix}">${esc(name)}</a> <span class="hash muted">${esc(short(a, 8))}</span>` : `<a class="hash" href="/address/${esc(a)}${suffix}">${esc(short(a, 10))}</a>`;
  };

  /** Tabs of a page kept in its address (?tab=…); the first tab has no parameter. Counts are optional. */
  const tabBar = (base, list, current) => `<div class="tabs" role="tablist">${list.map(([id, text, n]) => `<a role="tab" href="${esc(id ? `${base}?tab=${id}` : base)}" class="${id === current ? 'active' : ''}" aria-selected="${id === current}">${text}${n === undefined ? '' : `<small>${num(n)}</small>`}</a>`).join('')}</div>`;
  /**
   * How settled a block is. The node calls a block safe 32 blocks deep and final at the deepest reorganisation it accepts;
   * both depths are read from the node's own safe and finalized blocks, not assumed here.
   */
  const settledState = (n, height, safe, final) => {
    const conf = height - n + 1;
    if (final !== null && n <= final) return `${badge('ok', esc(t('blk.final')), 'check')}<span class="muted">${esc(confText(conf))}</span>`;
    if (safe !== null && n <= safe) return `${badge('ok', esc(t('blk.safe')), 'check')}${final !== null ? `<span class="muted">${esc(fill('blk.finalAfter', { n: num(height - final) }))}</span>` : ''}`;
    return `${badge('pending', esc(confText(conf)), 'clock')}${safe !== null ? `<span class="muted">${esc(fill('blk.safeAfter', { n: num(height - safe) }))}</span>` : ''}`;
  };
  const confText = (c) => fill(c === 1 ? 'tx.confirmation' : 'tx.confirmations', { n: num(c) });
  /** The newest safe and final block numbers, for settledState. Either is null when the node does not say. */
  const settledHeights = async () => {
    const [safe, final] = await Promise.all(['safe', 'finalized'].map((tag) => rpc('eth_getBlockByNumber', [tag, false]).then((b) => (b ? Number(b.number) : null), () => null)));
    return { safe, final };
  };

  async function pageBlock(id, q = new URLSearchParams()) {
    const seq = renderSeq;
    app.innerHTML = skeleton();
    const isHash = id.startsWith('0x');
    const b = await rpc(isHash ? 'eth_getBlockByHash' : 'eth_getBlockByNumber', [isHash ? id : `0x${Number(id).toString(16)}`, false]);
    if (seq !== renderSeq) return;
    if (!b) { app.innerHTML = `<div class="empty">${t('search.none')} ${esc(id)}</div>`; return; }
    const n = Number(b.number);
    const page = pageOf(q);
    // A link to a page of the list (an older address without the tab) opens the list.
    const tab = q.get('tab') === 'txs' || q.has('page') ? 'txs' : '';
    // The block's transaction list comes by page from the index: a block can have over a thousand.
    const [income, parent, settled, list, pools] = await Promise.all([
      rpc('aether_blockIncome', [`0x${n.toString(16)}`]),
      n > 0 ? rpc('eth_getBlockByHash', [b.parentHash, false]) : null,
      settledHeights(),
      tab === 'txs' && n > 0 && b.transactions.length ? rpc('aether_txs', [{ fromBlock: n, toBlock: n, order: 'asc', limit: PAGE, offset: (page - 1) * PAGE }]) : { total: b.transactions.length, items: [] },
      poolNames(),
      typeContext(),
    ]);
    const unit = esc(coin());
    const height = Math.max(stats?.height ?? n, n);
    const time = Number(b.timestamp);
    const solve = parent ? time - Number(parent.timestamp) : null;
    const extra = extraText(b.extraData);
    const base = `/block/${n}`;
    const arrow = (to, icon, label) => (to === null ? `<span class="icon-btn" aria-disabled="true">${IC[icon]}</span>` : `<a class="icon-btn" href="/block/${to}" aria-label="${esc(label)}" title="${esc(label)}">${IC[icon]}</a>`);
    const nav = `<span class="h-nav">${arrow(n > 0 ? n - 1 : null, 'left', `${t('t.block')} ${n - 1}`)}${arrow(n < height ? n + 1 : null, 'right', `${t('t.block')} ${n + 1}`)}</span>`;
    const fees = BigInt(income.baseFees) + BigInt(income.tips);
    const gasUsed = BigInt(b.gasUsed);
    const gasLimit = BigInt(b.gasLimit);
    const baseFee = BigInt(b.baseFeePerGas ?? 0);
    const count = b.transactions.length;
    const overview = `<div class="card kv-card">${kv([
      [t('blk.height'), `<b>${num(n)}</b>`],
      [t('tx.status'), settledState(n, height, settled.safe, settled.final)],
      [t('blk.timestamp'), `${ago(time)}<span class="muted">(${esc(when(time))})</span>`],
      [t('blk.minedBy'), `${whoLink(b.miner, pools)}${copyBtn(b.miner)}${solve !== null && n > 1 ? `<span class="muted">${esc(fill('blk.in', { s: num(solve) }))}</span>` : ''}`],
      [t('nav.txs'), count ? `<a href="${base}?tab=txs">${num(count)}</a>` : '0'],
      'gap',
      [t('b.reward'), `<b>${aet(income.total, 8)} ${unit}</b><span class="muted">${esc(fill('blk.incomeNote', { reward: `${aet(income.reward, 8)} ${coin()}`, fees: `${aet(fees, 8)} ${coin()}` }))}</span>`],
      [t('blk.gasUsed'), `${num(gasUsed)}<span class="muted">(${pctOf(gasUsed, gasLimit)})</span><span class="gas-bar" aria-hidden="true"><i style="width:${Math.min(100, (Number(gasUsed) / Math.max(1, Number(gasLimit))) * 100).toFixed(2)}%"></i></span>`],
      [t('blk.gasLimit'), num(gasLimit)],
      [t('blk.baseFee'), `${gwei(baseFee)} gwei<span class="muted">${esc(t(baseFee <= 1_000_000_000n ? 'blk.lowest' : 'blk.rises'))}</span>`],
      [t('m.difficulty'), num(BigInt(b.difficulty))],
      'gap',
      hashRow(t('t.hash'), b.hash),
      n > 0 && [t('blk.parent'), `<a class="hash full" href="/block/${esc(b.parentHash)}">${esc(b.parentHash)}</a>${copyBtn(b.parentHash)}`],
    ])}
      <div class="kv-gap" aria-hidden="true"></div><details class="kv-more"><summary>${esc(t('blk.more'))}${CHEVRON}</summary>${kv([
        [t('b.baseFees'), `${aet(income.baseFees, 8)} ${unit}`],
        [t('b.tips'), `${aet(income.tips, 8)} ${unit}`],
        b.totalDifficulty && [t('blk.totalDifficulty'), num(BigInt(b.totalDifficulty))],
        [t('f.size'), `${(Number(b.size) / 1024).toLocaleString(locale(), { maximumFractionDigits: 2 })} KB`],
        hashRow('State root', b.stateRoot), hashRow('Transactions root', b.transactionsRoot), hashRow('Receipts root', b.receiptsRoot),
        hashRow('Mix hash', b.mixHash), ['Nonce', `<span class="hash">${esc(b.nonce)}</span>`],
        b.extraData && b.extraData !== '0x' && [t('blk.extra'), `${extra ? `${esc(extra)} ` : ''}<span class="hash muted">${esc(short(b.extraData, 40))}</span>`],
      ])}</details></div>`;
    const txs = `<div class="card" id="block-txs"><div class="card-header"><h2>${t('nav.txs')}</h2><span class="card-meta">${esc(fill('blk.inBlock', { n: num(list.total) }))}</span></div>
        ${list.items.length ? txTable(list.items) : emptyState('swap', esc(t('blk.none')), esc(fill('blk.noneNote', { reward: `${aet(income.reward, 0)} ${coin()}` })))}${pagerLinks(base, q, list.total, true)}</div>`;
    if (seq !== renderSeq) return;
    app.innerHTML = `${head(`${t('t.block')} <span class="h-num">#${num(n)}</span>`, '', '', { after: nav, crumb: `#${num(n)}` })}
      ${tabBar(base, [['', t('x.overview')], ['txs', t('nav.txs'), count]], tab)}
      ${tab === 'txs' ? txs : overview}`;
  }

  const txFilterFields = (q, withAddress) => `${withAddress ? `<label>${t('f.address')}<input class="wide" name="address" value="${esc(q.get('address') ?? '')}" placeholder="0x…" spellcheck="false" autocomplete="off"></label>` : ''}
    ${select('direction', t('f.direction'), [['', t('f.all')], ['in', t('f.in')], ['out', t('f.out')]], q)}
    ${select('kind', t('f.kind'), [['', t('f.all')], ['transfer', t('tx.transfer')], ['call', t('tx.call')], ['create', t('tx.create')]], q)}
    ${select('status', t('f.status'), [['', t('f.all')], ['ok', t('b.ok')], ['failed', t('b.fail')]], q)}
    <label>${fill('f.minValue', { coin: esc(coin()) })}<input class="narrow" name="min" inputmode="decimal" value="${esc(q.get('min') ?? '')}" autocomplete="off"></label>
    ${rangeFields(q)}${orderField(q)}`;

  function txQuery(q, address) {
    let minValue;
    try { minValue = q.get('min') ? ethers.parseEther(q.get('min').replace(',', '.')).toString() : undefined; } catch { minValue = undefined; }
    return {
      limit: PAGE, offset: (pageOf(q) - 1) * PAGE, address: address || undefined, direction: q.get('direction') || undefined, kind: q.get('kind') || undefined,
      status: q.get('status') || undefined, minValue, order: q.get('order') || undefined, ...timeFilter(q),
    };
  }

  /** 24-hour traffic summary above the transaction list. */
  const txSummary = (a) => (a ? `<div class="metric-grid">
      ${metricWith('txs', t('m.txs24'), num(a.txs), esc(fill('m.tps', { tps: a.tps.toLocaleString(locale(), { maximumFractionDigits: 3 }) })))}
      ${metricWith('pending', t('m.pending1h'), `<a href="/mempool">${num(a.pendingHour)}</a>`, esc(fill('m.pendingAll', { n: num(a.pending) })))}
      ${metricWith('fee', t('m.fees24'), `${aet(a.fees, 6)} <em>${esc(coin())}</em>`, esc(t('m.feesNote')))}
      ${metricWith('gas', t('m.avgFee24'), `${aet(a.avgFee, 8)} <em>${esc(coin())}</em>`, esc(t('m.perTx')))}
    </div>` : '');
  /** 24-hour block summary: utilisation, safe block, rewards and pool blocks instead of MEV, which does not exist here. */
  const blockSummary = (a) => (a ? `<div class="metric-grid">
      ${metricWith('gas', t('m.util24'), pctOf(a.utilization, 1), esc(fill('m.blocks24', { n: num(a.blocks) })))}
      ${metricWith('safe', t('m.safe'), blockLink(a.safe), esc(fill('m.finalNote', { n: `#${num(a.finalized)}` })))}
      ${metricWith('supply', t('m.rewards24'), `${aet(a.rewards, 2)} <em>${esc(coin())}</em>`, esc(t('m.rewardsNote')))}
      ${metricWith('pool', t('m.poolBlocks24'), num(a.poolBlocks), esc(fill('m.poolShare', { p: pctOf(a.poolBlocks, a.blocks) })))}
    </div>` : '');

  /** What pools send: share reports, payouts and other calls of a pool contract. */
  const isPoolTx = (x) => { const k = txType(x); return k.kind === 'poolShare' || k.kind === 'poolPayout' || k.contract === 'AetherPool'; };
  const isShare = (x) => txType(x).kind === 'poolShare';
  // The node cannot leave pool shares out of a list. Without them the page reads the newest contract calls in batches and keeps
  // the others; a list then ends where the read calls end, so it never skips an older call it has not seen.
  const SCAN_BATCH = 100;
  const SCAN_BATCHES = 5;
  async function scanCalls(filter, keep) {
    const items = [];
    let end = false;
    let last = null;
    for (let i = 0; i < SCAN_BATCHES && items.length < TOP; i++) {
      const res = await rpc('aether_txs', [{ ...filter, kind: 'call', limit: SCAN_BATCH, offset: i * SCAN_BATCH }]);
      items.push(...res.items.filter(keep));
      last = res.items.at(-1) ?? last;
      if (res.items.length < SCAN_BATCH) { end = true; break; }
    }
    return { items, end, last };
  }
  const txPlace = (x) => Number(BigInt(x.blockNumber ?? 0)) * 1e5 + Number(x.transactionIndex ?? 0);

  async function pageTxs(q) {
    const seq = renderSeq;
    app.innerHTML = skeleton();
    const address = q.get('address')?.trim();
    const bad = address && !ethers.isAddress(address);
    const shares = q.get('shares') === '1';
    const view = ['pool', 'transfer', 'call', 'create'].includes(q.get('kind')) ? q.get('kind') : '';
    const asc = q.get('order') === 'asc';
    const [a] = await Promise.all([rpc('aether_activity').catch(() => null), typeContext()]);
    if (seq !== renderSeq) return;
    const query = txQuery(q, address);
    const base = { ...query, kind: undefined, limit: undefined, offset: undefined };
    let items;
    let total;
    let paged = false;
    if (bad) { items = []; total = 0; } else if (view === 'pool' || (view === '' && !shares)) {
      // Pool: the calls a pool sends, shares only when they are switched on. All: everything except shares.
      const [calls, plain, created] = await Promise.all([
        scanCalls(base, view === 'pool' ? (x) => isPoolTx(x) && (shares || !isShare(x)) : (x) => !isShare(x)),
        view === 'pool' ? null : rpc('aether_txs', [{ ...base, kind: 'transfer', limit: TOP }]),
        view === 'pool' ? null : rpc('aether_txs', [{ ...base, kind: 'create', limit: TOP }]),
      ]);
      const edge = calls.end || !calls.last ? null : txPlace(calls.last);
      items = [...calls.items, ...(plain?.items ?? []), ...(created?.items ?? [])]
        .filter((x) => edge === null || (asc ? txPlace(x) <= edge : txPlace(x) >= edge))
        .sort((x, y) => (asc ? txPlace(x) - txPlace(y) : txPlace(y) - txPlace(x)))
        .slice(0, TOP);
      total = items.length;
    } else {
      const res = await rpc('aether_txs', [{ ...query, kind: view || undefined }]);
      items = res.items;
      total = res.total;
      paged = true;
    }
    const page = pageOf(q);
    const shown = paged ? items : items.slice((page - 1) * PAGE, page * PAGE);
    const filtered = ['range', 'status', 'min', 'address', 'order'].some((k) => q.get(k));
    const count = filtered ? fill('f.results', { n: `<b>${num(total)}</b>` }) : fill('txs.newest', { n: `<b>${num(Math.min(total, TOP))}</b>` });
    const fields = `${rangeFields(q)}${select('status', t('f.status'), [['', t('f.all')], ['ok', t('b.ok')], ['failed', t('b.fail')]], q)}
      <label>${fill('f.minValue', { coin: esc(coin()) })}<input class="narrow" name="min" inputmode="decimal" value="${esc(q.get('min') ?? '')}" autocomplete="off"></label>${orderField(q)}
      <label>${t('txs.party')}<input class="wide" name="address" value="${esc(address ?? '')}" placeholder="0x…" spellcheck="false" autocomplete="off"></label>${bad ? `<span class="filter-error">${t('f.badAddress')}</span>` : ''}`;
    const views = [['', t('f.all')], ['pool', t('txs.pool')], ['transfer', t('txs.transfers')]];
    if (seq !== renderSeq) return;
    app.innerHTML = `${head(t('nav.txs'), t('txs.lede'))}${txSummary(a)}
      ${listCard(`<div class="tbar-l">${segLinks('/txs', q, 'kind', views, view, t('f.kind'))}<button type="button" class="switch" role="switch" aria-checked="${shares}" data-shares>${'<i aria-hidden="true"></i>'}${t('txs.shares')}</button></div>
        <div class="tbar-r">${filterForm(fields, q, ['kind', 'shares'])}<span class="count">${count}</span>${pagerTop('/txs', q, total)}</div>`,
        `${shown.length ? txTable(shown) : emptyState('filter', t('f.none'))}${pagerLinks('/txs', q, total, false, PAGE, t('txs.foot'))}`)}`;
    bindFilters('/txs', Object.fromEntries([['kind', view], ['shares', shares ? '1' : '']].filter(([, v]) => v)));
    app.querySelector('[data-shares]').onclick = () => {
      const p = new URLSearchParams(q);
      if (shares) p.delete('shares'); else p.set('shares', '1');
      p.delete('page');
      const text = p.toString();
      navigate(`/txs${text ? `?${text}` : ''}`);
    };
  }

  function decodeCall(x) {
    const c = Object.entries(contracts).find(([, v]) => v.address?.toLowerCase() === x.to?.toLowerCase());
    if (!c) return null;
    try {
      const d = new ethers.Interface(c[1].abi).parseTransaction({ data: x.input, value: x.value });
      return `${c[0]}.${d.name}(${d.args.map((a) => esc(short(String(a), 24))).join(', ')})`;
    } catch { return null; }
  }

  // ------------------------------------------------------------- detail transakce
  const TRANSFER_TOPIC = ethers.id('Transfer(address,address,uint256)');
  const UNLIMITED = 2n ** 255n;
  const ERC20_EVENTS = ['event Transfer(address indexed from, address indexed to, uint256 value)', 'event Approval(address indexed owner, address indexed spender, uint256 value)'];
  const ERC20_CALLS = new ethers.Interface(['function transfer(address to, uint256 amount)', 'function approve(address spender, uint256 amount)', 'function transferFrom(address from, address to, uint256 amount)']);
  const tokenMeta = new Map();
  /** Token symbol and decimals, once per page load. A contract that is not a token returns null. */
  function tokenInfo(address) {
    const key = address.toLowerCase();
    if (!tokenMeta.has(key)) {
      const c = new ethers.Contract(address, ERC20, provider());
      tokenMeta.set(key, Promise.all([c.symbol(), c.decimals()]).then(([symbol, decimals]) => ({ symbol: tokenFace(address, '', symbol).symbol, decimals: Number(decimals) }), () => null));
    }
    return tokenMeta.get(key);
  }
  const tokenAmount = (value, info) => (value >= UNLIMITED ? t('tx.unlimited') : info ? units(value, info.decimals, 6) : value.toString());

  /** Token transfers from Transfer events. ERC-721 has four topics and does not belong here. */
  async function tokenTransfers(logs) {
    const list = logs.filter((l) => l.topics[0] === TRANSFER_TOPIC && l.topics.length === 3);
    return Promise.all(list.map(async (l) => ({
      token: l.address, info: await tokenInfo(l.address), value: BigInt(l.data === '0x' ? 0 : l.data),
      from: ethers.getAddress(`0x${l.topics[1].slice(26)}`), to: ethers.getAddress(`0x${l.topics[2].slice(26)}`),
    })));
  }
  const transferList = (rows) => `<ul class="transfer-list">${rows.map((x) => `<li><span class="transfer-who">${x.from === ethers.ZeroAddress ? `<span class="badge">${t('tokens.mint')}</span>` : addrLink(x.from)}<span class="muted">→</span>${x.to === ethers.ZeroAddress ? `<span class="badge">${t('tokens.burn')}</span>` : addrLink(x.to)}</span>
    <span class="transfer-amount"><b>${tokenAmount(x.value, x.info)}</b> <a href="/token/${esc(x.token)}">${esc(x.info?.symbol ?? short(x.token, 6))}</a></span></li>`).join('')}</ul>`;

  let eventInterfaces = null;
  /** An event by known contracts. Several contracts can have the same signature; whoever can decode it decides. */
  function parseEvent(log) {
    eventInterfaces ??= [ERC20_EVENTS, ...Object.values(contracts).map((c) => c.abi).filter(Boolean)].map((abi) => { try { return new ethers.Interface(abi); } catch { return null; } }).filter(Boolean);
    for (const i of eventInterfaces) {
      try {
        const p = i.parseLog({ topics: log.topics, data: log.data });
        if (p) return p;
      } catch { /* another contract */ }
    }
    return null;
  }
  // Event arguments that are amounts of the network's coin (in wei), shown in coins instead of a raw number.
  const COIN_ARGS = { Paid: ['amount'], PaymentFailed: ['amount'], FeePaid: ['amount'], StepSettled: ['pot', 'fee'], Deposit: ['wad'], Withdrawal: ['wad'] };
  const coinArg = (ev, name) => COIN_ARGS[ev.name]?.includes(name);
  const argText = (v) => (typeof v === 'string' && ethers.isAddress(v) ? addrLink(v) : Array.isArray(v) ? v.map(argText).join(', ') : esc(short(String(v), 34)));
  /** Events of a transaction: the number, the event and who wrote it, then its values in a box. An unknown event keeps its raw topics. */
  // The amount of a token Transfer or Approval, in the token's own units with the raw number beside it.
  const tokenArg = (ev, input, info) => info && (ev.name === 'Transfer' || ev.name === 'Approval') && input.name === 'value' && input.type === 'uint256';
  const logList = (logs, tokens = new Map()) => `<ol class="log-list">${logs.map((l) => {
    const ev = parseEvent(l);
    const info = tokens.get(l.address.toLowerCase());
    const value = (input, v) => (coinArg(ev, input.name) ? `${aet(v, 8)} ${esc(coin())}<span class="muted log-wei">${esc(String(v))} wei</span>`
      : tokenArg(ev, input, info) ? `${tokenAmount(v, info)} ${esc(info.symbol ?? '')}<span class="muted log-wei">${esc(String(v))}</span>` : argText(v));
    const rows = ev
      ? ev.fragment.inputs.map((input, k) => `<div class="log-arg"><span>${esc(input.name || String(k))}</span><div>${value(input, ev.args[k])}</div></div>`).join('')
      : `<div class="log-arg"><span>topics</span><div class="hash">${l.topics.map(esc).join('<br>')}</div></div>${l.data && l.data !== '0x' ? `<div class="log-arg"><span>data</span><div class="hash">${esc(short(l.data, 66))}</div></div>` : ''}`;
    const name = ev ? esc(ev.name) : esc(short(l.topics[0] ?? '0x', 10));
    return `<li><span class="log-index">${num(Number(l.logIndex))}</span><div class="log-body"><div class="log-head"><b>${name}</b><span class="muted">${fillHtml('tx.emitted', { who: addrLink(l.address) })}</span></div><div class="log-args">${rows}</div></div></li>`;
  }).join('')}</ol>`;

  /** What a transaction calls, in plain words: known contracts, the Swap router and token transfers. Otherwise at least the function selector. */
  async function describeCall(x) {
    if (!x.input || x.input === '0x' || !x.to) return null;
    const known = decodeCall(x);
    if (known) return `<span class="hash">${known}</span>`;
    const d = await deployment().catch(() => null);
    if (d?.swap?.router && d.swap.router.toLowerCase() === x.to.toLowerCase() && contracts.SwapRouter) {
      try {
        const call = new ethers.Interface(contracts.SwapRouter.abi).parseTransaction({ data: x.input, value: x.value });
        const path = call.fragment.inputs.findIndex((i) => i.name === 'path');
        const names = path >= 0 ? await Promise.all([...call.args[path]].map(async (a) => (a.toLowerCase() === contracts.WAET?.address?.toLowerCase() ? coin() : (await tokenInfo(a))?.symbol ?? short(a, 6)))) : [];
        return `<span class="hash">SwapRouter.${esc(call.name)}</span>${names.length ? `<span class="muted">${names.map(esc).join(' → ')}</span>` : ''}`;
      } catch { /* another function */ }
    }
    let call = null;
    try { call = ERC20_CALLS.parseTransaction({ data: x.input }); } catch { call = null; }
    if (call) {
      const info = await tokenInfo(x.to);
      const amount = `${tokenAmount(call.args.amount, info)} ${esc(info?.symbol ?? '')}`;
      const who = call.name === 'transferFrom' ? `${addrLink(call.args.from)}<span class="muted">→</span>${addrLink(call.args.to)}` : addrLink(call.args[0]);
      return `<span class="hash">${esc(call.name)}</span>${who}<span>${amount}</span>`;
    }
    return `<span class="hash">${esc(x.input.slice(0, 10))}</span>`;
  }

  const fillHtml = (k, vars) => esc(t(k)).replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? '');
  const CHAIN_NAMES = { 1: 'Ethereum', 11155111: 'Sepolia', 52401: 'Quinvium', 52402: 'Quinvium Testnet', 52403: 'Quinvium Dev' };
  const isNativeToken = (token) => !token || BigInt(token) === 0n || token.toLowerCase() === contracts.WAET?.address?.toLowerCase();
  /** Token amount with its symbol. The wrapped coin and the zero address are the network coin. */
  async function amountOf(token, value) {
    if (isNativeToken(token)) return `${aet(value, 6)} ${esc(coin())}`;
    const info = await tokenInfo(token);
    return `${tokenAmount(BigInt(value), info)} ${esc(info?.symbol ?? short(token, 6))}`;
  }
  /** One sentence about what a transaction did. Amounts come from transfers in the receipt, or from the call for a pending one. */
  async function typeSummary(x, type, transfers) {
    const args = type.call?.args;
    switch (type.kind) {
      case 'transfer': return fillHtml('sum.transfer', { amount: `${aet(x.value, 6)} ${esc(coin())}`, to: addrLink(x.to) });
      case 'tokenTransfer': {
        const from = type.call.name === 'transferFrom';
        return fillHtml('sum.transfer', { amount: await amountOf(x.to, from ? args.amount : args[1]), to: addrLink(from ? args.to : args[0]) });
      }
      case 'approve': return fillHtml('sum.approve', { who: addrLink(args[0]), amount: await amountOf(x.to, args[1]) });
      case 'mint': return fillHtml('sum.mint', { amount: await amountOf(x.to, args[1]), to: addrLink(args[0]) });
      case 'swap': {
        const path = args?.path ? [...args.path] : [];
        const input = BigInt(x.value) > 0n ? `${aet(x.value, 6)} ${esc(coin())}` : args?.amountIn !== undefined && path.length ? await amountOf(path[0], args.amountIn) : '';
        if (transfers.length) return fillHtml('sum.swap', { from: input || await amountOf(transfers[0].token, transfers[0].value), to: await amountOf(transfers.at(-1).token, transfers.at(-1).value) });
        return path.length ? fillHtml('sum.swapMin', { from: input, to: await amountOf(path.at(-1), args.amountOutMin) }) : '';
      }
      case 'bridgeOut':
        if (type.call.name !== 'send') return '';
        return fillHtml('sum.bridge', { amount: await amountOf(args.token, args.amount), chain: esc(CHAIN_NAMES[Number(args.dstChain)] ?? `chainId ${args.dstChain}`) });
      case 'wrap': return `${aet(x.value, 6)} ${esc(coin())}`;
      case 'unwrap': return `${aet(args[0], 6)} ${esc(coin())}`;
      default: return '';
    }
  }

  /** Why a transaction is still pending. Only a real problem is highlighted, not ordinary waiting for a block. */
  function pendingReason(entry) {
    if (entry && entry.waitingFor !== null && entry.waitingFor !== undefined) return { warn: true, text: fill('tx.gap', { n: num(entry.waitingFor) }) };
    if (entry?.underpriced) return { warn: true, text: t('tx.low') };
    if (stats && BigInt(stats.hashrate ?? 0) === 0n) return { warn: true, text: t('tx.noMiner') };
    return { warn: false, text: fill('tx.next', { n: num(stats?.blockTimeTarget ?? 15) }) };
  }

  // Advice for the most common errors: what happened and how to avoid it next time.
  const FAIL_TIPS = { SlippageExceeded: 'tx.tipSlippage', ERC20InsufficientAllowance: 'tx.tipAllowance', ERC20InsufficientBalance: 'tx.tipBalance', Expired: 'tx.tipExpired' };
  /** Reason for failure from the replayed transaction: contract error, revert message, internal error or out of gas. */
  function failureText(res, x) {
    if (!res) return null;
    if (res.error && res.error !== 'revert') {
      if (/out of gas/i.test(res.error)) return { text: fill('tx.outOfGas', { limit: num(BigInt(res.gasLimit ?? x.gas ?? 0)) }), tip: t('tx.tipGas'), code: res.error };
      return { text: res.error, code: null };
    }
    const data = res.data ?? '0x';
    const coder = ethers.AbiCoder.defaultAbiCoder();
    try {
      if (data.startsWith('0x08c379a0')) return { text: coder.decode(['string'], `0x${data.slice(10)}`)[0], code: 'Error(string)' };
      if (data.startsWith('0x4e487b71')) return { text: fill('tx.panic', { code: `0x${coder.decode(['uint256'], `0x${data.slice(10)}`)[0].toString(16)}` }), code: 'Panic' };
    } catch { /* corrupted data, generic message below */ }
    let name = null;
    for (const i of errorInterfaces()) {
      try { name = i.parseError(data)?.name ?? null; } catch { /* we try the next contract */ }
      if (name) break;
    }
    if (!name) return { text: t(data.length > 2 ? 'tx.revertUnknown' : 'tx.revertEmpty'), code: data.length > 2 ? data.slice(0, 10) : null };
    return { text: ERRORS[name] ? pick(ERRORS[name]) : humanize(name), tip: FAIL_TIPS[name] ? t(FAIL_TIPS[name]) : '', code: name };
  }

  /** First letter in upper case, for a status word that also stands inside sentences. */
  const capFirst = (text) => (text ? text.charAt(0).toLocaleUpperCase(locale()) + text.slice(1) : text);

  async function pageTx(hash, q = new URLSearchParams()) {
    const seq = renderSeq;
    app.innerHTML = skeleton();
    const [x, r] = await Promise.all([rpc('eth_getTransactionByHash', [hash]), rpc('eth_getTransactionReceipt', [hash])]);
    if (seq !== renderSeq) return;
    const title = t('tx.details');
    const line = (status) => `<span class="hash">${esc(short(hash, 10))}</span>${copyBtn(hash)}${status}`;
    // An unknown transaction is not a page error: either it has not arrived yet or the queue dropped it. The coins stayed with the sender.
    if (!x) {
      app.innerHTML = `${head(title, '', '', { crumb: hash, line: line(badge('pending', esc(t('tx.unknown')), 'clock')) })}
        <div class="notice">${t('tx.unknownNote')}</div>`;
      pageTick = () => { if (route().name === 'tx') pageTx(hash, q); };
      return;
    }
    const [block, queue, next, transfers, call, failure, settled, pools, code] = await Promise.all([
      x.blockNumber ? rpc('eth_getBlockByNumber', [x.blockNumber, false]) : null,
      r ? null : rpc('aether_mempool', [{ address: x.from, limit: 100 }]).catch(() => null),
      r ? null : rpc('eth_getTransactionCount', [x.from, 'pending']).catch(() => null),
      r ? tokenTransfers(r.logs) : [],
      describeCall(x),
      // For a failed transaction the node replays the block up to it and says how it ended.
      r && Number(r.status) !== 1 ? rpc('aether_txError', [hash]).catch(() => null) : null,
      r ? settledHeights() : null,
      poolNames(),
      x.to ? rpc('eth_getCode', [x.to, 'latest']).catch(() => null) : null,
      typeContext(),
    ]);
    const reason = failureText(failure, x);
    const type = txType(x);
    const summary = await typeSummary(x, type, transfers).catch(() => '');
    const unit = esc(coin());
    const ok = r && Number(r.status) === 1;
    const status = !r ? badge('pending', esc(capFirst(t('b.pending'))), 'clock') : ok ? badge('ok', esc(capFirst(t('b.ok'))), 'check') : badge('bad', esc(capFirst(t('b.fail'))), 'x');
    // Without the extended queue (older node) a gap is recognised from the order: the node counts only a contiguous run of pending transactions.
    let entry = queue?.items.find((i) => i.hash.toLowerCase() === hash.toLowerCase());
    if (!entry && next !== null && BigInt(x.nonce) > BigInt(next)) entry = { waitingFor: Number(BigInt(next)) };
    const why = r ? null : pendingReason(entry);
    const n = x.blockNumber ? Number(x.blockNumber) : null;
    const base = block?.baseFeePerGas ? big(block.baseFeePerGas) : null;
    const price = r ? big(r.effectiveGasPrice) : null;
    const typ = Number(x.type ?? 0);
    const format = typ === 2 ? 'EIP-1559' : typ === 1 ? 'EIP-2930' : 'Legacy';
    const logs = r?.logs ?? [];
    const tab = ['logs', 'input'].includes(q.get('tab')) ? q.get('tab') : '';
    const path = `/tx/${hash}`;
    // Confirmations turn green once the block is as deep as the node's own safe block; the depth comes from the node, not from here.
    const height = Math.max(stats?.height ?? n ?? 0, n ?? 0);
    const safeDepth = settled?.safe !== null && settled?.safe !== undefined ? Math.max(0, height - settled.safe) : 32;
    const confirmations = (top) => {
      const c = Math.max(1, top - n + 1);
      return badge(top - n >= safeDepth ? 'ok' : 'pending', esc(confText(c)), top - n >= safeDepth ? 'check' : 'clock');
    };
    const nameOf = (a) => pools.get(String(a).toLowerCase()) ?? labelOf(a);
    const fullLink = (a) => { const name = nameOf(a); return `<a class="hash full" href="/address/${esc(a)}">${esc(a)}</a>${copyBtn(a)}${name ? `<span class="muted">${esc(name)}</span>` : ''}`; };
    const isContract = Boolean(code && code !== '0x');
    // Pool payouts: how many miners were paid and how much, from the pool's own Paid events.
    const paid = logs.map(parseEvent).filter((e) => e?.name === 'Paid' && e.args.amount !== undefined);
    const paidSum = paid.reduce((sum, e) => sum + BigInt(e.args.amount), 0n);
    const selector = x.input && x.input.length >= 10 ? x.input.slice(0, 10) : null;
    const callHtml = call && selector && !call.includes(selector) ? `${call}<span class="method mono">${esc(selector)}</span>` : call;
    const gasUsed = r ? BigInt(r.gasUsed) : null;
    const gasLimit = BigInt(x.gas);
    const overview = `<div class="card kv-card">${kv([
      [t('tx.hashCol'), `<span class="hash">${esc(x.hash)}</span>${copyBtn(x.hash)}`],
      [t('tx.status'), `${status}${why && !why.warn ? `<span class="muted">${esc(why.text)}</span>` : ''}`],
      reason && [t('tx.reason'), `${esc(reason.text)}${reason.code ? `<span class="muted"><code>${esc(reason.code)}</code></span>` : ''}`],
      [t('t.block'), n !== null ? `<a href="/block/${n}">${num(n)}</a><span id="tx-conf">${confirmations(height)}</span>` : esc(capFirst(t('b.pending')))],
      block && [t('blk.timestamp'), `${ago(Number(block.timestamp))}<span class="muted">(${esc(when(Number(block.timestamp)))})</span>`],
      'gap',
      [t('t.type'), `<span class="tx-type"><span class="method">${t(`type.${type.kind}`)}</span></span>${summary ? `<span class="tx-summary">${summary}</span>` : ''}`],
      [t('t.from'), fullLink(x.from)],
      [t('t.to'), x.to ? `${isContract ? `<span class="tagline">${IC.code}${t('addr.contract')}</span>` : ''}${fullLink(x.to)}` : r?.contractAddress ? `<span class="muted">${t('tx.created')}</span>${fullLink(r.contractAddress)}` : '—'],
      callHtml && [t('tx.function'), callHtml],
      paid.length && [t('tx.paidOut'), `<span>${fillHtml('tx.paidValue', { n: `<b>${num(paid.length)}</b>`, sum: `${aet(paidSum, 8)} ${unit}` })}</span><a href="${esc(path)}?tab=logs">${esc(t('tx.seeEvents'))}</a>`],
      transfers.length && [t('tx.tokens'), transferList(transfers)],
      'gap',
      [t('t.value'), `<b>${aet(x.value, 18)} ${unit}</b>`],
      r && [t('tx.feeLabel'), `${aet(gasUsed * price, 8)} ${unit}<span class="muted">${esc(t('tx.feeNote'))}</span>`],
      price !== null && [t('tx.gasPrice'), `${gwei(price)} gwei${base !== null ? `<span class="muted">${esc(fill('tx.gasPriceParts', { base: gwei(base), tip: gwei(price > base ? price - base : 0n) }))}</span>` : ''}`],
      typ === 2 && [t('tx.maxFee'), `${gwei(x.maxFeePerGas)} gwei<span class="muted">${esc(fill('tx.tipMax', { tip: gwei(x.maxPriorityFeePerGas) }))}</span>`],
      [t('tx.gasUse'), r ? `${num(gasUsed)} / ${num(gasLimit)}<span class="muted">(${pctOf(gasUsed, gasLimit)})</span><span class="gas-bar" aria-hidden="true"><i style="width:${Math.min(100, (Number(gasUsed) / Math.max(1, Number(gasLimit))) * 100).toFixed(2)}%"></i></span>` : num(gasLimit)],
      'gap',
      [t('tx.position'), x.transactionIndex !== null && x.transactionIndex !== undefined ? esc(fill('tx.positionValue', { nonce: num(BigInt(x.nonce)), index: num(Number(x.transactionIndex) + 1) })) : `nonce ${num(BigInt(x.nonce))}`],
      [t('tx.format'), `${format}<span class="muted">${esc(fill('tx.formatType', { n: typ }))}</span>`],
    ])}</div>`;
    // Token amounts in events read in the token's units; the token of each Transfer or Approval is looked up only for this tab.
    const tokenTopics = [TRANSFER_TOPIC, ethers.id('Approval(address,address,uint256)')];
    const tokens = tab === 'logs' ? new Map(await Promise.all([...new Set(logs.filter((l) => l.topics.length === 3 && tokenTopics.includes(l.topics[0])).map((l) => l.address.toLowerCase()))].map(async (at) => [at, await tokenInfo(at)]))) : new Map();
    const noEvents = !r ? 'tx.noEventsPending' : !ok ? 'tx.noEventsFailed' : type.kind === 'transfer' ? 'tx.noEventsTransfer' : 'tx.noEventsCall';
    const events = logs.length ? `<div class="card log-card">${logList(logs, tokens)}</div>` : `<div class="card">${emptyState('info', esc(t('tx.noEvents')), esc(t(noEvents)))}</div>`;
    const input = x.input ?? '0x';
    const words = input.length > 10 ? input.slice(10).match(/.{1,64}/g) : [];
    const inputCard = `<div class="card input-card"><div class="card-header"><h2>${t('tx.input')}<span class="card-meta">${esc(fill('tx.bytes', { n: num(Math.max(0, (input.length - 2) / 2)) }))}</span></h2>${copyBtn(input)}</div>
      <div class="hexbox">${input === '0x' ? `0x <span class="muted">(${esc(t('tx.inputNone'))})</span>` : esc([input.slice(0, 10), ...words].join(' '))}</div></div>`;
    if (seq !== renderSeq) return;
    app.innerHTML = `${head(title, '', '', { crumb: hash, line: line(status) })}
      ${why?.warn ? `<div class="notice">${esc(why.text)}</div>` : ''}
      ${r && !ok ? `<div class="notice fail-note"><p>${t('tx.failedNote')}</p>${reason ? `<p><b>${t('tx.reason')}:</b> ${esc(reason.text)}</p>${reason.tip ? `<p>${esc(reason.tip)}</p>` : ''}` : ''}</div>` : ''}
      ${tabBar(path, [['', t('x.overview')], ['logs', t('tx.events'), logs.length], ['input', t('tx.input')]], tab)}
      ${tab === 'logs' ? events : tab === 'input' ? inputCard : overview}`;
    // A pending transaction switches to confirmed by itself after it is mined; a mined one counts its confirmations.
    pageTick = !r
      ? () => { if (route().name === 'tx') pageTx(hash, q); }
      : () => { const el = document.getElementById('tx-conf'); if (el && stats?.height) el.innerHTML = confirmations(Math.max(stats.height, n)); };
  }

  const wei = (v, digits = 6) => (Number(v) / 1e18).toLocaleString(locale(), { maximumFractionDigits: digits });
  const stamp = (x) => (x ? `${blockLink(x.number)} · ${esc(when(x.timestamp))}` : '—');

  function showQr(address) {
    const box = document.createElement('div');
    box.className = 'modal-backdrop';
    box.innerHTML = `<div class="modal wallet-card" role="dialog" aria-modal="true"><button class="wallet-x" data-close aria-label="${t('wallet.close')}">×</button><h2>${t('addr.qr')}</h2>
      <div class="qr-box">${qrTag(address)}<span class="hash">${esc(address)}</span></div></div>`;
    box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('[data-close]')) box.remove(); });
    document.body.appendChild(box);
  }

  const ERC20 = ['function name() view returns (string)', 'function symbol() view returns (string)', 'function decimals() view returns (uint8)', 'function balanceOf(address) view returns (uint256)'];
  async function tokenRows(a, list) {
    const read = provider();
    const rows = await Promise.all(list.map(async (address) => {
      try {
        const c = new ethers.Contract(address, ERC20, read);
        const [name, symbol, decimals, balance] = await Promise.all([c.name(), c.symbol(), c.decimals(), c.balanceOf(a)]);
        return { address, ...tokenFace(address, name, symbol), value: ethers.formatUnits(balance, decimals) };
      } catch { return null; }
    }));
    return rows.filter(Boolean);
  }

  /**
   * .qu names of addresses for lists. The primary name of each address is read in one batched call (Multicall), remembered for
   * the visit, and a shortened address in a link is replaced by its name.
   */
  async function fillNames(root = app) {
    if (!contracts.AetherNames?.address || !contracts.Multicall?.address || !root) return;
    const links = [...root.querySelectorAll('a[href^="/address/0x"]')].filter((el) => /^0x[0-9a-f]+…?[0-9a-f]*$/i.test(el.textContent.trim()) && !el.closest('.page-head'));
    const addrOf = (el) => el.getAttribute('href').slice(9, 51).toLowerCase();
    const avatars = [...document.querySelectorAll('.avatar[data-addr]')];
    const profiles = await profileContracts().catch(() => null);
    const wantNames = [...new Set(links.map(addrOf))].filter((x) => ethers.isAddress(x) && !nameCache.has(x)).slice(0, 150);
    const wantIcons = profiles ? [...new Set([...links.map(addrOf), ...avatars.map((el) => el.dataset.addr)])].filter((x) => ethers.isAddress(x) && !profileCache.has(x)).slice(0, 150) : [];
    if (wantNames.length || wantIcons.length) {
      const names = new ethers.Interface(contracts.AetherNames.abi);
      const prof = new ethers.Interface(contracts.Profiles.abi);
      const multi = new ethers.Contract(contracts.Multicall.address, contracts.Multicall.abi, provider());
      const calls = wantNames.map((x) => ({ target: contracts.AetherNames.address, data: names.encodeFunctionData('nameOf', [x]) }));
      if (wantIcons.length) calls.push({ target: profiles.profiles, data: prof.encodeFunctionData('avatarsOf', [wantIcons]) });
      try {
        const [, results] = await multi.aggregate(calls);
        wantNames.forEach((x, i) => nameCache.set(x, results[i].success ? names.decodeFunctionResult('nameOf', results[i].data)[0] : ''));
        if (wantIcons.length) {
          const r = results[wantNames.length];
          const [nfts, ids, valid] = r.success ? prof.decodeFunctionResult('avatarsOf', r.data) : [[], [], []];
          const pictures = await avatarPictures(profiles, wantIcons.map((x, i) => (valid[i] ? { nft: nfts[i], id: ids[i] } : null)));
          wantIcons.forEach((x, i) => profileCache.set(x, pictures[i] ? { html: pictures[i] } : null));
        }
      } catch { return; }
    }
    for (const el of links) {
      const a = addrOf(el);
      const n = nameCache.get(a);
      const icon = profileSvg(a);
      if (icon && !el.previousElementSibling?.classList.contains('mini-profile')) el.insertAdjacentHTML('beforebegin', `<i class="avatar profile mini-profile" aria-hidden="true">${icon}</i>`);
      if (!n) continue;
      // A whole address in a detail row stays whole; its name goes after it.
      if (el.classList.contains('full')) {
        if (!el.parentElement.querySelector('.name-tag')) el.parentElement.insertAdjacentHTML('beforeend', `<span class="muted name-tag">${esc(n)}.qu</span>`);
        continue;
      }
      el.title = a;
      el.textContent = `${n}.qu`;
      el.classList.remove('hash');
    }
    for (const el of avatars) {
      const icon = profileSvg(el.dataset.addr);
      if (icon && !el.classList.contains('profile')) { el.classList.add('profile'); el.removeAttribute('style'); el.innerHTML = icon; }
    }
  }

  /** SHA-256 of bytes as hex. */
  const sha256Hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

  /**
   * The Profiles and Quinvium Avatars contracts of this network, only when the code at both addresses is exactly the published
   * build (deployments.json says where; anyone could deploy something else there).
   */
  let profilesChecked = null;
  async function profileContracts() {
    const d = await deployment();
    if (!d?.profiles || !d?.avatars || !contracts.Profiles?.runtimeSha256 || !contracts.QuinviumAvatars?.runtimeSha256) return null;
    const key = `${d.profiles}/${d.avatars}`;
    if (profilesChecked?.key !== key) {
      profilesChecked = { key, ok: (async () => {
        const [a, b] = await Promise.all([provider().getCode(d.profiles), provider().getCode(d.avatars)]);
        return (await sha256Hex(ethers.getBytes(a))) === contracts.Profiles.runtimeSha256 && (await sha256Hex(ethers.getBytes(b))) === contracts.QuinviumAvatars.runtimeSha256;
      })() };
    }
    return (await profilesChecked.ok) ? { profiles: d.profiles, avatars: d.avatars } : null;
  }

  const ONCHAIN_IMAGE = /^data:image\/(png|gif|webp|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
  /** HTML of each NFT picture (or null): Quinvium Avatars from their numbers, others only from an on-chain data: image. */
  async function avatarPictures(found, list) {
    const own = new ethers.Contract(found.avatars, contracts.QuinviumAvatars.abi, provider());
    const nft = (at) => new ethers.Contract(at, ['function tokenURI(uint256) view returns (string)'], provider());
    return Promise.all(list.map(async (x, i) => {
      if (!x) return null;
      try {
        if (x.nft.toLowerCase() === found.avatars.toLowerCase()) {
          const [icon, color] = await own.traitsOf(x.id);
          return window.QuinviumProfiles?.svg(Number(icon), Number(color)) ?? null;
        }
        if (i >= 20) return null;
        const uri = await nft(x.nft).tokenURI(x.id);
        const m = /^data:application\/json(;base64)?,(.*)$/s.exec(uri);
        const image = m ? JSON.parse(m[1] ? atob(m[2]) : decodeURIComponent(m[2])).image : null;
        if (typeof image === 'string' && image.length < 200000 && ONCHAIN_IMAGE.test(image)) return `<img src="${esc(image)}" alt="">`;
        return '<span class="nft-mark">NFT</span>';
      } catch { return null; }
    }));
  }

  /**
   * Names that point to the address but are not its primary name: names it registered, and names whose target was changed to it.
   * Each candidate is checked against the current record.
   */
  async function namesPointingTo(a) {
    const c = contract('AetherNames');
    const at = contracts.AetherNames.address;
    const topic = ethers.zeroPadValue(a, 32);
    const ev = (n) => c.interface.getEvent(n).topicHash;
    const [own, moved] = await Promise.all([
      logsFromStart({ address: at, topics: [ev('Registered'), null, topic] }),
      logsFromStart({ address: at, topics: [ev('TargetChanged'), null, topic] }),
    ]);
    const nodes = [...new Set(moved.map((l) => l.topics[1]))].slice(0, 20);
    const named = nodes.length ? await logsFromStart({ address: at, topics: [ev('Registered'), nodes] }) : [];
    const candidates = [...new Set([...own, ...named].map((l) => c.interface.parseLog(l).args.name))].slice(0, 20);
    const now = Math.floor(Date.now() / 1000);
    const rows = await Promise.all(candidates.map(async (n) => { const [, target, expires] = await c.info(n); return target.toLowerCase() === a.toLowerCase() && Number(expires) > now ? n : null; }));
    return rows.filter(Boolean);
  }

  async function pageAddress(a, q) {
    const seq = renderSeq;
    app.innerHTML = skeleton();
    const tab = q.get('tab') ?? 'txs';
    // The count of transactions is the one the list shows: every transaction of the address, failed ones included. The node's summary
    // leaves out failed incoming ones, so the count comes from the list query; the open list without filters brings it along anyway.
    const TX_FILTERS = ['range', 'status', 'min', 'order', 'direction', 'kind'];
    const listsAll = tab === 'txs' && !TX_FILTERS.some((k) => q.get(k));
    const [info, , counted] = await Promise.all([rpc('aether_addressInfo', [a]), typeContext(), listsAll ? null : rpc('aether_txs', [{ address: a, limit: 1 }]).catch(() => null)]);
    let every = counted;
    // A pool receives block rewards from the network and pays out inside the contract: this is not visible in transactions; the page says so.
    if (seq !== renderSeq) return;
    const [isPool, operated] = await Promise.all([
      info.isContract ? poolVersion(a).then((v) => v > 0) : false,
      info.isContract ? [] : rpc('aether_poolsOf', [a]).catch(() => []),
    ]);
    const poolInfo = isPool ? await poolSummary(a).catch(() => null) : null;
    const owned = await Promise.all(operated.map(async (x) => ({ ...x, ...(await poolSummary(x.pool).catch(() => ({}))), owed: await poolContract(x.pool).operatorOwed().catch(() => 0n) })));
    let name = '';
    try { name = await new ethers.Contract(contracts.AetherNames.address, contracts.AetherNames.abi, provider()).nameOf(a); } catch { /* no name */ }
    if (name) nameCache.set(a.toLowerCase(), name);
    const others = name || info.isContract ? [] : await namesPointingTo(a).catch(() => []);
    const symbol = info.isContract ? await new ethers.Contract(a, TOKEN_ABI, provider()).symbol().catch(() => null) : null;
    const label = labelOf(a);
    const kind = isPool ? t('addr.poolContract') : label ? t('addr.system') : info.isContract ? t('addr.contract') : t('addr.account');
    const txCount = info.sent.count + info.received.count - (info.selfCount ?? 0);
    // Above 100,000 the list stops counting; then the summary's count is the closer one.
    const allTxs = () => (every && !every.capped ? every.total : txCount);
    const incoming = () => (every && !every.capped ? Math.max(0, every.total - info.sent.count + (info.selfCount ?? 0)) : info.received.count);
    const unit = esc(coin());
    const base = `/address/${a}`;
    const tabLink = (id, text, n) => `<a href="${base}?tab=${id}" class="${tab === id ? 'active' : ''}">${text}${n === undefined ? '' : `<small>${num(n)}</small>`}</a>`;
    let body = '';
    if (tab === 'mined') {
      const res = await rpc('aether_blocks', [{ limit: PAGE, offset: (pageOf(q) - 1) * PAGE, miner: a, order: q.get('order') || undefined, ...timeFilter(q) }]);
      body = listCard(`${countLine(res.total, res.capped)}${filterForm(`${rangeFields(q)}${orderField(q)}`, q)}`, `${res.items.length ? blockTable(res.items) : noResults()}${pagerLinks(base, q, res.total)}`);
    } else if (tab === 'pool') {
      const res = await rpc('aether_poolPayouts', [a, PAGE, (pageOf(q) - 1) * PAGE]);
      body = `<p class="result-count">${t('addr.poolTotal')}: <strong>${aet(res.sum, 4)} ${unit}</strong></p><div class="card">${res.items.length ? `<div class="table-wrap"><table><thead><tr><th>${t('t.hash')}</th><th>${t('t.age')}</th><th>${t('t.block')}</th><th>${t('nav.pools')}</th><th>${t('t.value')}</th></tr></thead><tbody>
        ${res.items.map((r) => `<tr class="rowlink" data-href="/tx/${esc(r.hash)}"><td>${txLink(r.hash)}</td><td title="${esc(when(r.timestamp))}">${ago(r.timestamp)}</td><td>${blockLink(r.number)}</td><td><a class="hash" href="/pool/${esc(r.pool)}">${esc(short(r.pool, 10))}</a></td><td>${aet(r.amount, 4)} ${unit}</td></tr>`).join('')}</tbody></table></div>` : noResults()}${pagerLinks(base, q, res.total)}</div>`;
    } else if (tab === 'transfers') {
      // What the address sent and received in tokens, including from foreign transactions: swap output, payout, a transfer from someone else.
      const res = await rpc('aether_addressTransfers', [a, PAGE, (pageOf(q) - 1) * PAGE]);
      const me = a.toLowerCase();
      const rows = await Promise.all(res.items.map(async (r) => ({ ...r, info: r.tokenId === undefined ? await tokenInfo(r.token) : null })));
      body = `${countLine(res.total, res.capped)}<div class="card">${rows.length ? `<div class="table-wrap"><table><thead><tr><th>${t('t.hash')}</th><th>${t('t.age')}</th><th>${t('t.type')}</th><th>${t('addr.counterparty')}</th><th class="num">${t('t.value')}</th></tr></thead><tbody>
        ${rows.map((r) => {
          const out = r.from.toLowerCase() === me;
          const dir = out && r.to.toLowerCase() === me ? 'self' : out ? 'out' : 'in';
          const other = dir === 'out' ? r.to : r.from;
          const who = BigInt(other) === 0n ? `<span class="badge">${t(dir === 'out' ? 'tokens.burn' : 'tokens.mint')}</span>` : addrLink(other);
          const amount = r.tokenId !== undefined ? `#${esc(r.tokenId)}` : tokenAmount(BigInt(r.value), r.info);
          return `<tr class="rowlink" data-href="/tx/${esc(r.hash)}"><td>${txLink(r.hash)}</td><td title="${esc(when(r.timestamp))}">${ago(r.timestamp)}</td><td><span class="tx-type">${dirBadge(dir)}</span></td><td>${who}</td><td class="num">${amount} <a href="/token/${esc(r.token)}">${esc(r.info?.symbol ?? short(r.token, 6))}</a></td></tr>`;
        }).join('')}</tbody></table></div>` : `<div class="empty">${t('addr.noTransfers')}</div>`}${pagerLinks(base, q, res.total)}</div>`;
    } else if (tab === 'code' && info.isContract) {
      body = `<div class="card" id="code-box">${'<div class="skel skel-row"></div>'.repeat(3)}</div>`;
    } else if (tab === 'tokens') {
      const rows = await tokenRows(a, info.tokens);
      body = `<div class="card">${rows.length ? `<div class="table-wrap"><table><thead><tr><th>${t('pools.name')}</th><th>${t('token.symbol')}</th><th>${t('t.balance')}</th><th>${t('t.address')}</th></tr></thead><tbody>${rows.map((r) => `<tr class="rowlink" data-href="/token/${esc(r.address)}"><td><a href="/token/${esc(r.address)}">${esc(r.name)}</a></td><td>${esc(r.symbol)}</td><td>${esc(r.value)}</td><td>${addrLink(r.address)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${t('addr.noTokens')}</div>`}</div>`;
    } else {
      const res = await rpc('aether_txs', [txQuery(q, a)]);
      const filtered = TX_FILTERS.some((k) => q.get(k));
      if (!filtered) every = res;
      body = listCard(`<div class="tbar-l"><h2 class="list-title">${t('nav.txs')}</h2><span class="count">${filtered ? fill('f.results', { n: `<b>${num(res.total)}</b>` }) : fill('addr.txTotal', { n: `<b>${num(allTxs())}</b>` })}</span></div>
        <div class="tbar-r">${filterForm(txFilterFields(q, false), q)}${pagerTop(base, q, res.total)}</div>`,
        `${res.items.length ? txTable(res.items, a) : emptyState('swap', esc(t(filtered ? 'f.none' : 'addr.noTxs')))}${pagerLinks(base, q, res.total)}`);
    }
    const since = (x) => (x ? `<a href="/block/${esc(x.number)}">${ago(x.timestamp)}</a><span class="muted">(${esc(when(x.timestamp))})</span>` : '—');
    // Facts in two columns, read across: when it was first and last active, what it paid and sent, who funded it, its names.
    const facts = [
      [t('addr.first'), since(info.first)], [t('addr.last'), since(info.last)],
      [t('addr.nonce'), num(info.nonce)], [t('addr.fees'), `${wei(info.sent.fees, 8)} ${unit}`],
      [t('addr.received'), `${wei(info.received.value)} ${unit}`], [t('addr.sent'), `${wei(info.sent.value)} ${unit}`],
      info.sent.failed && [t('addr.failed'), num(info.sent.failed)],
      info.fundedBy && [t('addr.fundedBy'), `${addrLink(info.fundedBy.from)}<span class="muted">${aet(info.fundedBy.value, 4)} ${unit} · ${ago(info.fundedBy.timestamp)}</span>${txLink(info.fundedBy.hash)}`],
      info.lastSent && [t('addr.lastSent'), `${txLink(info.lastSent.hash)}<span class="muted">${ago(info.lastSent.timestamp)}</span>`],
      info.firstSent && [t('addr.firstSent'), `${txLink(info.firstSent.hash)}<span class="muted">${ago(info.firstSent.timestamp)}</span>`],
      name && [t('addr.name'), `<span class="badge ok">${esc(name)}.qu</span>`],
      others.length && [t('addr.names'), `${others.map((n) => `<span class="badge">${esc(n)}.qu</span>`).join(' ')} <span class="muted">${esc(t('addr.namesHint'))}</span>${account?.toLowerCase() === a.toLowerCase() ? ` <button type="button" class="text-btn" id="set-primary">${esc(t('addr.setPrimary'))}</button><span class="tool-output hidden" id="set-primary-out"></span>` : ''}`],
      info.isContract && [t('addr.code'), `${num(info.codeSize)} B`], symbol && [t('t.token'), `<a href="/token/${esc(a)}">${esc(symbol)}</a>`],
    ].filter(Boolean);
    const title = esc(label ?? (name ? `${name}.qu` : short(a, 8)));
    const tag = `<div class="h-line"><span class="tagline">${IC[info.isContract ? 'code' : 'wallet']}${esc(kind)}</span></div>`;
    const line = `<span class="hash">${esc(a)}</span>${copyBtn(a)}<button type="button" class="copy-btn" id="show-qr" title="${esc(t('addr.qr'))}" aria-label="${esc(t('addr.qr'))}">${IC.qr}</button>`;
    const right = isPool ? `<a class="ghost-btn" href="/pool/${esc(a)}">${IC.users}${esc(t('addr.poolPage'))}</a>` : '';
    if (seq !== renderSeq) return;
    app.innerHTML = `${head(title, '', right, { pic: avatar(a, 'large'), after: tag, line, crumb: a, cls: 'address-head' })}
      <div class="metric-grid">
        ${metricWith('wallet', t('t.balance'), `${aet(info.balance, 4)} <em>${unit}</em>`, isPool ? esc(t('addr.notPaid')) : info.isContract ? '' : esc(t('addr.spendable')))}
        ${metricWith('txs', t('nav.txs'), num(allTxs()), `${num(incoming())} ${t('f.in').toLowerCase()} · ${num(info.sent.count)} ${t('f.out').toLowerCase()}`)}
        ${metricWith('height', t('addr.mined'), num(info.mined.blocks), info.mined.blocks ? esc(fill('addr.minedSub', { amount: `${wei(info.mined.income, 4)} ${coin()}` })) : esc(t('addr.neverMined')))}
        ${metricWith('users', t('addr.poolTab'), num(info.poolPayouts ?? 0), esc(t(info.poolPayouts ? 'addr.payoutsSub' : 'addr.noneYet')))}
      </div>
      ${poolInfo ? `<div class="notice info pool-note">${IC.info}<div><p>${esc(fill('addr.poolNote', { name: poolInfo.name }))}</p>
        <p class="muted">${esc(fill('addr.poolNumbers', { blocks: num(info.mined.blocks), income: `${wei(info.mined.income, 4)} ${coin()}`, paid: `${aet(poolInfo.totalPaid, 4)} ${coin()}` }))}</p>
        <a class="text-link" href="/pool/${esc(a)}">${t('addr.poolOpen')}</a></div></div>` : ''}
      <div class="tabs">${tabLink('txs', t('nav.txs'), allTxs())}${tabLink('transfers', t('addr.transfersTab'), info.tokenTransfers ?? 0)}${tabLink('mined', t('addr.mined'), info.mined.blocks)}${info.poolPayouts || tab === 'pool' ? tabLink('pool', t('addr.poolTab'), info.poolPayouts ?? 0) : ''}${info.tokens.length || tab === 'tokens' ? tabLink('tokens', t('addr.tokens'), info.tokens.length) : ''}${info.isContract ? tabLink('code', t('src.tab')) : ''}</div>
      ${body}
      ${owned.length ? `<div class="card"><div class="card-header"><h2>${t('addr.pools')}</h2></div><div class="table-wrap"><table><thead><tr><th>${t('pools.name')}</th><th class="num">${t('pools.fee')}</th><th class="num">${t('pools.paid')}</th><th class="num">${t('addr.poolFeeOwed')}</th></tr></thead><tbody>
        ${owned.map((x) => `<tr class="rowlink" data-href="/pool/${esc(x.pool)}"><td><a href="/pool/${esc(x.pool)}">${esc(x.name ?? short(x.pool, 10))}</a></td><td class="num">${x.feeBps !== undefined ? percent(x.feeBps) : '—'}</td><td class="num">${x.totalPaid !== undefined ? `${aet(x.totalPaid, 4)} ${unit}` : '—'}</td><td class="num">${aet(x.owed, 4)} ${unit}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
      <div class="card kv-card facts-card">${kv(facts)}</div>`;
    if (tab === 'code' && $('code-box')) codeTab($('code-box'), a, info).catch((e) => { $('code-box').innerHTML = errorBox(e.message); });
    $('show-qr').onclick = () => showQr(a);
    if ($('set-primary')) {
      txButton($('set-primary'), $('set-primary-out'), (s) => contract('AetherNames', s).setPrimary(others[0]), () => { nameCache.delete(a.toLowerCase()); setTimeout(() => { render(); renderWallet(); }, 1500); return t('tool.nameFinished'); });
    }
    bindFilters(base, tab === 'txs' ? {} : { tab });
  }

  // ------------------------------------------------------------- contract source verification
  // The source of a contract is compiled in the visitor's browser by the official Solidity compiler (solc-worker.js) and
  // compared with the code on chain. Authors publish the source on chain in the Source registry (contracts/SourceRegistry.sol),
  // so it needs no server; every visitor checks it again and trusts nobody.
  const SOLC_BASE = 'https://binaries.soliditylang.org/wasm/';
  let solcList = null;
  const verCmp = (a, b) => { const x = a.split('.').map(Number); const y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
  /** Official compiler releases from 0.6.0 (older ones have another interface), newest first. */
  function solcReleases() {
    solcList ??= fetch(`${SOLC_BASE}list.json`).then((r) => r.json()).then((d) => d.builds
      .filter((b) => !b.prerelease && /^\d+\.\d+\.\d+$/.test(b.version) && verCmp(b.version, '0.6.0') >= 0)
      .sort((a, b) => verCmp(b.version, a.version)))
      .catch((e) => { solcList = null; throw e; });
    return solcList;
  }
  const solcWorkers = new Map();
  /** Compiles a Standard JSON input with one compiler version; a worker per version stays for further compilations. */
  function solcCompile(build, input) {
    let w = solcWorkers.get(build.longVersion);
    if (!w) {
      w = { worker: new Worker('/solc-worker.js'), next: 1, waiting: new Map() };
      w.worker.onmessage = ({ data }) => {
        const p = w.waiting.get(data.id);
        w.waiting.delete(data.id);
        if (data.error) p?.reject(new Error(data.error)); else p?.resolve(JSON.parse(data.output));
      };
      w.worker.onerror = (e) => {
        for (const p of w.waiting.values()) p.reject(new Error(e.message || 'the compiler stopped'));
        w.waiting.clear();
        solcWorkers.delete(build.longVersion);
      };
      solcWorkers.set(build.longVersion, w);
    }
    const id = w.next++;
    return new Promise((resolve, reject) => {
      w.waiting.set(id, { resolve, reject });
      w.worker.postMessage({ id, url: `${SOLC_BASE}${build.path}`, sha256: build.sha256, input });
    });
  }
  /** Runtime code with immutables blanked, and the same without the metadata at the end (CBOR, its length in the last two bytes). */
  function codeParts(hex, immutables) {
    const b = new Uint8Array(ethers.getBytes(hex));
    for (const refs of Object.values(immutables ?? {})) for (const { start, length } of refs) b.fill(0, start, start + length);
    const meta = b.length >= 2 ? (b[b.length - 2] << 8) | b[b.length - 1] : 0;
    return { full: b, core: meta > 0 && meta + 2 <= b.length ? b.slice(0, b.length - meta - 2) : b };
  }
  const sameBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  /**
   * Which compiled contract is the code on chain: exact (with metadata) or partial (metadata differs: comments, file names).
   * With the creation transaction known, its code must match too (constructor arguments follow it), so a different
   * constructor is not mistaken for a match.
   */
  function findMatch(onchain, output, creation) {
    let linked = false;
    for (const [file, list] of Object.entries(output.contracts ?? {})) {
      for (const [name, c] of Object.entries(list)) {
        const object = c.evm?.deployedBytecode?.object;
        if (!object) continue;
        if (/__\$[0-9a-f]{34}\$__/.test(object)) { linked = true; continue; }
        const refs = c.evm.deployedBytecode.immutableReferences;
        const a = codeParts(onchain, refs);
        const b = codeParts(`0x${object}`, refs);
        if (creation && c.evm.bytecode?.object) {
          const init = ethers.getBytes(`0x${c.evm.bytecode.object}`);
          const sent = ethers.getBytes(creation);
          const meta = b.full.length - b.core.length;
          if (sent.length < init.length || !sameBytes(sent.slice(0, init.length - meta), init.slice(0, init.length - meta))) continue;
        }
        if (sameBytes(a.full, b.full)) return { kind: 'exact', file, name, abi: c.abi };
        if (sameBytes(a.core, b.core)) return { kind: 'partial', file, name, abi: c.abi };
      }
    }
    return { kind: null, linked };
  }
  const OUTPUT = { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object', 'evm.deployedBytecode.immutableReferences'] } };
  /** Compiles a publication or a form and compares it with the code at `address`. */
  async function checkSource(address, record, creation) {
    const build = (await solcReleases()).find((b) => b.longVersion === String(record.compiler).replace(/^v/, ''));
    if (!build) throw new Error(`${t('src.compiler')}: ${record.compiler}`);
    const input = { ...record.input, settings: { ...(record.input.settings ?? {}), outputSelection: OUTPUT } };
    const [output, code] = await Promise.all([solcCompile(build, input), provider().getCode(address)]);
    const errors = (output.errors ?? []).filter((e) => e.severity === 'error');
    if (errors.length) return { kind: null, errors: errors.map((e) => e.formattedMessage ?? e.message) };
    return findMatch(code, output, creation?.input);
  }
  const gzip = async (text) => new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  const gunzip = async (bytes) => new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  /** What goes on chain: the compiler and the Standard JSON input without the output selection. */
  const sourceRecord = async (compiler, input) => gzip(JSON.stringify({ v: 1, compiler, input: { language: input.language ?? 'Solidity', sources: input.sources, settings: { ...(input.settings ?? {}), outputSelection: undefined } } }));

  /** The Source registry of this network, only when its code is the published one. */
  let registryCache;
  async function sourceRegistry() {
    if (registryCache !== undefined) return registryCache;
    const d = await deployment().catch(() => null);
    let found = null;
    if (d?.sources && contracts.SourceRegistry?.runtimeSha256) {
      const code = await provider().getCode(d.sources).catch(() => '0x');
      if (code !== '0x' && (await sha256Hex(ethers.getBytes(code))) === contracts.SourceRegistry.runtimeSha256) found = d.sources;
    }
    registryCache = found;
    return found;
  }
  const registry = (at, runner) => new ethers.Contract(at, contracts.SourceRegistry.abi, runner ?? provider());
  /** Publications of `target`: the creator's first (spam by others cannot push it out), then the most recent ones. */
  async function publications(at, target, creator) {
    const r = registry(at);
    const [mine, recent] = await Promise.all([creator ? r.lastBlock(target, creator).catch(() => 0n) : 0n, r.recent(target).catch(() => [])]);
    const blocks = [...new Set([mine, ...[...recent].sort((a, b) => (b > a ? 1 : -1))].filter((b) => b > 0n).map(Number))].slice(0, 6);
    const topic = r.interface.getEvent('Published').topicHash;
    const logs = (await Promise.all(blocks.map((b) => provider().getLogs({ address: at, topics: [topic, ethers.zeroPadValue(target, 32)], fromBlock: b, toBlock: b }).catch(() => [])))).flat();
    const out = [];
    for (const l of logs) {
      try {
        const ev = r.interface.parseLog(l);
        const record = JSON.parse(await gunzip(ethers.getBytes(ev.args.data)));
        if (record?.v === 1 && record.input?.sources) out.push({ ...record, publisher: ev.args.publisher, tx: l.transactionHash, block: l.blockNumber });
      } catch { /* not a valid publication */ }
    }
    if (creator) out.sort((a, b) => (b.publisher.toLowerCase() === creator.toLowerCase()) - (a.publisher.toLowerCase() === creator.toLowerCase()));
    return out;
  }
  /** The transaction that created a contract directly (not through a factory), from its first block: creator and code sent. */
  async function creationOf(address) {
    // The first block with code at the address, by halving the range (the node keeps the whole history).
    let lo = 0;
    let hi = await provider().getBlockNumber();
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if ((await provider().getCode(address, mid)) !== '0x') hi = mid; else lo = mid + 1;
    }
    const b = await provider().getBlock(lo, true).catch(() => null);
    for (const tx of b?.prefetchedTransactions ?? []) {
      if (tx.to) continue;
      const r = await provider().getTransactionReceipt(tx.hash).catch(() => null);
      if (r?.contractAddress?.toLowerCase() === address.toLowerCase()) return { from: tx.from, input: tx.data };
    }
    return null;
  }
  const sourceFiles = (record, file) => Object.entries(record.input.sources).sort(([a], [b]) => (b === file) - (a === file))
    .map(([name, s]) => `<details class="src-file"${name === file ? ' open' : ''}><summary>${esc(name)}</summary><pre class="src-code">${esc(s.content ?? '')}</pre></details>`).join('');
  const settingsText = (record) => {
    const s = record.input.settings ?? {};
    return [`solc ${record.compiler}`, s.optimizer?.enabled ? `${t('src.optimizer')} ${s.optimizer.runs ?? 200}` : `${t('src.optimizer')} —`, s.evmVersion ? `EVM ${s.evmVersion}` : '', s.viaIR ? 'via IR' : ''].filter(Boolean).join(' · ');
  };

  /** The Code tab of a contract: published sources, checked in the browser on request. */
  async function codeTab(box, address, info) {
    const at = await sourceRegistry();
    if (!at) { box.innerHTML = `<p>${esc(t('src.noRegistry'))}</p><p><a href="/verify?address=${esc(address)}">${esc(t('src.verifyLink'))}</a></p>`; return; }
    const creation = await creationOf(address).catch(() => null);
    const list = await publications(at, address, creation?.from);
    if (!list.length) { box.innerHTML = `<p>${esc(t('src.none'))}</p><p><a class="primary-btn" href="/verify?address=${esc(address)}">${esc(t('src.verifyLink'))}</a></p>`; return; }
    box.innerHTML = `<p>${esc(fill('src.available', { n: num(list.length) }))}</p><div class="tool-actions"><button type="button" class="primary-btn" id="src-check">${esc(t('src.checkNow'))}</button></div><div class="tool-output hidden" id="src-out"></div>`;
    $('src-check').onclick = async () => {
      const btn = $('src-check');
      const out = $('src-out');
      btn.disabled = true;
      out.className = 'tool-output';
      try {
        for (const record of list) {
          out.textContent = fill('src.loading', { v: record.compiler });
          const m = await checkSource(address, record, creation).catch(() => ({ kind: null }));
          if (!m.kind) continue;
          box.innerHTML = `<p class="tool-done"><span class="badge ok">${esc(t('src.verified'))}</span> ${esc(fill(m.kind === 'exact' ? 'src.exact' : 'src.partial', { name: `${m.file}:${m.name}` }))}</p>
            ${kv([[t('src.settings'), esc(settingsText(record))], [t('src.publisher'), `${addrLink(record.publisher)} ${txLink(record.tx)}`]])}
            ${sourceFiles(record, m.file)}
            <details class="src-file"><summary>${esc(t('src.abi'))}</summary><pre class="src-code">${esc(JSON.stringify(m.abi, null, 1))}</pre></details>`;
          return;
        }
        out.textContent = t('src.notVerified');
        out.className = 'tool-output bad';
      } finally { btn.disabled = false; }
    };
  }

  /** Verify page: compile a source in the browser, compare it with a contract and publish it on chain. */
  async function pageVerify(q) {
    const builds = await solcReleases().catch(() => []);
    const EVMS = ['', 'prague', 'cancun', 'shanghai', 'paris', 'london', 'berlin', 'istanbul'];
    const outcome = (kind, title, note, icon) => `<li>${badge(kind, esc(t(title)), icon)}<p>${esc(t(note))}</p></li>`;
    app.innerHTML = `${head(t('src.title'), t('src.sub'), '', { crumb: t('nav.verify') })}
      <div class="verify-grid">
        <section class="card v-card"><form class="vform" id="verify-form" novalidate>
          <label class="field span2"><span>${esc(t('src.address'))}</span><input name="address" class="mono" placeholder="0x…" autocomplete="off" spellcheck="false" value="${esc(q.get('address') ?? '')}" required></label>
          <label class="field"><span>${esc(t('src.compiler'))}</span><select name="compiler">${builds.map((b) => `<option value="${esc(b.longVersion)}">${esc(b.longVersion)}</option>`).join('')}</select>${builds.length ? '' : `<small class="bad-text">${esc(t('src.noList'))}</small>`}</label>
          <label class="field"><span>${esc(t('src.evm'))}</span><select name="evm">${EVMS.map((v) => `<option value="${v}">${esc(v || t('src.evmDefault'))}</option>`).join('')}</select></label>
          <div class="field"><span>${esc(t('src.optimizer'))}</span><label class="switch big"><input type="checkbox" name="optimizer"><i aria-hidden="true"></i><span id="verify-opt">${esc(t('x.off'))}</span></label></div>
          <label class="field"><span>${esc(t('src.runs'))}</span><input name="runs" inputmode="numeric" value="200" autocomplete="off"></label>
          <label class="field span2"><span>${esc(t('src.source'))}</span><textarea name="source" rows="12" spellcheck="false" placeholder="// SPDX-License-Identifier: MIT&#10;pragma solidity ^0.8.28;&#10;&#10;contract MyToken {&#10;    …&#10;}"></textarea></label>
          <label class="drop span2"><input type="file" name="files" multiple accept=".sol,.json"><span class="drop-ic">${IC.upload}</span><span class="drop-t"><b id="verify-files">${esc(t('src.filesPick'))}</b><small>${esc(t('src.filesStay'))}</small></span></label>
          <div class="span2 v-actions"><button type="submit" class="primary-btn">${IC.fileCheck}${esc(t('src.check'))}</button><span class="muted">${esc(t('src.download'))}</span></div>
        </form><div class="tool-output hidden" id="verify-out"></div><div id="verify-next"></div></section>
        <div class="side-stack">
          <div class="card"><div class="card-header"><h2>${esc(t('src.howTitle'))}</h2></div><ol class="v-steps">
            ${[1, 2, 3].map((n) => `<li><span class="step-n">${n}</span><div><b>${esc(t(`src.how${n}T`))}</b><p>${esc(t(`src.how${n}`))}</p></div></li>`).join('')}</ol></div>
          <div class="card"><div class="card-header"><h2>${esc(t('src.meansTitle'))}</h2></div><ul class="outcomes">
            ${outcome('ok', 'src.exactT', 'src.exactNote', 'check')}${outcome('ok', 'src.partialT', 'src.partialNote', 'check')}${outcome('bad', 'src.noMatchT', 'src.noMatchNote', 'x')}</ul>
            <p class="card-note muted">${esc(t('src.libraries'))}</p></div>
        </div>
      </div>`;
    $('verify-form').elements.optimizer.addEventListener('change', (e) => { $('verify-opt').textContent = t(e.target.checked ? 'x.on' : 'x.off'); });
    $('verify-form').elements.files.addEventListener('change', (e) => { $('verify-files').textContent = [...e.target.files].map((f) => f.name).join(', ') || t('src.filesPick'); });
    const form = $('verify-form');
    const out = $('verify-out');
    const next = $('verify-next');
    const show = (html, cls = '') => { out.innerHTML = html; out.className = `tool-output rich ${cls}`; };
    form.onsubmit = async (e) => {
      e.preventDefault();
      next.innerHTML = '';
      const f = new FormData(form);
      const address = String(f.get('address')).trim();
      if (!ethers.isAddress(address)) { show(esc(t('f.badAddress')), 'bad'); return; }
      let input;
      const files = [...form.elements.files.files];
      const json = files.find((x) => x.name.endsWith('.json'));
      if (json) input = JSON.parse(await json.text());
      else {
        const sources = {};
        for (const x of files) sources[x.name] = { content: await x.text() };
        const text = String(f.get('source') ?? '');
        if (text.trim()) sources['Contract.sol'] = { content: text };
        if (!Object.keys(sources).length) { show(esc(t('tool.missing')), 'bad'); return; }
        const settings = { optimizer: { enabled: f.get('optimizer') === 'on', runs: Number(f.get('runs')) || 200 } };
        if (f.get('evm')) settings.evmVersion = String(f.get('evm'));
        input = { language: 'Solidity', sources, settings };
      }
      const compiler = String(f.get('compiler'));
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      show(esc(fill('src.loading', { v: compiler })));
      try {
        if ((await provider().getCode(address)) === '0x') { show(esc(t('src.noMatch')), 'bad'); return; }
        const m = await checkSource(address, { compiler, input }, await creationOf(address).catch(() => null));
        if (m.errors) { show(`<strong>${esc(t('src.errors'))}</strong><pre class="src-code">${esc(m.errors.join('\n'))}</pre>`, 'bad'); return; }
        if (!m.kind) { show(esc(t(m.linked ? 'src.libraries' : 'src.noMatch')), 'bad'); return; }
        show(esc(fill(m.kind === 'exact' ? 'src.exact' : 'src.partial', { name: `${m.file}:${m.name}` })), 'good');
        const at = await sourceRegistry();
        if (!at) {
          const bytes = ethers.getBytes(contracts.SourceRegistry.bytecode);
          next.innerHTML = `<p class="tool-hint">${esc(t('src.noRegistry'))}</p><dl class="tool-result"><dt>SourceRegistry</dt><dd>${num(bytes.length)} B · SHA-256 <span class="hash">${esc(await sha256Hex(bytes))}</span></dd></dl>
            <p class="tool-note">${esc(t('prof.source'))}</p><div class="tool-actions"><button type="button" class="primary-btn" id="src-deploy">${esc(t('src.deploy'))}</button></div><div class="tool-output hidden" id="src-deploy-out"></div>`;
          $('src-deploy').onclick = async () => {
            const b = $('src-deploy');
            const o = $('src-deploy-out');
            b.disabled = true;
            o.className = 'tool-output hidden';
            let tx = null;
            try {
              const c = await new ethers.ContractFactory(contracts.SourceRegistry.abi, contracts.SourceRegistry.bytecode, await signer()).deploy();
              tx = c.deploymentTransaction();
              showTx(o, 'sent', { tx });
              const r = await provider().waitForTransaction(tx.hash);
              if (!r?.status || !r.contractAddress) throw new Error(t('tool.failed'));
              showTx(o, 'done', { tx, block: r.blockNumber, note: t('src.deployed') }, `<dl class="tool-result"><dt>${esc(t('prof.address'))}</dt><dd><a class="hash" href="/address/${esc(r.contractAddress)}">${esc(r.contractAddress)}</a></dd></dl>`);
            } catch (err) { showTxError(o, err, tx); } finally { b.disabled = false; }
          };
          return;
        }
        const data = await sourceRecord(compiler, input);
        next.innerHTML = `<div class="tool-actions"><button type="button" class="primary-btn" id="src-publish">${esc(t('src.publish'))}</button></div><div class="tool-output hidden" id="src-publish-out"></div>`;
        txButton($('src-publish'), $('src-publish-out'), (s) => registry(at, s).publish(address, data), () => t('src.published'));
      } catch (err) { show(esc(errorText(err)), 'bad'); } finally { btn.disabled = false; }
    };
  }

  // ------------------------------------------------------------- grafy
  const CHART_RANGES = [['1h', 3600], ['24h', 86400], ['7d', 604800], ['30d', 2592000], ['all', 0]];
  const CHART_POINTS = 160;
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (name, attrs, parent) => {
    const el = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent?.appendChild(el);
    return el;
  };
  /** A smooth curve through the points that never overshoots them (monotone cubic), so a peak in the chart is a real peak. */
  const smoothPath = (pts) => {
    const n = pts.length;
    const dx = [];
    const m = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / (dx[i] || 1); }
    const tan = [m[0]];
    for (let i = 1; i < n - 1; i++) tan[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    tan[n - 1] = m[n - 2];
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) {
      const h = dx[i] / 3;
      d += `C${(pts[i][0] + h).toFixed(1)},${(pts[i][1] + h * tan[i]).toFixed(1)} ${(pts[i + 1][0] - h).toFixed(1)},${(pts[i + 1][1] - h * tan[i + 1]).toFixed(1)} ${pts[i + 1][0].toFixed(1)},${pts[i + 1][1].toFixed(1)}`;
    }
    return d;
  };
  const shortNum = (v) => {
    const a = Math.abs(v);
    if (a >= 1e12) return `${(v / 1e12).toFixed(1)} T`;
    if (a >= 1e9) return `${(v / 1e9).toFixed(1)} G`;
    if (a >= 1e6) return `${(v / 1e6).toFixed(1)} M`;
    if (a >= 1e3) return `${(v / 1e3).toFixed(1)} k`;
    return v.toLocaleString(locale(), { maximumFractionDigits: a < 10 ? 1 : 0 });
  };
  /** Upper bound of the axis rounded to a round number so labels are readable. */
  const niceTop = (v) => {
    if (v <= 0) return 1;
    const unit = 10 ** Math.floor(Math.log10(v));
    for (const k of [1, 1.5, 2, 3, 4, 5, 7.5, 10]) if (v <= k * unit) return k * unit;
    return 10 * unit;
  };
  const timeLabel = (sec, span) => new Date(sec * 1000).toLocaleString(locale(), span > 172800 ? { day: 'numeric', month: 'numeric' } : span > 7200 ? { hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });

  /**
   * Candles as on an exchange, built only from completed trades: one candle per interval with trades, its open the first
   * trade, its close the last. An interval without a trade stays empty; nothing is filled in. Volume bars along the bottom.
   */
  function candleChart(box, trades, interval, o) {
    box.textContent = '';
    const w = box.clientWidth || 640;
    const h = box.clientHeight || 320;
    const pad = { l: 8, r: 64, t: 10, b: 22 };
    const volH = Math.round((h - pad.t - pad.b) * 0.18);
    const priceB = h - pad.b - volH - 8;
    const now = Math.floor(Date.now() / 1000);
    const last = Math.floor(now / interval) * interval;
    // As many intervals as fit, but a short history is not squeezed into a corner: at least 30 slots, starting just before the first trade.
    const room = Math.max(12, Math.floor((w - pad.l - pad.r) / 9));
    const since = trades.length ? Math.floor(trades[0].time / interval) * interval : last;
    const slots = Math.min(room, Math.max(30, (last - since) / interval + 3));
    const first = last - (slots - 1) * interval;
    const buckets = new Map();
    for (const x of trades) {
      if (x.time < first) continue;
      const at = Math.floor(x.time / interval) * interval;
      const c = buckets.get(at);
      if (!c) buckets.set(at, { time: at, open: x.price, high: x.price, low: x.price, close: x.price, volume: x.volume, count: 1 });
      else { c.high = Math.max(c.high, x.price); c.low = Math.min(c.low, x.price); c.close = x.price; c.volume += x.volume; c.count += 1; }
    }
    const candles = [...buckets.values()].sort((a, b) => a.time - b.time);
    const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img' }, box);
    const lastPrice = trades.at(-1)?.price ?? null;
    if (!candles.length) {
      const empty = document.createElement('div');
      empty.className = 'chart-empty';
      empty.textContent = o.empty;
      box.appendChild(empty);
    }
    const prices = candles.flatMap((c) => [c.high, c.low]);
    if (lastPrice !== null) prices.push(lastPrice);
    const hi = prices.length ? Math.max(...prices) : 1;
    const lo = prices.length ? Math.min(...prices) : 0;
    const spread = hi - lo || Math.abs(hi) * 0.1 || 1;
    const top = hi + spread * 0.12;
    const low = Math.max(0, lo - spread * 0.12);
    const step = (w - pad.l - pad.r) / slots;
    const x = (at) => pad.l + ((at - first) / interval + 0.5) * step;
    const y = (v) => priceB - ((v - low) / (top - low || 1)) * (priceB - pad.t);
    const maxVol = Math.max(...candles.map((c) => c.volume), 0) || 1;
    const digits = Math.min(8, Math.max(0, Math.ceil(-Math.log10((top - low) / 4 || 1)) + 1));
    const tick = (v) => v.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
    for (let i = 0; i <= 4; i++) {
      const v = low + ((top - low) * i) / 4;
      svgEl('line', { class: 'grid', x1: pad.l, x2: w - pad.r, y1: y(v), y2: y(v) }, svg);
      svgEl('text', { class: 'tick', x: w - pad.r + 6, y: y(v) + 3 }, svg).textContent = tick(v);
    }
    const labels = Math.min(6, Math.floor((w - pad.r) / 110));
    for (let i = 0; i <= labels; i++) {
      const at = first + Math.round(((slots - 1) * i) / labels) * interval;
      svgEl('text', { class: 'tick', x: x(at), y: h - 6, 'text-anchor': i === 0 ? 'start' : i === labels ? 'end' : 'middle' }, svg).textContent = timeLabel(at, interval >= 21600 ? 3 * 86400 : 3600);
    }
    const body = Math.max(1, Math.min(14, step * 0.66));
    for (const c of candles) {
      const up = c.close >= c.open;
      const cls = up ? 'candle up' : 'candle down';
      const cx = x(c.time);
      svgEl('rect', { class: `${cls} vol`, x: cx - body / 2, y: h - pad.b - (c.volume / maxVol) * volH, width: body, height: Math.max(1, (c.volume / maxVol) * volH) }, svg);
      svgEl('line', { class: cls, x1: cx, x2: cx, y1: y(c.high), y2: y(c.low) }, svg);
      const yTop = y(Math.max(c.open, c.close));
      svgEl('rect', { class: cls, x: cx - body / 2, y: yTop, width: body, height: Math.max(1.5, y(Math.min(c.open, c.close)) - yTop) }, svg);
    }
    if (lastPrice !== null) {
      const ly = y(lastPrice);
      svgEl('line', { class: 'last-line', x1: pad.l, x2: w - pad.r, y1: ly, y2: ly }, svg);
      svgEl('rect', { class: 'last-tag', x: w - pad.r + 2, y: ly - 9, width: pad.r - 2, height: 18, rx: 3 }, svg);
      svgEl('text', { class: 'last-text', x: w - pad.r + 6, y: ly + 4 }, svg).textContent = tick(lastPrice);
    }
    const cross = svgEl('line', { class: 'cross', y1: pad.t, y2: h - pad.b, visibility: 'hidden' }, svg);
    const tip = document.createElement('div');
    tip.className = 'plot-tip';
    const strong = document.createElement('strong');
    const small = document.createElement('small');
    const more = document.createElement('small');
    tip.append(strong, small, more);
    box.appendChild(tip);
    const show = (c) => {
      const px = x(c.time);
      cross.setAttribute('x1', px);
      cross.setAttribute('x2', px);
      cross.setAttribute('visibility', 'visible');
      strong.textContent = fill('p2p.ohlc', { o: o.format(c.open), h: o.format(c.high), l: o.format(c.low), c: o.format(c.close) });
      small.textContent = new Date(c.time * 1000).toLocaleString(locale());
      more.textContent = fill('p2p.candleVol', { v: o.volume(c.volume), n: num(c.count) });
      tip.style.display = 'block';
      tip.style.left = `${px > w / 2 ? Math.max(0, px - tip.offsetWidth - 12) : px + 12}px`;
    };
    const hide = () => { cross.setAttribute('visibility', 'hidden'); tip.style.display = 'none'; };
    let focus = candles.length - 1;
    box.tabIndex = 0;
    box.onpointermove = (e) => {
      if (!candles.length) return;
      const at = first + Math.round((e.clientX - box.getBoundingClientRect().left - pad.l) / step - 0.5) * interval;
      focus = candles.reduce((best, c, i) => (Math.abs(c.time - at) < Math.abs(candles[best].time - at) ? i : best), 0);
      show(candles[focus]);
    };
    box.onpointerleave = hide;
    box.onblur = hide;
    box.onfocus = () => { if (candles.length) show(candles[focus]); };
    box.onkeydown = (e) => {
      if (!candles.length) return;
      if (e.key === 'ArrowLeft') focus = Math.max(0, focus - 1);
      else if (e.key === 'ArrowRight') focus = Math.min(candles.length - 1, focus + 1);
      else return;
      e.preventDefault();
      show(candles[focus]);
    };
  }

  /** A line with crosses and a label. Values go through textContent, labels never through innerHTML. */
  function lineChart(box, all, bucket, read, format, o = {}) {
    box.textContent = '';
    const items = all.filter((p) => read(p) !== null);
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'chart-empty';
      empty.textContent = t('charts.empty');
      box.appendChild(empty);
      return;
    }
    const w = box.clientWidth || 520;
    const h = box.clientHeight || 200;
    const pad = { l: 54, r: 2, t: 10, b: 22 };
    const times = items.map((p) => p.time);
    const values = items.map(read);
    const t0 = times[0];
    const t1 = times.at(-1);
    // The price moves in a narrow band; from zero it would be a flat line. Hashrate and difficulty should be read from zero.
    const spread = Math.max(...values) - Math.min(...values);
    const low = o.fit ? Math.min(...values) - (spread || Math.abs(values[0]) * 0.1 || 1) * 0.15 : 0;
    const top = o.fit ? Math.max(...values) + (spread || Math.abs(values[0]) * 0.1 || 1) * 0.15 : niceTop(Math.max(...values));
    const x = (v) => pad.l + ((v - t0) / (t1 - t0 || 1)) * (w - pad.l - pad.r);
    const y = (v) => h - pad.b - ((v - low) / (top - low)) * (h - pad.t - pad.b);
    const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img' }, box);
    // A chart zoomed into a narrow range (price) needs enough decimals for the axis labels to differ.
    const step = (top - low) / 3;
    const digits = Math.min(8, Math.max(0, Math.ceil(-Math.log10(step || 1)) + 1));
    const fitTick = (v) => v.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const tick = o.tick ?? (o.fit && Math.abs(top) < 1e3 ? fitTick : shortNum);
    for (let i = 0; i <= 3; i++) {
      const value = low + step * i;
      // Hairlines; the lowest one is the axis and a little darker.
      const line = Math.round(y(value)) + 0.5;
      svgEl('line', { class: i ? 'grid' : 'axis', x1: pad.l, x2: w - pad.r, y1: line, y2: line }, svg);
      svgEl('text', { class: 'tick', x: pad.l - 7, y: y(value) + 3, 'text-anchor': 'end' }, svg).textContent = tick(value);
    }
    const labels = t1 > t0 ? Math.min(5, Math.floor((w - pad.l) / 90)) : 0;
    for (let i = 0; i <= labels && labels; i++) {
      const at = t0 + ((t1 - t0) * i) / labels;
      svgEl('text', { class: 'tick', x: x(at), y: h - 6, 'text-anchor': i === 0 ? 'start' : i === labels ? 'end' : 'middle' }, svg).textContent = timeLabel(at, t1 - t0);
    }
    // A gap in time stays a gap: the line must not pretend data that does not exist.
    const paths = [];
    items.forEach((p, i) => {
      const gap = i && p.time - items[i - 1].time > bucket * 2.5;
      if (!i || gap) paths.push([]);
      paths.at(-1).push([x(p.time), y(values[i])]);
    });
    // A faint wash under the line down to the axis, then the line itself, 2 px.
    const floor = y(low).toFixed(1);
    for (const part of paths) {
      if (part.length < 2) {
        svgEl('circle', { class: 'dot', cx: part[0][0].toFixed(1), cy: part[0][1].toFixed(1), r: 3 }, svg);
        continue;
      }
      const d = smoothPath(part);
      svgEl('path', { class: 'area', d: `${d}L${part.at(-1)[0].toFixed(1)},${floor}L${part[0][0].toFixed(1)},${floor}Z` }, svg);
      svgEl('path', { class: 'series', d }, svg);
    }
    // The newest value is marked, so the eye finds "now" without hovering.
    const end = paths.at(-1).at(-1);
    svgEl('circle', { class: 'end', cx: end[0].toFixed(1), cy: end[1].toFixed(1), r: 3.5 }, svg);
    const cross = svgEl('line', { class: 'cross', y1: pad.t, y2: h - pad.b, visibility: 'hidden' }, svg);
    const dot = svgEl('circle', { class: 'dot', r: 4, visibility: 'hidden' }, svg);
    const tip = document.createElement('div');
    tip.className = 'plot-tip';
    const strong = document.createElement('strong');
    const small = document.createElement('small');
    const blocks = document.createElement('small');
    tip.append(strong, small, blocks);
    box.appendChild(tip);
    const show = (i) => {
      const p = items[i];
      const px = x(p.time);
      cross.setAttribute('x1', px);
      cross.setAttribute('x2', px);
      cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', px);
      dot.setAttribute('cy', y(values[i]));
      dot.setAttribute('visibility', 'visible');
      strong.textContent = format(values[i]);
      small.textContent = new Date(p.time * 1000).toLocaleString(locale());
      blocks.textContent = o.detail ? o.detail(p) : fill('charts.blocks', { n: num(p.blocks), from: num(p.first), to: num(p.last) });
      tip.style.display = 'block';
      tip.style.left = `${px > w / 2 ? Math.max(0, px - tip.offsetWidth - 12) : px + 12}px`;
    };
    const hide = () => { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip.style.display = 'none'; };
    const nearest = (px) => {
      const at = t0 + ((px - pad.l) / (w - pad.l - pad.r)) * (t1 - t0);
      let best = 0;
      times.forEach((v, i) => { if (Math.abs(v - at) < Math.abs(times[best] - at)) best = i; });
      return best;
    };
    let focus = items.length - 1;
    box.tabIndex = 0;
    box.onpointermove = (e) => { focus = nearest(e.clientX - box.getBoundingClientRect().left); show(focus); };
    box.onpointerleave = hide;
    box.onblur = hide;
    box.onfocus = () => show(focus);
    box.onkeydown = (e) => {
      if (e.key === 'ArrowLeft') focus = Math.max(0, focus - 1);
      else if (e.key === 'ArrowRight') focus = Math.min(items.length - 1, focus + 1);
      else return;
      e.preventDefault();
      show(focus);
    };
  }

  /**
   * A pool server sends its miners' shares in a transaction (submitShares). When two blocks race and the other one wins, the shares
   * mined on the losing block are no longer valid; the transaction still lands in the winning chain and the pool contract refuses it
   * (NoValidShares). That is normal for proof of work and costs only the pool server's gas, but counted as "failed" it made the network
   * look broken: 1,431 of 1,438 failed transactions by 14 December 2026. They get a chart of their own and leave the failed count.
   * Failed transactions are few, so the Explorer reads them page by page; when there are too many, the node's numbers stay as they are.
   */
  const SUBMIT_SHARES = '0xdcff770d';
  const MAX_FAILED_SCAN = 40;   // pages of 100
  async function splitStaleShares(items, fromTime) {
    if (!items.length) return;
    const stale = [];
    for (let page = 0; ; page++) {
      if (page === MAX_FAILED_SCAN) return;
      const r = await rpc('aether_txs', [{ status: 'failed', fromTime, limit: 100, offset: page * 100 }]).catch(() => null);
      if (!r?.items) return;
      for (const tx of r.items) if (String(tx.input ?? '').toLowerCase().startsWith(SUBMIT_SHARES)) stale.push(Number(tx.blockNumber));
      if (r.items.length < 100) break;
    }
    let i = 0;
    for (const n of stale.sort((a, b) => a - b)) {
      while (i < items.length && n > items[i].last) i++;
      if (i === items.length) break;
      if (n < items[i].first) continue;
      items[i].staleShares = (items[i].staleShares ?? 0) + 1;
      items[i].failed = Math.max(0, (items[i].failed ?? 0) - 1);
    }
  }

  /** Charts and the table are two views of the same data. Both live in the address, so they survive a page reload and a change of period. */
  async function pageCharts(q) {
    const seq = renderSeq;
    const range = CHART_RANGES.find(([id]) => id === q.get('range'))?.[0] ?? '24h';   // only a known id, never the raw address text
    const table = q.get('view') === 'table';
    // Small numbers, for example fees in tenths of a coin: axis labels are rounded to significant digits, not to zero.
    const small = (v) => (v === 0 ? '0' : v.toLocaleString(locale(), { maximumSignificantDigits: 2 }));
    const metrics = [
      ['time', t('charts.time'), (p) => p.blockTime, (v) => `${v.toLocaleString(locale(), { maximumFractionDigits: 1 })} s`, null, 'avg'],
      ['rate', t('charts.rate'), (p) => p.hashrate, (v) => rate(BigInt(Math.round(v))), null, 'avg'],
      ['diff', t('charts.diff'), (p) => p.difficulty, (v) => compact(BigInt(Math.round(v))), null, 'avg'],
      ['txs', t('charts.txs'), (p) => p.txs, (v) => num(v)],
      ['gas', t('charts.gas'), (p) => p.gas, (v) => shortNum(v)],
      ['slow', t('charts.slowest'), (p) => p.slowest, (v) => `${num(v)} s`, null, 'max'],
      ['blocks', t('charts.blockCount'), (p) => p.blocks, (v) => num(Math.round(v))],
      ['util', t('charts.util'), (p) => (p.blocks && stats?.gasLimit ? (p.gas / p.blocks / stats.gasLimit) * 100 : null), (v) => `${v.toLocaleString(locale(), { maximumFractionDigits: 2 })} %`, small, 'avg', t('charts.utilDesc')],
      ['active', t('charts.active'), (p) => p.activeAddresses ?? 0, (v) => num(Math.round(v)), null, 'sum', t('charts.activeDesc')],
      ['fees', t('charts.fees'), (p) => Number(BigInt(p.fees ?? 0)) / 1e18, (v) => `${v.toLocaleString(locale(), { maximumFractionDigits: 6 })} ${coin()}`, small, 'sum', fill('charts.feesDesc', { coin: coin() })],
      ['avgfee', t('charts.avgFee'), (p) => (p.txs ? Number(BigInt(p.fees ?? 0)) / 1e18 / p.txs : null), (v) => `${v.toLocaleString(locale(), { maximumFractionDigits: 8 })} ${coin()}`, small, 'avg', fill('charts.avgFeeDesc', { coin: coin() })],
      ['transfers', t('charts.transfers'), (p) => p.transfers ?? 0, (v) => num(Math.round(v))],
      ['contracts', t('charts.contracts'), (p) => p.contracts ?? 0, (v) => num(Math.round(v))],
      ['failed', t('charts.failed'), (p) => p.failed ?? 0, (v) => num(Math.round(v)), null, 'sum', t('charts.failedDesc')],
      ['reorg', t('charts.reorgShares'), (p) => p.staleShares ?? 0, (v) => num(Math.round(v)), null, 'sum', t('charts.reorgDesc')],
    ];
    const seconds = CHART_RANGES.find(([id]) => id === range)[1];
    const now = Math.floor(Date.now() / 1000);
    const s = await rpc('aether_chartSeries', [{ from: seconds ? now - seconds : undefined, to: now, points: CHART_POINTS }]);
    await splitStaleShares(s.items, seconds ? now - seconds : undefined);
    const names = { '1h': t('f.r1h'), '24h': t('f.r24h'), '7d': t('f.r7d'), '30d': t('f.r30d'), all: t('f.all') };
    const link = (id, inTable) => `/charts?range=${id}${inTable ? '&view=table' : ''}`;
    const sum = (read) => s.items.reduce((total, p) => total + read(p), 0);
    const blocks = sum((p) => p.blocks);
    const seg = (href, text, on) => `<a href="${esc(href)}" class="${on ? 'active' : ''}">${esc(text)}</a>`;
    const toolbar = `<div class="chart-toolbar"><div class="seg" role="group" aria-label="${t('f.range')}">${CHART_RANGES.map(([id]) => seg(link(id, table), names[id], id === range)).join('')}</div>
      <div class="seg" role="group">${seg(link(range, false), t('nav.charts'), !table)}${seg(link(range, true), t('charts.viewTable'), table)}</div></div>`;
    // The period in words, the length of one point and the moment of a point: the line under each figure says what it covers.
    const first = s.items[0];
    const span = range === 'all' ? (first ? fill('charts.since', { date: new Date(first.time * 1000).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }) }) : '')
      : t(`charts.span${range}`);
    const b = Number(s.bucket) || 60;
    const step = b < 90 ? `${Math.round(b)} s` : b < 5400 ? `${Math.round(b / 60)} min` : b < 172800 ? `${(b / 3600).toLocaleString(locale(), { maximumFractionDigits: 1 })} h` : `${Math.round(b / 86400)} d`;
    const at = (sec) => new Date(sec * 1000).toLocaleString(locale(), range === '1h' ? { hour: '2-digit', minute: '2-digit' } : { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const peak = s.items.reduce((top, p) => (!top || p.hashrate > top.hashrate ? p : top), null);
    const totals = `<div class="metric-grid">
      ${metricWith('height', t('t.blocks'), num(blocks), esc(span))}${metricWith('txs', t('charts.txs'), num(sum((p) => p.txs)), esc([fill('charts.failedN', { n: num(sum((p) => p.failed ?? 0)) }), sum((p) => p.staleShares ?? 0) && fill('charts.reorgN', { n: num(sum((p) => p.staleShares)) })].filter(Boolean).join(', ')))}
      ${metricWith('clock', t('nh.time'), blocks ? metrics[0][3](sum((p) => p.blockTime * p.blocks) / blocks) : '—', esc(fill('home.target', { n: num(stats?.blockTimeTarget ?? 15) })))}
      ${metricWith('rate', t('charts.peak'), peak ? metrics[1][3](peak.hashrate) : '—', peak ? esc(at(peak.time)) : '')}</div>`;
    const subOf = ([,,,,, kind = 'sum', desc]) => {
      const per = fill(kind === 'avg' ? 'charts.avgPer' : kind === 'max' ? 'charts.maxPer' : 'charts.sumPer', { step });
      return desc ? `${desc}, ${per}` : per;
    };
    const body = !s.items.length ? `<div class="card"><div class="chart-empty">${t('charts.empty')}</div></div>`
      : table ? `<div class="card chart-table" id="chart-table"><div class="table-wrap"><table><thead><tr><th>${t('f.time')}</th><th>${t('t.blocks')}</th>${metrics.map(([, title]) => `<th class="num">${title}</th>`).join('')}</tr></thead><tbody>
        ${[...s.items].reverse().map((p) => `<tr><td>${esc(new Date(p.time * 1000).toLocaleString(locale()))}</td><td>${num(p.blocks)}</td>${metrics.map(([,, read, format]) => `<td class="num">${read(p) === null ? '—' : esc(format(read(p)))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`
        : `<div class="chart-grid">${metrics.map((m) => `<div class="card chart-card"><div class="card-header"><div class="chart-title"><h2>${m[1]}</h2><small>${esc(subOf(m))}</small></div><div class="chart-now"><span class="chart-value" id="now-${m[0]}"></span><small id="high-${m[0]}"></small></div></div><div class="card-body"><div class="plot" id="plot-${m[0]}"></div></div></div>`).join('')}</div>`;
    if (seq !== renderSeq) return;
    app.innerHTML = `${head(t('nav.charts'), t('charts.sub'))}${totals}${toolbar}${body}`;
    if (table || !s.items.length) return;
    const draw = () => {
      for (const [id,, read, format, tick] of metrics) {
        const box = $(`plot-${id}`);
        if (!box) return;
        lineChart(box, s.items, s.bucket, read, format, tick ? { tick } : {});
        const last = read(s.items.at(-1));
        // The chart is history, the number on top is for now: after mining stops it must not show the last known hashrate.
        $(`now-${id}`).textContent = id === 'rate' ? rate(stats?.hashrate ?? 0) : last === null ? '' : format(last);
        const top = s.items.reduce((best, p) => (read(p) !== null && (!best || read(p) > read(best)) ? p : best), null);
        const high = top ? read(top) : 0;
        // Under the number: the moment it belongs to (hashrate is the live figure) and the highest point of the period.
        const highText = high > 0 ? fill('charts.highAt', { v: format(high), at: at(top.time) }) : fill('charts.noneIn', { span });
        $(`high-${id}`).textContent = id === 'rate' || last === null ? highText : `${at(s.items.at(-1).time)} · ${highText}`;
      }
    };
    draw();
    const resize = new ResizeObserver(() => { if (route().name === 'charts' && $('plot-time')) draw(); else resize.disconnect(); });
    resize.observe($('app'));
  }

  /** A link to the same page with a different value of one parameter; pagination returns to the start. */
  const withParam = (base, q, key, value, fallback) => {
    const p = new URLSearchParams(q);
    p.delete('page');
    if (value === fallback) p.delete(key); else p.set(key, value);
    const text = p.toString();
    return `${base}${text ? `?${text}` : ''}`;
  };
  const sharePct = (v) => `${(v * 100).toLocaleString(locale(), { maximumFractionDigits: v < 0.01 ? 3 : v < 0.1 ? 2 : 1 })} %`;

  /** Ranking of all miners over the whole history. The node maintains it continuously, so the page is equally fast with ten or a million miners. */
  /**
   * Mining now. A pool: a block in the last hour. An address that sent shares to a pool in the last hour mines in that pool,
   * even when it finds no blocks itself. A solo miner: a block within four of its own usual gaps between blocks (at least an
   * hour, at most a day), because a small miner can mine for hours between blocks.
   */
  const MINER_HOUR = 240;   // blocks in an hour at 15 s
  const minerState = (m, ctx) => {
    const a = m.address.toLowerCase();
    const inPool = ctx.inPool.get(a);
    let on;
    let hint;
    if (ctx.pools.has(a)) { on = Date.now() / 1000 - m.lastTime < 3600; hint = on ? 'pools.activeNow' : 'pools.idleNow'; }
    else if (inPool) { on = true; hint = null; }
    else {
      const gap = m.blocks > 1 ? (m.last - m.first) / (m.blocks - 1) : Infinity;
      on = ctx.height - m.last <= Math.max(MINER_HOUR, Math.min(MINER_HOUR * 24, 4 * gap));
      hint = on ? 'miners.soloOn' : 'miners.soloOff';
    }
    const title = inPool && !ctx.pools.has(a) ? fill('miners.poolOn', { pool: ctx.pools.get(inPool) ?? short(inPool, 10) }) : t(hint);
    const label = inPool && !ctx.pools.has(a) ? t('miners.inPool') : t(on ? 'miners.mining' : 'miners.idle');
    return `<span class="badge miner-state ${on ? 'ok live' : 'idle'}" title="${esc(title)}">${esc(label)}</span>`;
  };
  /** Addresses that sent shares to any pool in the last hour, with the pool. */
  async function poolActivity(pools, height) {
    const inPool = new Map();
    await Promise.all([...pools.keys()].slice(0, 20).map((pool) => rpc('aether_poolMiners', [pool, Math.max(0, height - MINER_HOUR), { limit: 200 }])
      .then((r) => { for (const x of r.items ?? []) if (!inPool.has(x.miner.toLowerCase())) inPool.set(x.miner.toLowerCase(), pool); }).catch(() => {})));
    return inPool;
  }
  async function pageMiners(q = new URLSearchParams()) {
    app.innerHTML = skeleton();
    const order = q.get('order') === 'last' ? 'last' : 'blocks';
    const page = Math.min(pageOf(q), Math.ceil(TOP / PAGE));
    const find = q.get('address')?.trim() ?? '';
    const bad = !!find && !ethers.isAddress(find);
    const [res, top, pools, live] = await Promise.all([
      rpc('aether_minerList', [{ limit: PAGE, offset: (page - 1) * PAGE, order, address: find && !bad ? find : undefined }]),
      order === 'blocks' && page === 1 ? null : rpc('aether_minerList', [{ limit: 1 }]),
      poolNames(),
      // An older node does not know who is mining now; the page then shows only the all-time ranking.
      page === 1 && !find ? rpc('aether_minerHashrates', [{ seconds: 3600 }]).catch(() => null) : null,
      deployment().catch(() => null),   // names the Stratum pools
    ]);
    // A page number past the end (an old link) goes to the last page instead of an empty table.
    if (!res.items.length && page > 1 && res.total) { navigate(withParam('/miners', q, 'page', String(Math.ceil(Math.min(res.total, TOP) / PAGE)), '1'), { replace: true }); return; }
    const height = stats?.height ?? Number(await rpc('eth_blockNumber'));
    const stateCtx = { pools, height, inPool: await poolActivity(pools, height) };
    const leader = (top ?? res).items[0];
    const share = (m) => (res.blocks ? m.blocks / res.blocks : 0);
    const name = (a) => pools.get(a.toLowerCase()) ?? labelOf(a);
    const first = (page - 1) * PAGE;
    const seg = (id, label) => `<a href="${esc(withParam('/miners', q, 'order', id, 'blocks'))}" class="${order === id ? 'active' : ''}">${label}</a>`;
    let found = '';
    if (bad) found = `<p class="filter-error miner-found">${t('f.badAddress')}</p>`;
    else if (find && res.match) found = `<div class="miner-found">${whoLink(res.match.address, pools, '?tab=mined')}<span>${esc(fill('miners.rank', { rank: num(res.match.rank), total: num(res.total), blocks: num(res.match.blocks), share: sharePct(share(res.match)) }))}</span></div>`;
    else if (find) found = `<div class="miner-found"><span>${t('miners.notFound')}</span></div>`;
    const most = Math.max(...res.items.map((m) => share(m)), 0) || 1;
    const who = (a) => {
      const n = name(a);
      return `<span class="who">${avatar(a)}${n ? `<a href="/address/${esc(a)}?tab=mined">${esc(n)}</a> <small>${esc(short(a, 6))}</small>` : `<a class="hash" href="/address/${esc(a)}?tab=mined">${esc(short(a, 8))}</a>`}</span>`;
    };
    const where = (m) => {
      if (m.pool) return `<a href="/pool/${esc(m.pool)}">${esc(pools.get(m.pool.toLowerCase()) ?? short(m.pool, 8))}</a>`;
      const sp = stratumPools.get(m.address.toLowerCase());
      return sp ? esc(sp.name) : esc(t('miners.solo'));
    };
    const proof = (m) => (m.pool ? esc(fill('miners.sharesN', { n: num(m.shares) })) : m.proofs ? esc(fill('miners.proofsN', { n: num(m.proofs) })) : `${esc(fill('miners.blocksN', { n: num(m.blocks) }))} <small class="muted">${esc(t('miners.fromBlocks'))}</small>`);
    const nowCard = live ? `<div class="card" id="miners-now"><div class="card-header"><h2>${t('miners.now')}<span class="card-sub">${esc(fill('miners.nowCount', { n: num(live.total) }))}</span></h2></div>
        <p class="muted card-note">${esc(t('miners.nowSub'))}</p>
        ${live.items.length ? `<div class="table-wrap"><table><thead><tr><th>${t('t.address')}</th><th>${t('miners.where')}</th><th class="num">${t('pool.hashrate')}</th><th class="c-sm">${t('miners.proof')}</th><th class="c-md">${t('t.last')}</th></tr></thead><tbody>
          ${live.items.map((m) => `<tr class="rowlink" data-href="/address/${esc(m.address)}"><td>${who(m.address)}</td><td>${where(m)}</td><td class="num"><b>${rate(m.hashrate)}</b></td><td class="c-sm">${proof(m)}</td><td class="c-md">${blockLink(m.last)}</td></tr>`).join('')}
        </tbody></table></div>${live.total > live.items.length ? `<p class="muted card-note">${esc(fill('x.top', { n: num(live.items.length) }))}</p>` : ''}` : emptyState('users', t('miners.noneNow'))}</div>` : '';
    app.innerHTML = `${head(t('nav.miners'), t('miners.sub'), `<a class="primary-btn" href="/mining">${IC.chip}${t('nav.mining')}</a>`)}
      <div class="metric-grid">
        ${metricWith('wallet', t('miners.total'), num(res.total), esc(t('miners.totalNote')))}
        ${metricWith('rate', t('miners.active'), num(res.active), esc(t('miners.activeNote')))}
        ${metricWith('height', t('miners.blocks'), num(res.blocks), esc(t('miners.blocksNote')))}
        ${metricWith('users', t('pools.top'), leader ? sharePct(share(leader)) : '—', leader ? `<a href="/address/${esc(leader.address)}?tab=mined">${esc(name(leader.address) ?? short(leader.address, 8))}</a>${esc(t('miners.allTime'))}` : '')}
      </div>
      ${nowCard}
      <div class="card list-card">
        <div class="list-tools"><div class="tbar-l"><div class="seg">${seg('blocks', t('miners.byBlocks'))}${seg('last', t('miners.byLast'))}</div></div>
          <div class="tbar-r"><form id="miner-find" role="search">${findBox('miner-q', t('miners.findAny'), find)}</form></div></div>
        ${found}
        <div id="miner-table">${res.items.length ? `<div class="table-wrap"><table><thead><tr><th class="rank">#</th><th>${t('t.address')}</th><th class="c-sm">${t('miners.status')}</th><th class="num">${t('t.blocks')}</th><th>${t('t.share')}</th><th class="c-md">${t('t.last')}</th><th class="num c-lg">${t('miners.first')}</th></tr></thead><tbody>
          ${res.items.map((m, i) => `<tr class="rowlink" data-href="/address/${esc(m.address)}?tab=mined" data-find="${esc(`${m.address} ${name(m.address) ?? ''}`.toLowerCase())}"><td class="rank">${rankN(first + i + 1)}</td><td>${who(m.address)}</td><td class="c-sm">${minerState(m, stateCtx)}</td><td class="num"><b>${num(m.blocks)}</b></td>
            <td><span class="cellbar"><span>${sharePct(share(m))}</span><span class="mini wide" aria-hidden="true"><i style="width:${Math.max(1.5, (share(m) / most) * 100).toFixed(1)}%"></i></span></span></td>
            <td class="c-md">${blockLink(m.last)} <small class="muted">${ago(m.lastTime)}</small></td><td class="num c-lg">${blockLink(m.first)}</td></tr>`).join('')}
        </tbody></table></div>` : emptyState('users', t('f.none'))}</div>
        ${pagerLinks('/miners', q, res.total, true)}</div>`;
    // Typing narrows the rows on this page; Enter with a whole address asks the node for its place in the whole ranking.
    $('miner-q').addEventListener('input', (e) => {
      const f = e.target.value.trim().toLowerCase();
      app.querySelectorAll('#miner-table tbody tr').forEach((tr) => { tr.hidden = !!f && !tr.dataset.find.includes(f); });
    });
    $('miner-find').onsubmit = (e) => {
      e.preventDefault();
      navigate(withParam('/miners', q, 'address', $('miner-q').value.trim(), ''));
    };
  }

  /**
   * Where the guide can send a miner: this node when the RPC node runs on this computer (or serves this page and has Stratum),
   * the contract pools whose server mined in the last day, and the Stratum pools of deployments.json. Shares are of the work
   * in the last 24 hours. Each contract pool's server is asked which pool it mines for, as on the pool page: Quinvium Miner
   * and quintium-miner, which take work over the server's RPC, are offered only when it confirms, and a server that names
   * another pool is left out.
   */
  async function miningChoices() {
    const now = Math.floor(Date.now() / 1000);
    const fallback = STRATUM_PORTS[stats?.network] ?? 3333;
    const [own, pools, shares] = await Promise.all([
      rpc('aether_poolInfo', [{ limit: 1 }]).catch(() => null),
      rpc('aether_pools', [{ limit: 10, seconds: 86400 }]).catch(() => ({ items: [] })),
      rpc('aether_minerShares', [{ from: now - 86400, to: now }]).catch(() => ({ items: [], work: 0 })),
      deployment().catch(() => null),   // names the Stratum pools
    ]);
    const total = shares.work || 1;
    const live = (pools.items ?? []).filter((p) => poolLive(p) && poolHost(p.url));
    const checks = await Promise.all(live.map((p) => poolServerCheck(p.url, p.address)));
    const list = live.map((p, i) => ({
      id: p.address, kind: 'pool', name: p.name, fee: percent(p.feeBps), miners: p.miners, window: windowMinutes(p.roundBlocks, p.windowRounds),
      share: (p.work ?? 0) / total, url: safePoolUrl(p.url), host: poolHost(p.url), port: checks[i].port ?? fallback, serves: checks[i].serves,
    })).filter((c) => c.serves !== false);
    for (const [a, sp] of stratumPools) {
      list.push({ id: a, kind: 'stratum', name: sp.name, fee: sp.fee ?? '—', payout: sp.payout, account: sp.account, website: sp.website, share: (shares.items.find((x) => x.address.toLowerCase() === a)?.work ?? 0) / total });
    }
    list.sort((a, b) => b.share - a.share);
    const nodeHost = (() => { try { return new URL(rpcBase).hostname; } catch { return ''; } })();
    const onComputer = /^(127\.0\.0\.1|localhost|\[::1\])$/.test(nodeHost);
    if (onComputer || (rpcBase === location.origin && Number.isInteger(own?.stratumPort))) {
      list.unshift({ id: 'node', kind: 'node', name: t('mine.thisNode'), host: nodeHost || location.hostname, port: Number.isInteger(own?.stratumPort) ? own.stratumPort : fallback });
    }
    return list;
  }

  const MINER_TOOLS = [['qm', 'Quinvium Miner'], ['cli', 'quintium-miner'], ['lol', 'lolMiner'], ['trex', 'T-Rex'], ['trm', 'TeamRedMiner']];

  /**
   * Start mining: four steps. The commands carry the address typed in step 1, or placeholder text until it is a whole
   * address: the page never fills in the connected wallet, so the guide is the same for everyone and reveals nothing personal.
   */
  async function pageMining() {
    await refreshStats();
    const choices = await miningChoices();
    let pick = choices.find((c) => c.kind === 'node') ?? choices[0] ?? null;
    let tool = 'qm';
    const ph = t('mine.yourAddr');
    const typed = () => String($('mine-addr')?.value ?? '').trim();
    const who = () => (/^0x[0-9a-fA-F]{40}$/.test(typed()) && ethers.isAddress(typed()) ? typed() : ph);
    const toolsFor = (c) => MINER_TOOLS.filter(([id]) => c.kind === 'node' || c.serves === true || (id !== 'qm' && id !== 'cli'));
    const command = (c, id, w) => {
      const stratum = `stratum+tcp://${c.host}:${c.port}`;
      if (id === 'qm') return c.kind === 'node' ? `quinvium mine --address ${w} --rpc ${rpcBase}` : `quinvium mine --address ${w} --pool ${c.id}`;
      if (id === 'cli') return c.kind === 'node' ? `quintium-miner --address ${w} --node ${rpcBase}` : `quintium-miner --address ${w} --pool ${c.id} --node ${c.url} --worker rig1`;
      if (id === 'lol') return `lolMiner --algo ETHASH --pool ${stratum} --user ${w}.rig1`;
      if (id === 'trex') return `t-rex -a ethash -o ${stratum} -u ${w} -w rig1 -p x`;
      return `teamredminer -a ethash -o ${stratum} -u ${w}.rig1 -p x`;
    };
    const siteOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
    const card = (c) => `<label class="pick"><input type="radio" name="mine-pool" value="${esc(c.id)}"${c === pick ? ' checked' : ''}><span class="pick-b">
      <span class="pick-h"><b>${esc(c.name)}</b><span class="pick-fee">${esc(c.kind === 'node' ? percent(0) : c.fee)}</span></span>
      <small>${esc(c.kind === 'pool' ? fill('mine.kindPool', { n: num(c.miners) }) : c.kind === 'stratum' ? [t('mine.kindStratum'), c.payout].filter(Boolean).join(' · ') : fill('mine.kindNode', { port: c.port }))}</small>
      ${c.kind === 'node' ? `<small>${esc(t('mine.soloNote'))}</small>` : `<span class="pick-bar" aria-hidden="true"><i style="width:${Math.min(100, c.share * 100).toFixed(1)}%"></i></span><small>${esc(fill('mine.share24', { p: sharePct(c.share) }))}</small>`}</span></label>`;
    const run = () => {
      if (!pick) return '';
      if (pick.kind === 'stratum') {
        return `<div class="callout">${IC.ext}<div><b>${esc(fill('mine.stratumOwn', { name: pick.name }))}</b><p>${esc(t(pick.account ? 'mine.stratumAccount' : 'mine.stratumOwnNote'))}</p>
          ${pick.website ? `<a class="ghost-btn small" href="${esc(pick.website)}" target="_blank" rel="noopener noreferrer nofollow">${IC.ext}${esc(fill('mine.setupOn', { site: siteOf(pick.website) }))}</a>` : ''}</div></div>`;
      }
      const tools = toolsFor(pick);
      if (!tools.some(([id]) => id === tool)) tool = tools[0][0];
      const c = command(pick, tool, who());
      return `<div class="seg mine-tools" role="tablist" aria-label="${esc(t('pool.software'))}">${tools.map(([id, name]) => `<button type="button" role="tab" data-tool="${id}" class="${id === tool ? 'active' : ''}" aria-selected="${id === tool}">${esc(name)}</button>`).join('')}</div>
        <div class="doc-code"><pre>${esc(c)}</pre>${copyBtn(c)}</div>
        <small class="muted">${esc(t(pick.kind === 'pool' && pick.serves !== true ? 'mine.stratumOnly' : 'mine.toolsNote'))}</small>`;
    };
    const watch = () => {
      if (!pick) return '';
      const [text, href, label] = pick.kind === 'pool' ? ['mine.s4Pool', `/pool/${pick.id}`, 'mine.openPool']
        : pick.kind === 'stratum' ? ['mine.s4Stratum', `/address/${pick.id}`, 'mine.openPool'] : ['mine.s4Node', '/miners', 'nav.miners'];
      return `<p class="muted">${esc(t(text))}</p><a class="ghost-btn small" href="${esc(href)}">${IC.users}${esc(t(label))}</a>`;
    };
    const pay = () => (!pick ? '—' : pick.kind === 'pool' ? fill('mine.payPool', { n: num(pick.window) }) : t(pick.kind === 'stratum' ? 'mine.payStratum' : 'mine.paySolo'));
    app.innerHTML = `${head(t('nav.mining'), esc(`${t('mine.sub').replace(/\bQU\b/g, coin())} ${t('mine.noAccount')}`), `<a class="ghost-btn" href="/pools">${esc(t('mine.allPools'))}</a>`)}
      <div class="mine-grid">
        <ol class="mine-steps">
          <li class="card"><span class="step-n">1</span><div class="ms-b"><h2>${esc(t('mine.s1'))}</h2><p class="muted">${esc(t('mine.s1Note'))}</p>
            <input id="mine-addr" class="mono" placeholder="0x…" autocomplete="off" spellcheck="false" aria-label="${esc(t('mine.s1'))}" aria-describedby="mine-addr-note">
            <small class="muted" id="mine-addr-note">${fill('mine.noWallet', { app: `<a href="https://quinvium.com/download/">${esc(t('mine.app'))}</a>` })}</small></div></li>
          <li class="card"><span class="step-n">2</span><div class="ms-b"><h2>${esc(t('mine.s2'))}</h2><p class="muted">${esc(t('mine.s2Note'))}</p>
            ${choices.length ? `<div class="picks" id="mine-pools" role="radiogroup" aria-label="${esc(t('mine.s2'))}">${choices.map(card).join('')}</div>` : emptyState('users', t('mine.noPools'))}</div></li>
          ${pick ? `<li class="card"><span class="step-n">3</span><div class="ms-b"><h2>${esc(t('mine.s3'))}</h2><div class="ms-run" id="mine-run">${run()}</div></div></li>
          <li class="card"><span class="step-n">4</span><div class="ms-b"><h2>${esc(t('mine.s4'))}</h2><div class="ms-run" id="mine-watch">${watch()}</div></div></li>` : ''}
        </ol>
        <aside class="card mine-aside"><div class="card-header"><h2>${esc(t('mine.know'))}</h2></div>
          ${kv([
            [t('pool.algo'), 'Ethash'],
            [t('mine.blockTime'), esc(fill('mine.target', { s: num(stats?.blockTimeTarget ?? 15) }))],
            [t('b.reward'), esc(fill('mine.plusFees', { reward: `${aet(stats?.reward ?? 0, 0)} ${coin()}` }))],
            [t('pool.payout'), `<span id="mine-pay">${esc(pay())}</span>`],
            [t('mine.netRate'), rate(stats?.hashrate ?? 0)],
          ])}
          <p class="card-note muted">${esc(t('mine.asicNote'))}</p></aside>
      </div>`;
    const redraw = () => {
      if (!pick) return;
      $('mine-run').innerHTML = run();
      $('mine-watch').innerHTML = watch();
      $('mine-pay').textContent = pay();
    };
    $('mine-addr').addEventListener('input', () => {
      const bad = typed() !== '' && who() === ph;
      $('mine-addr').toggleAttribute('aria-invalid', bad);
      $('mine-addr-note').innerHTML = bad ? esc(fill('mine.badAddr', { ph })) : fill('mine.noWallet', { app: `<a href="https://quinvium.com/download/">${esc(t('mine.app'))}</a>` });
      $('mine-addr-note').classList.toggle('bad-text', bad);
      redraw();
    });
    $('mine-pools')?.addEventListener('change', (e) => { pick = choices.find((c) => c.id === e.target.value) ?? pick; redraw(); });
    $('mine-run')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tool]');
      if (!b) return;
      tool = b.dataset.tool;
      redraw();
      $('mine-run').querySelector(`[data-tool="${tool}"]`)?.focus();
    });
  }

  // ------------------------------------------------------------- aplikace pro obory
  const toHash = (v) => (/^0x[0-9a-fA-F]{64}$/.test(v) ? v : ethers.id(v));
  const contract = (name, runner) => new ethers.Contract(contracts[name].address, contracts[name].abi, runner ?? provider());
  const at = (name, address, runner) => new ethers.Contract(address, contracts[name].abi, runner ?? provider());
  const days = (d) => Math.floor(Date.now() / 1000 + Number(String(d).replace(',', '.')) * 86400);
  const decimal = (v) => String(v).replace(/\s/g, '').replace(',', '.');
  const need = (v, ...names) => { for (const n of names) if (!v[n]) throw Object.assign(new Error(`${t('tool.missing')}: ${n}`), { missing: n }); };
  const L = (cs, en) => ({ cs, en });

  // Custom contract errors. Without translation the user would see only a code.
  const ERRORS = {
    InvalidSettings: L('Neplatné nastavení. Poplatek smí být nejvýše 5 %, kolo 16 až 5760 bloků a okno 1 až 256 kol.', 'Invalid settings. The fee can be at most 5%, a round 16 to 5760 blocks and the window 1 to 256 rounds.'),
    NothingToPay: L('Není co vybrat.', 'Nothing to withdraw.'),
    BelowMinimum: L('Částka je pod minimem této trasy.', 'The amount is below the minimum of this route.'),
    RouteClosed: L('Tato trasa je zavřená.', 'This route is closed.'),
    IsPaused: L('Most je dočasně zastavený.', 'The bridge is temporarily stopped.'),
    NotOperator: L('To smí jen provozovatel poolu.', 'Only the pool operator can do this.'),
    AlreadyNotarized: L('Tento otisk už máte zapsaný.', 'You have already recorded this fingerprint.'),
    AlreadyRevoked: L('Záznam už je odvolaný.', 'Already revoked.'),
    NotFound: L('Záznam nenalezen.', 'Record not found.'),
    NotIssuer: L('Nejdřív se zaregistrujte jako vydavatel.', 'Register as an issuer first.'),
    AlreadyIssued: L('Doklad s tímto číslem už jste vydali.', 'You have already issued this credential.'),
    InvalidExpiry: L('Platnost musí končit v budoucnu.', 'The expiry must be in the future.'),
    InvalidDeal: L('Neplatné údaje obchodu. Prodávající, kupující a rozhodce musí být různé adresy.', 'Invalid deal. Buyer, seller and arbiter must differ.'),
    NotAllowed: L('Tuto akci může provést jen jiná strana obchodu.', 'Only another party of the deal can do this.'),
    WrongState: L('V tomto stavu obchodu akce není možná.', 'Not possible in this deal state.'),
    TooEarly: L('Na tuto akci je ještě brzy.', 'Too early for this action.'),
    NothingToWithdraw: L('Nemáte co vybrat.', 'Nothing to withdraw.'),
    InvalidName: L('Neplatné jméno. Povolena jsou malá písmena, číslice a pomlčka, 3 až 32 znaků.', 'Invalid name: 3 to 32 lowercase letters, digits or hyphens.'),
    Unavailable: L('Jméno je obsazené.', 'Name is taken.'),
    NotOwner: L('Nejste vlastník.', 'You are not the owner.'),
    Expired: L('Platnost vypršela.', 'Expired.'),
    CommitmentActive: L('Závazek pro toto jméno už čeká. Zkuste to za pár minut znovu.', 'A commitment for this name is already waiting. Try again in a few minutes.'),
    CommitmentMissing: L('Závazek chybí nebo je moc starý. Začněte registraci znovu.', 'The commitment is missing or too old. Start the registration again.'),
    CommitmentTooNew: L('Ochranná lhůta ještě neuplynula. Počkejte minutu a podepište znovu.', 'The protection period has not passed yet. Wait a minute and sign again.'),
    InvalidYears: L('Neplatný počet let.', 'Invalid number of years.'),
    WrongPayment: L('Zaplacená částka neodpovídá ceně jména.', 'The payment does not match the name price.'),
    ZeroAddress: L('Adresa nesmí být nulová.', 'The address must not be zero.'),
    SlippageExceeded: L('Kurz se mezi odhadem a vytěžením změnil víc, než dovolovala nastavená tolerance, proto směna neproběhla.', 'The rate moved more than the slippage tolerance allows between the estimate and the block, so the swap did not happen.'),
    InsufficientLiquidity: L('V poolu není dost likvidity.', 'The pool does not have enough liquidity.'),
    InsufficientAmount: L('Částka je příliš malá.', 'The amount is too small.'),
    NoPair: L('Pro tuto dvojici neexistuje pool.', 'There is no pool for this pair.'),
    InvalidPath: L('Neplatná cesta směny.', 'Invalid swap route.'),
    NativeFailed: L('Převod hlavní mince se nepodařil.', 'The coin transfer failed.'),
    ERC20InsufficientBalance: L('Na účtu nebylo dost tokenu.', 'The account did not have enough of the token.'),
    ERC20InsufficientAllowance: L('Token nebyl pro kontrakt schválený v potřebné výši.', 'The token was not approved for the contract in the needed amount.'),
    ERC20InvalidReceiver: L('Neplatný příjemce.', 'Invalid recipient.'),
    ERC721NonexistentToken: L('Položka s tímto číslem neexistuje.', 'There is no item with this number.'),
    OwnableUnauthorizedAccount: L('To smí jen tvůrce.', 'Only the creator can do this.'),
    NotCustodian: L('Zboží teď nedržíte.', 'You do not hold this item.'),
    NotPending: L('Předání není určené vám.', 'This transfer is not for you.'),
    Closed: L('Položka je uzavřená.', 'Item is closed.'),
    UnknownItem: L('Položka neexistuje.', 'Unknown item.'),
    InvalidPoll: L('Neplatné hlasování. Potřebuje alespoň dvě možnosti a konec v budoucnu.', 'Invalid poll: at least two options and a future end.'),
    PollEnded: L('Hlasování skončilo.', 'Poll has ended.'),
    PollNotEnded: L('Hlasování ještě neskončilo.', 'The poll has not ended yet.'),
    AlreadyVoted: L('Už jste hlasovali.', 'You have already voted.'),
    NotEligible: L('Nejste na seznamu oprávněných.', 'You are not on the voter list.'),
    InvalidOption: L('Tato možnost neexistuje.', 'No such option.'),
    NotEnoughConfirmations: L('Chybí schválení dalších majitelů.', 'More owner approvals are needed.'),
    AlreadyConfirmed: L('Už jste schválili.', 'You have already approved.'),
    NotConfirmed: L('Tento návrh jste neschválili.', 'You have not approved this proposal.'),
    AlreadyExecuted: L('Návrh už je provedený.', 'Proposal already executed.'),
    UnknownProposal: L('Návrh neexistuje.', 'Unknown proposal.'),
    InvalidConfig: L('Neplatné nastavení majitelů.', 'Invalid owner settings.'),
    OnlyThroughProposal: L('Tuto změnu musí majitelé schválit návrhem.', 'The owners must approve this change through a proposal.'),
    CallFailed: L('Platba z peněženky se nepodařila. Má peněženka dost mincí?', 'The payment from the wallet failed. Does the wallet hold enough coins?'),
    MintingDisabled: L('Tento token další ražbu neumožňuje.', 'This token cannot be minted further.'),
    NameTaken: L('Tento název už používá jiný pool.', 'Another pool already uses this name.'),
    TooSoon: L('Název poolu jde změnit jen jednou za 30 dní.', 'The pool name can change only once every 30 days.'),
    InvalidWebsite: L('Web musí začínat https:// a nesmí obsahovat mezery, nejvýše 96 znaků.', 'The website must start with https:// and contain no spaces, at most 96 characters.'),
    WrongFee: L('Poplatek neodpovídá registru.', 'The fee does not match the registry.'),
  };

  const errorInterfaces = () => Object.values(contracts).map((c) => new ethers.Interface(c.abi));
  function errorText(e) {
    const data = e.data ?? e.info?.error?.data ?? e.error?.data;
    let name = e.revert?.name;
    if (!name && typeof data === 'string' && data.length >= 10) {
      for (const i of errorInterfaces()) {
        try { name = i.parseError(data)?.name; } catch { /* we try the next one */ }
        if (name) break;
      }
    }
    if (name) return ERRORS[name] ? pick(ERRORS[name]) : name;
    return e.shortMessage ?? e.message;
  }

  // ------------------------------------------------------------- transaction notices
  // Under a button that sends a transaction: sent and waiting, confirmed or failed, with a link to the transaction instead of a bare hash.
  const TXN_ICONS = {
    sent: '<span class="txn-spin"></span>',
    wait: '<span class="txn-spin"></span>',
    done: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    fail: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>',
  };
  /** tx is the sent transaction or its hash. A transaction on another chain (Bridge, P2P) gets no link: this Explorer does not have it. */
  function txNotice(state, { tx = null, block = null, title = '', note = '' } = {}) {
    const hash = typeof tx === 'string' ? tx : tx?.hash ?? null;
    const here = tx?.chainId == null || !stats || Number(tx.chainId) === Number(stats.chainId);
    const head = title || (state === 'sent' || state === 'wait' ? t('tool.sent') : state === 'done' ? t('txn.done') : hash ? t('txn.failed') : t('txn.notSent'));
    const text = note || (state === 'sent' ? t('txn.wait') : '');
    const meta = [
      block != null && here && `<span>${esc(fill('txn.block', { block: num(block) }))}</span>`,
      hash && here && `<a href="/tx/${esc(hash)}">${esc(t('txn.view'))} <span class="txn-hash">${esc(short(hash, 6))}</span> →</a>`,
    ].filter(Boolean).join('');
    return `<div class="txn ${state}" role="${state === 'fail' ? 'alert' : 'status'}"><span class="txn-icon" aria-hidden="true">${TXN_ICONS[state]}</span>
      <div class="txn-body"><strong>${esc(head)}</strong>${text ? `<span>${esc(text)}</span>` : ''}${meta ? `<span class="txn-meta">${meta}</span>` : ''}</div></div>`;
  }
  /** Shows the notice in a button's output box; extra is HTML below it, such as the address of a new contract. */
  function showTx(out, state, opts = {}, extra = '') {
    out.innerHTML = txNotice(state, opts) + extra;
    out.className = `tool-output txn-out ${{ done: 'good', fail: 'bad' }[state] ?? ''}`;
  }
  /** A failure: the error is the note, the transaction (when it was sent) stays linked. */
  const showTxError = (out, e, tx = null) => showTx(out, 'fail', { tx: tx ?? e?.receipt?.hash ?? null, note: errorText(e) });

  /**
   * The same notices as a notification in the top right corner instead of a box under the button (P2P page). One notification follows
   * one step: it waits for the wallet, then for the block, and ends confirmed or failed. While it waits it stays; once it ends it goes
   * away by itself after a few seconds (wish of 19 December 2026), a failure a little later so its reason can be read. Pointing at it
   * keeps it open, and the result of the step stays in My trades anyway.
   */
  const TOAST_DONE_MS = 5000;
  const TOAST_FAIL_MS = 9000;
  function txToast() {
    const box = $('toasts');
    const el = document.createElement('div');
    el.className = 'toast txn-toast';
    let timer = null;
    let wait = 0;
    const close = () => { clearTimeout(timer); el.remove(); };
    // The thin bar at the bottom shows the time left; it starts again whenever the timer does.
    const later = () => {
      clearTimeout(timer);
      el.classList.remove('timed-run');
      if (!wait) return;
      void el.offsetWidth;
      el.classList.add('timed-run');
      timer = setTimeout(close, wait);
    };
    const set = (state, opts = {}) => {
      clearTimeout(timer);
      el.innerHTML = `${txNotice(state, opts)}<button type="button" class="txn-close" aria-label="${esc(t('x.close'))}">×</button>`;
      el.querySelector('.txn-close').onclick = close;
      if (!el.isConnected) { box.appendChild(el); while (box.children.length > 4) box.firstChild.remove(); }
      wait = state === 'done' ? TOAST_DONE_MS : state === 'fail' ? TOAST_FAIL_MS : 0;
      el.style.setProperty('--toast-life', `${wait}ms`);
      el.classList.toggle('timed', !!wait);
      if (!el.matches(':hover')) later();
    };
    el.addEventListener('mouseenter', () => { clearTimeout(timer); el.classList.remove('timed-run'); });
    el.addEventListener('mouseleave', later);
    el.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
    return { set, close, error: (e, tx = null) => set('fail', { tx: tx ?? e?.receipt?.hash ?? null, note: errorText(e) }) };
  }

  /**
   * Name registration has two steps so it cannot be front-run: a commitment, and a minute later the registration itself.
   * The random salt of the commitment is kept in this browser until the registration is confirmed (it is not sensitive: the commitment
   * also binds the sender, so nobody else can use it), so a closed page or a rejected second
   * signature can be finished later (the commitment is valid for a day). A name that points to the account and is its first one is
   * also set as primary, so it is shown instead of the address.
   */
  const pendingNameKey = (me) => `quinvium.pendingName.${stats?.chainId}.${String(me).toLowerCase()}`;
  function pendingName(me) {
    try { const p = JSON.parse(store.get(pendingNameKey(me)) ?? 'null'); return p?.name && p?.salt && p?.target ? p : null; } catch { return null; }
  }
  async function registerName(v, s, progress) {
    need(v, 'name');
    const c = contract('AetherNames', s);
    const me = await s.getAddress();
    const target = v.target || me;
    const [age, maxAge] = (await Promise.all([c.MIN_COMMIT_AGE(), c.MAX_COMMIT_AGE()])).map(Number);
    let committed = 0;
    let salt = null;
    const saved = pendingName(me);
    if (saved && saved.name === v.name && saved.target.toLowerCase() === target.toLowerCase()) {
      const at = Number(await c.commitments(await c.commitment(v.name, me, target, saved.salt)));
      const now = (await provider().getBlock('latest')).timestamp;
      if (at && now <= at + maxAge) { committed = at; salt = saved.salt; progress(t('tool.nameResume')); }
    }
    if (!committed) {
      if (!(await c.available(v.name))) throw Object.assign(new Error('Unavailable'), { revert: { name: 'Unavailable' } });
      salt = ethers.hexlify(ethers.randomBytes(32));
      store.set(pendingNameKey(me), JSON.stringify({ name: v.name, target, salt }));
      progress(t('tool.nameStep1'));
      const sent = await c.commit(await c.commitment(v.name, me, target, salt));
      // Blocks are read from the Explorer's node, not through the wallet: a wallet may report new blocks late.
      const receipt = await provider().waitForTransaction(sent.hash);
      if (!receipt?.status) throw new Error(t('tool.failed'));
      committed = (await provider().getBlock(receipt.blockNumber)).timestamp;
    }
    for (;;) {
      const latest = await provider().getBlock('latest');
      const left = committed + age - latest.timestamp;
      if (left <= 0) break;
      progress(`${t('tool.nameStep2')} ${left} s`);
      await new Promise((r) => setTimeout(r, Math.min(left * 1000, 3000)));
    }
    // Step 2 is a click of its own: the wallet's window then opens in front of the user and is not missed.
    if (!v.finish) throw Object.assign(new Error(t('tool.nameReady')), { nextStep: true });
    progress(t('tool.nameStep3'));
    const tx = await c.register(v.name, 1, target, salt, { value: await c.pricePerYear(v.name) });
    const r = await tx.wait();
    if (r?.status) {
      store.del(pendingNameKey(me));
      if (target.toLowerCase() === me.toLowerCase() && !(await c.nameOf(me).catch(() => ''))) {
        progress(t('tool.namePrimary'));
        // A rejected signature leaves the name registered; "Set as primary" does it later.
        try { if ((await (await c.setPrimary(v.name)).wait())?.status) tx.primarySet = true; } catch { /* not set */ }
      }
    }
    return tx;
  }

  // Result rows: label and value. An address is a link, status a coloured label, a list rows below each other.
  const line = (label, value) => ({ label, value });
  const addrLine = (label, address) => ({ label, address });
  const stateLine = (label, value, tone = '') => ({ label, value, tone });
  const listLine = (label, items) => ({ label, items });
  const STATUS = L('Stav', 'Status');
  const NOT_FOUND = L('Nenalezeno', 'Not found');
  const coinAmount = (wei) => `${units(wei, 18, 6)} ${coin()}`;
  const noZero = (a) => a && a !== ethers.ZeroAddress;
  /** A new record from an event: shows the number or address and fills it into the form; the next steps use it directly. */
  const created = (events, name, field, label, key = 0) => {
    const e = events.find((x) => x.name === name);
    if (!e) return {};
    const value = String(e.args[key]);
    return { fill: { [field]: value }, lines: [ethers.isAddress(value) ? addrLine(label, value) : line(label, value)], note: L('Je doplněné ve formuláři, další kroky ho použijí.', 'It is filled in the form for the next steps.') };
  };

  /**
   * Apps for various fields. Each has tasks (record, verify, revoke…) and each task shows only its own fields. Field values
   * stay when switching tasks, so the number of a new item or the address of a new collection serves the next steps directly.
   */
  const TOOLS = [
    { key: 'notary', tag: L('Právo · Zdravotnictví · Archivace', 'Legal · Health · Archives'), title: L('Notář', 'Notary'),
      desc: L('Doložte, že dokument existoval v daném čase, a to beze změny. Do sítě jde jen otisk, ne obsah. Záznam nedokazuje autorství, jen existenci a kdo ji zapsal.', 'Prove a document existed at a given time. Only its fingerprint goes on chain. It proves existence and who recorded it, not authorship.'),
      file: 'hash',
      fields: { hash: L('Dokument: text nebo otisk', 'Document: text or fingerprint'), note: L('Poznámka', 'Note'), author: L('Adresa, která dokument zapsala', 'Address that recorded it'), reason: L('Důvod odvolání', 'Reason for revoking') },
      tasks: [
        { id: 'write', label: L('Zapsat', 'Record'), fields: ['hash', 'note'], optional: ['note'],
          hint: L('Do řetězce jde jen otisk dokumentu. Obsah z něj zpětně zjistit nejde.', 'Only the document fingerprint goes on chain. The content cannot be recovered from it.'),
          run: (v, s) => contract('Notary', s).notarize(toHash(v.hash), v.note ?? ''),
          done: (e, v, me) => ({ fill: { author: me }, lines: [line(L('Otisk', 'Fingerprint'), toHash(v.hash))] }) },
        { id: 'read', label: L('Ověřit', 'Verify'), fields: ['hash', 'author'], optional: ['author'],
          hint: L('Stačí stejný text nebo soubor jako při zápisu. Dokument se nikam neposílá, porovná se jen otisk.', 'Use the same text or file as when it was recorded. The document is not sent anywhere, only the fingerprint is compared.'),
          read: async (v) => {
            const c = contract('Notary');
            const hash = toHash(v.hash);
            const author = v.author || await c.firstAuthor(hash);
            const [ok, ts, revoked, note] = await c.verify(hash, author);
            if (!ok) return [stateLine(STATUS, NOT_FOUND, 'bad'), line(L('Otisk', 'Fingerprint'), hash)];
            return [
              stateLine(STATUS, Number(revoked) ? L('Odvoláno', 'Revoked') : L('Platné', 'Valid'), Number(revoked) ? 'bad' : 'ok'),
              addrLine(L('Zapsal', 'Recorded by'), author),
              line(L('Zapsáno', 'Recorded'), when(ts)),
              Number(revoked) && line(L('Odvoláno', 'Revoked'), when(revoked)),
              note && line(L('Poznámka', 'Note'), note),
              line(L('Otisk', 'Fingerprint'), hash),
            ];
          } },
        { id: 'revoke', label: L('Odvolat', 'Revoke'), fields: ['hash', 'reason'], optional: ['reason'],
          hint: L('Odvolat jde jen vlastní zápis. Dál bude vidět, že existoval a kdy byl odvolán.', 'You can only revoke your own record. It stays visible that it existed and when it was revoked.'),
          run: (v, s) => contract('Notary', s).revoke(toHash(v.hash), v.reason ?? '') },
      ] },

    { key: 'credentials', tag: L('Školství · Profese · Úřady', 'Education · Professions'), title: L('Certifikáty', 'Credentials'),
      desc: L('Ověřitelné diplomy a licence. Jméno vydavatele si každý uvádí sám, proto ověřujte adresu vydavatele z jeho oficiálního webu.', 'Verifiable diplomas and licences. Anyone can claim a name, so check the issuer address from its official website.'),
      fields: { name: L('Název vydavatele', 'Issuer name'), website: L('Web vydavatele', 'Issuer website'), id: L('Číslo nebo kód dokladu', 'Credential number or code'), subject: L('Adresa držitele', 'Holder address'), schema: L('Typ dokladu, třeba Bakalář', 'Credential type, e.g. Bachelor'), issuer: L('Adresa vydavatele', 'Issuer address'), reason: L('Důvod odvolání', 'Reason for revoking') },
      tasks: [
        { id: 'register', label: L('Registrovat vydavatele', 'Register issuer'), fields: ['name', 'website'], optional: ['website'],
          hint: L('Jednou za adresu. Teprve potom jde vydávat doklady.', 'Once per address. Only then can you issue credentials.'),
          run: (v, s) => contract('Credentials', s).registerIssuer(v.name, v.website ?? ''),
          done: (e, v, me) => ({ fill: { issuer: me } }) },
        { id: 'write', label: L('Vydat doklad', 'Issue credential'), fields: ['id', 'subject', 'schema'], optional: ['schema'],
          hint: L('Číslo dokladu volíte sami, třeba číslo diplomu. Jedno číslo jde vydat jen jednou.', 'You choose the number, for example the diploma number. Each number can be issued only once.'),
          run: (v, s) => contract('Credentials', s).issue(toHash(v.id), v.subject, toHash(v.schema ?? 'obecny'), 0),
          done: (e, v, me) => ({ fill: { issuer: me } }) },
        { id: 'read', label: L('Ověřit doklad', 'Verify credential'), fields: ['id', 'issuer'],
          hint: L('Adresu vydavatele berte z jeho oficiálního webu. Název vydavatele si může uvést kdokoli.', 'Take the issuer address from its official website. Anyone can claim an issuer name.'),
          read: async (v) => {
            const c = contract('Credentials');
            const id = toHash(v.id);
            const r = await c.get(v.issuer, id);
            if (!Number(r.issuedAt)) return [stateLine(STATUS, L('Tento vydavatel doklad nevydal', 'This issuer has not issued it'), 'bad')];
            const [valid, info] = await Promise.all([c.isValid(v.issuer, id), c.issuers(v.issuer)]);
            return [
              stateLine(STATUS, valid ? L('Platný', 'Valid') : Number(r.revokedAt) ? L('Odvolaný', 'Revoked') : L('Platnost vypršela', 'Expired'), valid ? 'ok' : 'bad'),
              line(L('Vydavatel o sobě uvádí', 'Issuer says it is'), info.name || '—'),
              info.website && line(L('Web vydavatele', 'Issuer website'), info.website),
              addrLine(L('Držitel', 'Holder'), r.subject),
              line(L('Vydáno', 'Issued'), when(r.issuedAt)),
              line(L('Platí do', 'Valid until'), Number(r.expiresAt) ? when(r.expiresAt) : L('bez omezení', 'no limit')),
              Number(r.revokedAt) && line(L('Odvoláno', 'Revoked'), when(r.revokedAt)),
            ];
          } },
        { id: 'revoke', label: L('Odvolat doklad', 'Revoke credential'), fields: ['id', 'reason'], optional: ['reason'],
          hint: L('Odvolat jde jen doklad, který jste sami vydali.', 'You can only revoke a credential you issued.'),
          run: (v, s) => contract('Credentials', s).revoke(toHash(v.id), v.reason ?? '') },
      ] },

    { key: 'supply', tag: L('Logistika · Potraviny · Farmacie', 'Logistics · Food · Pharma'), title: L('Dodavatelský řetězec', 'Supply chain'),
      desc: L('Celá cesta zboží od výrobce k zákazníkovi. Předání musí potvrdit obě strany.', 'The journey of goods from maker to customer, confirmed by both sides.'),
      fields: { sku: L('Označení zboží, třeba KAVA-001', 'Product code, e.g. COFFEE-001'), id: L('Číslo položky', 'Item number'), location: L('Místo', 'Location'), status: L('Stav, třeba expedováno', 'Status, e.g. shipped'), to: L('Adresa příjemce', 'Recipient address') },
      tasks: [
        { id: 'write', label: L('Nová položka', 'New item'), fields: ['sku'],
          hint: L('Položku zakládá výrobce. Dostane číslo, pod kterým ji pak najde každý.', 'The maker creates the item. It gets a number anyone can then look it up by.'),
          run: (v, s) => contract('SupplyChain', s).create(v.sku),
          done: (e) => created(e, 'ItemCreated', 'id', L('Číslo položky', 'Item number')) },
        { id: 'read', label: L('Zobrazit', 'Show'), fields: ['id'],
          read: async (v) => {
            const c = contract('SupplyChain');
            const it = await c.getItem(v.id);
            const steps = [];
            for (let i = 0; i < Number(it.stepCount); i++) { const s = await c.getStep(v.id, i); steps.push(`${when(s.time)}: ${s.location} (${s.status})`); }
            const handing = noZero(it.pendingCustodian);
            return [
              line(L('Zboží', 'Product'), it.sku),
              stateLine(STATUS, it.closed ? L('Uzavřená', 'Closed') : handing ? L('Čeká na převzetí', 'Awaiting acceptance') : L('Na cestě', 'In transit'), it.closed ? '' : 'pending'),
              addrLine(L('Vytvořil', 'Created by'), it.creator),
              addrLine(L('Teď drží', 'Now held by'), it.custodian),
              handing && addrLine(L('Předává se adrese', 'Being handed to'), it.pendingCustodian),
              listLine(L('Cesta', 'Journey'), steps),
            ];
          } },
        { id: 'step', label: L('Přidat krok', 'Add step'), fields: ['id', 'location', 'status'],
          hint: L('Krok přidává ten, kdo zboží právě drží.', 'The current holder adds steps.'),
          run: (v, s) => contract('SupplyChain', s).addStep(v.id, v.location, v.status, ethers.ZeroHash) },
        { id: 'offer', label: L('Nabídnout předání', 'Offer transfer'), fields: ['id', 'to'],
          hint: L('Předání platí, až ho příjemce potvrdí.', 'The handover counts once the recipient accepts it.'),
          run: (v, s) => contract('SupplyChain', s).offerTransfer(v.id, v.to) },
        { id: 'accept', label: L('Převzít zboží', 'Accept item'), fields: ['id'],
          hint: L('Potvrzuje příjemce, kterému bylo zboží nabídnuto.', 'Done by the recipient the item was offered to.'),
          run: (v, s) => contract('SupplyChain', s).acceptTransfer(v.id) },
        { id: 'close', label: L('Uzavřít položku', 'Close item'), fields: ['id'],
          hint: L('Uzavřená položka už další kroky nepřijme.', 'A closed item accepts no further steps.'),
          run: (v, s) => contract('SupplyChain', s).close(v.id) },
      ] },

    { key: 'escrow', tag: L('Obchod · Služby · Reality', 'Commerce · Services · Real estate'), title: L('Úschova plateb', 'Escrow'),
      desc: L('Peníze drží kontrakt do splnění dohody. Ve sporu rozhodne předem zvolený rozhodce. Když do 90 dnů nerozhodne, strany se rozdělí napůl.', 'Funds are held until the deal is done. An agreed arbiter settles disputes. Without a ruling in 90 days the parties split the funds.'),
      fields: { seller: L('Adresa prodávajícího', 'Seller address'), arbiter: L('Adresa rozhodce', 'Arbiter address'), amount: L('Částka v QU', 'Amount in QU'), days: L('Lhůta ve dnech', 'Deadline in days'), id: L('Číslo obchodu', 'Deal number'), pct: L('Podíl prodávajícího v %', 'Seller share in %') },
      tasks: [
        { id: 'write', label: L('Zaplatit do úschovy', 'Pay into escrow'), fields: ['seller', 'arbiter', 'amount', 'days'], optional: ['days'],
          hint: L('Platí kupující. Kupující, prodávající a rozhodce musí být tři různé adresy. Bez zadané lhůty platí 14 dní.', 'The buyer pays. Buyer, seller and arbiter must be three different addresses. Without a deadline it is 14 days.'),
          run: (v, s) => contract('Escrow', s).create(v.seller, v.arbiter, days(v.days ?? 14), 100, 'Quinvium Explorer', { value: ethers.parseEther(decimal(v.amount)) }),
          done: (e) => created(e, 'Created', 'id', L('Číslo obchodu', 'Deal number')) },
        { id: 'read', label: L('Zobrazit', 'Show'), fields: ['id'],
          read: async (v) => {
            const d = await contract('Escrow').get(v.id);
            if (!Number(d.state)) return [stateLine(STATUS, NOT_FOUND, 'bad')];
            const [state, tone] = [null, [L('Zaplaceno, čeká na plnění', 'Paid, awaiting delivery'), 'pending'], [L('Spor', 'Disputed'), 'bad'], [L('Uzavřeno', 'Closed'), 'ok']][Number(d.state)];
            return [
              stateLine(STATUS, state, tone),
              line(L('Částka', 'Amount'), coinAmount(d.amount)),
              addrLine(L('Kupující', 'Buyer'), d.buyer),
              addrLine(L('Prodávající', 'Seller'), d.seller),
              addrLine(L('Rozhodce', 'Arbiter'), d.arbiter),
              line(L('Lhůta', 'Deadline'), when(d.deadline)),
              Number(d.disputedAt) && line(L('Spor otevřen', 'Dispute opened'), when(d.disputedAt)),
            ];
          } },
        { id: 'release', label: L('Uvolnit platbu prodávajícímu', 'Release to seller'), fields: ['id'],
          hint: L('Kupující potvrdí, že dostal, co chtěl. Peníze pak čekají na prodávajícího.', 'The buyer confirms delivery. The money then waits for the seller.'),
          run: (v, s) => contract('Escrow', s).release(v.id) },
        { id: 'refund', label: L('Vrátit kupujícímu', 'Refund buyer'), fields: ['id'],
          hint: L('Prodávající může vrátit kdykoli, kupující až po lhůtě.', 'The seller can refund at any time, the buyer only after the deadline.'),
          run: (v, s) => contract('Escrow', s).refund(v.id) },
        { id: 'dispute', label: L('Otevřít spor', 'Open dispute'), fields: ['id'],
          hint: L('Spor otevře kupující nebo prodávající. Rozhodne rozhodce.', 'The buyer or the seller opens a dispute. The arbiter decides.'),
          run: (v, s) => contract('Escrow', s).dispute(v.id) },
        { id: 'resolve', label: L('Rozhodnout spor', 'Rule on dispute'), fields: ['id', 'pct'],
          hint: L('Jen rozhodce. Zadejte, kolik procent dostane prodávající, zbytek se vrátí kupujícímu. Rozhodce dostane 1 %.', 'Arbiter only. Enter the seller share in percent, the rest goes back to the buyer. The arbiter receives 1%.'),
          run: (v, s) => contract('Escrow', s).resolve(v.id, Math.round(Number(decimal(v.pct)) * 100)) },
        { id: 'abandon', label: L('Ukončit bez rozhodce', 'Settle without arbiter'), fields: ['id'],
          hint: L('Když rozhodce do 90 dnů od sporu nerozhodne, každá strana dostane polovinu.', 'If the arbiter does not decide within 90 days of the dispute, each side gets half.'),
          run: (v, s) => contract('Escrow', s).settleAbandoned(v.id) },
        { id: 'withdraw', label: L('Vybrat své peníze', 'Withdraw my funds'), fields: [],
          hint: L('Peníze z uzavřených obchodů čekají v kontraktu, dokud si je adresa nevybere.', 'Funds from closed deals wait in the contract until the address withdraws them.'),
          run: (v, s) => contract('Escrow', s).withdraw() },
      ] },

    { key: 'polls', tag: L('Obce · Spolky · Družstva', 'Towns · Associations · Co-ops'), title: L('Hlasování', 'Voting'),
      desc: L('Transparentní hlasování, které nejde přepsat. Každá adresa má jeden hlas. Hlasování je veřejné, tajné volby se pro něj nehodí.', 'Transparent voting that cannot be rewritten. One vote per address. Votes are public, so it does not suit secret ballots.'),
      fields: { title: L('Otázka', 'Question'), choices: L('Možnosti oddělené čárkou', 'Options separated by commas'), days: L('Délka ve dnech', 'Length in days'), id: L('Číslo hlasování', 'Poll number'), option: L('Číslo možnosti, první je 1', 'Option number, the first is 1') },
      tasks: [
        { id: 'write', label: L('Nové hlasování', 'New poll'), fields: ['title', 'choices', 'days'], optional: ['days'],
          hint: L('Aspoň dvě možnosti. Bez zadané délky trvá 7 dní.', 'At least two options. Without a length it runs for 7 days.'),
          run: (v, s) => contract('Polls', s).create(v.title, v.choices.split(',').map((x) => x.trim()).filter(Boolean), ethers.ZeroHash, days(v.days ?? 7)),
          done: (e) => created(e, 'PollCreated', 'id', L('Číslo hlasování', 'Poll number')) },
        { id: 'read', label: L('Výsledky', 'Results'), fields: ['id'],
          read: async (v) => {
            const [p, choices, votes] = await contract('Polls').get(v.id);
            if (!Number(p.endsAt)) return [stateLine(STATUS, NOT_FOUND, 'bad')];
            const open = Number(p.endsAt) > Date.now() / 1000;
            return [
              line(L('Otázka', 'Question'), p.title),
              stateLine(STATUS, open ? L('Probíhá', 'Open') : L('Skončilo', 'Ended'), open ? 'ok' : ''),
              line(L('Konec', 'Ends'), when(p.endsAt)),
              addrLine(L('Založil', 'Created by'), p.creator),
              listLine(L('Hlasy', 'Votes'), [...choices].map((x, i) => `${i + 1}. ${x}: ${votes[i]}`)),
            ];
          } },
        { id: 'vote', label: L('Hlasovat', 'Vote'), fields: ['id', 'option'],
          hint: L('Hlas je veřejný a změnit ho nejde.', 'The vote is public and cannot be changed.'),
          run: (v, s) => {
            const n = Number(v.option);
            if (!Number.isInteger(n) || n < 1) throw new Error(pick(L('Zadejte číslo možnosti od 1.', 'Enter an option number from 1.')));
            return contract('Polls', s).vote(v.id, n - 1, []);
          } },
      ] },

    { key: 'names', tag: L('Platby · Identita', 'Payments · Identity'), title: L('Jména adres', 'Names'),
      desc: L('Místo dlouhé adresy krátké jméno. Poplatek se pálí, jméno se platí na roky. Registrace trvá asi minutu a podepisujete ji dvakrát, aby jméno nikdo nepředběhl.', 'A short name instead of a long address. The fee is burned. Registration takes about a minute and two signatures, so nobody can front-run it.'),
      fields: { name: L('Jméno: malá písmena, číslice a pomlčka', 'Name: lowercase letters, digits and hyphens'), target: L('Cílová adresa', 'Target address'), to: L('Nový vlastník', 'New owner') },
      tasks: [
        { id: 'read', label: L('Vyhledat', 'Look up'), fields: ['name'],
          read: async (v) => {
            const c = contract('AetherNames');
            if (await c.available(v.name)) return [stateLine(STATUS, L('Volné', 'Available'), 'ok'), line(L('Cena za rok', 'Price per year'), coinAmount(await c.pricePerYear(v.name)))];
            const [owner, target, expires] = await c.info(v.name);
            return [stateLine(STATUS, L('Obsazené', 'Taken')), addrLine(L('Vlastník', 'Owner'), owner), addrLine(L('Ukazuje na', 'Points to'), target), line(L('Platí do', 'Valid until'), when(expires))];
          } },
        { id: 'write', label: L('Registrovat', 'Register'), fields: ['name', 'target'], optional: ['target'],
          hint: L('Bez cílové adresy jméno ukazuje na vaši adresu.', 'Without a target the name points to your address.'),
          run: registerName,
          done: (e) => {
            const r = e.find((x) => x.name === 'Registered');
            return r ? { lines: [line(L('Jméno', 'Name'), `${r.args.name}.qu`), line(L('Platí do', 'Valid until'), when(r.args.expires))] } : {};
          } },
        { id: 'renew', label: L('Prodloužit o rok', 'Renew one year'), fields: ['name'],
          run: async (v, s) => { const c = contract('AetherNames', s); return c.renew(v.name, 1, { value: await c.pricePerYear(v.name) }); } },
        { id: 'primary', label: L('Nastavit jako hlavní', 'Set as primary'), fields: ['name'],
          hint: L('Hlavní jméno se ukazuje místo vaší adresy.', 'The primary name is shown instead of your address.'),
          run: (v, s) => contract('AetherNames', s).setPrimary(v.name) },
        { id: 'target', label: L('Změnit cílovou adresu', 'Change target'), fields: ['name', 'target'],
          run: (v, s) => contract('AetherNames', s).setTarget(v.name, v.target) },
        { id: 'transfer', label: L('Převést jméno', 'Transfer name'), fields: ['name', 'to'],
          hint: L('Nový vlastník přebírá jméno i jeho správu.', 'The new owner takes over the name and its management.'),
          run: (v, s) => contract('AetherNames', s).transfer(v.name, v.to) },
      ] },

    { key: 'token', tag: L('Firmy · Věrnostní programy · Komunity', 'Business · Loyalty · Communities'), title: L('Vlastní token', 'Your own token'),
      desc: L('Vytvořte věrnostní body nebo komunitní token bez psaní kódu. Počet tokenů je pevný.', 'Create loyalty points or a community token without code. The supply is fixed.'),
      abi: 'AetherToken',
      fields: { name: L('Název', 'Name'), symbol: L('Zkratka', 'Symbol'), supply: L('Počet tokenů', 'Supply'), token: L('Adresa tokenu', 'Token address'), to: L('Příjemce', 'Recipient'), amount: L('Množství', 'Amount') },
      tasks: [
        { id: 'write', label: L('Vytvořit token', 'Create token'), fields: ['name', 'symbol', 'supply'],
          hint: L('Všechny tokeny dostane adresa, která token vytvoří. Další už vyrazit nejde.', 'The creating address receives all tokens. No more can be minted.'),
          run: (v, s) => contract('TokenFactory', s).create(v.name, v.symbol, 18, ethers.parseEther(decimal(v.supply)), false),
          done: (e) => created(e, 'TokenCreated', 'token', L('Adresa tokenu', 'Token address')) },
        { id: 'read', label: L('Zobrazit', 'Show'), fields: ['token'],
          read: async (v) => {
            const c = at('AetherToken', v.token);
            const [name, symbol, decimals, supply] = await Promise.all([c.name(), c.symbol(), c.decimals(), c.totalSupply()]);
            const me = await connectedAddress();
            return [
              line(L('Název', 'Name'), name),
              line(L('Zkratka', 'Symbol'), symbol),
              line(L('Celkem tokenů', 'Total supply'), units(supply, decimals, 6)),
              me && line(L('Váš zůstatek', 'Your balance'), units(await c.balanceOf(me), decimals, 6)),
              addrLine(L('Adresa tokenu', 'Token address'), v.token),
            ];
          } },
        { id: 'transfer', label: L('Poslat tokeny', 'Send tokens'), fields: ['token', 'to', 'amount'],
          run: async (v, s) => { const c = at('AetherToken', v.token, s); return c.transfer(v.to, ethers.parseUnits(decimal(v.amount), await c.decimals())); } },
      ] },

    { key: 'nft', tag: L('Vstupenky · Umění · Vlastnictví', 'Tickets · Art · Ownership'), title: L('Sbírka NFT', 'NFT collection'),
      desc: L('Jedinečné položky: vstupenky, záruční listy, díla.', 'Unique items: tickets, warranties, artworks.'),
      abi: 'AetherCollection',
      fields: { name: L('Název sbírky', 'Collection name'), symbol: L('Zkratka', 'Symbol'), collection: L('Adresa sbírky', 'Collection address'), to: L('Příjemce', 'Recipient'), uri: L('Odkaz na popis položky', 'Item metadata link'), id: L('Číslo položky', 'Item number') },
      tasks: [
        { id: 'write', label: L('Vytvořit sbírku', 'Create collection'), fields: ['name', 'symbol'],
          hint: L('Položky do sbírky pak razí jen její tvůrce.', 'Only the creator of the collection can then mint items into it.'),
          run: (v, s) => contract('CollectionFactory', s).create(v.name, v.symbol),
          done: (e) => created(e, 'CollectionCreated', 'collection', L('Adresa sbírky', 'Collection address')) },
        { id: 'read', label: L('Zobrazit', 'Show'), fields: ['collection', 'id'], optional: ['id'],
          read: async (v) => {
            const c = at('AetherCollection', v.collection);
            const [name, symbol, minted] = await Promise.all([c.name(), c.symbol(), c.totalMinted()]);
            const base = [line(L('Název sbírky', 'Collection name'), name), line(L('Zkratka', 'Symbol'), symbol), line(L('Vyraženo položek', 'Items minted'), String(minted))];
            if (!v.id) return base;
            const [owner, uri] = await Promise.all([c.ownerOf(v.id), c.tokenURI(v.id)]);
            return [...base, line(L('Číslo položky', 'Item number'), v.id), addrLine(L('Vlastník', 'Owner'), owner), line(L('Odkaz na popis položky', 'Item metadata link'), uri)];
          } },
        { id: 'mint', label: L('Vyrazit položku', 'Mint item'), fields: ['collection', 'to', 'uri'],
          hint: L('Razit smí jen tvůrce sbírky. Odkaz vede na popis položky, třeba ipfs://…', 'Only the creator of the collection can mint. The link points to the item description, e.g. ipfs://…'),
          run: (v, s) => at('AetherCollection', v.collection, s).mint(v.to, v.uri),
          done: (e) => created(e, 'Transfer', 'id', L('Číslo položky', 'Item number'), 2) },
      ] },

    { key: 'multisig', tag: L('Firmy · Společné účty', 'Companies · Shared accounts'), title: L('Peněženka s více podpisy', 'Multisig wallet'),
      desc: L('Platba odejde až po schválení více lidmi. Peněženku dobijete běžnou platbou na její adresu.', 'A payment leaves only after several people approve it. Fund it with a normal payment to its address.'),
      abi: 'Multisig',
      fields: { owners: L('Adresy majitelů oddělené čárkou', 'Owner addresses separated by commas'), threshold: L('Počet potřebných podpisů', 'Required signatures'), wallet: L('Adresa peněženky', 'Wallet address'), to: L('Příjemce platby', 'Payee'), amount: L('Částka v QU', 'Amount in QU'), id: L('Číslo návrhu', 'Proposal number') },
      tasks: [
        { id: 'write', label: L('Vytvořit peněženku', 'Create wallet'), fields: ['owners', 'threshold'],
          hint: L('Peněženku pak dobijete běžnou platbou na její adresu.', 'Fund it afterwards with a normal payment to its address.'),
          run: (v, s) => contract('MultisigFactory', s).create(v.owners.split(',').map((x) => x.trim()).filter(Boolean), v.threshold),
          done: (e) => created(e, 'WalletCreated', 'wallet', L('Adresa peněženky', 'Wallet address')) },
        { id: 'read', label: L('Zobrazit', 'Show'), fields: ['wallet', 'id'], optional: ['id'],
          read: async (v) => {
            const c = at('Multisig', v.wallet);
            const [owners, threshold, total, balance] = await Promise.all([c.getOwners(), c.threshold(), c.proposalCount(), provider().getBalance(v.wallet)]);
            const out = [listLine(L('Majitelé', 'Owners'), [...owners]), line(L('Potřebné podpisy', 'Required signatures'), `${threshold} / ${owners.length}`), line(L('Zůstatek', 'Balance'), coinAmount(balance)), line(L('Návrhů', 'Proposals'), String(total))];
            if (v.id === undefined) return out;
            if (BigInt(v.id) >= total) return [...out, stateLine(L('Návrh', 'Proposal'), L('Neexistuje', 'Does not exist'), 'bad')];
            const [p, count] = await Promise.all([c.getProposal(v.id), c.confirmationCount(v.id)]);
            return [...out,
              line(L('Číslo návrhu', 'Proposal number'), v.id),
              stateLine(L('Stav návrhu', 'Proposal status'), p.executed ? L('Provedeno', 'Executed') : L('Čeká na schválení', 'Awaiting approval'), p.executed ? 'ok' : 'pending'),
              addrLine(L('Příjemce platby', 'Payee'), p.to),
              line(L('Částka', 'Amount'), coinAmount(p.value)),
              line(L('Schválení', 'Approvals'), `${count} / ${threshold}`),
            ];
          } },
        { id: 'submit', label: L('Navrhnout platbu', 'Propose payment'), fields: ['wallet', 'to', 'amount'],
          hint: L('Váš podpis se k návrhu připíše hned.', 'Your approval is added to the proposal right away.'),
          run: (v, s) => at('Multisig', v.wallet, s).submit(v.to, ethers.parseEther(decimal(v.amount)), '0x'),
          done: (e) => created(e, 'Submitted', 'id', L('Číslo návrhu', 'Proposal number')) },
        { id: 'confirm', label: L('Schválit návrh', 'Approve proposal'), fields: ['wallet', 'id'],
          run: (v, s) => at('Multisig', v.wallet, s).confirm(v.id) },
        { id: 'execute', label: L('Provést návrh', 'Execute proposal'), fields: ['wallet', 'id'],
          hint: L('Platba odejde, až má návrh dost schválení.', 'The payment leaves once the proposal has enough approvals.'),
          run: (v, s) => at('Multisig', v.wallet, s).execute(v.id) },
      ] },
  ];

  /** Events from a receipt. A genesis contract is recognised by its address, a factory contract (token, collection, wallet) by the app's ABI. */
  function receiptEvents(receipt, abi) {
    const known = new Map(Object.entries(contracts).filter(([, c]) => c.address).map(([name, c]) => [c.address.toLowerCase(), name]));
    return receipt.logs.map((log) => {
      for (const name of [known.get(log.address.toLowerCase()), abi]) {
        if (!name || !contracts[name]) continue;
        try {
          const event = new ethers.Interface(contracts[name].abi).parseLog(log);
          if (event) return event;
        } catch { /* another ABI */ }
      }
      return null;
    }).filter(Boolean);
  }

  function resultHtml(lines) {
    const text = (x) => (x && typeof x === 'object' && 'en' in x ? pick(x) : String(x ?? '—'));
    const addr = (a) => (noZero(a) ? `<a class="hash" href="/address/${esc(a)}">${esc(a)}</a>` : '—');
    const value = (l) => {
      if (l.address !== undefined) return addr(l.address);
      if (l.items) return l.items.length ? `<ul class="tool-list">${l.items.map((x) => `<li>${ethers.isAddress(x) ? addr(x) : esc(x)}</li>`).join('')}</ul>` : '—';
      if (l.tone !== undefined) return `<span class="badge ${l.tone}">${esc(text(l.value))}</span>`;
      return /^0x[0-9a-f]{64}$/i.test(String(l.value)) ? `<span class="hash">${esc(l.value)}</span>` : esc(text(l.value));
    };
    return `<dl class="tool-result">${lines.filter(Boolean).map((l) => `<dt>${esc(pick(l.label))}</dt><dd>${value(l)}</dd>`).join('')}</dl>`;
  }

  function pageApps() {
    const withCoin = (text) => text.replace(/\bQU\b/g, coin());
    const ICONS = { notary: 'fileCheck', credentials: 'award', supply: 'truck', escrow: 'scale', polls: 'vote', names: 'at', token: 'coins', nft: 'image', multisig: 'key', profile: 'user' };
    const go = `<span class="app-go" aria-hidden="true"><span class="o">${esc(t('x.open'))}</span><span class="c">${esc(t('x.close'))}</span>${IC.right}</span>`;
    app.innerHTML = `${head(t('nav.apps'), esc(withCoin(t('apps.sub'))))}<div class="tool-grid">${TOOLS.map((x) => `
      <details class="card tool-card" data-tool="${x.key}">
        <summary><span class="app-ic">${IC[ICONS[x.key]] ?? IC.grid}</span><span class="tool-tag">${esc(pick(x.tag))}</span><h2>${esc(pick(x.title))}</h2><p>${esc(pick(x.desc))}</p>${go}</summary>
        <div class="seg tool-tasks" role="group">${x.tasks.map((k) => `<button type="button" data-task="${k.id}">${esc(pick(k.label))}</button>`).join('')}</div>
        <p class="tool-hint"></p>
        <form class="tool-form" novalidate>
          ${Object.keys(x.fields).map((name) => `<label data-field="${name}"><span></span><input name="${name}" autocomplete="off" spellcheck="false"></label>`).join('')}
          ${x.file ? `<label data-field="${x.file}" data-file-label><span>${t('tool.file')}</span><input type="file" data-file="${x.file}"></label>` : ''}
          <div class="tool-actions"><button type="submit" class="primary-btn" data-run></button></div>
        </form><div class="tool-output hidden" aria-live="polite"></div>
      </details>`).join('')}
      <details class="card tool-card" data-tool="profile" id="profile-card">
        <summary><span class="app-ic">${IC.user}</span><span class="tool-tag">${esc(t('prof.tag'))}</span><h2>${esc(t('prof.title'))}</h2><p>${esc(t('prof.desc'))}</p>${go}</summary>
        <div class="profile-body"></div><div class="tool-output hidden" aria-live="polite"></div>
      </details></div>
      <p class="page-note">${esc(t('apps.note'))}</p>`;
    const profileCard = $('profile-card');
    profileCard.addEventListener('toggle', () => { if (profileCard.open) profileTool(profileCard); });
    app.querySelectorAll('[data-file]').forEach((input) => {
      input.addEventListener('change', async () => {
        const f = input.files[0];
        if (!f) return;
        const digest = await crypto.subtle.digest('SHA-256', await f.arrayBuffer());
        input.form.elements[input.dataset.file].value = `0x${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
      });
    });
    app.querySelectorAll('.tool-card:not(#profile-card)').forEach((card) => {
      const tool = TOOLS.find((x) => x.key === card.dataset.tool);
      const form = card.querySelector('form');
      const out = card.querySelector('.tool-output');
      const go = card.querySelector('[data-run]');
      const hint = card.querySelector('.tool-hint');
      let task = tool.tasks[0];
      const show = (html, cls = '') => { out.innerHTML = html; out.className = `tool-output rich ${cls}`; };
      const select = (next) => {
        task = next;
        card.querySelectorAll('[data-task]').forEach((b) => {
          b.classList.toggle('active', b.dataset.task === task.id);
          b.setAttribute('aria-pressed', String(b.dataset.task === task.id));
        });
        card.querySelectorAll('label[data-field]').forEach((l) => {
          const name = l.dataset.field;
          l.classList.toggle('hidden', !task.fields.includes(name));
          if (!l.hasAttribute('data-file-label')) l.querySelector('span').textContent = `${withCoin(pick(tool.fields[name]))}${task.optional?.includes(name) ? ` (${t('tool.optional')})` : ''}`;
        });
        hint.textContent = task.hint ? withCoin(pick(task.hint)) : '';
        hint.classList.toggle('hidden', !task.hint);
        go.textContent = pick(task.label);
        delete go.dataset.finish;
        out.className = 'tool-output hidden';
      };
      card.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => select(tool.tasks.find((k) => k.id === b.dataset.task))));
      select(task);
      // An unfinished name registration of the connected account: the card opens with it, Register finishes it.
      if (tool.key === 'names') {
        walletKnown().then(() => {
          const unfinished = account && card.isConnected ? pendingName(account) : null;
          if (!unfinished) return;
          select(tool.tasks.find((k) => k.id === 'write'));
          form.elements.name.value = unfinished.name;
          if (unfinished.target.toLowerCase() !== account.toLowerCase()) form.elements.target.value = unfinished.target;
          show(esc(t('tool.namePending').replace('{name}', `${unfinished.name}.qu`)));
          go.dataset.finish = '1';
          go.textContent = t('tool.nameFinish');
          card.open = true;
        });
      }
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const v = Object.fromEntries(task.fields.map((n) => [n, form.elements[n].value.trim()]).filter(([, x]) => x));
        const missing = task.fields.find((n) => !task.optional?.includes(n) && !v[n]);
        if (missing) {
          show(esc(`${t('tool.missing')}: ${withCoin(pick(tool.fields[missing]))}`), 'bad');
          form.elements[missing].focus();
          return;
        }
        go.disabled = true;
        let tx = null;
        try {
          if (task.read) {
            show(resultHtml(await task.read(v)));
            return;
          }
          const s = await signer();
          if (go.dataset.finish) v.finish = true;
          tx = await task.run(v, s, (text) => show(esc(text)));
          delete go.dataset.finish;
          showTx(out, 'sent', { tx });
          const r = await tx.wait();
          if (!r.status) throw new Error(t('tool.failed'));
          const result = task.done?.(receiptEvents(r, tool.abi), v, await s.getAddress()) ?? {};
          if (tx.primarySet) result.note = { cs: t('tool.nameFinished'), en: t('tool.nameFinished') };
          for (const [name, value] of Object.entries(result.fill ?? {})) if (form.elements[name]) form.elements[name].value = value;
          if (tool.key === 'names' && account) { nameCache.delete(account.toLowerCase()); renderWallet(); }
          showTx(out, 'done', { tx, block: r.blockNumber }, `${result.lines ? resultHtml(result.lines) : ''}${result.note ? `<p class="tool-note">${esc(pick(result.note))}</p>` : ''}`);
        } catch (e) {
          if (e.nextStep) {
            go.dataset.finish = '1';
            go.textContent = t('tool.nameFinish');
            show(esc(e.message));
            return;
          }
          if (e.missing) show(esc(`${t('tool.missing')}: ${withCoin(pick(tool.fields[e.missing] ?? L(e.missing, e.missing)))}`), 'bad');
          else showTxError(out, e, tx);
        } finally { go.disabled = false; }
      });
    });
  }

  /**
   * Profile settings: how the currency is shown (kept in this browser) and the profile picture. The picture is an NFT the
   * account owns, set in the Profiles contract; a Quinvium Avatar is minted here for the network fee. On a network without the
   * two contracts the card offers to deploy them: the bytecode is the published build and its SHA-256 is shown before signing.
   */
  async function profileTool(card) {
    const body = card.querySelector('.profile-body');
    const out = card.querySelector('.tool-output');
    const show = (html, cls = '') => { out.innerHTML = html; out.className = `tool-output rich ${cls}`; };
    const P = window.QuinviumProfiles;
    const coinHtml = () => `<div class="profile-section"><h3>${esc(t('prof.currency'))}</h3>
      <div class="seg" role="radiogroup"><button type="button" role="radio" data-coin="text" aria-checked="${coinStyle === 'text'}" class="${coinStyle === 'text' ? 'active' : ''}">QU</button><button type="button" role="radio" data-coin="symbol" aria-checked="${coinStyle === 'symbol'}" class="${coinStyle === 'symbol' ? 'active' : ''}">\uE000 ${esc(t('prof.symbol'))}</button></div></div>`;
    const bindCoin = () => body.querySelectorAll('[data-coin]').forEach((b) => {
      b.onclick = () => { coinStyle = b.dataset.coin; store.set('quinvium.coin', coinStyle); refreshStats(); profileTool(card); };
    });
    const found = await profileContracts().catch(() => null);
    if (!found) {
      const d = await deployment();
      const hashes = await Promise.all(['QuinviumAvatars', 'Profiles'].map(async (n) => [n, ethers.getBytes(contracts[n].bytecode).length, await sha256Hex(ethers.getBytes(contracts[n].bytecode))]));
      body.innerHTML = `${coinHtml()}<div class="profile-section"><h3>${esc(t('prof.avatar'))}</h3>
        <p class="tool-hint">${esc(d?.profiles || d?.avatars ? t('prof.badCode') : t('prof.none'))}</p>
        <dl class="tool-result">${hashes.map(([n, size, h]) => `<dt>${esc(n)}</dt><dd>${num(size)} B · SHA-256 <span class="hash">${esc(h)}</span></dd>`).join('')}</dl>
        <p class="tool-note">${esc(t('prof.source'))}</p>
        <div class="tool-actions"><button type="button" class="primary-btn" data-deploy="QuinviumAvatars">${esc(t('prof.deploy1'))}</button><button type="button" class="primary-btn" data-deploy="Profiles">${esc(t('prof.deploy2'))}</button></div></div>`;
      bindCoin();
      body.querySelectorAll('[data-deploy]').forEach((b) => {
        b.onclick = async () => {
          b.disabled = true;
          let tx = null;
          try {
            const s = await signer();
            const name = b.dataset.deploy;
            const c = await new ethers.ContractFactory(contracts[name].abi, contracts[name].bytecode, s).deploy();
            tx = c.deploymentTransaction();
            showTx(out, 'sent', { tx });
            const r = await provider().waitForTransaction(tx.hash);
            if (!r?.status || !r.contractAddress) throw new Error(t('tool.failed'));
            showTx(out, 'done', { tx, block: r.blockNumber, note: t('prof.deployed') }, `<dl class="tool-result"><dt>${esc(t('prof.address'))}</dt><dd>${esc(name)} · <a class="hash" href="/address/${esc(r.contractAddress)}">${esc(r.contractAddress)}</a></dd></dl>`);
          } catch (err) { showTxError(out, err, tx); } finally { b.disabled = false; }
        };
      });
      return;
    }
    const prof = (runner) => new ethers.Contract(found.profiles, contracts.Profiles.abi, runner ?? provider());
    const avat = (runner) => new ethers.Contract(found.avatars, contracts.QuinviumAvatars.abi, runner ?? provider());
    let current = '';
    if (account) {
      try {
        const [nft, id, valid] = await prof().avatarOf(account);
        if (valid) current = (await avatarPictures(found, [{ nft, id }]))[0] ?? '';
      } catch { /* none */ }
    }
    let icon = 1;
    let color = 0;
    let minted = null;   // a freshly minted avatar waiting to be set
    const draw = () => {
      body.innerHTML = `${coinHtml()}<div class="profile-section"><h3>${esc(t('prof.avatar'))}</h3>
        ${current ? `<div class="profile-current"><span class="avatar profile large">${current}</span><button type="button" class="ghost-btn" id="profile-clear">${esc(t('prof.clear'))}</button></div>` : ''}
        <p class="tool-hint">${esc(t('prof.mintHint'))}</p>
        <div class="profile-pick">
          <div class="profile-preview">${P.svg(icon, color)}</div>
          <div class="profile-grid" role="radiogroup" aria-label="${esc(t('prof.icon'))}">${Array.from({ length: P.count }, (_, i) => `<button type="button" role="radio" aria-checked="${i + 1 === icon}" data-icon="${i + 1}">${P.svg(i + 1, color)}</button>`).join('')}</div>
          <div class="profile-colors" role="radiogroup" aria-label="${esc(t('prof.color'))}">${P.palette.map((c, i) => `<button type="button" role="radio" aria-checked="${i === color}" data-color="${i}" style="background:${c}" aria-label="${i + 1}"></button>`).join('')}</div>
        </div>
        <div class="tool-actions">${minted ? `<button type="button" class="primary-btn" id="profile-use">${esc(t('prof.use'))}</button>` : `<button type="button" class="primary-btn" id="profile-mint">${esc(t('prof.mint'))}</button>`}</div>
        <details class="profile-other"><summary>${esc(t('prof.other'))}</summary>
          <form class="tool-form" id="profile-nft"><label><span>${esc(t('prof.nft'))}</span><input name="nft" autocomplete="off" spellcheck="false"></label><label><span>${esc(t('prof.tokenId'))}</span><input name="id" inputmode="numeric" autocomplete="off"></label>
          <p class="tool-note">${esc(t('prof.otherNote'))}</p><div class="tool-actions"><button type="submit" class="primary-btn">${esc(t('prof.use'))}</button></div></form></details></div>`;
      bindCoin();
      body.querySelectorAll('[data-icon]').forEach((b) => { b.onclick = () => { icon = Number(b.dataset.icon); minted = null; draw(); }; });
      body.querySelectorAll('[data-color]').forEach((b) => { b.onclick = () => { color = Number(b.dataset.color); minted = null; draw(); }; });
      const refresh = () => { if (account) profileCache.delete(account.toLowerCase()); renderWallet(); fillNames(document.body).catch(() => {}); };
      if ($('profile-mint')) {
        txButton($('profile-mint'), out, (s) => avat(s).mint(icon, color), (r) => {
          const ev = r.logs.map((l) => { try { return avat().interface.parseLog(l); } catch { return null; } }).find((e) => e?.name === 'Transfer');
          minted = ev ? ev.args.tokenId : null;
          draw();
          return t('prof.minted');
        });
      }
      if ($('profile-use')) {
        txButton($('profile-use'), out, (s) => prof(s).setAvatar(found.avatars, minted), () => { minted = null; refresh(); setTimeout(() => profileTool(card), 300); return t('prof.saved'); });
      }
      if ($('profile-clear')) txButton($('profile-clear'), out, (s) => prof(s).clear(), () => { refresh(); setTimeout(() => profileTool(card), 300); return t('prof.removed'); });
      $('profile-nft').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.target.elements;
        let tx = null;
        try {
          if (!ethers.isAddress(f.nft.value.trim()) || !/^\d+$/.test(f.id.value.trim())) throw new Error(t('prof.badNft'));
          const s = await signer();
          tx = await prof(s).setAvatar(f.nft.value.trim(), BigInt(f.id.value.trim()));
          showTx(out, 'sent', { tx });
          const r = await tx.wait();
          if (!r.status) throw new Error(t('tool.failed'));
          refresh();
          showTx(out, 'done', { tx, block: r.blockNumber, note: t('prof.saved') });
          setTimeout(() => profileTool(card), 300);
        } catch (err) { showTxError(out, err, tx); }
      });
    };
    draw();
  }

  // ------------------------------------------------------------- pooly
  const STRATUM_PORTS = { mainnet: 3333, testnet: 3334, dev: 3335 };
  const BLOCK_MINUTES = 0.25;
  // Version 2 has every function of the first one (and the gas refund), so its ABI reads both. Version 3 has the same reads
  // plus its rounds and bond; the parts only version 3 has are added (a call to them fails on an older pool).
  let poolAbi = null;
  const poolAbiOf = () => {
    if (poolAbi) return poolAbi;
    const base = (contracts.AetherPool2 ?? contracts.AetherPool).abi;
    const names = new Set(base.map((e) => `${e.type}:${e.name}`));
    poolAbi = [...base, ...(contracts.AetherPool3?.abi ?? []).filter((e) => e.name && !names.has(`${e.type}:${e.name}`))];
    return poolAbi;
  };
  const poolContract = (address, runner) => new ethers.Contract(address, poolAbiOf(), runner ?? provider());
  const factory2 = (address, runner) => new ethers.Contract(address, contracts.PoolFactory2.abi, runner ?? provider());
  const factory3 = (address, runner) => new ethers.Contract(address, contracts.PoolFactory3.abi, runner ?? provider());
  /** The version 3 pool factory from deployments.json, under the same rule as version 2. */
  let poolFactory3Cache;
  async function poolFactory3() {
    if (poolFactory3Cache !== undefined) return poolFactory3Cache;
    const d = await deployment().catch(() => null);
    let found = null;
    if (d?.poolFactory3 && contracts.PoolFactory3?.runtimeSha256) {
      const code = await provider().getCode(d.poolFactory3).catch(() => '0x');
      if (code !== '0x' && (await sha256Hex(ethers.getBytes(code))) === contracts.PoolFactory3.runtimeSha256) found = d.poolFactory3;
    }
    poolFactory3Cache = found;
    return found;
  }
  /** The version 2 pool factory from deployments.json, only when its code matches the build (anyone could deploy something else there). */
  let poolFactory2Cache;
  async function poolFactory2() {
    if (poolFactory2Cache !== undefined) return poolFactory2Cache;
    const d = await deployment().catch(() => null);
    let found = null;
    if (d?.poolFactory2 && contracts.PoolFactory2?.runtimeSha256) {
      const code = await provider().getCode(d.poolFactory2).catch(() => '0x');
      if (code !== '0x' && (await sha256Hex(ethers.getBytes(code))) === contracts.PoolFactory2.runtimeSha256) found = d.poolFactory2;
    }
    poolFactory2Cache = found;
    return found;
  }
  const poolNamesContract = (address, runner) => new ethers.Contract(address, contracts.PoolNames.abi, runner ?? provider());
  /** The registry of pool display names from deployments.json, only when its code matches the build (anyone could deploy something else there). */
  let poolNamesRegistryCache;
  async function poolNamesRegistry() {
    if (poolNamesRegistryCache !== undefined) return poolNamesRegistryCache;
    const d = await deployment().catch(() => null);
    let found = null;
    if (d?.poolNames && contracts.PoolNames?.runtimeSha256) {
      const code = await provider().getCode(d.poolNames).catch(() => '0x');
      if (code !== '0x' && (await sha256Hex(ethers.getBytes(code))) === contracts.PoolNames.runtimeSha256) found = d.poolNames;
    }
    poolNamesRegistryCache = found;
    return found;
  }
  /** The registry keeps names per factory: the built-in one for version 1 pools, the version 2 factory for the others. */
  const poolFactoryOf = async (version) => (version === 1 ? contracts.PoolFactory?.address ?? null : version === 2 ? poolFactory2() : version === 3 ? poolFactory3() : null);
  /**
   * The display name an operator set in the registry: { name, website, changedAt }, name empty when none is set
   * (changedAt still counts for the 30-day wait). Null without a registry or when it cannot be read.
   */
  async function displayNameOf(pool, version) {
    try {
      const registry = await poolNamesRegistry();
      const factory = registry ? await poolFactoryOf(version) : null;
      if (!factory) return null;
      const [name, website, changedAt] = await poolNamesContract(registry).nameOf(factory, pool);
      return { name, website, changedAt: Number(changedAt) };
    } catch { return null; }
  }
  /** Pool rows from aether_pools get their display name; the contract's own name stays in contractName. */
  async function withDisplayNames(items) {
    if (!items.length || !(await poolNamesRegistry())) return;
    await Promise.all(items.map(async (p) => {
      const d = await displayNameOf(p.address, p.version ?? 1);
      if (d?.name) { p.contractName = p.name; p.name = d.name; }
    }));
  }
  /** The same rules as the registry's keyOf, so a wrong name is explained before anything is signed. */
  const validDisplayName = (n) => n.length >= 3 && n.length <= 32 && /^[A-Za-z0-9._-]/.test(n) && /[A-Za-z0-9._-]$/.test(n) && /^[A-Za-z0-9 ._-]+$/.test(n) && !n.includes('  ') && /[A-Za-z0-9]/.test(n);
  const validWebsite = (w) => !w || (w.length <= 96 && /^https:\/\/[\x21-\x7e]+$/.test(w));
  /**
   * 0 = not a pool, 1 = from the built-in factory, 2 = from the version 2 factory (it pays its server gas from mined rewards),
   * 3 = from the version 3 factory (one summary per round, proven by sampled shares).
   */
  async function poolVersion(address) {
    if (await contract('PoolFactory').isPool(address).catch(() => false)) return 1;
    const [f2, f3] = await Promise.all([poolFactory2(), poolFactory3()]);
    if (f2 && (await factory2(f2).isPool(address).catch(() => false))) return 2;
    return f3 && (await factory3(f3).isPool(address).catch(() => false)) ? 3 : 0;
  }
  const percent = (bps) => `${(Number(bps) / 100).toLocaleString(locale())} %`;
  const windowMinutes = (round, windowRounds) => Math.round(Number(round) * Number(windowRounds) * BLOCK_MINUTES);

  /** The height from which the network supports pools. Before it the factory is not on chain yet. */
  const poolsFrom = () => stats?.forks?.find((f) => f.name === 'pools')?.block ?? 0;

  async function poolSummary(address) {
    const c = poolContract(address);
    const [name, feeBps, roundBlocks, windowRounds, totalPaid] = await Promise.all([c.name(), c.feeBps(), c.roundBlocks(), c.windowRounds(), c.totalPaid()]);
    return { address, name, feeBps, roundBlocks, windowRounds, totalPaid };
  }

  /**
   * No further swap, deposit or transfer is allowed while a previous transaction from the account is pending. The rate estimate and the balance
   * would compute with the state before it and a second identical swap would fail, as when sent twice in quick succession.
   */
  async function nothingPending(s) {
    const me = await s.getAddress();
    const [done, all] = await Promise.all([rpc('eth_getTransactionCount', [me, 'latest']), rpc('eth_getTransactionCount', [me, 'pending'])]);
    if (BigInt(all) > BigInt(done)) throw new Error(t('swap.waitPrevious'));
  }

  /** Transaction from a form with its progress below it. */
  // A call that should not be sent twice (a withdrawal): while one waits to be mined, from this browser or seen in the
  // node's queue, the button stays locked. A second one would only fail on chain and cost a fee.
  const pendingKey = (once, from) => `quinvium.pending.${once.to}.${once.selector}.${from}`.toLowerCase();
  async function pendingCall(once, from) {
    if (!from) return null;
    const key = pendingKey(once, from);
    const stored = store.get(key);
    if (stored) {
      const [receipt, tx] = await Promise.all([provider().getTransactionReceipt(stored).catch(() => null), provider().getTransaction(stored).catch(() => null)]);
      if (!receipt && tx) return stored;
      store.del(key);
    }
    const queue = await rpc('aether_mempool', [{ address: from, limit: 100 }]).catch(() => null);
    const hit = queue?.items?.find((x) => x.to?.toLowerCase() === once.to.toLowerCase() && String(x.input ?? '').toLowerCase().startsWith(once.selector.toLowerCase()));
    return hit?.hash ?? null;
  }
  /** Locks the button while the same call waits in the queue and unlocks it (or redraws the page) once it is mined. */
  async function lockWhilePending(button, out, once) {
    const hash = await pendingCall(once, account);
    if (!hash || !button.isConnected) return false;
    const label = button.textContent;
    button.disabled = true;
    button.dataset.locked = '1';
    button.textContent = t('tx.waitPrev');
    showTx(out, 'sent', { tx: hash, note: t('tx.waitPrevNote') });
    const timer = setInterval(async () => {
      if (!button.isConnected) { clearInterval(timer); return; }
      if (await pendingCall(once, account)) return;
      clearInterval(timer);
      if (once.after) once.after(); else { delete button.dataset.locked; button.disabled = false; button.textContent = label; out.className = 'tool-output hidden'; }
    }, 5000);
    return true;
  }
  /** done(receipt) returns the text under "confirmed", or text and a button for the next step; nothing keeps the plain notice. */
  function txButton(button, out, send, done, once = null) {
    if (once) lockWhilePending(button, out, once).catch(() => {});
    button.addEventListener('click', async () => {
      if (button.disabled) return;
      button.disabled = true;
      out.className = 'tool-output hidden';
      let key = null;
      let tx = null;
      try {
        const s = await signer();
        if (once && await pendingCall(once, await s.getAddress())) { await lockWhilePending(button, out, once); return; }
        tx = await send(s);
        if (once) { key = pendingKey(once, tx.from); store.set(key, tx.hash); button.textContent = t('tx.waitPrev'); }
        showTx(out, 'sent', { tx });
        const r = await tx.wait();
        if (key) store.del(key);
        if (!r.status) throw new Error(t('tool.failed'));
        // The result is text, or text and a button for the next step, for example adding a token to the wallet.
        const result = await done(r);
        showTx(out, 'done', { tx, block: r.blockNumber, note: typeof result === 'string' ? result : result?.text ?? '' });
        if (result?.node) out.querySelector('.txn-body').append(result.node);
      } catch (e) { showTxError(out, e, tx); } finally {
        // After a sent one-off call the page is redrawn with the new amounts; until then the button stays locked.
        if (key && once?.after) once.after(); else if (!button.dataset.locked) button.disabled = false;
      }
    });
  }

  /** Adds the token to the wallet (EIP-747); otherwise MetaMask will not find it on a foreign network. The Quinvium app shows verified tokens itself. */
  async function watchToken({ address, symbol, decimals }) {
    await connect();
    if (wrongNetwork()) await switchNetwork();
    const added = await wallet().request({ method: 'wallet_watchAsset', params: { type: 'ERC20', options: { address, symbol: String(symbol).slice(0, 11), decimals: Number(decimals) } } });
    if (added !== false) toast(esc(fill('wallet.tokenAdded', { symbol })));
  }
  function watchButton(token) {
    if (embedded || !token?.address) return null;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'text-btn';
    b.textContent = fill('wallet.addToken', { symbol: token.symbol });
    b.onclick = () => watchToken(token).catch((e) => toast(esc(errorText(e))));
    return b;
  }

  const poolsNotice = () => {
    const start = poolsFrom();
    return stats.height + 1 < start ? `<div class="card notice">${esc(fill('pools.pending', { block: num(start), blocks: num(start - stats.height) }))}</div>` : '';
  };

  const SHARE_RANGES = [['24h', 86400], ['7d', 604800], ['30d', 2592000], ['all', 0]];
  const SHARE_SLOTS = 8;              // more colours could not be told apart; further pools are folded into Other
  const MAJORITY = 0.5;
  const MAJORITY_WINDOW_S = 3600;   // the largest share and the majority warning use the last hour
  const SOLO_ROWS = 5;

  const TOP_POOLS = 10;
  const POOL_PAGE = PAGE;

  /**
   * Shares come from mined blocks: the reward recipient is right in the block, so nobody can invent it. The chart shows
   * the ten strongest pools and folds the rest; the whole pool list is further down by page and with search.
   */
  const IDLE_S = 48 * 3600;
  const POOL_SCAN = 2000;          // pools read for the list; far more than exist, the node pages them by 100
  /**
   * Whether a miner can join the pool now: the operator published a server address and the pool mined a block in the
   * last 48 hours or has miners in its current window. A pool without a server, or idle for two days, is left out of the
   * list (as in the app); its page stays open by a direct link, so its miners can still withdraw what they are owed.
   */
  const poolLive = (p) => !!safePoolUrl(p.url) && (p.blocks > 0 || p.miners > 0);
  async function poolListing({ seconds, query, page, all }) {
    const read = async (secs) => {
      const items = [];
      for (let offset = 0; offset < POOL_SCAN; offset += 100) {
        const r = await rpc('aether_pools', [{ limit: 100, offset, seconds: secs, query }]);
        items.push(...r.items);
        if (!r.items.length || items.length >= r.matched) break;
      }
      return items;
    };
    // The list keeps the ranking of the selected period; whether a pool is active is always judged over 48 hours.
    const [ranked, recent] = await Promise.all([read(seconds), seconds === IDLE_S ? null : read(IDLE_S)]);
    const live = new Set((recent ?? ranked).filter(poolLive).map((p) => p.address.toLowerCase()));
    ranked.forEach((p) => { p.live = live.has(p.address.toLowerCase()); });
    // A pool searched for by its exact address is shown either way: its miners may be looking for their balance.
    const exact = ethers.isAddress(query);
    const shown = all || exact ? ranked : ranked.filter((p) => p.live);
    return { items: shown.slice((page - 1) * POOL_PAGE, page * POOL_PAGE), matched: shown.length, live: live.size, hidden: exact ? 0 : ranked.length - ranked.filter((p) => p.live).length };
  }

  async function pagePools(q) {
    await refreshStats();
    const notice = poolsNotice();
    if (notice) { app.innerHTML = `${head(t('nav.pools'), t('pools.sub'))}${notice}`; return; }
    const range = SHARE_RANGES.some(([id]) => id === q.get('range')) ? q.get('range') : '24h';
    const seconds = SHARE_RANGES.find(([id]) => id === range)[1];
    const now = Math.floor(Date.now() / 1000);
    const query = String(q.get('q') ?? '').trim().slice(0, 64);
    const page = pageOf(q);
    const [top, shares, listing, recent] = await Promise.all([
      rpc('aether_pools', [{ limit: TOP_POOLS, seconds }]),
      rpc('aether_minerShares', [{ from: seconds ? now - seconds : undefined, to: now }]),
      poolListing({ seconds, query, page, all: q.get('all') === '1' }),
      // The risk of a majority is about who mines now, not who mined most of the selected period.
      rpc('aether_minerShares', [{ from: now - MAJORITY_WINDOW_S, to: now }]),
      deployment().catch(() => null),   // names Stratum pools that pay from the operator's wallet
    ]);
    await withDisplayNames([...top.items, ...listing.items]);
    const total = shares.work || 1;
    const part = (x) => ({ blocks: x?.blocks ?? 0, work: x?.work ?? 0, hashrate: x?.hashrate ?? 0, share: (x?.work ?? 0) / total });
    const sumOf = (list, key) => list.reduce((sum, x) => sum + x[key], 0);
    // A pool's colour follows the order of creation, not its place in the ranking: changing the period does not recolour it.
    const slotOf = (order) => (order < SHARE_SLOTS - 1 ? order + 1 : 0);
    const shownPools = top.items.filter((p) => p.work > 0);
    const rows = shownPools.map((p) => ({ ...p, slot: slotOf(p.order), ...part(p) }));
    const shownSet = new Set(shownPools.map((p) => p.address.toLowerCase()));
    const otherPools = shares.items.filter((x) => x.pool && !shownSet.has(x.address.toLowerCase()));
    // Keep registered Stratum wallets visible even when more than five solo miners have a larger share.
    const solo = [];
    for (const x of shares.items) {
      if (x.pool) continue;
      const stratum = stratumPools.get(x.address.toLowerCase());
      if (stratum) rows.push({ miner: x.address, stratum, slot: 0, ...part(x) });
      else solo.push(x);
    }
    const shownSolo = solo.slice(0, SOLO_ROWS).map((x) => ({ miner: x.address, slot: 0, ...part(x) }));
    const restSolo = solo.slice(SOLO_ROWS);
    const folded = [
      ...(otherPools.length ? [{ otherPools: otherPools.length, slot: 0, ...part({ blocks: sumOf(otherPools, 'blocks'), work: sumOf(otherPools, 'work'), hashrate: sumOf(otherPools, 'hashrate') }) }] : []),
      // A single remaining solo miner is shown as itself, with a link to its address, not folded into a group.
      ...(restSolo.length === 1 ? [{ miner: restSolo[0].address, slot: 0, ...part(restSolo[0]) }] : []),
      ...(restSolo.length > 1 ? [{ others: restSolo.length, slot: 0, ...part({ blocks: sumOf(restSolo, 'blocks'), work: sumOf(restSolo, 'work'), hashrate: sumOf(restSolo, 'hashrate') }) }] : []),
    ];
    const ranked = [...rows, ...shownSolo, ...folded].sort((a, b) => b.work - a.work);
    // The largest share is computed per address: solo miners and other pools are not one player.
    const recentTotal = recent.work || 1;
    // Green dot: the address (miner or pool) found a block in the last hour, the same window as the majority warning.
    const recentSet = new Set(recent.items.filter((x) => x.blocks > 0).map((x) => x.address.toLowerCase()));
    const activeNow = (r) => (r.miner || r.address ? recentSet.has(String(r.miner ?? r.address).toLowerCase()) : r.others ? restSolo.some((x) => recentSet.has(x.address.toLowerCase())) : otherPools.some((x) => recentSet.has(x.address.toLowerCase())));
    const entities = recent.items.map((x) => ({ name: top.items.find((p) => p.address.toLowerCase() === x.address.toLowerCase())?.name ?? labelOf(x.address) ?? short(x.address, 8), share: x.work / recentTotal })).sort((a, b) => b.share - a.share);
    const leader = entities[0]?.share ? entities[0] : null;
    const pct = (v) => (v * 100).toLocaleString(locale(), { minimumFractionDigits: v > 0 && v < 0.1 ? 2 : 1, maximumFractionDigits: v > 0 && v < 0.1 ? 2 : 1 });
    const names = { '24h': t('f.r24h'), '7d': t('f.r7d'), '30d': t('f.r30d'), all: t('f.all') };
    const label = (r) => (r.otherPools ? t('pools.otherPools') : r.others ? t('pools.solo') : r.miner ? esc(r.stratum?.name ?? short(r.miner, 8)) : esc(r.name));
    const nameCell = (r) => {
      if (r.otherPools) return `<a href="#all-pools">${t('pools.otherPools')}</a><small>${esc(fill('pools.otherCount', { n: num(r.otherPools) }))}</small>`;
      if (r.others) return `<a href="/miners" title="${esc(t('pools.soloHint'))}">${esc(fill('pools.soloMore', { n: num(r.others) }))}</a><small>${esc(t('pools.soloHint'))}</small>`;
      const sp = r.stratum;
      if (sp) return `<a href="/address/${esc(r.miner)}">${esc(sp.name)}</a><small>${t('pools.stratumOne')}${sp.payout ? ` · ${esc(sp.payout)}` : ''}${sp.website ? ` · <a href="${esc(sp.website)}" target="_blank" rel="noopener noreferrer nofollow">${esc(sp.website.replace(/^https:\/\//, ''))}</a>` : ''}</small>`;
      if (r.miner) return `<a class="hash" href="/address/${esc(r.miner)}">${esc(labelOf(r.miner) ?? short(r.miner, 8))}</a><small>${t('pools.soloOne')}</small>`;
      return `<a href="/pool/${esc(r.address)}">${esc(r.name)}</a><small class="hash">${esc(short(r.address, 8))}</small>`;
    };
    const linkOf = (r) => (r.otherPools || r.others ? '' : `data-href="${r.miner ? `/address/${esc(r.miner)}` : `/pool/${esc(r.address)}`}"`);
    const segments = ranked.filter((r) => r.share > 0).map((r) => `<i class="series-${r.slot}" style="flex:${r.share.toFixed(5)} 1 0" title="${label(r)}: ${pct(r.share)} %"><span>${pct(r.share)} %</span></i>`).join('');
    const body = ranked.map((r) => `<tr class="${linkOf(r) ? 'rowlink' : ''}" ${linkOf(r)}>
      <td><div class="share-name"><i class="series-dot series-${r.slot}${activeNow(r) ? ' live' : ''}" title="${activeNow(r) ? esc(t('pools.activeNow')) : esc(t('pools.idleNow'))}"></i><div>${nameCell(r)}</div></div></td>
      <td class="share-cell"><div class="share-track"><i style="width:${(r.share * 100).toFixed(2)}%"></i></div><b>${pct(r.share)} %</b></td>
      <td class="num">${num(r.blocks)}</td><td class="num">${rate(BigInt(Math.round(r.hashrate)))}</td>
      <td class="num">${r.address ? percent(r.feeBps) : r.otherPools ? '—' : r.stratum ? `<span title="${esc(t('pools.stratumHint'))}">${esc(r.stratum.fee ?? '—')}</span>` : `<span class="muted" title="${esc(t('pools.noFeeHint'))}">${t('pools.noFee')}</span>`}</td></tr>`).join('');
    const host = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
    const listRows = listing.items.map((p, i) => `<tr class="rowlink" data-href="/pool/${esc(p.address)}">
      <td class="rank">${rankN((page - 1) * POOL_PAGE + i + 1)}</td>
      <td><div class="share-name"><i class="series-dot series-${slotOf(p.order)}${recentSet.has(p.address.toLowerCase()) ? ' live' : ''}" title="${recentSet.has(p.address.toLowerCase()) ? esc(t('pools.activeNow')) : esc(t('pools.idleNow'))}"></i><div><b><a href="/pool/${esc(p.address)}">${esc(p.name)}</a></b><small class="hash">${esc(short(p.address, 8))}</small></div></div></td>
      <td class="num">${percent(p.feeBps)}</td><td class="num"><b>${p.work ? `${pct(p.share)} %` : '—'}</b></td><td class="num c-sm">${num(p.blocks)}</td>
      <td class="num c-md">${num(p.miners)}</td><td class="c-md">${p.live ? `${badge('ok', t('pools.online'), 'check')}${host(p.url) ? ` <small class="muted">${esc(host(p.url))}</small>` : ''}` : p.url ? badge('pending', t('pools.idle')) : badge('pending', t('pools.noServerShort'))}</td>
      <td class="num c-lg">${blockLink(p.created)}</td></tr>`).join('');
    const showAll = q.get('all') === '1';
    const allLink = () => { const p = new URLSearchParams(q); if (showAll) p.delete('all'); else p.set('all', '1'); p.delete('page'); return `/pools${p.toString() ? `?${p}` : ''}#all-pools`; };
    const hiddenNote = listing.hidden ? `${esc(fill(showAll ? 'pools.hiddenShown' : 'pools.hidden', { n: num(listing.hidden) }))} <a href="${esc(allLink())}">${t(showAll ? 'pools.hideIdle' : 'pools.showHidden')}</a>` : '';
    const lastListPage = Math.max(1, Math.ceil(listing.matched / POOL_PAGE));
    // Stratum pools pay from the operator's wallet; their share is the share of that wallet.
    const stratumList = [...stratumPools.entries()].map(([a, sp]) => ({ address: a, ...sp, ...part(shares.items.find((x) => x.address.toLowerCase() === a)) }))
      .sort((a, b) => b.work - a.work);
    const stratumCard = stratumList.length ? `<div class="card stratum-card"><div class="card-header"><h2>${t('pools.stratumTitle')} <span class="hint">${num(stratumList.length)}</span></h2><span class="card-meta">${t('pools.stratumMeta')}</span></div>
        ${stratumList.map((x) => `<div class="st-pool"><div class="share-name"><i class="series-dot series-0"></i><div><b><a href="/address/${esc(x.address)}">${esc(x.name)}</a></b><small>${[x.payout, x.fee ?? `${t('pools.fee')} —`, fill('pools.stratumShare', { p: `${pct(x.share)} %`, range: names[range] })].filter(Boolean).map(esc).join(' · ')}</small></div></div>
          ${x.website ? `<a class="ghost-btn small" href="${esc(x.website)}" target="_blank" rel="noopener noreferrer nofollow">${IC.ext}${esc(x.website.replace(/^https:\/\//, ''))}</a>` : ''}</div>`).join('')}</div>` : '';
    app.innerHTML = `${head(t('nav.pools'), t('pools.sub'), `<a class="primary-btn" href="/pools/new">${IC.plus}${t('pools.create')}</a>`)}
      <div class="metric-grid">
        ${metricWith('rate', t('m.hashrate'), rate(stats.hashrate), esc(t('pools.rateNote')))}
        ${metricWith('pie', t('pools.topNow'), leader ? `<span class="${leader.share > MAJORITY ? 'bad-text' : ''}">${pct(leader.share)} %</span>` : '—', leader ? esc(leader.name) : '')}
        ${metricWith('height', `${t('t.blocks')} (${esc(names[range])})`, num(shares.blocks), seconds && shares.blocks ? esc(fill('pools.blockEvery', { s: num(Math.round(seconds / shares.blocks)) })) : '')}
        ${metricWith('pool', t('pools.count'), num(listing.live + stratumList.length), esc(fill('pools.countNote', { c: num(listing.live), s: num(stratumList.length) })))}
      </div>
      ${leader && leader.share > MAJORITY && stats.network === 'mainnet' ? `<div class="notice">${esc(fill('pools.warn', { name: leader.name, p: pct(leader.share) }))}</div>` : ''}
      <div class="card split-card">
        <div class="card-header"><h2>${t('pools.split')}</h2><div class="seg" role="group" aria-label="${t('f.range')}">${SHARE_RANGES.map(([id]) => `<a href="/pools?range=${id}" class="${id === range ? 'active' : ''}">${esc(names[id])}</a>`).join('')}</div></div>
        ${shares.blocks ? `<div class="share-bar label-bar" role="img" aria-label="${t('pools.split')}">${segments}</div>` : ''}
        ${ranked.length ? `<div class="table-wrap"><table><thead><tr><th>${t('pools.name')}</th><th>${t('t.share')}</th><th class="num">${t('t.blocks')}</th><th class="num">${t('pools.hash')}</th><th class="num">${t('pools.fee')}</th></tr></thead><tbody>${body}</tbody></table></div>` : ''}
        ${shares.blocks ? `<p class="split-note">${t('pools.splitNote')}</p>` : emptyState('chart', t('charts.empty'))}
      </div>
      <div class="card list-card" id="all-pools">
        <div class="list-tools"><div class="tbar-l"><h2>${t('pools.contract')} <span class="hint">${num(showAll ? top.total : listing.live)}</span></h2><span class="card-meta">${t('pools.contractMeta')}</span></div>
          <div class="tbar-r"><form id="pool-find" role="search"><label class="find">${IC.search}<input name="q" type="search" value="${esc(query)}" placeholder="${t('pools.find')}" aria-label="${t('pools.find')}" spellcheck="false" autocomplete="off"></label></form></div></div>
        ${listing.items.length ? `<div class="table-wrap"><table><thead><tr><th class="rank">#</th><th>${t('pools.name')}</th><th class="num">${t('pools.fee')}</th><th class="num">${esc(fill('pools.shareIn', { range: names[range] }))}</th><th class="num c-sm">${t('t.blocks')}</th><th class="num c-md">${t('pools.minersCol')}</th><th class="c-md">${t('pool.server')}</th><th class="num c-lg">${t('pools.createdCol')}</th></tr></thead><tbody>${listRows}</tbody></table></div>`
    : emptyState('users', query ? esc(fill('pools.noMatch', { q: query })) : t('pools.none'))}
        ${hiddenNote || lastListPage > 1 ? `<div class="tbl-foot"><span>${hiddenNote}</span>${pagerNav('/pools', q, page, lastListPage, true, 'pgr pager')}</div>` : ''}
      </div>
      ${stratumCard}`;
    fitBars();
    $('pool-find').addEventListener('submit', (e) => {
      e.preventDefault();
      const p = new URLSearchParams(q);
      const text = e.target.elements.q.value.trim();
      if (text) p.set('q', text); else p.delete('q');
      p.delete('page');
      navigate(`/pools${p.toString() ? `?${p}` : ''}`);
    });
  }

  async function pageNewPool() {
    await refreshStats();
    const notice = poolsNotice();
    const [f2, f3, nameRegistry] = await Promise.all([poolFactory2(), poolFactory3(), poolNamesRegistry()]);
    app.innerHTML = `${head(t('pools.create'), t('pools.createSub'), `<a class="ghost-btn" href="/pools">← ${t('nav.pools')}</a>`)}${notice}
      <div class="card tool-card form-page"><form class="tool-form" id="pool-form">
          <label>${t('pools.fName')}<input name="name" maxlength="64" autocomplete="off" spellcheck="false"></label>
          <label>${t('pools.fUrl')}<input name="url" maxlength="128" autocomplete="off" spellcheck="false" inputmode="url"></label>
          <label>${t('pools.fFee')}<input name="fee" value="1" inputmode="decimal" autocomplete="off"></label>
          ${f2 || f3 ? `<label>${t('pools.fRelayer')}<input name="relayer" maxlength="42" autocomplete="off" spellcheck="false" placeholder="0x…"></label><p class="tool-note">${esc(t('pools.relayerHint'))}</p>` : ''}
          ${f3 ? `<label>${t('pools.fBond')}<input name="bond" value="100" inputmode="decimal" autocomplete="off"></label><p class="tool-note">${esc(t('pools.bondHint'))}</p>` : ''}
          <details><summary>${t('pools.advanced')}</summary>
            <label>${t('pools.fRound')}<input name="round" value="32" inputmode="numeric" autocomplete="off"></label>
            <label>${t('pools.fWindow')}<input name="window" value="16" inputmode="numeric" autocomplete="off"></label>
          </details>
          <div class="tool-actions"><button type="button" class="primary-btn" id="pool-create">${t('pools.create')}</button></div>
        </form><div class="tool-output hidden" id="pool-out"></div></div>
      ${f3 || !contracts.PoolFactory3 ? '' : `<div class="card tool-card form-page"><h2>${t('pools.v3Title')}</h2><p class="tool-hint">${esc(t('pools.v3Missing'))}</p>
        <p class="tool-note">${esc(t('prof.source'))}</p><div class="tool-actions"><button type="button" class="ghost-btn" id="pool-v3-deploy">${esc(t('pools.v3Deploy'))}</button></div><div class="tool-output hidden" id="pool-v3-out"></div></div>`}
      ${f2 || f3 || !contracts.PoolFactory2 ? '' : `<div class="card tool-card form-page"><h2>${t('pools.v2Title')}</h2><p class="tool-hint">${esc(t('pools.v2Missing'))}</p>
        <p class="tool-note">${esc(t('prof.source'))}</p><div class="tool-actions"><button type="button" class="ghost-btn" id="pool-v2-deploy">${esc(t('pools.v2Deploy'))}</button></div><div class="tool-output hidden" id="pool-v2-out"></div></div>`}
      ${nameRegistry || !contracts.PoolNames ? '' : `<div class="card tool-card form-page"><h2>${t('pools.namesTitle')}</h2><p class="tool-hint">${esc(t('pools.namesMissing'))}</p>
        <p class="tool-note">${esc(t('prof.source'))}</p><div class="tool-actions"><button type="button" class="ghost-btn" id="pool-names-deploy">${esc(t('pools.namesDeploy'))}</button></div><div class="tool-output hidden" id="pool-names-out"></div></div>`}
      <div class="card tool-card form-page"><h2>${t('pools.nextTitle')}</h2><ol class="steps-note"><li>${t('pools.next1')}</li><li>${t('pools.next2')}</li><li>${t('pools.next3')}</li></ol></div>`;
    if (notice) return;
    const form = $('pool-form');
    const factory = f3 ? factory3(f3) : f2 ? factory2(f2) : contract('PoolFactory');
    if ($('pool-v3-deploy')) {
      $('pool-v3-deploy').onclick = async () => {
        const b = $('pool-v3-deploy');
        const o = $('pool-v3-out');
        b.disabled = true;
        o.className = 'tool-output hidden';
        let tx = null;
        try {
          const c = await new ethers.ContractFactory(contracts.PoolFactory3.abi, contracts.PoolFactory3.bytecode, await signer()).deploy();
          tx = c.deploymentTransaction();
          showTx(o, 'sent', { tx });
          const r = await provider().waitForTransaction(tx.hash);
          if (!r?.status || !r.contractAddress) throw new Error(t('tool.failed'));
          showTx(o, 'done', { tx, block: r.blockNumber, note: t('pools.v3Deployed') }, `<dl class="tool-result"><dt>${esc(t('prof.address'))}</dt><dd><a class="hash" href="/address/${esc(r.contractAddress)}">${esc(r.contractAddress)}</a></dd></dl>`);
        } catch (err) { showTxError(o, err, tx); } finally { b.disabled = false; }
      };
    }
    let bondToDeposit = 0n;
    if ($('pool-v2-deploy')) {
      $('pool-v2-deploy').onclick = async () => {
        const b = $('pool-v2-deploy');
        const o = $('pool-v2-out');
        b.disabled = true;
        o.className = 'tool-output hidden';
        let tx = null;
        try {
          const c = await new ethers.ContractFactory(contracts.PoolFactory2.abi, contracts.PoolFactory2.bytecode, await signer()).deploy();
          tx = c.deploymentTransaction();
          showTx(o, 'sent', { tx });
          const r = await provider().waitForTransaction(tx.hash);
          if (!r?.status || !r.contractAddress) throw new Error(t('tool.failed'));
          showTx(o, 'done', { tx, block: r.blockNumber, note: t('pools.v2Deployed') }, `<dl class="tool-result"><dt>${esc(t('prof.address'))}</dt><dd><a class="hash" href="/address/${esc(r.contractAddress)}">${esc(r.contractAddress)}</a></dd></dl>`);
        } catch (err) { showTxError(o, err, tx); } finally { b.disabled = false; }
      };
    }
    if ($('pool-names-deploy')) {
      $('pool-names-deploy').onclick = async () => {
        const b = $('pool-names-deploy');
        const o = $('pool-names-out');
        b.disabled = true;
        o.className = 'tool-output hidden';
        let tx = null;
        try {
          const c = await new ethers.ContractFactory(contracts.PoolNames.abi, contracts.PoolNames.bytecode, await signer()).deploy();
          tx = c.deploymentTransaction();
          showTx(o, 'sent', { tx });
          const r = await provider().waitForTransaction(tx.hash);
          if (!r?.status || !r.contractAddress) throw new Error(t('tool.failed'));
          showTx(o, 'done', { tx, block: r.blockNumber, note: t('pools.namesDeployed') }, `<dl class="tool-result"><dt>${esc(t('prof.address'))}</dt><dd><a class="hash" href="/address/${esc(r.contractAddress)}">${esc(r.contractAddress)}</a></dd></dl>`);
        } catch (err) { showTxError(o, err, tx); } finally { b.disabled = false; }
      };
    }
    txButton($('pool-create'), $('pool-out'), (s) => {
      const v = Object.fromEntries(new FormData(form));
      if (!String(v.name ?? '').trim()) throw new Error(`${t('tool.missing')}: ${t('pools.fName')}`);
      const fee = Math.round(Number(String(v.fee).replace(',', '.')) * 100);
      const url = poolUrlInput(v.url);
      if (f3) {
        const relayer = String(v.relayer ?? '').trim() || ethers.ZeroAddress;
        if (!ethers.isAddress(relayer)) throw new Error(t('pools.fRelayer'));
        bondToDeposit = ethers.parseEther(String(v.bond ?? '').replace(',', '.').trim() || '0');
        if (bondToDeposit <= 0n) throw new Error(`${t('tool.missing')}: ${t('pools.fBond')}`);
        return factory3(f3, s).createPool(v.name.trim(), url, fee, Number(v.round), Number(v.window), relayer, bondToDeposit);
      }
      if (f2) {
        const relayer = String(v.relayer ?? '').trim() || ethers.ZeroAddress;
        if (!ethers.isAddress(relayer)) throw new Error(t('pools.fRelayer'));
        return factory2(f2, s).createPool(v.name.trim(), url, fee, Number(v.round), Number(v.window), relayer);
      }
      return contract('PoolFactory', s).createPool(v.name.trim(), url, fee, Number(v.round), Number(v.window));
    }, async (r) => {
      const log = r.logs.map((l) => { try { return factory.interface.parseLog(l); } catch { return null; } }).find((l) => l?.name === 'PoolCreated');
      // Version 3: the bond goes in right away, the server cannot commit a round without it (a second signature).
      if (log && f3 && bondToDeposit > 0n) {
        const deposit = await poolContract(log.args.pool, await signer()).depositBond({ value: bondToDeposit });
        const done = await deposit.wait();
        if (!done?.status) throw new Error(t('pool.bondFailed'));
      }
      if (log) setTimeout(() => navigate(`/pool/${log.args.pool}?created=1`), 1500);
      return `${t('pools.created')}: ${log?.args.pool ?? ''}`;
    });
  }

  const FEE_PAID_TOPIC = ethers.id('FeePaid(uint256)');
  const URL_CHANGED_TOPIC = ethers.id('UrlChanged(string)');
  const MINER_PAGE = PAGE;
  const DEVICE_PAGE = PAGE;

  /**
   * Connection instructions like large pools: server address, login name, password and ready-made commands for
   * common programs. The node's Stratum supports EthereumStratum/1.0.0 and ETHPROXY and the algorithm is standard Ethash.
   */
  /**
   * Asks the pool's own server which pool it mines for and on which Stratum port. A pool server often runs next to a
   * normal node, on another port. `serves` is true when the server names this pool, false when it names another one and
   * null when it does not answer (other software, offline, or the address is not an RPC endpoint).
   */
  async function poolServerCheck(url, pool = null) {
    url = safePoolUrl(url);
    if (!url) return { port: null, serves: null, other: null };
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'aether_poolInfo', params: [{ limit: 1 }] }), signal: AbortSignal.timeout(4000) });
      const info = (await r.json())?.result;
      const port = Number.isInteger(info?.stratumPort) && info.stratumPort > 0 && info.stratumPort < 65536 ? info.stratumPort : null;
      const named = ethers.isAddress(info?.address) ? info.address : null;
      const serves = !pool || !named ? null : named.toLowerCase() === pool.toLowerCase();
      return { port, serves, other: serves === false ? named : null };
    } catch { return { port: null, serves: null, other: null }; }
  }
  const poolStratumPort = async (url) => (await poolServerCheck(url)).port;

  function connectCard(address, url, p, check = {}, changedAt = null) {
    const reported = check.port ?? null;
    // The server address is optional; one with unusual characters gets a warning and no commands.
    if (url && !safePoolUrl(url)) return `<div class="card connect-card" id="connect"><div class="card-header"><h2>${t('pool.connect')}</h2><span class="badge bad">${t('pool.unverified')}</span></div><div class="error-box">${esc(t('pool.unsafeUrl'))}</div></div>`;
    url = safePoolUrl(url);
    const host = poolHost(url);
    if (!host) return `<div class="card connect-card" id="connect"><div class="card-header"><h2>${t('pool.connect')}</h2><span class="badge pending">${t('pools.noServerShort')}</span></div><p class="muted">${t('pool.noServer')}</p></div>`;
    const port = reported ?? STRATUM_PORTS[stats?.network] ?? 3333;
    const stratum = `stratum+tcp://${host}:${port}`;
    const who = t('mine.yourAddr');
    const user = `${who}.rig1`;
    const tools = [
      ['app', 'Quinvium', null],
      ['cli', 'quintium-miner', `quintium-miner --address ${who} --pool ${address} --node ${url} --worker rig1`],
      ['lol', 'lolMiner', `lolMiner --algo ETHASH --pool ${stratum} --user ${user}`],
      ['trex', 'T-Rex', `t-rex -a ethash -o ${stratum} -u ${who} -w rig1 -p x`],
      ['trm', 'TeamRedMiner', `teamredminer -a ethash -o ${stratum} -u ${user} -p x`],
      ['asic', t('pool.asic'), null],
    // The Quinvium app and quintium-miner ask the server for work over its RPC (aether_poolWork). A server that has not
    // confirmed it mines for this pool may speak only Stratum, so it gets only the Stratum programs.
    ].filter(([id]) => check.serves === true || (id !== 'app' && id !== 'cli'));
    const body = (id, command) => {
      if (id === 'app') return `<p>${t('pool.viaApp')}</p>`;
      if (id === 'asic') return `${kv([[t('pool.asicUrl'), `<span class="hash">${esc(stratum)}</span>`], [t('pool.asicWorker'), `<span class="hash">${esc(user)}</span>`], [t('pool.password'), '<span class="hash">x</span>']])}<p class="muted connect-note">${t('pool.asicNote')}</p>`;
      return `<div class="doc-code"><pre>${esc(command)}</pre>${copyBtn(command)}</div>`;
    };
    const badge = check.serves === true ? `<span class="badge ok">${t('pool.verified')}</span>`
      : check.serves === false ? `<span class="badge bad">${t('pool.mismatch')}</span>`
        : `<span class="badge pending">${t('pool.unverified')}</span>`;
    const note = check.serves === true ? t('pool.verifiedNote')
      : check.serves === false ? fill('pool.mismatchNote', { other: check.other })
        : t('pool.unverifiedNote');
    // A fresh change of the address is worth a look: a miner who knows the old server notices a takeover.
    const changed = changedAt && Date.now() / 1000 - changedAt < 7 * 86400 ? ` ${fill('pool.urlChanged', { ago: ago(changedAt) })}` : '';
    return `<div class="card connect-card" id="connect"><div class="card-header"><h2>${t('pool.connect')}</h2>${badge}</div>
      ${check.serves === false ? `<div class="error-box">${esc(note + changed)}</div>` : `<p class="muted connect-note">${esc(note + changed)}</p>`}
      ${kv([
        [t('pool.stratum'), `<span class="hash">${esc(stratum)}</span>${copyBtn(stratum)}`],
        [t('pool.login'), `<span class="hash">${esc(user)}</span><span class="muted">${t('pool.loginNote')}</span>`],
        [t('pool.password'), `<span class="hash">x</span><span class="muted">${t('pool.passwordNote')}</span>`],
        [t('pool.algo'), `Ethash<span class="muted">${t('pool.algoNote')}</span>`],
        [t('pool.payout'), esc(fill('pool.payoutNote', { fee: percent(p.feeBps), n: num(windowMinutes(p.roundBlocks, p.windowRounds)) }))],
      ])}
      <div class="seg connect-tabs" role="tablist" aria-label="${t('pool.software')}">${tools.map(([id, name], i) => `<button type="button" role="tab" data-tool="${id}" class="${i ? '' : 'active'}" aria-selected="${i ? 'false' : 'true'}">${esc(name)}</button>`).join('')}</div>
      ${tools.map(([id, , command], i) => `<div class="connect-body${i ? ' hidden' : ''}" data-tool-body="${id}">${body(id, command)}</div>`).join('')}
      <p class="muted connect-note">${esc(fill('pool.placeholderNote', { ph: t('mine.yourAddr') }))} ${t('pool.connectNote')}</p></div>`;
  }

  /** Overview and charts of one pool: two views of the same page. */
  const poolViews = (address, view) => `<div class="chart-toolbar"><div class="seg" role="group">${[['', t('pool.overview')], ['charts', t('pool.charts')]]
    .map(([id, label]) => `<a href="/pool/${esc(address)}${id ? `?view=${id}` : ''}" class="${view === id ? 'active' : ''}">${esc(label)}</a>`).join('')}</div></div>`;

  /** The pool over time: blocks, share of the network, hashrate, miners, shares, and how often and how much it paid out. */
  async function pagePoolCharts(address, q) {
    const range = CHART_RANGES.some(([id]) => id === q.get('range')) ? q.get('range') : '24h';
    const seconds = CHART_RANGES.find(([id]) => id === range)[1];
    const now = Math.floor(Date.now() / 1000);
    const [p, s] = await Promise.all([poolSummary(address), rpc('aether_poolSeries', [address, { from: seconds ? now - seconds : undefined, to: now, points: CHART_POINTS }]).catch(() => null)]);
    // A node older than 2.16.1 does not know the pool series yet.
    if (!s) { app.innerHTML = `${head(esc(p.name), t('pool.safe'))}${poolViews(address, 'charts')}<div class="card"><div class="chart-empty">${t('pool.c.unavailable')}</div></div>`; return; }
    const qu = (wei) => Number(BigInt(wei)) / 1e18;
    const amount = (v) => `${v.toLocaleString(locale(), { maximumFractionDigits: v < 1 ? 4 : 2 })} ${coin()}`;
    const small = (v) => (v === 0 ? '0' : v.toLocaleString(locale(), { maximumSignificantDigits: 2 }));
    const metrics = [
      ['blocks', t('pool.c.blocks'), (x) => x.blocks, (v) => num(Math.round(v))],
      ['share', t('pool.c.share'), (x) => (x.networkBlocks ? x.share * 100 : null), (v) => `${v.toLocaleString(locale(), { maximumFractionDigits: 1 })} %`],
      ['rate', t('pool.c.rate'), (x) => x.hashrate, (v) => rate(BigInt(Math.round(v)))],
      ['miners', t('pool.c.miners'), (x) => x.miners, (v) => num(Math.round(v))],
      ['shares', t('pool.c.shares'), (x) => x.shares, (v) => num(Math.round(v))],
      ['payouts', t('pool.c.payouts'), (x) => x.payouts, (v) => num(Math.round(v))],
      ['paid', t('pool.c.paid'), (x) => qu(x.paid), amount, small],
      ['income', t('pool.c.income'), (x) => qu(x.income), amount, small],
    ];
    const sum = (read) => s.items.reduce((total, x) => total + read(x), 0);
    const payouts = sum((x) => x.payouts);
    const span = s.to - s.from;
    const every = payouts ? span / payouts : null;
    const often = every === null ? '—' : every < 120 ? `${Math.round(every)} s` : every < 7200 ? `${Math.round(every / 60)} min` : `${(every / 3600).toLocaleString(locale(), { maximumFractionDigits: 1 })} h`;
    const names = { '1h': t('f.r1h'), '24h': t('f.r24h'), '7d': t('f.r7d'), '30d': t('f.r30d'), all: t('f.all') };
    const toolbar = `<div class="chart-toolbar"><div class="seg" role="group" aria-label="${t('f.range')}">${CHART_RANGES.map(([id]) => `<a href="/pool/${esc(address)}?view=charts&range=${id}" class="${id === range ? 'active' : ''}">${esc(names[id])}</a>`).join('')}</div></div>`;
    const totals = `<div class="metric-grid">
      ${metricWith('height', t('pool.c.blocks'), num(sum((x) => x.blocks)))}
      ${metricWith('txs', t('pool.c.payouts'), num(payouts), s.capped ? esc(t('pool.c.capped')) : '')}
      ${metricWith('supply', t('pool.c.paid'), amount(sum((x) => qu(x.paid))))}
      ${metricWith('clock', t('pool.c.every'), often)}</div>`;
    const body = !s.items.length ? `<div class="card"><div class="chart-empty">${t('charts.empty')}</div></div>`
      : `<div class="chart-grid">${metrics.map(([id, title]) => `<div class="card chart-card"><div class="card-header"><h2>${title}</h2><span class="chart-value" id="now-${id}"></span></div><div class="card-body"><div class="plot" id="plot-${id}"></div></div></div>`).join('')}</div>`;
    app.innerHTML = `${head(esc(p.name), t('pool.safe'))}${poolViews(address, 'charts')}${toolbar}${totals}${body}`;
    if (!s.items.length) return;
    const draw = () => {
      for (const [id,, read, format, tick] of metrics) {
        const box = $(`plot-${id}`);
        if (!box) return;
        lineChart(box, s.items, s.bucket, read, format, tick ? { tick } : {});
        const last = read(s.items.at(-1));
        $(`now-${id}`).textContent = last === null ? '' : format(last);
      }
    };
    draw();
    const resize = new ResizeObserver(() => { if (route().name === 'pool' && $('plot-blocks')) draw(); else resize.disconnect(); });
    resize.observe($('app'));
  }

  async function pagePool(address, q = new URLSearchParams()) {
    const version = ethers.isAddress(address) ? await poolVersion(address) : 0;
    if (!version) {
      app.innerHTML = `${head(t('nav.pools'))}<div class="error-box">${t('pool.notPool')}</div>`;
      return;
    }
    if (q.get('view') === 'charts') return pagePoolCharts(address, q);
    const c = poolContract(address);
    // The connected wallet decides only whether the operator's tools show; it is waited for together with the data.
    const wallet = walletKnown();
    const page = pageOf(q);
    const devicePage = Math.max(1, Number(q.get('dpage')) || 1);
    const search = String(q.get('miner') ?? '').trim();
    const sought = ethers.isAddress(search) ? search : null;
    // Everything the page shows is asked for at once. Only what depends on an earlier answer waits for it (the miners for the
    // pool's window, the rounds for the step count). Two slow parts do not hold the page: the check of the pool's own server
    // (another machine, up to 4 s when it is down) and each listed miner's work and payouts (three contract calls per miner,
    // on a busy node seconds for a full page). The page shows without them and fills them in when they come.
    const summary = poolSummary(address);
    const stepCount = c.stepCount();
    const urlRead = c.url();
    const serverCheck = urlRead.then((u) => poolServerCheck(u, address), () => ({}));
    const [p, operator, url, unsettled, reserved, opFee, , settled, info, live, fees, ranking, [relayer, gasRefunded, bond, bondHeld], urlLog, display, nameRegistry, minerList, rounds] = await Promise.all([
      summary, c.operator(), urlRead, c.unsettled(), c.reserved(), c.operatorOwed(), stepCount, c.settledSteps(),
      rpc('aether_addressInfo', [address]).catch(() => null),
      rpc('aether_poolInfo', [{ limit: DEVICE_PAGE, offset: (devicePage - 1) * DEVICE_PAGE, miner: sought ?? undefined }]).catch(() => null),
      rpc('aether_contractLogs', [address, FEE_PAID_TOPIC, 200, 0]).catch(() => ({ items: [] })),
      rpc('aether_pools', [{ query: address.toLowerCase(), limit: 1 }]).catch(() => null),
      version >= 2 ? Promise.all([c.relayer(), c.gasRefunded(), version >= 3 ? c.bond() : null, version >= 3 ? c.bondHeld() : null]) : [null, 0n, null, null],
      rpc('aether_contractLogs', [address, URL_CHANGED_TOPIC, 50, 0]).catch(() => ({ items: [] })),
      displayNameOf(address, version), poolNamesRegistry(),
      // Miners in the pool window by page: share counts from the chain, work and payouts directly from the contract only for the displayed ones.
      summary.then(async (s) => {
        const height = stats?.height ?? Number(await rpc('eth_blockNumber'));
        const windowBlocks = Number(s.roundBlocks) * Number(s.windowRounds);
        return rpc('aether_poolMiners', [address, Math.max(0, height - windowBlocks), { limit: MINER_PAGE, offset: (page - 1) * MINER_PAGE, miner: sought ?? undefined }]);
      }).catch(() => ({ items: [], total: 0, match: null })),
      stepCount.then((n) => {
        const steps = [];
        for (let i = Number(n) - 1; i >= 0 && i >= Number(n) - 8; i--) steps.push(c.steps(i).then((x) => ({ i, ...x.toObject() })));
        return Promise.all(steps);
      }),
    ]);
    await wallet;
    const urlChangedAt = urlLog.items.reduce((m, l) => Math.max(m, Number(l.timestamp) || 0), 0) || null;
    const listed = sought ? (minerList.match ? [minerList.match] : []) : minerList.items;
    const miners = listed.map((m, i) => ({ ...m, rank: m.rank ?? (page - 1) * MINER_PAGE + i + 1 }));
    const withdrawn = fees.items.reduce((sum, l) => sum + BigInt(l.data), 0n);
    const minersOwed = reserved > opFee ? reserved - opFee : 0n;
    // Only the node running this pool's server knows the connected devices.
    const local = live && live.address?.toLowerCase() === address.toLowerCase() ? live : null;
    const day = ranking?.items?.[0]?.address?.toLowerCase() === address.toLowerCase() ? ranking.items[0] : null;
    const unit = esc(coin());
    const isOperator = account && account.toLowerCase() === operator.toLowerCase();
    const created = q.get('created') === '1' && isOperator;
    // The operator sets the display name in the registry, for its fee and at most once every COOLDOWN seconds.
    const nameRules = isOperator && nameRegistry ? await Promise.all([poolNamesContract(nameRegistry).FEE(), poolNamesContract(nameRegistry).COOLDOWN()]).catch(() => null) : null;
    const nextName = nameRules && display?.changedAt ? display.changedAt + Number(nameRules[1]) : 0;
    const nameLocked = nextName > Date.now() / 1000;
    const minerPager = sought ? '' : pagerLinks(`/pool/${address}`, q, minerList.total, true);
    const devices = local?.devices ?? [];
    const devicePages = Math.max(1, Math.ceil((local?.deviceCount ?? 0) / DEVICE_PAGE));
    const deviceLink = (n) => { const x = new URLSearchParams(q); if (n > 1) x.set('dpage', n); else x.delete('dpage'); return `/pool/${address}${x.toString() ? `?${x}` : ''}`; };
    const devicePager = devicePages > 1 ? `<div class="pager">${devicePage > 1 ? `<a class="ghost-btn" href="${esc(deviceLink(devicePage - 1))}">${t('x.prev')}</a>` : ''}<span class="hint">${fill('x.page', { n: num(devicePage), of: num(devicePages) })}</span>${devicePage < devicePages ? `<a class="ghost-btn" href="${esc(deviceLink(devicePage + 1))}">${t('x.next')}</a>` : ''}</div>` : '';
    const windowMin = windowMinutes(p.roundBlocks, p.windowRounds);
    const minersLabel = Number.isFinite(windowMin) && windowMin > 0 ? esc(fill('pool.minersLast', { n: num(windowMin) })) : t('pool.minersNow');
    app.innerHTML = `${head(esc(display?.name || p.name), t('pool.safe'))}${display?.name ? `<p class="muted">${esc(fill('pool.contractName', { name: p.name }))}</p>` : ''}${poolViews(address, '')}
      ${created ? `<div class="card created-card"><h2>${t('pool.createdTitle')}</h2><ol class="steps-note"><li>${t('pool.after1')}</li><li>${t('pool.after2')}</li><li>${t('pool.after3')}</li>${url ? '' : `<li>${t('pool.after4')}</li>`}</ol></div>` : ''}
      <div class="metric-grid">
        ${metricWith('fee', t('pools.fee'), percent(p.feeBps))}
        ${metricWith('pie', t('pool.share24'), day && day.work ? `${(day.share * 100).toLocaleString(locale(), { maximumFractionDigits: 2 })} %` : '—', day ? esc(fill('pool.blocks24', { n: num(day.blocks) })) : '')}
        ${metricWith('users', minersLabel, num(minerList.total ?? miners.length), local ? esc(fill('pool.devicesSub', { n: num(local.workers ?? 0) })) : '')}
        ${metricWith('supply', t('pools.paid'), `${aet(p.totalPaid, 4)} ${unit}`, esc(fill('pool.windowSub', { n: num(windowMinutes(p.roundBlocks, p.windowRounds)) })))}
      </div>
      ${day && day.share > 0.5 ? `<div class="notice">${esc(fill('pool.majority', { share: `${(day.share * 100).toLocaleString(locale(), { maximumFractionDigits: 1 })} %` }))}</div>` : ''}
      <div class="pool-columns">
        <div class="pool-main">
          ${connectCard(address, url, p, {}, urlChangedAt)}
          <div class="card" id="pool-miners"><div class="card-header"><h2>${t('pool.miners')}</h2>
              <form class="table-tools" id="miner-find" role="search"><input class="table-search" name="miner" value="${esc(search)}" placeholder="${t('pool.findMiner')}" aria-label="${t('pool.findMiner')}" spellcheck="false" autocomplete="off"></form></div>
            <p class="muted card-note">${esc(fill('pool.minersSub', { n: num(windowMinutes(p.roundBlocks, p.windowRounds)) }))}${minerList.total ? ` · ${esc(fill('pool.minersTotal', { n: num(minerList.total) }))}` : ''}</p>
            ${miners.length ? `<div class="table-wrap"><table><thead><tr><th class="num">#</th><th>${t('pool.miner')}</th><th class="num">${t('pool.share')}</th><th class="num">${t('pool.sharesCol')}</th><th class="num">${t('pool.pendingAmount')}</th><th class="num">${t('pool.paidTo')}</th><th>${t('pool.lastShare')}</th></tr></thead><tbody>
              ${miners.map((m) => `<tr data-pool-miner="${esc(m.miner)}"><td class="num muted">${num(m.rank)}</td><td>${addrLink(m.miner)}</td><td class="num" data-cell="share">…</td><td class="num">${num(m.shares)}</td><td class="num" data-cell="pending">…</td><td class="num" data-cell="paid">…</td><td>${blockLink(m.last)}</td></tr>`).join('')}</tbody></table></div>${minerPager}`
    : `<div class="empty">${sought ? t('pool.minerNotFound') : t('pool.noMiners')}</div>`}
            ${sought ? `<div class="pager"><a class="ghost-btn" href="/pool/${esc(address)}">${t('pool.allMiners')}</a></div>` : ''}</div>
          ${local ? `<div class="card"><div class="card-header"><h2>${t('pool.devices')}</h2><span class="muted">${esc(fill('pool.devicesSub', { n: num(local.deviceCount ?? devices.length) }))}</span></div>
            ${devices.length ? `<div class="table-wrap"><table><thead><tr><th>${t('pool.miner')}</th><th>${t('pool.device')}</th><th class="num">${t('pool.hashrate')}</th><th>${t('pool.seen')}</th></tr></thead><tbody>
              ${devices.map((x) => `<tr><td>${addrLink(x.miner)}</td><td>${esc(x.worker || '—')}</td><td class="num">${rate(x.hashrate)}</td><td>${ago(x.seen)}</td></tr>`).join('')}</tbody></table></div>${devicePager}`
    : `<div class="empty">${t('pool.noDevices')}</div>`}</div>` : ''}
          ${rounds.length ? `<div class="card"><div class="card-header"><h2>${t('pool.rounds')}</h2></div><div class="table-wrap"><table><thead><tr><th>${t('pool.round')}</th><th>${t('pool.work')}</th><th>${t('pool.status')}</th></tr></thead><tbody>
            ${rounds.map((s) => `<tr><td>${num(s.round)}</td><td>${compact(s.work)}</td><td>${s.i < Number(settled) ? t('pool.settled') : t('pool.open')}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
        </div>
        <div class="pool-side">
          <div class="card tool-card"><h2>${t('pool.mine')}</h2>
            <form class="tool-form" id="miner-form"><label>${t('pool.lookup')}<input name="miner" value="${esc(account ?? '')}" autocomplete="off" spellcheck="false"></label>
              <div class="tool-actions"><button type="button" class="ghost-btn" id="miner-check">${t('pool.check')}</button><button type="button" class="primary-btn" id="miner-claim">${t('pool.claim')}</button></div>
            </form><div class="tool-output hidden" id="miner-out"></div></div>
          <div class="card">${kv([
            [t('t.address'), addrLink(address) + copyBtn(address)],
            [t('pool.operator'), `${addrLink(operator)}<span class="muted">${esc(fill('pool.operatorNote', { fee: percent(p.feeBps) }))}</span>`],
            [t('pool.server'), url ? `<span class="hash">${esc(url)}</span>` : t('pool.noServer')],
            // Plain text, not a link: anyone can set a website, and a link to a look-alike page would be phishing.
            display?.website && [t('pool.website'), `<span class="hash">${esc(display.website)}</span>`],
            local && [t('pool.payer'), `${addrLink(local.payer)}<span class="muted">${esc(fill('pool.payerNote', { value: `${aet(local.payerBalance, 4)} ${coin()}` }))}</span>`],
            relayer && [t('pool.relayer'), `${relayer === ethers.ZeroAddress ? '—' : addrLink(relayer)}<span class="muted">${esc(t('pool.relayerNote'))}</span>`],
          ])}</div>
          <div class="card"><div class="card-header"><h2>${t('pool.money')}</h2></div>${kv([
            [t('pool.rewards'), `${aet(info?.mined?.income ?? 0, 4)} ${unit}<span class="muted">${esc(fill('pool.rewardBlocks', { n: num(info?.mined?.blocks ?? 0) }))}</span>`],
            [t('pools.paid'), `${aet(p.totalPaid, 4)} ${unit}`],
            [t('pool.reserved'), `${aet(minersOwed, 4)} ${unit}`],
            [t('pool.waiting'), `${aet(unsettled, 4)} ${unit}`],
            [t('pool.feeTotal'), `${aet(withdrawn + opFee, 4)} ${unit}<span class="muted">${esc(fill('pool.feeParts', { owed: `${aet(opFee, 4)} ${coin()}`, withdrawn: `${aet(withdrawn, 4)} ${coin()}` }))}</span>`],
            version >= 2 && [t('pool.gasRefunded'), `${aet(gasRefunded, 4)} ${unit}`],
            version >= 3 && [t('pool.bond'), `${aet(bondHeld, 4)} ${unit}<span class="muted">${esc(fill('pool.bondNote', { bond: `${aet(bond, 4)} ${coin()}` }))}</span>`],
          ])}</div>
          ${isOperator ? `<div class="card tool-card"><h2>${t('pool.operator')}</h2><form class="tool-form" id="op-form">
            <label>${t('pool.server')}<input name="url" value="${esc(url)}" maxlength="128" autocomplete="off" spellcheck="false"></label>
            <div class="tool-actions"><button type="button" class="ghost-btn" id="op-url">${t('pool.setUrl')}</button><button type="button" class="primary-btn" id="op-fee"${opFee > 0n ? '' : ' disabled'}>${t('pool.feeWithdraw')} (${aet(opFee, 4)} ${esc(coin())})</button></div>
            ${relayer ? `<label>${t('pool.relayer')}<input name="relayer" value="${esc(relayer)}" maxlength="42" autocomplete="off" spellcheck="false"></label>
            <div class="tool-actions"><button type="button" class="ghost-btn" id="op-relayer">${t('pool.setRelayer')}</button></div>` : ''}
            ${version >= 3 ? `<label>${t('pool.bond')}<input name="bond" value="${esc(ethers.formatEther(bondHeld < bond ? bond - bondHeld : bond))}" inputmode="decimal" autocomplete="off"></label>
            <div class="tool-actions"><button type="button" class="ghost-btn" id="op-bond-in">${t('pool.depositBond')}</button><button type="button" class="ghost-btn" id="op-bond-out"${bondHeld > 0n ? '' : ' disabled'}>${t('pool.withdrawBond')}</button></div>` : ''}
          </form><div class="tool-output hidden" id="op-out"></div></div>` : ''}
          ${nameRules ? `<div class="card tool-card"><h2>${t('pool.displayName')}</h2><form class="tool-form" id="name-form">
            <label>${t('pool.displayName')}<input name="display" value="${esc(display?.name ?? '')}" maxlength="32" autocomplete="off" spellcheck="false"></label>
            <label>${t('pool.website')}<input name="website" value="${esc(display?.website ?? '')}" maxlength="96" autocomplete="off" spellcheck="false" inputmode="url" placeholder="https://…"></label>
            <p class="tool-note">${esc(t('pool.nameNote'))}</p>
            ${nameLocked ? `<p class="tool-note">${esc(fill('pool.nameNext', { date: new Date(nextName * 1000).toLocaleDateString(locale(), { dateStyle: 'long' }) }))}</p>` : ''}
            <div class="tool-actions"><button type="button" class="primary-btn" id="name-save"${nameLocked ? ' disabled' : ''}>${esc(fill('pool.setName', { fee: `${aet(nameRules[0], 2)} ${coin()}` }))}</button></div>
          </form><div class="tool-output hidden" id="name-out"></div></div>` : ''}
        </div>
      </div>`;
    const bindTools = (root) => root?.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => {
      root.querySelectorAll('[data-tool]').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', String(x === b)); });
      root.querySelectorAll('[data-tool-body]').forEach((x) => x.classList.toggle('hidden', x.dataset.toolBody !== b.dataset.tool));
    }));
    bindTools($('connect'));
    // The pool's server answered (or did not): the card gets its port and its verdict, the chosen program stays chosen.
    // Only this page's own card and rows: after a move to another pool they are gone, and nothing of this pool is written there.
    const card = $('connect');
    const minerRows = $('pool-miners');
    serverCheck.then((check) => {
      if (!card?.isConnected || !Object.values(check).some((v) => v !== null)) return;
      const chosen = card.querySelector('[data-tool].active')?.dataset.tool;
      card.outerHTML = connectCard(address, url, p, check, urlChangedAt);
      const fresh = $('connect');
      bindTools(fresh);
      if (chosen) fresh?.querySelector(`[data-tool="${chosen}"]`)?.click();
    });
    // Each listed miner's share of the window's work, what waits for it and what it was paid: filled in row by row.
    for (const m of miners) {
      Promise.all([c.windowWork(m.miner), c.pendingOf(m.miner), c.paidTo(m.miner)]).then(([[total, own], pending, paid]) => {
        const row = minerRows?.isConnected ? minerRows.querySelector(`tr[data-pool-miner="${m.miner}"]`) : null;
        if (!row) return;
        row.querySelector('[data-cell="share"]').textContent = percent(total > 0n ? Number((own * 10000n) / total) : 0);
        row.querySelector('[data-cell="pending"]').textContent = `${aet(pending, 4)} ${coin()}`;
        row.querySelector('[data-cell="paid"]').textContent = `${aet(paid, 4)} ${coin()}`;
      }, () => { /* the page has left, or the node did not answer: the row keeps its dots */ });
    }
    $('miner-find').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = e.target.elements.miner.value.trim();
      if (text && !ethers.isAddress(text)) { toast(esc(t('pool.lookup'))); return; }
      navigate(`/pool/${address}${text ? `?miner=${encodeURIComponent(text)}` : ''}`);
    });
    const out = $('miner-out');
    const minerAddress = () => {
      const a = $('miner-form').elements.miner.value.trim();
      if (!ethers.isAddress(a)) throw new Error(t('pool.lookup'));
      return a;
    };
    $('miner-check').onclick = async () => {
      try {
        const a = minerAddress();
        const [pending, [total, own], paid] = await Promise.all([c.pendingOf(a), c.windowWork(a), c.paidTo(a)]);
        const share = total > 0n ? Number((own * 10000n) / total) : 0;
        out.textContent = `${t('pool.pendingAmount')}: ${aet(pending, 6)} ${coin()}\n${t('pool.share')}: ${percent(share)}\n${t('pool.paidTo')}: ${aet(paid, 6)} ${coin()}`;
        out.className = 'tool-output';
      } catch (e) { out.textContent = errorText(e); out.className = 'tool-output bad'; }
    };
    const poolCall = (name) => ({ to: address, selector: c.interface.getFunction(name).selector, after: () => { if (route().name === 'pool') setTimeout(render, 1500); } });
    txButton($('miner-claim'), out, (s) => poolContract(address, s).claim(minerAddress()), () => '', poolCall('claim'));
    if (search) $('pool-miners')?.scrollIntoView({ block: 'start' });
    if (isOperator) {
      txButton($('op-url'), $('op-out'), (s) => poolContract(address, s).setUrl(poolUrlInput($('op-form').elements.url.value)), () => '');
      txButton($('op-fee'), $('op-out'), (s) => poolContract(address, s).withdrawFee(), () => '', poolCall('withdrawFee'));
      if (nameRules && !nameLocked) {
        txButton($('name-save'), $('name-out'), async (s) => {
          const f = $('name-form').elements;
          const name = f.display.value.trim();
          const website = f.website.value.trim();
          if (!validDisplayName(name)) throw new Error(t('pool.nameRule'));
          if (!validWebsite(website)) throw new Error(errorText({ revert: { name: 'InvalidWebsite' } }));
          return poolNamesContract(nameRegistry, s).setName(await poolFactoryOf(version), address, name, website, { value: nameRules[0] });
        }, () => { setTimeout(() => { if (route().name === 'pool') render(); }, 1500); return ''; });
      }
      if (relayer) {
        txButton($('op-relayer'), $('op-out'), (s) => {
          const a = $('op-form').elements.relayer.value.trim() || ethers.ZeroAddress;
          if (!ethers.isAddress(a)) throw new Error(t('pool.relayer'));
          return poolContract(address, s).setRelayer(a);
        }, () => '');
      }
      if (version >= 3) {
        const amount = () => {
          const v = ethers.parseEther(String($('op-form').elements.bond.value).replace(',', '.').trim() || '0');
          if (v <= 0n) throw new Error(`${t('tool.missing')}: ${t('pool.bond')}`);
          return v;
        };
        const after = () => { setTimeout(() => { if (route().name === 'pool') render(); }, 1500); return ''; };
        txButton($('op-bond-in'), $('op-out'), (s) => poolContract(address, s).depositBond({ value: amount() }), after);
        txButton($('op-bond-out'), $('op-out'), async (s) => {
          // More than the pool holds now is taken as all of it (the page may show an older amount).
          const want = amount();
          const held = await poolContract(address).bondHeld();
          return poolContract(address, s).withdrawBond(want > held ? held : want);
        }, after);
      }
    }
  }

  function pageApi(section) {
    window.AetherDocs.render({ app, lang, rpcBase, stats, contracts, rpc, esc, head, copyBtn, section, headOpts: { icon: 'book', crumb: t(section === 'rest' ? 'nav.apiTop' : 'nav.api') } });
  }

  /** The pending transaction queue by page. Each shows whether it will enter the next block and, if not, why. */
  async function pageMempool(q = new URLSearchParams()) {
    app.innerHTML = skeleton();
    const order = q.get('order') === 'time' ? 'time' : 'fee';
    const res = await rpc('aether_mempool', [{ limit: PAGE, offset: (pageOf(q) - 1) * PAGE, order }]);
    const size = res.bytes >= 1048576 ? `${(res.bytes / 1048576).toLocaleString(locale(), { maximumFractionDigits: 1 })} <em>MB</em>` : `${(res.bytes / 1024).toLocaleString(locale(), { maximumFractionDigits: 1 })} <em>KB</em>`;
    const seg = (id, label) => `<a href="${esc(withParam('/mempool', q, 'order', id, 'fee'))}" class="${order === id ? 'active' : ''}">${label}</a>`;
    const state = (x) => {
      if (x.waitingFor !== null) return `<span class="badge pending">${esc(fill('mp.gap', { n: num(x.waitingFor) }))}</span>`;
      if (x.underpriced) return `<span class="badge pending">${t('mp.low')}</span>`;
      return `<span class="badge ok">${t('mp.ready')}</span>`;
    };
    const stalled = res.total > 0 && stats && BigInt(stats.hashrate ?? 0) === 0n;
    app.innerHTML = `${head(t('nav.mempool'), t('mp.sub'))}
      ${stalled ? `<div class="notice">${t('tx.noMiner')}</div>` : ''}
      <div class="metric-grid">
        ${metricWith('pending', t('mp.count'), num(res.total), esc(fill('mp.countSub', { max: num(res.max) })))}
        ${metricWith('size', t('mp.size'), size)}
        ${metricWith('gas', t('mp.tip'), res.tips ? `${gwei(res.tips.median)} <em>gwei</em>` : '—', res.tips ? esc(fill('mp.tipRange', { min: gwei(res.tips.min), max: gwei(res.tips.max) })) : '')}
        ${metricWith('clock', t('mp.oldest'), res.oldest ? ago(res.oldest) : '—')}
      </div>
      <div class="card"><div class="card-header"><div class="seg">${seg('fee', t('mp.byFee'))}${seg('time', t('f.newest'))}</div></div>
        ${res.items.length ? `<div class="table-wrap"><table><thead><tr><th>${t('t.hash')}</th><th>${t('mp.waiting')}</th><th>${t('t.from')}</th><th>${t('t.to')}</th><th class="num">${t('t.value')}</th><th class="num">${t('mp.tipCol')}</th><th>${t('mp.state')}</th></tr></thead><tbody>
          ${res.items.map((x) => `<tr class="rowlink" data-href="/tx/${esc(x.hash)}"><td>${txLink(x.hash)}</td><td>${ago(x.addedAt)}</td><td>${addrLink(x.from)}</td><td>${x.to ? addrLink(x.to) : '—'}</td><td class="num">${aet(x.value, 4)} ${esc(coin())}</td><td class="num">${gwei(x.tip)}</td><td>${state(x)}</td></tr>`).join('')}
        </tbody></table></div>` : `<div class="empty">${t('x.empty')}</div>`}
        ${pagerLinks('/mempool', q, res.total, true)}</div>`;
  }

  async function pageRich(q = new URLSearchParams()) {
    app.innerHTML = skeleton();
    const r = await rpc('aether_richList', [TOP]);
    const supply = big(stats?.supply ?? 1) || 1n;
    const unit = esc(coin());
    const share = (v) => Number((big(v) * 1000000n) / supply) / 10000;
    const all = r.items.map((x, i) => ({ ...x, rank: i + 1, share: share(x.balance) }));
    const top10 = all.slice(0, 10).reduce((sum, x) => sum + x.share, 0);
    const max = all[0]?.share || 1;
    const holders = Number(stats?.holders ?? r.accounts ?? all.length);
    const pct = (v) => `${v.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
    const rows = (list) => `<div class="table-wrap"><table><thead><tr><th class="rank">#</th><th>${t('t.address')}</th><th class="num">${t('t.balance')}</th><th>${t('rich.shareCol')}</th></tr></thead><tbody>
      ${list.map((x) => `<tr class="rowlink" data-href="/address/${esc(x.address)}"><td class="rank">${rankN(x.rank)}</td><td><span class="who">${avatar(x.address)}<a class="hash mono" href="/address/${esc(x.address)}">${esc(labelOf(x.address) ?? (innerWidth > 1100 ? x.address : short(x.address, 8)))}</a></span></td>
        <td class="num"><b>${aet(x.balance, 4)}</b> ${unit}</td><td>${`<span class="cellbar"><span>${pct(x.share)}</span><span class="mini wide" aria-hidden="true"><i style="width:${Math.max(1.5, (x.share / max) * 100).toFixed(1)}%"></i></span></span>`}</td></tr>`).join('')}</tbody></table></div>`;
    const page = Math.min(pageOf(q), lastPage(all.length));
    const first = (page - 1) * PAGE;
    const largest = all[0];
    app.innerHTML = `${head(t('nav.richlist'), t('rich.sub'))}
      <div class="metric-grid">
        ${metricWith('supply', t('rich.mined'), `${aet(stats?.supply ?? 0, 0)} <em>${unit}</em>`, esc(fill('rich.minedNote', { reward: `${aet(stats?.reward ?? 0, 0)} ${coin()}` })))}
        ${metricWith('wallet', t('rich.holders'), num(holders), esc(t('rich.holdersNote')))}
        ${metricWith('pie', t('rich.top10'), pct(top10), `<span class="meter"><i style="width:${Math.min(100, top10).toFixed(1)}%"></i></span> ${esc(t('rich.top10Note'))}`)}
        ${metricWith('users', t('rich.largest'), largest ? `${aet(largest.balance, 2)} <em>${unit}</em>` : '—', largest ? `<a href="/address/${esc(largest.address)}">${esc(labelOf(largest.address) ?? short(largest.address, 6))}</a>` : '')}
      </div>
      <div class="card list-card">
        <div class="list-tools"><div class="tbar-l">${findBox('rich-find', t('rich.find'))}</div><div class="tbar-r"><span class="count" id="rich-count">${fill('rich.topOf', { n: `<b>${num(all.length)}</b>`, of: num(holders) })}</span><span id="rich-pages">${pagerTop('/richlist', q, all.length, true)}</span></div></div>
        <div id="rich-table">${rows(all.slice(first, first + PAGE))}</div>
        <div id="rich-foot">${pagerLinks('/richlist', q, all.length, true)}</div>
      </div>`;
    const input = $('rich-find');
    input.addEventListener('input', () => {
      const f = input.value.trim().toLowerCase();
      const found = f ? all.filter((x) => x.address.toLowerCase().includes(f) || String(labelOf(x.address) ?? '').toLowerCase().includes(f)) : null;
      $('rich-table').innerHTML = !found ? rows(all.slice(first, first + PAGE)) : found.length ? rows(found) : emptyState('search', t('rich.noneFound'));
      $('rich-pages').hidden = !!found;
      $('rich-foot').hidden = !!found;
      fillNames($('rich-table')).catch(() => {});
    });
    // A whole address leads straight to its page, also when it is not among the largest.
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && ethers.isAddress(input.value.trim())) navigate(`/address/${input.value.trim()}`); });
  }

  const PEER_PAGE = 10;
  async function pageNetwork(q = new URLSearchParams()) {
    app.innerHTML = skeleton();
    // An older node does not know aether_endpoints, aether_signals or aether_watch; the page then leaves out what it cannot show.
    const [s, peers, ends, sig, w] = await Promise.all([rpc('aether_stats'), rpc('aether_peers'), rpc('aether_endpoints').catch(() => null),
      rpc('aether_signals').catch(() => null), rpc('aether_watch').catch(() => null)]);
    if (route().name !== 'network') return;
    const url = (u) => `<span class="hash">${esc(u)}</span>${copyBtn(u)}`;
    const rpcRows = [['RPC', url(rpcBase)]];
    for (const u of ends?.lan ?? []) if (u !== rpcBase) rpcRows.push([t('net.rpcLan'), url(u)]);
    if (ends?.public && ends.public !== rpcBase) rpcRows.push([t(ends.access?.nat === 'double' ? 'net.rpcPublicFwd' : 'net.rpcPublic'), url(ends.public)]);
    if (ends && !ends.restricted && !ends.lan.length) rpcRows.push([t('net.rpcLan'), `<span class="muted">${t('net.rpcOnlyHere')}</span>`]);
    const netName = String(s.network ?? '').charAt(0).toUpperCase() + String(s.network ?? '').slice(1);
    // Live while blocks keep coming; a node that is catching up or has had no block for a long while says so instead.
    const target = Number(s.blockTimeTarget ?? 15);
    const state = s.syncing ? badge('pending', esc(t('net.syncing')), 'clock') : Number(s.tipAge ?? 0) > Math.max(600, target * 40) ? badge('pending', esc(t('net.waiting')), 'clock') : badge('ok', esc(t('net.live')), 'check');
    const info = `<div class="card net-info"><div class="card-header"><h2>${esc(netName)}</h2>${state}</div>
      ${kv([['Chain ID', `<b>${esc(String(s.chainId))}</b>${copyBtn(String(s.chainId))}<span class="muted hash">0x${Number(s.chainId).toString(16)}</span>`], ...rpcRows,
        [t('net.currency'), `${esc(coin())}<span class="muted">${esc(fill('net.decimals', { n: 18 }))}</span>`],
        [t('net.genesis'), `<span class="hash">${esc(short(s.genesisHash, 22))}</span>`], [t('net.thisNode'), esc(s.version)], [t('nh.peers'), num(s.peers)],
        [t('net.blockTime'), `${esc(fill('net.target', { s: target }))}<span class="muted">${esc(t('net.adjusts'))}</span>`]])}
      ${rpcRows.length > 1 ? `<p class="muted">${t('net.rpcHint')}</p>` : ''}</div>`;
    // Who serves this page's data, and the visitor's own node. Only on a public domain; in the app and on a node the page uses that node.
    const source = rpcBase === userNode ? 'net.srcOwn' : isLocal(rpcBase) ? 'net.srcLocal' : NODES.includes(rpcBase) ? 'net.srcMain' : 'net.srcCommunity';
    const serve = EXPECT ? `<div class="card serve-card"><div class="card-header"><h2>${esc(t('net.nodes'))}</h2></div>
        <div class="serve-grid two">
          <div class="serve-tile"><span>${esc(t('net.readsFrom'))}</span><strong class="hash">${esc(new URL(rpcBase).host)}</strong><small>${esc(t(source))}</small></div>
          <div class="serve-tile"><span>${esc(t('net.communityOnline'))}</span><strong id="community-live">…</strong><small>${esc(t('net.communityNote'))}</small></div>
        </div>
        <div class="serve-tile serve-cta"><span>${esc(t('net.keepTitle'))}</span><p>${esc(t('net.keepShort'))}</p><a class="text-link" href="https://quinvium.com/download/">${esc(t('net.getApp'))} →</a></div>
        <details class="own-node"${userNode ? ' open' : ''}><summary>${esc(t('net.ownSummary'))}</summary>
          <form class="inline-search" id="own-node"><input name="url" placeholder="https://node.example.org" value="${esc(userNode ?? '')}" aria-label="${esc(t('net.ownNode'))}" autocomplete="off" spellcheck="false"><button type="submit" class="primary-btn">${esc(t('net.ownSave'))}</button>${userNode ? `<button type="button" class="ghost-btn" id="own-reset">${esc(t('net.ownReset'))}</button>` : ''}</form>
          <p class="tool-note">${esc(t('net.ownHint'))}</p></details></div>` : '';
    // Fork signalling (docs/GOVERNANCE.md).
    const rows = sig ? sig.signals.map((x) => `<tr><td><b>QIP-${num(x.qip)}</b></td><td class="num">${num(x.blocks)}</td><td class="num">${(x.share * 100).toFixed(1)} %</td><td class="num">${num(x.miners)}</td></tr>`).join('') : '';
    const signals = sig ? `<div class="card sig-card"><div class="card-header"><h2>${t('sig.title')}</h2></div>
        <p class="muted">${fill('sig.sub', { n: num(sig.blocks) })}</p>
        <div class="serve-grid two"><div class="serve-tile"><span>${t('sig.checked')}</span><strong>${num(sig.blocks)}</strong></div><div class="serve-tile"><span>${t('sig.count')}</span><strong>${num(sig.signals.length)}</strong></div></div>
        ${rows ? `<div class="table-wrap"><table><thead><tr><th>${t('sig.proposal')}</th><th class="num">${t('t.blocks')}</th><th class="num">${t('t.share')}</th><th class="num">${t('sig.miners')}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="muted">${t('sig.none')}</p>`}
        <a class="text-link card-end" href="https://github.com/Lakylife/quinvium/blob/main/docs/GOVERNANCE.md" rel="noopener">${t('sig.how')} →</a></div>` : '';
    // Two cards side by side have the same height; a card without its pair takes the whole width.
    const pair = (a, b) => (a && b ? `<div class="two-col net-pair">${a}${b}</div>` : a || b);
    const lede = `${fill('net.lede', { name: `Quinvium ${s.network}` })}${peers.some((p) => p.address) ? '' : ` ${t('net.ledeIds')}`}`;
    app.innerHTML = `${head(t('net.title'), esc(lede), `<button class="primary-btn" id="add-net">${IC.plus}${t('wallet.add')}</button>`, { crumb: t('foot.status') })}
      ${pair(info, w ? watchCard(w) : '')}${peerCard(peers, s.height, q)}${pair(serve, signals)}`;
    fitBars();
    $('add-net').onclick = () => addNetwork().catch((e) => toast(esc(e.message)));
    if (EXPECT) {
      // Which of the known community nodes answer right now, on this chain; the dead ones are forgotten.
      const known = [...community];
      Promise.all(known.map(async (u) => ((await sameChain(u)) && (await post(u, 'eth_blockNumber').then((h) => h != null).catch(() => false))))).then((alive) => {
        const live = known.filter((_, i) => alive[i]);
        community = community.filter((u) => !known.includes(u) || live.includes(u));
        store.set(COMMUNITY_KEY, JSON.stringify(community));
        if ($('community-live')) $('community-live').textContent = fill('net.communityOf', { n: num(live.length), total: num(known.length) });
      });
      $('own-node').onsubmit = async (e) => {
        e.preventDefault();
        const url = String(new FormData(e.target).get('url') ?? '').trim().replace(/\/+$/, '').toLowerCase();
        const ok = USER_NODE_URL.test(url) && await Promise.all([post(url, 'eth_chainId'), post(url, 'eth_getBlockByNumber', ['0x0', false])])
          .then(([id, block]) => Number(BigInt(id)) === EXPECT.chainId && String(block?.hash).toLowerCase() === EXPECT.genesis.toLowerCase()).catch(() => false);
        if (!ok) { toast(esc(t('net.ownBad'))); return; }
        store.set(USER_NODE_KEY, url);
        store.del('aether.rpc');
        location.reload();
      };
      if ($('own-reset')) $('own-reset').onclick = () => { store.del(USER_NODE_KEY); store.del('aether.rpc'); location.reload(); };
    }
  }

  const PEER_VERSIONS = 4;   // more groups than this are folded into Other, so the colours stay distinguishable
  const versionOfAgent = (agent) => String(agent ?? '').replace(/^quin[tv]ium-node\//, 'v');
  /**
   * Versions of the connected nodes, the most common first. Releases of the newest line are shown one by one; an older line is one
   * group (v2.16.x) with its releases listed under it, and what does not fit goes to Other.
   */
  function peerGroups(list) {
    const counts = new Map();
    for (const p of list) { const v = versionOf(p.agent) ?? versionOfAgent(p.agent); counts.set(v, (counts.get(v) ?? 0) + 1); }
    const line = (v) => (/^\d+\.\d+\./.test(v) ? v.split('.').slice(0, 2).join('.') : null);
    const newest = newestVersion([...counts.keys()].filter((v) => /^\d+\.\d+\.\d+$/.test(v)));
    const top = newest ? line(newest) : null;
    const groups = new Map();
    for (const [v, n] of counts) {
      const l = line(v);
      const key = l && l !== top ? `v${l}.x` : /^\d/.test(v) ? `v${v}` : v || '?';
      const g = groups.get(key) ?? { v: key, n: 0, parts: [] };
      g.n += n;
      g.parts.push([v, n]);
      groups.set(key, g);
    }
    const byCount = [...groups.values()].sort((a, b) => b.n - a.n || b.v.localeCompare(a.v, 'en', { numeric: true }));
    for (const g of byCount) g.parts.sort((a, b) => b[1] - a[1]);
    const fold = byCount.length > PEER_VERSIONS;
    const shown = (fold ? byCount.slice(0, PEER_VERSIONS - 1) : byCount).map((g) => ({ v: g.v, n: g.n, more: g.parts.length > 1 ? g.parts.map(([v, n]) => `${v} · ${num(n)}`).join(', ') : '' }));
    if (fold) {
      const rest = byCount.slice(PEER_VERSIONS - 1).flatMap((g) => g.parts).sort((a, b) => b[1] - a[1]);
      shown.push({ v: t('net.other'), n: rest.reduce((sum, [, n]) => sum + n, 0), more: rest.map(([v, n]) => `${v} · ${num(n)}`).join(', ') });
    }
    shown.forEach((g, i) => { g.slot = i + 1; });
    return { shown, newest, top };
  }
  /** Connected nodes by pages, the furthest ahead first; the versions they run and whether each one is at the newest block. */
  function peerCard(peers, height, q) {
    const list = [...peers].sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
    const { shown, top } = peerGroups(list);
    const share = (n) => `${Math.round((n / (list.length || 1)) * 100)} %`;
    const pages = Math.max(1, Math.ceil(list.length / PEER_PAGE));
    const page = Math.min(pageOf(q), pages);
    const first = (page - 1) * PEER_PAGE;
    const lag = (p) => Math.max(0, height - (p.height ?? 0));
    const behind = list.filter((p) => lag(p) > 0);
    const far = behind.filter((p) => lag(p) > 2).length;
    const sync = (p) => (lag(p) ? badge('pending', esc(fill(lag(p) === 1 ? 'net.behindOne' : 'net.behind', { n: num(lag(p)) }))) : badge('ok', t('net.inSync'), 'check'));
    const older = top && list.some((p) => { const v = versionOf(p.agent); return v && v.split('.').slice(0, 2).join('.') !== top; });
    const versions = list.length ? `<div class="peer-versions">
        <div class="share-bar label-bar" role="img" aria-label="${esc(shown.map((x) => `${x.v} ${num(x.n)}`).join(', '))}">${shown.map((x) => `<i class="series-${x.slot}" style="flex:${x.n} 1 0" title="${esc(x.v)}: ${num(x.n)} · ${share(x.n)}"><span>${num(x.n)}</span></i>`).join('')}</div>
        <div class="table-wrap"><table><thead><tr><th>${t('net.version')}</th><th class="num">${t('net.nodesCol')}</th><th class="num">${t('t.share')}</th></tr></thead><tbody>
        ${shown.map((x) => `<tr><td><div class="share-name"><i class="series-dot series-${x.slot}"></i><div><b>${esc(x.v)}</b>${x.more ? `<small>${esc(x.more)}</small>` : ''}</div></div></td><td class="num">${num(x.n)}</td><td class="num">${share(x.n)}</td></tr>`).join('')}</tbody></table></div>
        ${older ? `<p class="peer-note">${esc(fill('net.oldNote', { v: top }))}</p>` : ''}
        <div class="serve-grid two peer-facts"><div class="serve-tile"><span>${t('net.atNewest')}</span><strong>${fill('net.communityOf', { n: num(list.length - behind.length), total: num(list.length) })}</strong><small>${t('net.nodesInSync')}</small></div>
          <div class="serve-tile"><span>${t('net.behindTitle')}</span><strong>${num(behind.length)}</strong><small>${behind.length ? esc(far ? fill('net.farBehind', { n: num(far) }) : t('net.catchingUp')) : t('net.noneBehind')}</small></div></div></div>` : '';
    return `<div class="card peer-card"><div class="card-header"><h2>${t('net.peersTitle')} <span class="hint">${num(list.length)}</span></h2>${pagerNav('/network', q, page, pages, true)}</div>
      <div class="peer-grid${versions ? '' : ' single'}">${versions}
      <div class="table-wrap"><table><thead><tr><th>${list.some((p) => p.address) ? t('t.address') : t('net.nodeId')}</th><th>${t('net.version')}</th><th class="num">${t('m.height')}</th><th>${t('net.sync')}</th></tr></thead><tbody>
      ${list.slice(first, first + PEER_PAGE).map((p) => `<tr><td class="hash mono">${esc(p.address ?? short(p.id ?? '', 16))}</td><td>${esc(p.agent ?? '—')}</td><td class="num"><a href="/block/${Number(p.height ?? 0)}">${num(p.height ?? 0)}</a></td><td>${sync(p)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">—</td></tr>'}</tbody></table></div></div></div>`;
  }

  /** The network watch as a short list of checks: green when all is well, amber when something needs a look. */
  function watchCard(w) {
    const c = w.chain;
    const site = w.sites;
    const siteText = !site ? t('watch.siteOff') : site.checkedAt === null ? t('watch.siteWait') : site.ok ? t('watch.siteOk') : fill('watch.siteChanged', { n: num(site.changed.length) });
    const warn = [];
    if (c?.minority) warn.push(t('watch.minority'));
    if (nodeCheck.outliers.length) warn.push(fill('watch.explorerNodes', { list: nodeCheck.outliers.map((u) => new URL(u).host).join(', ') }));
    const changed = site?.changed?.length ? `<ul class="watch-list">${site.changed.map((x) => `<li><span class="hash">${esc(x.url)}</span></li>`).join('')}</ul>` : '';
    const mark = { ok: '<path d="M6 12.5l4 4 8-9"/>', warn: '<path d="M12 7v6M12 17v.01"/>', idle: '<path d="M7 12h10"/>' };
    const check = (state, value, label) => `<li class="check ${state}"><span class="check-icon" aria-hidden="true">${STAT_ICON(mark[state])}</span><div><strong>${value}</strong><small>${label}</small></div></li>`;
    const state = (ok, known = true) => (!known ? 'idle' : ok ? 'ok' : 'warn');
    return `<div class="card watch-card"><div class="card-header"><h2>${t('watch.title')}</h2></div>
      ${warn.map((x) => `<p class="notice">${esc(x)}</p>`).join('')}
      <ul class="checks">
        ${check(state(c && c.agree === c.checked, Boolean(c?.checked)), c ? `${num(c.agree)} / ${num(c.checked)}` : '—', t('watch.peers'))}
        ${check(state(c && !c.differ, Boolean(c)), c ? num(c.differ) : '—', t('watch.differ'))}
        ${check(state(c && !c.incidents.length, Boolean(c)), c ? num(c.incidents.length) : '—', t('watch.incidents'))}
        ${check(state(site?.ok, Boolean(site && site.checkedAt !== null)), esc(siteText), t('watch.sites'))}
      </ul>${changed}<p class="muted watch-note">${t('watch.sub')}</p></div>`;
  }

  // ------------------------------------------------------------- tokeny a most
  const TOKEN_ABI = ['function name() view returns (string)', 'function symbol() view returns (string)', 'function decimals() view returns (uint8)', 'function totalSupply() view returns (uint256)',
    'function balanceOf(address) view returns (uint256)', 'function allowance(address,address) view returns (uint256)', 'function approve(address,uint256) returns (bool)'];
  const HISTORY_BLOCKS = 9000;     // the node returns logs from at most 10,000 blocks at a time
  const BRIDGE_DOMAIN = ethers.id('AetherBridge.v1');
  const BECH32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  const BTC_PREFIX = { mainnet: 'bc', testnet: 'tb', regtest: 'bcrt' };
  let deployments = null;

  /** Bridge and token contract addresses for the network the page is connected to. */
  async function deployment() {
    if (!stats) await refreshStats();
    deployments ??= await fetch('/deployments.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    const d = deployments[stats.chainId] ?? null;
    for (const [address, label] of [[d?.swap?.router, 'Swap Router'], [d?.swap?.factory, 'Swap Factory'], [d?.registry, 'Token Registry'], [d?.gateway, 'Bridge Gateway']]) {
      if (address) extraLabels.set(address.toLowerCase(), label);
    }
    // Address labels only. The verified factories supply contract pool membership, fees and statistics.
    for (const [address, name] of Object.entries(d?.contractPoolLabels ?? {})) {
      if (ethers.isAddress(address) && name) extraLabels.set(address.toLowerCase(), String(name));
    }
    for (const p of Array.isArray(d?.stratumPools) ? d.stratumPools : []) {
      if (!p?.name || !ethers.isAddress(p.address ?? '')) continue;
      const website = /^https:\/\//.test(p.website ?? '') ? p.website : null;
      stratumPools.set(p.address.toLowerCase(), { name: String(p.name), website, account: p.login === 'account', fee: p.fee ? String(p.fee) : null, payout: p.payout ? String(p.payout) : null });
      extraLabels.set(p.address.toLowerCase(), String(p.name));
    }
    return d;
  }

  function units(value, decimals, digits = 8) {
    const [whole, frac = ''] = ethers.formatUnits(value, decimals).split('.');
    const shown = frac.slice(0, digits).replace(/0+$/, '');
    return `${BigInt(whole).toLocaleString(locale())}${shown ? `${(1.5).toLocaleString(locale())[1]}${shown}` : ''}`;
  }

  const tokenBadge = (kind) => `<span class="badge ${['ok', 'pending', ''][kind] ?? ''}">${t(`tokens.kind${kind}`)}</span>`;
  const COIN_ICON = '<svg class="coin-icon" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#FFCD02"/><path fill="#0B1622" d="M28.19 35.31L29.82 37.13L35.52 43.07L41.75 49.92L49.85 49.92L41.99 41.06L37.63 36.22L37.01 35.69L36.62 35.45L36.05 35.31L31.02 35.31L30.97 35.26L30.87 35.31L29.92 35.31L29.87 35.26L29.77 35.31ZM32.26 12.35L31.16 12.35L30.68 12.45L30.01 12.64L29.34 12.97L22.97 17.14L16.3 21.65L15.68 22.08L15.35 22.46L14.91 23.04L14.39 24.04L14.29 24.43L14.15 25.15L14.15 39L14.34 40.05L14.77 41.11L15.2 41.68L16.06 42.54L20.81 45.71L28.91 51.07L29.68 51.46L30.59 51.65L32.02 51.6L32.6 51.46L33.41 51.07L38.25 47.58L34.56 43.45L34.42 43.5L32.41 44.94L31.88 45.23L31.64 45.32L30.97 45.32L30.39 45.08L24.79 41.25L21.24 38.9L20.76 38.37L20.47 37.8L20.28 37.08L20.28 27.4L20.38 26.97L20.62 26.39L20.81 26.15L21.38 25.58L28.19 21.07L30.92 19.25L31.59 19.06L31.88 19.06L32.41 19.2L33.94 20.16L36.43 21.89L41.47 25.24L42.33 26.01L42.57 26.49L42.71 27.21L42.71 37.51L42.57 38.33L42.33 38.81L41.75 39.33L45.4 43.41L45.49 43.55L45.59 43.55L47.12 42.5L47.7 42.06L48.08 41.68L48.7 40.72L48.89 40.2L49.09 39.19L49.09 25.15L48.94 24.33L48.75 23.71L48.37 22.99L47.98 22.46L47.41 21.89L46.26 21.07L36.62 14.6L33.8 12.83L33.22 12.54Z"/></svg>';
  const tintOf = (symbol) => [...String(symbol)].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 6;
  /** A token icon is generated from its symbol. Foreign logos are not taken over; trademarks belong to their owners. */
  const tokenIcon = (x) => (x.native ? COIN_ICON : `<i class="token-icon tint-${tintOf(x.symbol)}" aria-hidden="true">${esc(String(x.symbol).replace(/^t(?=[A-Z])/, '').slice(0, 4))}</i>`);

  /** A token's price is what the pool with Quinvium gives for it today. Without a pool there is no price and the page does not invent one. */
  async function tokenPool(d, token) {
    if (!d?.swap?.factory) return null;
    const hub = contracts.WAET.address;
    const address = await at('SwapFactory', d.swap.factory).getPair(token.address, hub).catch(() => ethers.ZeroAddress);
    if (address === ethers.ZeroAddress) return null;
    const pair = at('SwapPair', address);
    const [first, reserves] = await Promise.all([pair.token0(), pair.getReserves()]);
    const [own, other] = first.toLowerCase() === token.address.toLowerCase() ? [reserves[0], reserves[1]] : [reserves[1], reserves[0]];
    if (own === 0n) return null;
    return { address, reserveToken: own, reserveCoin: other, price: (other * 10n ** BigInt(token.decimals)) / own };
  }

  /** The verified list and everything the chain knows about tokens. An error in one token must not bring down the whole table. */
  async function tokenList(d) {
    const registry = d?.registry ? at('TokenRegistry', d.registry) : null;
    const entries = registry ? await registry.all() : [];
    const rows = await Promise.all(entries.map(async (e) => {
      try {
        const c = new ethers.Contract(e.token, TOKEN_ABI, provider());
        const [name, symbol, decimals, supply, info] = await Promise.all([c.name(), c.symbol(), c.decimals(), c.totalSupply(), rpc('aether_tokenInfo', [e.token])]);
        const base = { address: e.token, kind: Number(e.kind), issuer: e.issuer, ...tokenFace(e.token, name, symbol), decimals: Number(decimals), supply, info };
        return { ...base, pool: await tokenPool(d, base) };
      } catch { return null; }
    }));
    return { registry, tokens: rows.filter(Boolean) };
  }

  const TOKEN_KINDS = [['all', 'f.all'], [0, 'tokens.kind0'], [1, 'tokens.kind1'], [2, 'tokens.kind2']];
  const byValue = (a, b) => (a === b ? 0 : a < b ? -1 : 1);

  async function pageTokens() {
    app.innerHTML = skeleton();
    const d = await deployment();
    const [{ registry, tokens }, transfers] = await Promise.all([tokenList(d), rpc('aether_txs', [{ limit: 1, kind: 'transfer' }]).then((r) => r.total)]);
    const unit = esc(coin());
    const none = '<span class="dim">—</span>';
    const rows = tokens.map((x) => ({
      ...x, price: x.pool?.price ?? null, liquidity: x.pool ? x.pool.reserveCoin * 2n : null,
      cap: x.pool ? (x.supply * x.pool.price) / 10n ** BigInt(x.decimals) : null, holders: x.info.holders, transfers: x.info.transfers,
    }));
    const liquidity = rows.reduce((sum, x) => sum + (x.liquidity ?? 0n), 0n);
    let sortKey = 'cap';
    let sortDir = -1;
    let kind = 'all';
    let query = '';
    const money = (v, digits) => (v === null ? none : `${units(v, 18, digits)} ${unit}`);
    const nativeRow = `<tr class="rowlink" data-href="/token/qu"><td><div class="token-cell">${tokenIcon({ native: true })}<div><strong><a href="/token/qu">Quinvium</a></strong><span class="dim-text">${esc(fill('tokens.native', { coin: coin() }))}</span></div></div></td>
      <td class="num">${none}</td><td class="num">${none}</td><td class="num">${none}</td><td class="num">${aet(stats.supply, 0)} ${unit}</td><td class="num">${num(stats.holders)}</td><td class="num">${num(transfers)}</td></tr>`;
    const row = (x) => `<tr class="rowlink" data-href="/token/${esc(x.address)}"><td><div class="token-cell">${tokenIcon(x)}<div><strong><a href="/token/${esc(x.address)}">${esc(x.symbol)}</a></strong><span class="dim-text">${esc(x.name)}</span></div></div></td>
      <td class="num">${money(x.price, 6)}</td><td class="num">${money(x.liquidity, 2)}</td><td class="num">${money(x.cap, 2)}</td><td class="num">${units(x.supply, x.decimals, 2)}</td><td class="num">${num(x.holders)}${x.info.complete ? '' : '+'}</td><td class="num">${num(x.transfers)}</td></tr>`;
    const column = (key, label) => `<th class="num sortable" data-sort="${key}" aria-sort="${sortKey === key ? (sortDir < 0 ? 'descending' : 'ascending') : 'none'}">${label}${sortKey === key ? (sortDir < 0 ? ' ↓' : ' ↑') : ''}</th>`;
    const present = TOKEN_KINDS.filter(([id]) => id === 'all' || rows.some((x) => x.kind === id));
    function draw() {
      const words = query.toLowerCase();
      const shown = rows.filter((x) => (kind === 'all' || x.kind === kind) && (!words || `${x.symbol} ${x.name} ${x.address}`.toLowerCase().includes(words)))
        .sort((a, b) => sortDir * byValue(a[sortKey] ?? -1n, b[sortKey] ?? -1n));
      const nativeVisible = kind === 'all' && (!words || `${coin()} quinvium`.toLowerCase().includes(words));
      $('token-table').innerHTML = `<div class="table-wrap"><table><thead><tr><th>${t('t.token')}</th>${column('price', t('tokens.price'))}${column('liquidity', t('tokens.liquidity'))}${column('cap', t('tokens.cap'))}${column('supply', t('t.supply'))}${column('holders', t('tokens.holders'))}${column('transfers', t('tokens.transfers'))}</tr></thead><tbody>${nativeVisible ? nativeRow : ''}${shown.map(row).join('')}</tbody></table></div>
        ${tokens.length && !shown.length && !nativeVisible ? `<div class="empty">${t('f.none')}</div>` : ''}`;
    }
    const kinds = present.length > 2 ? `<div class="seg" role="group" aria-label="${t('t.kind')}">${present.map(([id, key]) => `<button type="button" data-kind="${id}" class="${id === 'all' ? 'active' : ''}">${t(key)}</button>`).join('')}</div>` : '';
    // With no verified token the list is only the native coin: no search, no kinds, the table starts at the top of the card.
    const tools = tokens.length ? `<div class="list-tools"><div class="tbar-l">${findBox('token-search', t('tokens.search'))}</div><div class="tbar-r">${kinds}</div></div>` : '';
    const check = `<div class="card check-card"><div class="card-header"><h2>${t('tokens.check')}</h2></div>
        <form class="check-form" id="token-form"><p class="muted">${t('tokens.checkHelp')}</p><input name="address" spellcheck="false" autocomplete="off" placeholder="0x…" aria-label="${t('tokens.address')}"><button class="primary-btn" type="submit">${t('tokens.verify')}</button>
        <div class="tool-output hidden" id="token-out"></div></form></div>`;
    app.innerHTML = `${head(t('nav.tokens'), t('tokens.sub'))}
      <div class="card list-card">${tools}<div id="token-table"></div></div>
      ${tokens.length && !rows.some((x) => x.pool) ? `<p class="result-count">${t('tokens.noPrice')}</p>` : ''}
      ${tokens.length ? check : `<div class="two-col eq"><div class="card empty-card">${emptyState('coins', t('tokens.none'), t('tokens.ready'), '<div class="soon-row"><span class="chip">USDT</span><span class="chip">USDC</span><span class="chip">USD1</span></div>')}</div>${check}</div>`}`;
    draw();
    app.querySelector('.list-tools .seg')?.addEventListener('click', (e) => {
      const button = e.target.closest('[data-kind]');
      if (!button) return;
      kind = button.dataset.kind === 'all' ? 'all' : Number(button.dataset.kind);
      app.querySelectorAll('[data-kind]').forEach((x) => x.classList.toggle('active', x === button));
      draw();
    });
    $('token-search')?.addEventListener('input', (e) => { query = e.target.value.trim(); draw(); });
    $('token-table').addEventListener('click', (e) => {
      const th = e.target.closest('[data-sort]');
      if (!th) return;
      if (sortKey === th.dataset.sort) sortDir = -sortDir;
      else { sortKey = th.dataset.sort; sortDir = -1; }
      draw();
    });
    $('token-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const out = $('token-out');
      const address = new FormData(e.target).get('address').trim();
      const show = (text, cls) => { out.textContent = text; out.className = `tool-output ${cls}`; };
      if (!ethers.isAddress(address)) { show(t('tokens.badAddress'), 'bad'); return; }
      const entry = registry && await registry.listed(address) ? await registry.entries(address) : null;
      if (entry) show(fill('tokens.listed', { issuer: entry.issuer }), 'good');
      else show(t('tokens.unlisted'), 'bad');
    });
  }

  /** The network's own coin as a token page: supply against the cap, holders, the reward, where it is traded and the largest holders. */
  async function pageQu(q) {
    app.innerHTML = skeleton();
    const tab = q.get('tab') === 'transfers' ? 'transfers' : '';
    const [rich, moves] = await Promise.all([rpc('aether_richList', [10]), tab ? rpc('aether_txs', [{ kind: 'transfer', limit: 50 }]) : null]);
    const unit = esc(coin());
    const supply = big(stats.supply);
    const cap = big(stats.maxSupply ?? 0);
    const capPct = cap ? Number((supply * 10000n) / cap) / 100 : 0;
    const share = (v) => (supply ? Number((big(v) * 1000000n) / supply) / 10000 : 0);
    const pct = (v) => `${v.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
    const max = share(rich.items[0]?.balance ?? 0) || 1;
    const holders = `<div class="table-wrap"><table><thead><tr><th class="rank">#</th><th>${t('t.address')}</th><th class="num">${t('t.balance')}</th><th>${t('t.share')}</th></tr></thead><tbody>
      ${rich.items.map((x, i) => `<tr class="rowlink" data-href="/address/${esc(x.address)}"><td class="rank">${rankN(i + 1)}</td><td><span class="who">${avatar(x.address)}${addrLink(x.address)}</span></td><td class="num"><b>${aet(x.balance, 4)}</b> ${unit}</td>
        <td><span class="cellbar"><span>${pct(share(x.balance))}</span><span class="mini wide" aria-hidden="true"><i style="width:${Math.max(1.5, (share(x.balance) / max) * 100).toFixed(1)}%"></i></span></span></td></tr>`).join('')}</tbody></table></div>`;
    const list = (moves?.items ?? []).filter((x) => big(x.value) > 0n).slice(0, 15);
    const transfers = list.length ? `<div class="table-wrap"><table><thead><tr><th>${t('tx.hashCol')}</th><th>${t('t.age')}</th><th>${t('t.from')}</th><th>${t('t.to')}</th><th class="num">${t('qu.amount')}</th></tr></thead><tbody>
      ${list.map((x) => `<tr class="rowlink" data-href="/tx/${esc(x.hash)}"><td><a class="hash mono" href="/tx/${esc(x.hash)}">${esc(short(x.hash, 10))}</a></td><td title="${esc(when(x.timestamp))}">${ago(x.timestamp)}</td><td>${addrLink(x.from)}</td><td>${addrLink(x.to)}</td><td class="num"><b>${aet(x.value, 4)}</b> ${unit}</td></tr>`).join('')}</tbody></table></div>`
      : emptyState('swap', t('x.noTxs'));
    const tabLink = (id, text, n) => `<a href="/token/qu${id ? `?tab=${id}` : ''}" class="${tab === id ? 'active' : ''}"${tab === id ? ' aria-current="page"' : ''}>${text}${n === undefined ? '' : `<small>${num(n)}</small>`}</a>`;
    const wrapped = contracts.WAET?.address;
    app.innerHTML = `${head(`Quinvium <span class="h-num">${unit}</span>`, '', `${P2P_MARKET ? `<a class="ghost-btn" href="/p2p">${IC.swap}${t('qu.trade')}</a>` : ''}${embedded ? '' : `<button type="button" class="primary-btn" id="qu-add">${IC.wallet}${t('qu.addWallet')}</button>`}`,
      { pic: `<span class="pg-coin">${COIN_ICON}</span>`, crumb: coin(), line: `${badge('ok', t('qu.native'), 'check')}<span>${t('qu.noPremine')}</span>` })}
      <div class="metric-grid">
        ${metricWith('supply', t('rich.mined'), `${aet(stats.supply, 0)} <em>${unit}</em>`, cap ? `<span class="meter"><i style="width:${Math.min(100, capPct).toFixed(2)}%"></i></span> ${esc(fill('qu.ofCap', { p: pct(capPct) }))}` : '')}
        ${metricWith('wallet', t('tokens.holders'), num(stats.holders), esc(t('qu.holdersNote')))}
        ${metricWith('height', t('qu.reward'), `${aet(stats.reward, 0)} <em>${unit}</em>`, esc(t('qu.rewardNote')))}
        ${P2P_MARKET ? metricWith('chart', t('tokens.price'), '—', `<a href="/p2p">${esc(t('qu.priceNote'))}</a>`) : ''}
      </div>
      <div class="card">${kv([
        [t('tokens.contract'), esc(fill('qu.noContract', { coin: coin() }))],
        [t('tokens.decimals'), '18'],
        cap && [t('qu.maxSupply'), `${aet(stats.maxSupply, 0)} ${unit}`],
        wrapped && [t('qu.forContracts'), `${addrLink(wrapped)}<span class="muted">${esc(fill('qu.wrapped', { coin: coin() }))}</span>`],
        P2P_MARKET && [t('qu.market'), `<a href="/p2p">${esc(fill('qu.pair', { coin: coin() }))}</a><span class="muted">${esc(t('qu.p2pNote'))}</span>`],
      ])}</div>
      <div class="tabs">${tabLink('', t('qu.largest'), rich.items.length)}${tabLink('transfers', t('qu.latest'))}</div>
      <div class="card list-card">${tab ? transfers : `${holders}<div class="tbl-foot"><a href="/richlist">${t('qu.wholeList')}</a></div>`}</div>`;
    if ($('qu-add')) $('qu-add').onclick = () => addNetwork().catch((e) => toast(esc(errorText(e))));
  }

  /** Details of one token. The name and symbol are text from a foreign contract, so they always go through esc. */
  async function pageToken(address, q) {
    app.innerHTML = skeleton();
    if (String(address).toLowerCase() === 'qu') return pageQu(q);
    const missing = () => { app.innerHTML = `<div class="empty">${t('search.none')} ${esc(address)}</div>`; };
    if (!ethers.isAddress(address)) { missing(); return; }
    const c = new ethers.Contract(address, TOKEN_ABI, provider());
    const read = await Promise.all([c.name(), c.symbol(), c.decimals(), c.totalSupply()]).catch(() => null);
    if (!read) { missing(); return; }
    const { name, symbol } = tokenFace(address, read[0], read[1]);
    const [, , decimalsRaw, supply] = read;
    const decimals = Number(decimalsRaw);
    const d = await deployment();
    const registry = d?.registry ? at('TokenRegistry', d.registry) : null;
    const entry = registry && await registry.listed(address).catch(() => false) ? await registry.entries(address) : null;
    const [info, pool] = await Promise.all([rpc('aether_tokenInfo', [address]), tokenPool(d, { address, decimals })]);
    const unit = esc(coin());
    const label = esc(symbol);
    const base = `/token/${address}`;
    const tab = q.get('tab') === 'holders' ? 'holders' : 'transfers';
    const tabLink = (id, text, n) => `<a href="${base}${id === 'transfers' ? '' : `?tab=${id}`}" class="${tab === id ? 'active' : ''}">${text}<small>${num(n)}</small></a>`;
    let body;
    if (tab === 'holders') {
      const share = (v) => (supply ? (Number((BigInt(v) * 10000n) / supply) / 100).toLocaleString(locale(), { minimumFractionDigits: 2 }) : '0');
      body = `<div class="card">${info.top.length ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>${t('t.address')}</th><th class="num">${t('t.balance')}</th><th class="num">${t('t.share')}</th></tr></thead><tbody>
        ${info.top.map((h, i) => `<tr class="rowlink" data-href="/address/${esc(h.address)}"><td>${i + 1}</td><td>${addrLink(h.address)}</td><td class="num">${units(h.balance, decimals, 4)} ${label}</td><td class="num">${share(h.balance)} %</td></tr>`).join('')}</tbody></table></div>` : noResults()}</div>
        ${info.complete ? '' : `<p class="result-count">${t('tokens.partial')}</p>`}`;
    } else {
      const res = await rpc('aether_tokenTransfers', [address, PAGE, (pageOf(q) - 1) * PAGE]);
      body = `<div class="card">${res.items.length ? `<div class="table-wrap"><table><thead><tr><th>${t('t.hash')}</th><th>${t('t.age')}</th><th>${t('t.block')}</th><th>${t('t.from')}</th><th>${t('t.to')}</th><th class="num">${t('t.value')}</th></tr></thead><tbody>
        ${res.items.map((x) => `<tr class="rowlink" data-href="/tx/${esc(x.hash)}"><td>${txLink(x.hash)}</td><td title="${esc(when(x.timestamp))}">${ago(x.timestamp)}</td><td>${blockLink(x.number)}</td><td>${x.from === ethers.ZeroAddress ? `<span class="badge">${t('tokens.mint')}</span>` : addrLink(x.from)}</td><td>${x.to === ethers.ZeroAddress ? `<span class="badge">${t('tokens.burn')}</span>` : addrLink(x.to)}</td><td class="num">${units(x.value, decimals, 6)} ${label}</td></tr>`).join('')}</tbody></table></div>` : noResults()}${pagerLinks(base, q, res.total)}</div>`;
    }
    app.innerHTML = `${crumbs(esc(name))}<div class="page-head"><div class="address-head"><div class="token-cell">${tokenIcon({ symbol })}</div><div style="min-width:0"><h1>${esc(name)} (${label})</h1>
        <div class="address-line"><span class="hash">${esc(address)}</span>${copyBtn(address)}</div></div></div>
        <div class="page-head-right">${entry ? tokenBadge(Number(entry.kind)) : `<span class="badge bad">${t('tokens.notListed')}</span>`}${embedded ? '' : `<button type="button" class="ghost-btn" id="watch-token">${esc(fill('wallet.addToken', { symbol }))}</button>`}</div></div>
      ${entry ? '' : `<div class="notice">${t('tokens.unlisted')}</div>`}
      <div class="metric-grid">
        ${metricWith('supply', t('t.supply'), `${units(supply, decimals, 4)} <em>${label}</em>`)}
        ${metricWith('users', t('tokens.holders'), `${num(info.holders)}${info.complete ? '' : '+'}`)}
        ${metricWith('txs', t('tokens.transfers'), num(info.transfers))}
        ${metricWith('chart', t('tokens.price'), pool ? `${units(pool.price, 18, 6)} <em>${unit}</em>` : '—', pool ? `${t('tokens.liquidity')} ${units(pool.reserveCoin * 2n, 18, 2)} ${unit}` : t('tokens.noPool'))}
      </div>
      <div class="card">${kv([[t('tokens.contract'), addrLink(address)], [t('tokens.decimals'), num(decimals)], entry && [t('t.issuer'), esc(entry.issuer)], pool && [t('nav.swap'), `<a href="/swap">${esc(coin())} / ${label}</a>`]])}</div>
      <div class="tabs">${tabLink('transfers', t('tokens.transfers'), info.transfers)}${tabLink('holders', t('tokens.holders'), info.holders)}</div>${body}`;
    if ($('watch-token')) $('watch-token').onclick = () => watchToken({ address, symbol, decimals }).catch((e) => toast(esc(errorText(e))));
  }

  /** The same address the validators compute: the script with the recipient address and the custody keys, P2WSH in bech32. */
  function depositAddress(net, recipient) {
    const keys = [...net.keys].sort().map((k) => [...ethers.getBytes(`0x${k}`)]);
    const script = new Uint8Array([0x14, ...ethers.getBytes(recipient), 0x75, 0x50 + net.threshold, ...keys.flatMap((k) => [k.length, ...k]), 0x50 + keys.length, 0xae]);
    const program = ethers.getBytes(ethers.sha256(script));
    const words = [0];
    let acc = 0;
    let bits = 0;
    for (const byte of program) {
      acc = (acc << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        bits -= 5;
        words.push((acc >> bits) & 31);
      }
      acc &= (1 << bits) - 1;
    }
    if (bits) words.push((acc << (5 - bits)) & 31);
    const prefix = BTC_PREFIX[net.bitcoin];
    const generator = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
    const polymod = (values) => values.reduce((chk, v) => {
      const top = chk >>> 25;
      let next = (((chk & 0x1ffffff) << 5) ^ v) >>> 0;
      generator.forEach((g, i) => { if ((top >>> i) & 1) next = (next ^ g) >>> 0; });
      return next;
    }, 1);
    const hrp = [...[...prefix].map((c) => c.charCodeAt(0) >> 5), 0, ...[...prefix].map((c) => c.charCodeAt(0) & 31)];
    const mod = polymod([...hrp, ...words, 0, 0, 0, 0, 0, 0]) ^ 1;
    const check = Array.from({ length: 6 }, (_, i) => (mod >>> (5 * (5 - i))) & 31);
    return `${prefix}1${[...words, ...check].map((w) => BECH32[w]).join('')}`;
  }

  const bridgeRouteKey = (chain, token) => ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['uint64', 'bytes32'], [chain, token]));
  /** The same refund number as the validators use: the first 8 bytes of the SHA-256 of the text. */
  const bridgeNonce = (text) => BigInt(ethers.dataSlice(ethers.sha256(ethers.toUtf8Bytes(text)), 0, 8));
  const bridgeId = (gateway, m) => ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
    ['bytes32', 'address', 'uint64', 'uint64', 'uint64', 'bytes32', 'address', 'uint256'], [BRIDGE_DOMAIN, gateway, m.srcChain, m.dstChain, m.nonce, m.srcToken, m.recipient, m.amount],
  ));

  /** Wallet switched to the other network. After the transfer it returns to Quinvium. */
  async function switchChain(id, net) {
    const w = wallet();
    const chainId = ethers.toQuantity(id);
    try {
      await w.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
    } catch (e) {
      if (e.code !== 4902 || !net) throw e;
      await w.request({ method: 'wallet_addEthereumChain', params: [{ chainId, chainName: net.name, rpcUrls: [net.rpc], nativeCurrency: net.currency }] });
    }
  }

  async function bridgeHistory(d) {
    const box = $('bridge-history');
    const w = wallet();
    const [me] = w ? await w.request({ method: 'eth_accounts' }) : [];
    if (!me) { box.innerHTML = `<div class="empty">${t('bridge.noHistory')}</div>`; return; }
    const gate = at('BridgeGateway', d.gateway);
    const tip = await provider().getBlockNumber();
    const logs = await gate.queryFilter('Sent', Math.max(0, tip - HISTORY_BLOCKS), tip);
    const mine = logs.filter((l) => l.args.sender.toLowerCase() === me.toLowerCase()).reverse();
    const rows = await Promise.all(mine.map(async (l) => {
      const net = d.networks.find((n) => BigInt(n.id) === l.args.dstChain);
      const asset = d.assets.find((a) => a.token.toLowerCase() === l.args.token.toLowerCase());
      let status = `<span class="badge pending">${t('bridge.waiting')}</span>`;
      if (net?.bitcoin) {
        status = `<span class="badge pending">${t('bridge.btcWaiting')}</span>`;
      } else if (net?.gateway) {
        const m = { srcChain: stats.chainId, dstChain: l.args.dstChain, nonce: l.args.nonce, srcToken: ethers.zeroPadValue(l.args.token, 32), recipient: ethers.getAddress(l.args.recipient), amount: l.args.amount };
        const other = at('BridgeGateway', net.gateway, new ethers.JsonRpcProvider(net.rpc, undefined, { staticNetwork: true }));
        const id = bridgeId(net.gateway, m);
        const [done, cancelled] = await Promise.all([other.delivered(id).catch(() => false), other.cancelled(id).catch(() => false)]);
        if (done) status = `<span class="badge ok">${t('bridge.done')}</span>`;
        else if (cancelled) {
          // Validators refund a cancelled transfer with a message in the opposite direction, as the relayer does (refundMessage).
          const route = await other.routes(bridgeRouteKey(stats.chainId, m.srcToken)).catch(() => null);
          const back = route && { srcChain: l.args.dstChain, dstChain: stats.chainId, nonce: bridgeNonce(`refund:${l.args.id}`), srcToken: ethers.zeroPadValue(route.local, 32), recipient: ethers.getAddress(l.args.sender), amount: l.args.amount };
          const refunded = back ? await gate.delivered(bridgeId(d.gateway, back)).catch(() => false) : false;
          status = refunded ? `<span class="badge ok">${t('bridge.refunded')}</span>` : `<span class="badge pending">${t('bridge.refunding')}</span>`;
        }
      }
      return `<tr><td>${txLink(l.transactionHash)}</td><td>${asset ? `${units(l.args.amount, asset.decimals)} ${esc(asset.symbol)}` : esc(l.args.amount)}</td><td>${esc(net?.name ?? l.args.dstChain)}</td><td>${status}</td></tr>`;
    }));
    box.innerHTML = rows.length
      ? `<div class="table-wrap"><table><thead><tr><th>${t('t.tx')}</th><th>${t('t.value')}</th><th>${t('bridge.to')}</th><th>${t('t.status')}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`
      : `<div class="empty">${t('bridge.noHistory')}</div>`;
  }

  const BRIDGE_PLANNED = [['Bitcoin', 'BTC', 'qBTC'], ['Ethereum', 'ETH', 'qETH'], ['Ethereum', 'USDT', 'qUSDT'], ['Ethereum', 'USDC', 'qUSDC'], ['Ethereum', 'USD1', 'qUSD1']];
  const FLIP_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>';
  const HOW_ICONS = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12m-5-5 5 5 5-5"/><path d="M5 20h14"/></svg>',
  ];
  const FACT_ICONS = {
    time: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/></svg>',
    fee: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.600 13.400 13.400 20.600a2 2 0 0 1-2.800 0L3 13V3h10l7.600 7.600a2 2 0 0 1 0 2.800Z"/><circle cx="7.500" cy="7.500" r="1.200"/></svg>',
    big: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12M6 21h12"/><path d="M7 3v3.200a2 2 0 0 0 .600 1.400L12 12l4.400-4.400a2 2 0 0 0 .600-1.400V3M7 21v-3.200a2 2 0 0 1 .600-1.400L12 12l4.400 4.400a2 2 0 0 1 .600 1.400V21"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  };
  /**
   * How the bridge works: three steps with icons and below them answers to what people ask first.
   * The number of validators comes from the contract; for a bridge that is not running yet it is not shown.
   */
  const bridgeHow = (threshold, count) => {
    const steps = [[t('bridge.step1'), t('bridge.how1')], [t('bridge.step2'), threshold ? fill('bridge.how2n', { threshold: num(threshold), count: num(count) }) : t('bridge.how2')], [t('bridge.step3'), t('bridge.how3')]];
    const facts = [['time', t('bridge.tTime'), t('bridge.vTime'), t('bridge.nTime')], ['fee', t('bridge.tFee'), t('bridge.vFee'), t('bridge.nFee')],
      ['big', t('bridge.tBig'), t('bridge.vBig'), t('bridge.nBig')], ['back', t('bridge.tFail'), t('bridge.vFail'), t('bridge.nFail')]];
    return `<div class="card how-card"><div class="card-header"><h2>${t('bridge.howTitle')}</h2></div>
      <ol class="how-flow">${steps.map(([title, body], i) => `<li><span class="how-icon">${HOW_ICONS[i]}</span><div><b>${i + 1}. ${esc(title)}</b><p>${esc(body)}</p></div></li>`).join('')}</ol>
      <div class="how-facts">${facts.map(([id, label, value, note]) => `<div class="how-fact"><span class="how-icon">${FACT_ICONS[id]}</span><div class="how-fact-text"><small>${esc(label)}</small><b>${esc(value)}</b><span>${esc(note)}</span></div></div>`).join('')}</div></div>`;
  };
  const netBox = (id, label, name) => `<div class="bridge-net"><small>${label}</small><strong id="${id}">${esc(name)}</strong></div>`;

  /** The bridge is not running yet: the page shows how it will look and what is missing, and nothing can be sent. */
  function bridgePlanned(title) {
    const rows = BRIDGE_PLANNED.map(([net, symbol, wrapped]) => `<tr><td><div class="token-cell">${tokenIcon({ symbol })}<div><strong>${esc(symbol)}</strong><span class="dim-text">${esc(net)}</span></div></div></td><td>${esc(wrapped)}</td><td><span class="badge pending">${t('bridge.needsValidators')}</span></td></tr>`).join('');
    app.innerHTML = `<div class="trade-page">${title}
      <div class="trade-layout">
        <aside class="trade-side"><div class="card trade-card">
          <div class="trade-head"><h2>${t('bridge.transfer')}</h2></div>
          <div class="bridge-path">${netBox('bridge-from', t('swap.from'), 'Ethereum')}<span class="bridge-arrow">${FLIP_ICON}</span>${netBox('bridge-to', t('swap.to'), 'Quinvium')}</div>
          <div class="trade-field"><div class="trade-label"><span>${t('bridge.amount')}</span></div><div class="trade-row"><input disabled placeholder="0,0" aria-label="${t('bridge.amount')}"><span class="token-btn is-static">${tokenIcon({ symbol: 'USDT' })}<span>USDT</span></span></div></div>
          <button class="primary-btn swap-go" disabled>${t('bridge.closed')}</button>
          <p class="trade-help"><strong>${t('bridge.notReady')}.</strong> ${t('bridge.notReadyBody')}</p>
        </div></aside>
        <div class="trade-main">
          <div class="card"><div class="card-header"><h2>${t('bridge.planned')}</h2></div><div class="table-wrap"><table><thead><tr><th>${t('t.token')}</th><th>${t('bridge.onAether')}</th><th>${t('t.status')}</th></tr></thead><tbody>${rows}</tbody></table></div></div>
          ${bridgeHow()}
        </div>
      </div></div>`;
  }

  async function pageBridge(q) {
    const d = await deployment();
    const title = head(t('nav.bridge'));
    if (!d?.gateway) { bridgePlanned(title); return; }
    const gate = at('BridgeGateway', d.gateway);
    const [paused, threshold, validators] = await Promise.all([gate.paused(), gate.threshold(), gate.validators()]);
    const incoming = q.get('dir') === 'in';
    const network = (a) => d.networks.find((n) => n.id === a.network);
    const routes = d.assets.filter((a) => network(a) && (incoming ? a.remoteToken !== undefined || network(a).bitcoin : a.token !== undefined));
    const here = 'Quinvium';
    const routeNote = (a) => (network(a).bitcoin && incoming ? t('bridge.viaDeposit') : t('bridge.bothWays'));
    const table = d.assets.filter(network).map((a) => `<tr><td><div class="token-cell">${tokenIcon(a)}<div><strong>${esc(a.symbol)}</strong><span class="dim-text">${esc(network(a).name)}</span></div></div></td><td class="num">${units(a.min, a.decimals)} ${esc(a.symbol)}</td><td>${esc(routeNote(a))}</td><td><span class="badge ${paused ? 'pending' : 'ok'}">${paused ? t('bridge.stateClosed') : t('bridge.stateOpen')}</span></td></tr>`).join('');
    app.innerHTML = `<div class="trade-page">${title}
      <div class="trade-layout">
        <aside class="trade-side">${paused ? `<div class="notice">${t('bridge.paused')}</div>` : ''}<div class="card trade-card">
          <div class="trade-head"><h2>${t('bridge.transfer')}</h2></div>
          ${routes.length ? `<div class="bridge-path">${netBox('bridge-from', t('swap.from'), incoming ? '' : here)}<a class="bridge-arrow" id="bridge-flip" href="/bridge?dir=${incoming ? 'out' : 'in'}" title="${t('swap.flip')}" aria-label="${t('swap.flip')}">${FLIP_ICON}</a>${netBox('bridge-to', t('swap.to'), incoming ? here : '')}</div>
            <form class="bridge-form" id="bridge-form"><div class="trade-field"><div class="trade-label"><span>${t('bridge.asset')}</span></div><button type="button" class="route-btn" id="bridge-asset"></button></div><div id="bridge-fields"></div></form><div class="tool-output hidden" id="bridge-out"></div>` : `<p class="trade-empty">${t('bridge.noRoutes')}</p>`}
        </div></aside>
        <div class="trade-main">
          <p class="market-note">${fill('bridge.trust', { threshold: num(threshold), count: num(validators.length) })}</p>
          <div class="card"><div class="card-header"><h2>${t('bridge.history')}</h2></div><div id="bridge-history"><div class="empty">…</div></div></div>
          <div class="card"><div class="card-header"><h2>${t('bridge.routes')}</h2></div><div class="table-wrap"><table><thead><tr><th>${t('t.token')}</th><th class="num">${t('bridge.minShort')}</th><th>${t('bridge.routeWay')}</th><th>${t('t.status')}</th></tr></thead><tbody>${table}</tbody></table></div></div>
          ${bridgeHow(threshold, validators.length)}
        </div>
      </div></div>`;
    bridgeHistory(d).catch(() => {});
    if (!routes.length) return;
    const form = $('bridge-form');
    const fields = $('bridge-fields');
    const out = $('bridge-out');
    const show = (text, cls = '') => { out.textContent = text; out.className = `tool-output ${cls}`; };
    let selected = 0;
    const routeLabel = (a) => `${a.symbol} · ${network(a).name}`;

    function draw() {
      const asset = routes[selected];
      const net = network(asset);
      out.className = 'tool-output hidden';
      $('bridge-asset').innerHTML = `${tokenIcon(asset)}<span><b>${esc(asset.symbol)}</b><small>${esc(net.name)}</small></span>${CHEVRON}`;
      $(incoming ? 'bridge-from' : 'bridge-to').textContent = net.name;
      if (incoming && net.bitcoin) {
        fields.innerHTML = `<p class="market-note">${esc(fill('bridge.depositHelp', { n: net.confirmations, symbol: asset.symbol }))}</p><button type="button" class="primary-btn swap-go" id="bridge-go">${t('bridge.getAddress')}</button><div id="bridge-deposit"></div>`;
        $('bridge-go').addEventListener('click', async (e) => {
          e.target.disabled = true;
          let tx = null;
          try {
            const s = await signer();
            const me = await s.getAddress();
            tx = await at('BridgeGateway', d.gateway, s).requestBitcoinDeposit(me);
            showTx(out, 'sent', { tx });
            const r = await tx.wait();
            showTx(out, 'done', { tx, block: r?.blockNumber });
            const address = depositAddress(net, me);
            $('bridge-deposit').innerHTML = `<h2>${t('bridge.deposit')}</h2><div class="qr-box">${qrTag(`bitcoin:${address}`)}</div><p class="hash" id="bridge-address">${esc(address)}</p>`;
          } catch (err) { showTxError(out, err, tx); e.target.disabled = false; }
        });
        return;
      }
      const toBitcoin = !incoming && net.bitcoin;
      fields.innerHTML = `<div class="trade-field"><div class="trade-label"><span>${t('bridge.amount')}</span></div><div class="trade-row"><input name="amount" inputmode="decimal" autocomplete="off" placeholder="0,0" aria-label="${t('bridge.amount')}"><span class="token-btn is-static">${tokenIcon(asset)}<span>${esc(asset.symbol)}</span></span></div></div>
        <label class="trade-input">${toBitcoin ? t('bridge.recipientBtc') : t('bridge.recipient')}<input name="recipient" spellcheck="false" autocomplete="off" placeholder="${toBitcoin ? `${BTC_PREFIX[net.bitcoin]}1…` : t('bridge.recipientSelf')}"></label>
        <dl class="swap-info"><dt>${t('bridge.rate')}</dt><dd>1 : 1</dd><dt>${t('bridge.fee')}</dt><dd>${toBitcoin ? t('bridge.feeBtc') : t('bridge.feeNone')}</dd><dt>${t('bridge.minShort')}</dt><dd>${units(asset.min, asset.decimals)} ${esc(asset.symbol)}</dd><dt>${t('bridge.time')}</dt><dd>${toBitcoin || net.bitcoin ? t('bridge.timeBtc') : t('bridge.timeEvm')}</dd></dl>
        <button type="button" class="primary-btn swap-go" id="bridge-go">${t('bridge.send')}</button>`;
      txButton($('bridge-go'), out, async (s) => {
        const amount = ethers.parseUnits(String(form.amount.value).trim().replace(',', '.') || '0', asset.decimals);
        if (amount < BigInt(asset.min)) throw new Error(fill('bridge.min', { min: units(asset.min, asset.decimals), symbol: asset.symbol }));
        const me = await s.getAddress();
        const recipient = form.recipient.value.trim() || me;
        if (toBitcoin && !recipient.toLowerCase().startsWith(`${BTC_PREFIX[net.bitcoin]}1`)) throw new Error(fill('bridge.badBtc', { net: net.bitcoin }));
        if (!toBitcoin && !ethers.isAddress(recipient)) throw new Error(t('tokens.badAddress'));
        const target = toBitcoin ? ethers.toUtf8Bytes(recipient) : ethers.getAddress(recipient);
        if (!incoming) {
          await nothingPending(s);
          const gateway = at('BridgeGateway', d.gateway, s);
          if (asset.token === ethers.ZeroAddress) return gateway.send(ethers.ZeroAddress, amount, net.id, target, { value: amount });
          if (!asset.burn) {
            const token = new ethers.Contract(asset.token, TOKEN_ABI, s);
            if (await token.allowance(me, d.gateway) < amount) await (await token.approve(d.gateway, amount)).wait();
          }
          return gateway.send(asset.token, amount, net.id, target);
        }
        await switchChain(net.id, net);
        try {
          const remote = await new ethers.BrowserProvider(wallet()).getSigner();
          const gateway = at('BridgeGateway', net.gateway, remote);
          if (asset.remoteToken !== ethers.ZeroAddress && !asset.remoteBurn) {
            const token = new ethers.Contract(asset.remoteToken, TOKEN_ABI, remote);
            if (await token.allowance(me, net.gateway) < amount) await (await token.approve(net.gateway, amount)).wait();
          }
          const native = asset.remoteToken === ethers.ZeroAddress;
          const tx = await gateway.send(asset.remoteToken, amount, stats.chainId, target, native ? { value: amount } : {});
          // The wallet returns to the main network only after confirmation, otherwise waiting for the block would be interrupted by a network change.
          const receipt = await tx.wait();
          return { hash: tx.hash, chainId: tx.chainId, wait: async () => receipt };
        } finally {
          await switchChain(stats.chainId).catch(() => {});
        }
      }, async () => { bridgeHistory(d).catch(() => {}); return t('bridge.sent'); });
    }
    $('bridge-asset').addEventListener('click', () => {
      pickerDialog(t('bridge.asset'), routes.map((a) => ({ label: routeLabel(a), note: routeNote(a), icon: tokenIcon(a) })), (i) => { selected = i; draw(); });
    });
    draw();
  }

  // ------------------------------------------------------------- swap
  const SWAP_DEADLINE_S = 1200;
  const SLIPPAGES = [10, 50, 100];   // in hundredths of a percent: 0.1 %, 0.5 % and 1 %
  const HIGH_IMPACT = 0.05;
  // Above this threshold a swap does not go out with one click: whoever swapped their whole balance into a small pool would lose almost everything.
  const CONFIRM_IMPACT = 0.15;
  let slippageBps = 50;
  const parseAmount = (text, decimals) => {
    try { return ethers.parseUnits(String(text).trim().replace(',', '.') || '0', decimals); } catch { return 0n; }
  };
  const SWAP_PAIR_SCAN = 200;       // how many of the newest pools are scanned when the page loads
  let swapTokenCache = null;
  /** Token data directly from the contract. The name and symbol are foreign text, so they are shortened. */
  async function swapTokenMeta(address) {
    const c = new ethers.Contract(address, TOKEN_ABI, provider());
    const [name, symbol, decimals] = await Promise.all([c.name(), c.symbol(), c.decimals()]);
    if (Number(decimals) > 36) throw new Error('decimals');
    return { address: ethers.getAddress(address), name: String(name).slice(0, 40), symbol: String(symbol).slice(0, 12), decimals: Number(decimals) };
  }
  /**
   * Swap tokens: the default list from deployments.json plus every token that has a pool with QU in the Swap factory.
   * Token authors create pools themselves, so a fixed list is not enough. Tokens outside the verified list carry a badge.
   */
  async function discoverSwapTokens(d) {
    const hub = contracts.WAET.address.toLowerCase();
    const registry = d.registry ? at('TokenRegistry', d.registry) : null;
    const verified = new Set((registry ? await registry.all().catch(() => []) : []).map((e) => e.token.toLowerCase()));
    const out = (d.swap.tokens ?? []).map((x) => ({ ...x, listed: !registry || verified.has(x.address.toLowerCase()) }));
    const seen = new Set([hub, ...out.map((x) => x.address.toLowerCase())]);
    const factory = at('SwapFactory', d.swap.factory);
    const total = Number(await factory.allPairsLength().catch(() => 0n));
    const start = Math.max(0, total - SWAP_PAIR_SCAN);
    const pairs = total > start ? [...await factory.list(start, total - start)] : [];
    const sides = await Promise.all(pairs.map(async (address) => {
      const pair = at('SwapPair', address);
      const [t0, t1] = await Promise.all([pair.token0(), pair.token1()]).catch(() => [null, null]);
      if (t0?.toLowerCase() === hub) return t1;
      return t1?.toLowerCase() === hub ? t0 : null;
    }));
    const fresh = [];
    for (const address of sides.reverse()) {     // newest pool first
      if (!address || seen.has(address.toLowerCase())) continue;
      seen.add(address.toLowerCase());
      fresh.push(address);
    }
    const found = await Promise.all(fresh.map((address) => swapTokenMeta(address).then((x) => ({ ...x, listed: verified.has(address.toLowerCase()) })).catch(() => null)));
    return [...out, ...found.filter(Boolean).sort((x, y) => Number(y.listed) - Number(x.listed))];
  }
  /** The list is loaded once per page load. Each call gets its own array; the form adds tokens to it by address. */
  async function swapTokens(d) {
    const key = `${stats.chainId}:${d.swap.factory}`;
    if (swapTokenCache?.key !== key) {
      const list = discoverSwapTokens(d).catch(() => (d.swap.tokens ?? []).map((x) => ({ ...x, listed: true })));
      swapTokenCache = { key, list };
    }
    return [{ native: true, listed: true, address: contracts.WAET.address, symbol: coin(), name: 'Quinvium', decimals: 18 }, ...await swapTokenCache.list];
  }
  const tokenNote = (x) => (x.listed === false ? `${x.name} · ${t('tokens.notListed')} · ${short(x.address, 6)}` : x.name);
  async function connectedAddress() {
    const w = wallet();
    const [me] = w ? await w.request({ method: 'eth_accounts' }).catch(() => []) : [];
    return me ?? null;
  }
  async function balanceOf(token, me) {
    if (!me) return null;
    return token.native ? provider().getBalance(me) : new ethers.Contract(token.address, TOKEN_ABI, provider()).balanceOf(me);
  }
  /** A direct pool, otherwise the path through QU, where liquidity tends to be deepest. */
  async function swapRoute(router, a, b, amount) {
    const hub = contracts.WAET.address;
    const paths = [[a.address, b.address]];
    if (a.address !== hub && b.address !== hub) paths.push([a.address, hub, b.address]);
    const quotes = await Promise.all(paths.map((path) => router.getAmountsOut(amount, path).then((out) => ({ path, out: out[out.length - 1] })).catch(() => null)));
    return quotes.filter(Boolean).sort((x, y) => (x.out < y.out ? 1 : -1))[0] ?? null;
  }
  async function approveToken(token, spender, amount, s) {
    const c = new ethers.Contract(token.address, TOKEN_ABI, s);
    if (await c.allowance(await s.getAddress(), spender) < amount) await (await c.approve(spender, amount)).wait();
  }

  const SWAP_TOPIC = ethers.id('Swap(address,uint256,uint256,uint256,uint256,address)');
  const SYNC_TOPIC = ethers.id('Sync(uint256,uint256)');
  const MARKET_LOGS = 300;
  const MARKET_ROWS = 10;
  const DAY_S = 86400;
  const SPANS = [['24h', DAY_S], ['7d', 7 * DAY_S], ['all', 0]];
  const PARTS = [25, 50, 100];
  const FEE_RESERVE = '0.01';       // for the main coin a reserve for the network fee remains
  const GEAR_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>';
  const DOWN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
  const tokenButton = (id, x) => `<button type="button" class="token-btn" id="${id}">${tokenIcon(x)}<span>${esc(x.symbol)}</span>${CHEVRON}</button>`;
  const priceText = (v) => v.toLocaleString(locale(), { maximumSignificantDigits: 6 });

  /** Choosing a token or route in a window: with search and balances instead of a bare dropdown. */
  function pickerDialog(title, items, onPick, byAddress = null) {
    const box = document.createElement('div');
    box.className = 'modal-backdrop';
    box.innerHTML = `<div class="modal picker" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="picker-head"><h2>${esc(title)}</h2><button type="button" class="wallet-x" data-close aria-label="${t('wallet.close')}">×</button></div>
      <input class="picker-search" type="search" placeholder="${t('swap.searchToken')}" aria-label="${t('swap.searchToken')}" spellcheck="false" autocomplete="off">
      <div class="picker-list">${items.map((x, i) => `<button type="button" class="picker-row" data-i="${i}" data-words="${esc(`${x.label} ${x.note}`.toLowerCase())}">${x.icon}<span><b>${esc(x.label)}</b><small>${esc(x.note)}</small></span><em data-balance="${i}"></em></button>`).join('')}</div></div>`;
    const close = () => { box.remove(); document.removeEventListener('keydown', key); };
    const key = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    box.addEventListener('click', (e) => {
      if (e.target === box || e.target.closest('[data-close]')) { close(); return; }
      const row = e.target.closest('.picker-row');
      if (row) { close(); onPick(Number(row.dataset.i)); }
    });
    const search = box.querySelector('.picker-search');
    const list = box.querySelector('.picker-list');
    let extra = null;
    search.addEventListener('input', () => {
      const words = search.value.trim().toLowerCase();
      box.querySelectorAll('.picker-row:not(.picker-extra)').forEach((r) => { r.hidden = !r.dataset.words.includes(words); });
      list.querySelector('.picker-extra')?.remove();
      extra = null;
      if (!byAddress || !ethers.isAddress(words)) return;
      byAddress(words).then((item) => {
        if (!item || search.value.trim().toLowerCase() !== words) return;
        extra = item;
        list.insertAdjacentHTML('afterbegin', `<button type="button" class="picker-row picker-extra">${item.icon}<span><b>${esc(item.label)}</b><small>${esc(item.note)}</small></span><em></em></button>`);
      }).catch(() => {});
    });
    list.addEventListener('click', (e) => {
      if (!extra || !e.target.closest('.picker-extra')) return;
      e.stopPropagation();
      close();
      extra.pick();
    });
    document.body.appendChild(box);
    search.focus();
    return { balance: (i, text) => { const el = box.querySelector(`[data-balance="${i}"]`); if (el) el.textContent = text; } };
  }

  /** Window with Swap tokens and balances, if a wallet is connected. */
  function pickToken(tokens, onPick) {
    // A token that has no pool yet can be selected by pasting its address into the search. That is how a token author creates the first pool.
    const byAddress = async (address) => {
      const known = tokens.findIndex((x) => x.address.toLowerCase() === address.toLowerCase());
      if (known >= 0) return null;
      const x = { ...await swapTokenMeta(address), listed: false };
      return { label: x.symbol, note: tokenNote(x), icon: tokenIcon(x), pick: () => { tokens.push(x); onPick(tokens.length - 1); } };
    };
    const dialog = pickerDialog(t('swap.pickToken'), tokens.map((x) => ({ label: x.symbol, note: tokenNote(x), icon: tokenIcon(x) })), onPick, byAddress);
    connectedAddress().then((me) => {
      if (!me) return;
      tokens.forEach((x, i) => balanceOf(x, me).then((v) => { if (v !== null) dialog.balance(i, units(v, x.decimals, 4)); }).catch(() => {}));
    });
  }

  /** Pool state and its history directly from contract events. A pool without a direct pair goes through the network coin. */
  async function marketData(d, a, b, coinToken) {
    const factory = at('SwapFactory', d.swap.factory);
    let [base, quote] = [a, b];
    let address = await factory.getPair(base.address, quote.address);
    const direct = address !== ethers.ZeroAddress;
    if (!direct) {
      base = b.native ? a : b;
      quote = coinToken;
      address = await factory.getPair(base.address, quote.address);
      if (address === ethers.ZeroAddress) return null;
    }
    const pair = at('SwapPair', address);
    const [first, reserves, syncs, swaps] = await Promise.all([pair.token0(), pair.getReserves(), rpc('aether_contractLogs', [address, SYNC_TOPIC, MARKET_LOGS, 0]), rpc('aether_contractLogs', [address, SWAP_TOPIC, MARKET_LOGS, 0])]);
    const baseFirst = first.toLowerCase() === base.address.toLowerCase();
    const side = (zero, one) => (baseFirst ? [zero, one] : [one, zero]);
    const amount = (v, x) => Number(ethers.formatUnits(v, x.decimals));
    const [reserveBase, reserveQuote] = side(reserves[0], reserves[1]);
    const points = syncs.items.map((l) => {
      const e = pair.interface.parseLog(l);
      const [rb, rq] = side(e.args.reserve0, e.args.reserve1);
      return { time: l.timestamp, number: l.number, price: amount(rq, quote) / amount(rb, base) };
    }).filter((p) => Number.isFinite(p.price)).reverse();
    const trades = swaps.items.map((l) => {
      const e = pair.interface.parseLog(l);
      const [inBase, inQuote] = side(e.args.amount0In, e.args.amount1In);
      const [outBase, outQuote] = side(e.args.amount0Out, e.args.amount1Out);
      const buy = outBase > 0n;
      const [baseAmount, quoteAmount] = buy ? [outBase, inQuote] : [inBase, outQuote];
      return { time: l.timestamp, hash: l.hash, buy, base: baseAmount, quote: quoteAmount, price: amount(quoteAmount, quote) / (amount(baseAmount, base) || 1) };
    });
    const now = Date.now() / 1000;
    const price = reserveBase ? amount(reserveQuote, quote) / amount(reserveBase, base) : 0;
    const dayAgo = [...points].reverse().find((p) => p.time <= now - DAY_S);
    const recent = trades.filter((x) => x.time > now - DAY_S);
    return {
      address, direct, base, quote, price, reserveBase, reserveQuote, points, trades, key: `${address}:${syncs.total}:${swaps.total}`,
      change: dayAgo ? price / dayAgo.price - 1 : null, volume: recent.reduce((sum, x) => sum + x.quote, 0n), count: recent.length, partial: swaps.total > MARKET_LOGS,
    };
  }

  function drawMarket(box, m, span, setSpan) {
    const change = m.change === null ? '—' : `${m.change >= 0 ? '+' : ''}${(m.change * 100).toLocaleString(locale(), { maximumFractionDigits: 2 })} %`;
    const names = { '24h': t('f.r24h'), '7d': t('f.r7d'), all: t('f.all') };
    const [base, quote] = [esc(m.base.symbol), esc(m.quote.symbol)];
    box.innerHTML = `<div class="card market">
        <div class="market-head"><div class="pair-icons">${tokenIcon(m.base)}${tokenIcon(m.quote)}</div>
          <div class="market-name"><h2>${base} / ${quote}</h2><a class="hash" href="/address/${esc(m.address)}">${esc(short(m.address, 10))}</a></div>
          <div class="market-price"><strong>${priceText(m.price)}</strong><small>${esc(fill('swap.priceUnit', { quote: m.quote.symbol, base: m.base.symbol }))}</small></div></div>
        ${m.direct ? '' : `<p class="market-note">${esc(fill('swap.viaHub', { coin: coin() }))}</p>`}
        <div class="market-stats">
          ${metric(t('swap.change'), change)}
          ${metric(t('tokens.liquidity'), `${units(m.reserveQuote, m.quote.decimals, 2)} <em>${quote}</em>`, `${units(m.reserveBase, m.base.decimals, 2)} ${base}`)}
          ${metric(t('swap.volume'), `${units(m.volume, m.quote.decimals, 2)}${m.partial ? '+' : ''} <em>${quote}</em>`)}
          ${metric(t('swap.count'), `${num(m.count)}${m.partial ? '+' : ''}`)}
        </div>
        ${m.points.length > 1 ? `<div class="market-chart"><div class="chart-toolbar"><h3>${t('swap.priceChart')}</h3><div class="seg" role="group" aria-label="${t('f.range')}">${SPANS.map(([id]) => `<button type="button" data-span="${id}" class="${id === span ? 'active' : ''}">${esc(names[id])}</button>`).join('')}</div></div>
          <div class="plot" id="market-plot"></div></div>` : ''}
      </div>
      <div class="card trades-card"><div class="card-header"><h2>${t('swap.trades')}</h2>${m.trades.length ? `<a class="text-link" href="/address/${esc(m.address)}">${t('swap.allTrades')}</a>` : ''}</div>
        ${m.trades.length ? `<div class="table-wrap"><table class="compact"><thead><tr><th>${t('t.age')}</th><th>${t('t.type')}</th><th class="num">${base}</th><th class="num">${quote}</th><th class="num">${t('tokens.price')}</th></tr></thead><tbody>
        ${m.trades.slice(0, MARKET_ROWS).map((x) => `<tr class="rowlink" data-href="/tx/${esc(x.hash)}" title="${esc(when(x.time))}"><td>${ago(x.time)}</td><td><span class="badge ${x.buy ? 'ok' : 'bad'}">${x.buy ? t('swap.buy') : t('swap.sell')}</span></td><td class="num">${units(x.base, m.base.decimals, 6)}</td><td class="num">${units(x.quote, m.quote.decimals, 6)}</td><td class="num">${priceText(x.price)}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty">${t('swap.noTrades')}</div>`}</div>`;
    const seconds = SPANS.find(([id]) => id === span)[1];
    const items = seconds ? m.points.filter((p) => p.time > Date.now() / 1000 - seconds) : m.points;
    const plot = $('market-plot');
    if (plot && items.length < 2) {
      plot.innerHTML = `<div class="chart-empty">${t('swap.chartEmpty')}</div>`;
    } else if (plot) {
      lineChart(plot, items, items.at(-1).time - items[0].time, (p) => p.price, priceText, { fit: true, detail: (p) => `#${num(p.number)}` });
    }
    box.querySelectorAll('[data-span]').forEach((b) => b.addEventListener('click', () => setSpan(b.dataset.span)));
  }

  function swapForm(d, tokens) {
    let from = 0;
    let to = Math.min(1, tokens.length - 1);
    let route = null;
    let me = null;
    let drawn = 0;
    let span = 'all';
    let market = null;
    let marketTicket = 0;
    const router = at('SwapRouter', d.swap.router);
    const box = $('swap-body');
    // The form is on the right and stays in place; the market with chart and latest swaps is next to it, not below it.
    box.innerHTML = `<div class="trade-layout">
      <div class="trade-main" id="market"><div class="card">${'<div class="skel skel-row"></div>'.repeat(6)}</div></div>
      <aside class="trade-side"><div class="card trade-card">
        <div class="trade-head"><h2>${t('swap.tabSwap')}</h2><button type="button" class="slip-btn" id="swap-settings" aria-expanded="false" aria-controls="swap-slip" title="${t('swap.slippage')}">${GEAR_ICON}<span id="swap-slip-now">${(slippageBps / 100).toLocaleString(locale())} %</span></button></div>
        <div class="trade-slip hidden" id="swap-slip"><span>${t('swap.slippage')}</span><div class="swap-slip-options">${SLIPPAGES.map((bps) => `<button type="button" data-slip="${bps}" class="${bps === slippageBps ? 'active' : ''}">${(bps / 100).toLocaleString(locale())} %</button>`).join('')}</div></div>
        <form id="swap-form" class="trade-form">
          <div class="trade-field"><div class="trade-label"><span>${t('swap.pay')}</span><span>${t('swap.balance')}: <b id="swap-from-balance">—</b></span></div>
            <div class="trade-row"><input id="swap-in" inputmode="decimal" autocomplete="off" placeholder="0,0" aria-label="${t('swap.pay')}"><span id="swap-from-slot"></span></div>
            <div class="trade-parts">${PARTS.map((p) => `<button type="button" data-part="${p}">${p === 100 ? t('swap.max') : `${p} %`}</button>`).join('')}</div></div>
          <button type="button" class="swap-flip" id="swap-flip" title="${t('swap.flip')}" aria-label="${t('swap.flip')}">${DOWN_ICON}</button>
          <div class="trade-field"><div class="trade-label"><span>${t('swap.receive')}</span><span>${t('swap.balance')}: <b id="swap-to-balance">—</b></span></div>
            <div class="trade-row"><output id="swap-out">0</output><span id="swap-to-slot"></span></div></div>
        </form>
        <dl class="swap-info" id="swap-info"></dl>
        <div id="swap-warn"></div>
        <button class="primary-btn swap-go" id="swap-go" disabled>${t('swap.enter')}</button>
        <div class="tool-output hidden" id="swap-msg"></div></div>
        ${stats.chainId === 52401 ? '' : `<p class="result-count swap-note">${t('swap.test')}</p>`}</aside></div>`;
    const fillButtons = () => {
      $('swap-from-slot').innerHTML = tokenButton('swap-from', tokens[from]);
      $('swap-to-slot').innerHTML = tokenButton('swap-to', tokens[to]);
      $('swap-from').onclick = () => pickToken(tokens, (i) => { from = i; redraw(); });
      $('swap-to').onclick = () => pickToken(tokens, (i) => { to = i; redraw(); });
    };
    const showBalances = async () => {
      me = await connectedAddress();
      const [a, b] = await Promise.all([balanceOf(tokens[from], me), balanceOf(tokens[to], me)]).catch(() => [null, null]);
      if (!$('swap-from-balance')) return;
      $('swap-from-balance').textContent = a === null ? '—' : units(a, tokens[from].decimals, 6);
      $('swap-to-balance').textContent = b === null ? '—' : units(b, tokens[to].decimals, 6);
    };
    async function showMarket() {
      const ticket = ++marketTicket;
      if (from === to) return;
      const m = await marketData(d, tokens[from], tokens[to], tokens[0]).catch(() => null);
      const place = $('market');
      if (ticket !== marketTicket || !place) return;
      if (!m) {
        market = null;
        place.innerHTML = `<div class="card"><div class="empty">${t('swap.noPool')}</div></div>`;
        return;
      }
      if (market?.key === m.key && place.querySelector('.market')) return;
      market = m;
      const paint = () => drawMarket(place, market, span, (next) => { span = next; paint(); });
      paint();
    }
    const info = (rows) => { $('swap-info').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join(''); };
    async function quote() {
      const ticket = ++drawn;
      const go = $('swap-go');
      if (!go) return;        // the user has gone to another page in the meantime
      $('swap-msg').className = 'tool-output hidden';
      $('swap-warn').innerHTML = '';
      const [a, b] = [tokens[from], tokens[to]];
      const amount = parseAmount($('swap-in').value, a.decimals);
      route = null;
      go.disabled = true;
      $('swap-out').textContent = '0';
      if (from === to) { go.textContent = t('swap.same'); info([]); return; }
      if (amount === 0n) { go.textContent = t('swap.enter'); info([]); return; }
      const found = await swapRoute(router, a, b, amount);
      if (ticket !== drawn) return;
      if (!found) { go.textContent = t('swap.noPool'); info([]); return; }
      const probe = amount / 1000n || 1n;
      const [small, have] = await Promise.all([swapRoute(router, a, b, probe), me ? balanceOf(a, me).catch(() => null) : null]);
      if (ticket !== drawn) return;
      route = found;
      const spot = small ? Number(small.out) / Number(probe) : 0;
      const price = Number(found.out) / Number(amount);
      const impact = spot > 0 ? Math.max(0, 1 - price / spot) : 0;
      const rate = (Number(found.out) / 10 ** b.decimals) / (Number(amount) / 10 ** a.decimals);
      const minimum = found.out - (found.out * BigInt(slippageBps)) / 10000n;
      const names = found.path.map((address) => tokens.find((x) => x.address === address)?.symbol ?? (address === contracts.WAET.address ? coin() : short(address, 6)));
      $('swap-out').textContent = units(found.out, b.decimals, 8);
      info([
        [t('swap.rate'), `1 ${esc(a.symbol)} = ${esc(rate.toLocaleString(locale(), { maximumSignificantDigits: 6 }))} ${esc(b.symbol)}`],
        [t('swap.impact'), `<span class="${impact > HIGH_IMPACT ? 'bad-text' : ''}">${(impact * 100).toLocaleString(locale(), { maximumFractionDigits: 2 })} %</span>`],
        [t('swap.min'), `${units(minimum, b.decimals, 8)} ${esc(b.symbol)}`],
        [t('swap.fee'), `${(0.3 * (found.path.length - 1)).toLocaleString(locale())} %`],
        [t('swap.route'), names.map(esc).join(' → ')],
      ]);
      if (have !== null && have < amount) { go.textContent = fill('swap.noFunds', { symbol: a.symbol }); return; }
      // Only a short label fits into the button. The explanation of why the impact is large is in the warning above it.
      go.textContent = impact > HIGH_IMPACT ? t('swap.goHigh') : t('swap.go');
      go.disabled = false;
      if (impact > HIGH_IMPACT && impact <= CONFIRM_IMPACT) $('swap-warn').innerHTML = `<div class="impact-warn"><p>${t('swap.high')}</p></div>`;
      if (impact > CONFIRM_IMPACT) {
        // Estimate of how much fits into 5 %: for a constant-product pool the impact grows with the amount's share of the reserve.
        const fit = Number(amount) * (HIGH_IMPACT / (1 - HIGH_IMPACT)) * ((1 - impact) / impact);
        const max = (fit / 10 ** a.decimals).toLocaleString(locale(), { maximumSignificantDigits: 3 });
        const share = `${(impact * 100).toLocaleString(locale(), { maximumFractionDigits: impact > 0.99 ? 2 : 1 })} %`;
        $('swap-warn').innerHTML = `<div class="impact-warn"><p>${esc(fill('swap.impactWarn', { p: share, max, symbol: a.symbol }))}</p><label class="check"><input type="checkbox" id="swap-ack"><span>${t('swap.impactAck')}</span></label></div>`;
        go.disabled = true;
        $('swap-ack').onchange = (e) => { go.disabled = !e.target.checked; };
      }
    }
    const redraw = () => { fillButtons(); showBalances().then(quote); showMarket(); };
    pageTick = () => { showBalances(); showMarket(); };
    $('swap-in').addEventListener('input', quote);
    $('swap-flip').addEventListener('click', () => { [from, to] = [to, from]; redraw(); });
    $('swap-settings').addEventListener('click', (e) => {
      const open = $('swap-slip').classList.toggle('hidden');
      e.currentTarget.setAttribute('aria-expanded', String(!open));
    });
    box.querySelectorAll('[data-part]').forEach((b) => b.addEventListener('click', async () => {
      const have = await balanceOf(tokens[from], me);
      if (have === null) return;
      const reserve = tokens[from].native && b.dataset.part === '100' ? ethers.parseEther(FEE_RESERVE) : 0n;
      const left = (have * BigInt(b.dataset.part)) / 100n - reserve;
      $('swap-in').value = left > 0n ? ethers.formatUnits(left, tokens[from].decimals) : '0';
      quote();
    }));
    box.querySelectorAll('[data-slip]').forEach((b) => b.addEventListener('click', () => {
      slippageBps = Number(b.dataset.slip);
      box.querySelectorAll('[data-slip]').forEach((x) => x.classList.toggle('active', x === b));
      $('swap-slip-now').textContent = `${(slippageBps / 100).toLocaleString(locale())} %`;
      quote();
    }));
    txButton($('swap-go'), $('swap-msg'), async (s) => {
      await nothingPending(s);
      const [a, b] = [tokens[from], tokens[to]];
      const amount = parseAmount($('swap-in').value, a.decimals);
      const current = await swapRoute(router, a, b, amount);
      if (!current) throw new Error(t('swap.noPool'));
      const minimum = current.out - (current.out * BigInt(slippageBps)) / 10000n;
      const address = await s.getAddress();
      const deadline = Math.floor(Date.now() / 1000) + SWAP_DEADLINE_S;
      const signed = at('SwapRouter', d.swap.router, s);
      if (a.native) return signed.swapExactNativeForTokens(minimum, current.path, address, deadline, { value: amount });
      await approveToken(a, d.swap.router, amount, s);
      if (b.native) return signed.swapExactTokensForNative(amount, minimum, current.path, address, deadline);
      return signed.swapExactTokensForTokens(amount, minimum, current.path, address, deadline);
    }, async () => {
      const got = tokens[to];
      $('swap-in').value = ''; showBalances(); quote(); showMarket();
      return { text: t('swap.done'), node: got.native ? null : watchButton(got) };
    });
    redraw();
  }

  const LIQ_PARTS = [20, 50, 100];
  const POOL_ROWS = 10;
  const LINK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54 0.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-0.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

  /**
   * Liquidity: my deposits and all pools on the left, the deposit form on the right. The amounts of both tokens are linked
   * by the pool rate, so between them there is not a "+" but a line with the rate. Quick amounts 20 %, 50 % and Max are computed
   * with both balances: Max is the largest deposit that really passes in an existing pool.
   */
  async function poolsForm(d, tokens) {
    const box = $('swap-body');
    const known = (address) => tokens.find((x) => x.address.toLowerCase() === address.toLowerCase());
    let a = 0;
    let b = Math.min(1, tokens.length - 1);
    let shown = POOL_ROWS;
    let filter = '';
    const bal = { a: null, b: null };
    const parts = (side) => `<div class="trade-parts">${LIQ_PARTS.map((p) => `<button type="button" data-side="${side}" data-part="${p}">${p === 100 ? t('swap.max') : `${p} %`}</button>`).join('')}</div>`;
    box.innerHTML = `<div class="trade-layout">
      <div class="trade-main">
        <div class="card hidden" id="my-pools"><div class="card-header"><h2>${t('swap.mine')}</h2></div><div class="positions" id="my-list"></div></div>
        <div class="tool-output hidden" id="pool-msg"></div>
        <div class="card"><div class="card-header"><h2>${t('swap.pools')}</h2><input class="table-search" id="pool-search" type="search" placeholder="${t('swap.searchPair')}" aria-label="${t('swap.searchPair')}" spellcheck="false" autocomplete="off"></div><div id="pool-list"><div class="empty">…</div></div></div>
      </div>
      <aside class="trade-side"><div class="card trade-card">
        <div class="trade-head"><h2>${t('swap.add')}</h2></div>
        <form class="trade-form" id="add-form">
          <div class="trade-field"><div class="trade-label"><span>${t('swap.tokenA')}</span><span>${t('swap.balance')}: <b id="add-a-balance">—</b></span></div><div class="trade-row"><input name="amountA" inputmode="decimal" autocomplete="off" placeholder="0,0" aria-label="${t('swap.amountA')}"><span id="add-a-slot"></span></div>${parts('a')}</div>
          <div class="trade-link" id="add-link">${LINK_ICON}<span id="add-rate">${t('swap.linked')}</span></div>
          <div class="trade-field"><div class="trade-label"><span>${t('swap.tokenB')}</span><span>${t('swap.balance')}: <b id="add-b-balance">—</b></span></div><div class="trade-row"><input name="amountB" inputmode="decimal" autocomplete="off" placeholder="0,0" aria-label="${t('swap.amountB')}"><span id="add-b-slot"></span></div>${parts('b')}</div>
        </form>
        <dl class="swap-info" id="add-info"></dl>
        <p class="trade-note hidden" id="add-note"></p>
        <button type="button" class="primary-btn swap-go" id="add-go">${t('swap.add')}</button>
        <div class="tool-output hidden" id="add-msg"></div>
        <p class="trade-help">${t('swap.addHelp')}</p></div></aside></div>`;
    let listed = [];
    const pairName = (r) => `${esc(r.a.symbol)} / ${esc(r.b.symbol)}`;
    const coinSide = (r) => (r.a.native ? r.reserves[0] : r.b.native ? r.reserves[1] : null);
    const value = (r) => (coinSide(r) === null ? '—' : `${units(coinSide(r) * 2n, 18, 2)} ${esc(coin())}`);
    const shareOf = (r) => (r.supply ? `${(Number((r.mine * 10000n) / r.supply) / 100).toLocaleString(locale())} %` : '—');
    const pairIcons = (r) => `<div class="pair-icons small">${tokenIcon(r.a)}${tokenIcon(r.b)}</div>`;
    // What withdrawing the given part would return: the share of both pool reserves.
    const back = (r, part) => [(r.reserves[0] * r.mine * BigInt(part)) / (100n * (r.supply || 1n)), (r.reserves[1] * r.mine * BigInt(part)) / (100n * (r.supply || 1n))];
    const positionHtml = (r) => {
      const [x, y] = back(r, 100);
      return `<div class="position" data-pos="${esc(r.address)}">
        <div class="position-head">${pairIcons(r)}<div class="position-name"><strong>${pairName(r)}</strong><span class="dim-text">${t('swap.poolShare')}: ${shareOf(r)}</span></div>
          <button type="button" class="ghost-btn small" data-more="${esc(r.address)}">${t('swap.addMore')}</button></div>
        <div class="position-amounts"><span><b>${units(x, r.a.decimals, 6)}</b> ${esc(r.a.symbol)}</span><span><b>${units(y, r.b.decimals, 6)}</b> ${esc(r.b.symbol)}</span></div>
        <div class="position-remove"><span class="dim-text">${t('swap.withdrawPart')}</span>
          <div class="seg" role="group" aria-label="${t('swap.withdrawPart')}">${LIQ_PARTS.map((p) => `<button type="button" data-cut="${p}">${p === 100 ? t('swap.max') : `${p} %`}</button>`).join('')}</div>
          <button type="button" class="ghost-btn" data-remove="${esc(r.address)}" disabled>${t('swap.removeShort')}</button></div>
        <p class="position-back dim-text" data-back></p></div>`;
    };
    const rowHtml = (r) => `<tr class="rowlink" data-pick="${esc(r.address)}"><td><div class="token-cell">${pairIcons(r)}<div><strong>${pairName(r)}</strong><a class="hash dim-text" href="/address/${esc(r.address)}">${esc(short(r.address, 8))}</a></div></div></td>
      <td class="num">${units(r.reserves[0], r.a.decimals, 4)} ${esc(r.a.symbol)}<br><span class="dim-text">${units(r.reserves[1], r.b.decimals, 4)} ${esc(r.b.symbol)}</span></td>
      <td class="num">${value(r)}</td><td class="num">${r.mine > 0n ? shareOf(r) : '—'}</td></tr>`;
    const pickPair = (r) => {
      a = tokens.indexOf(r.a);
      b = tokens.indexOf(r.b);
      limit = null;
      form.amountA.value = '';
      form.amountB.value = '';
      fillButtons();
      showBalances().then(() => follow('a'));
      form.amountA.focus();
    };
    function drawTable() {
      const list = $('pool-list');
      if (!list) return;
      const words = filter.trim().toLowerCase();
      const match = listed.filter((r) => !words || `${r.a.symbol} ${r.b.symbol} ${r.address}`.toLowerCase().includes(words));
      list.innerHTML = match.length
        ? `<div class="table-wrap"><table><thead><tr><th>${t('swap.pair')}</th><th class="num">${t('swap.reserves')}</th><th class="num">${t('tokens.liquidity')}</th><th class="num">${t('swap.share')}</th></tr></thead><tbody>${match.slice(0, shown).map(rowHtml).join('')}</tbody></table></div>
          ${match.length > shown ? `<div class="more-row"><button type="button" class="ghost-btn" id="pool-more">${esc(fill('swap.showMore', { n: num(Math.min(POOL_ROWS, match.length - shown)), total: num(match.length) }))}</button></div>` : ''}`
        : `<div class="empty">${words ? t('swap.noMatch') : t('swap.noPools')}</div>`;
      list.querySelectorAll('[data-pick]').forEach((tr) => tr.addEventListener('click', (e) => {
        if (e.target.closest('a')) return;
        e.stopPropagation();
        pickPair(listed.find((r) => r.address === tr.dataset.pick));
      }));
      $('pool-more')?.addEventListener('click', () => { shown += POOL_ROWS; drawTable(); });
    }
    /** Refreshes only the lists: a deposit being typed and the result message stay. */
    async function drawList() {
      const me = await connectedAddress();
      const pairs = await at('SwapFactory', d.swap.factory).list(0, 200);
      const rows = await Promise.all([...pairs].map(async (address) => {
        const pair = at('SwapPair', address);
        const [t0, t1, reserves, supply, mine] = await Promise.all([pair.token0(), pair.token1(), pair.getReserves(), pair.totalSupply(), me ? pair.balanceOf(me) : 0n]);
        return { address, a: known(t0), b: known(t1), reserves: [reserves[0], reserves[1]], supply, mine };
      }));
      if (!$('pool-list')) return;
      listed = rows.filter((r) => r.a && r.b).sort((x, y) => byValue(coinSide(y) ?? 0n, coinSide(x) ?? 0n) || byValue(y.supply, x.supply));
      drawTable();
      const mineRows = listed.filter((r) => r.mine > 0n);
      $('my-pools').classList.toggle('hidden', !mineRows.length);
      const own = $('my-list');
      own.innerHTML = mineRows.map(positionHtml).join('');
      own.querySelectorAll('.position').forEach((el) => {
        const row = listed.find((r) => r.address === el.dataset.pos);
        const button = el.querySelector('[data-remove]');
        let cut = 0;
        el.querySelector('[data-more]').addEventListener('click', () => pickPair(row));
        el.querySelectorAll('[data-cut]').forEach((c) => c.addEventListener('click', () => {
          cut = Number(c.dataset.cut);
          el.querySelectorAll('[data-cut]').forEach((x) => x.classList.toggle('active', x === c));
          const [x, y] = back(row, cut);
          el.querySelector('[data-back]').textContent = fill('swap.youGet', { a: `${units(x, row.a.decimals, 6)} ${row.a.symbol}`, b: `${units(y, row.b.decimals, 6)} ${row.b.symbol}` });
          button.disabled = false;
          button.textContent = `${t('swap.removeShort')} ${cut === 100 ? t('swap.everything') : `${cut} %`}`;
        }));
        txButton(button, $('pool-msg'), async (s) => {
          if (!cut) throw new Error(t('swap.pickPart'));
          await nothingPending(s);
          const signed = at('SwapRouter', d.swap.router, s);
          const address = await s.getAddress();
          const deadline = Math.floor(Date.now() / 1000) + SWAP_DEADLINE_S;
          const part = (row.mine * BigInt(cut)) / 100n;
          // Minimum returned amounts by rate tolerance: if the pool moves in the meantime, the transaction rather fails.
          const floor = (v) => v - (v * BigInt(slippageBps)) / 10000n;
          const [x, y] = back(row, cut).map(floor);
          await approveToken({ address: row.address }, d.swap.router, part, s);
          if (row.a.native || row.b.native) {
            const [token, minToken, minNative] = row.a.native ? [row.b, y, x] : [row.a, x, y];
            return signed.removeLiquidityNative(token.address, part, minToken, minNative, address, deadline);
          }
          return signed.removeLiquidity(row.a.address, row.b.address, part, x, y, address, deadline);
        }, async () => { await drawList(); await showBalances(); follow('a'); return t('swap.removed'); });
      });
    }
    const form = $('add-form');
    const go = $('add-go');
    const currentRow = () => listed.find((r) => (r.a === tokens[a] && r.b === tokens[b]) || (r.a === tokens[b] && r.b === tokens[a]));
    const reserve = ethers.parseEther(FEE_RESERVE);
    const spendable = (x, have) => (have === null ? null : x.native ? (have > reserve ? have - reserve : 0n) : have);
    const showBalances = async () => {
      const me = await connectedAddress();
      const [x, y] = await Promise.all([balanceOf(tokens[a], me), balanceOf(tokens[b], me)]).catch(() => [null, null]);
      if (!$('add-a-balance')) return;
      [bal.a, bal.b] = [x, y];
      $('add-a-balance').textContent = x === null ? '—' : units(x, tokens[a].decimals, 6);
      $('add-b-balance').textContent = y === null ? '—' : units(y, tokens[b].decimals, 6);
    };
    /** Pool reserves in the same order as the form: [first token, second token]. */
    const ratio = () => {
      const row = currentRow();
      if (!row || row.reserves[0] === 0n || row.reserves[1] === 0n) return null;
      return row.a === tokens[a] ? [row.reserves[0], row.reserves[1]] : [row.reserves[1], row.reserves[0]];
    };
    /**
     * Amount for a field: at most six decimals, for amounts below 1 six significant digits. Rounded down,
     * so the computed amount never exceeds the balance. The pool settles a difference in the last digit itself.
     */
    const trimmed = (v, decimals) => {
      let keep = Math.min(decimals, 6);
      if (decimals > 6 && v > 0n && v < 10n ** BigInt(decimals)) keep = Math.min(decimals, decimals - v.toString().length + 6);
      const step = 10n ** BigInt(decimals - keep);
      const text = ethers.formatUnits((v / step) * step, decimals);
      return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text;
    };
    // Which balance limited the quick amount. The note below the form says so; otherwise Max looks mysterious.
    let limit = null;
    /** For an existing pool computes the second amount from the rate, otherwise the surplus would stay with the user. */
    const follow = (from) => {
      const [x, y] = [tokens[a], tokens[b]];
      const r = ratio();
      const rows = [];
      if (r) {
        const [ra, rb] = r;
        if (from === 'a') {
          const amount = parseAmount(form.amountA.value, x.decimals);
          form.amountB.value = amount > 0n ? trimmed((amount * rb) / ra, y.decimals) : '';
        } else if (from === 'b') {
          const amount = parseAmount(form.amountB.value, y.decimals);
          form.amountA.value = amount > 0n ? trimmed((amount * ra) / rb, x.decimals) : '';
        }
        const price = Number(ethers.formatUnits(rb, y.decimals)) / Number(ethers.formatUnits(ra, x.decimals));
        $('add-rate').textContent = fill('swap.linkedRate', { a: x.symbol, rate: priceText(price), b: y.symbol });
        // The reverse direction of the rate: in an unbalanced pool one number is large and the other almost zero; both help.
        rows.push([t('swap.rate'), `1 ${esc(y.symbol)} = ${priceText(1 / price)} ${esc(x.symbol)}`]);
        const amountA = parseAmount(form.amountA.value, x.decimals);
        if (amountA > 0n) rows.push([t('swap.poolShare'), `${((Number(amountA) / Number(ra + amountA)) * 100).toLocaleString(locale(), { maximumFractionDigits: 2 })} %`]);
      } else {
        $('add-rate').textContent = x === y ? t('swap.same') : t('swap.newPoolRate');
        if (x !== y) rows.push([t('swap.pair'), t('swap.newPool')]);
      }
      $('add-info').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
      const [amountA, amountB] = [parseAmount(form.amountA.value, x.decimals), parseAmount(form.amountB.value, y.decimals)];
      const notes = [];
      if (limit && r) notes.push(fill('swap.limitBy', { symbol: limit.by.symbol, other: limit.other.symbol }));
      // Almost all of the main coin goes into the pool: says how much is left for fees.
      const [coinAmount, coinHave] = x.native ? [amountA, bal.a] : y.native ? [amountB, bal.b] : [0n, null];
      if (coinHave && coinAmount > 0n && coinAmount <= coinHave && coinAmount * 10n >= coinHave * 9n) notes.push(fill('swap.coinLeft', { left: units(coinHave - coinAmount, 18, 6), coin: coin() }));
      $('add-note').textContent = notes.join(' ');
      $('add-note').classList.toggle('hidden', !notes.length);
      const over = (have, amount) => have !== null && amount > have;
      go.disabled = x === y || amountA === 0n || amountB === 0n || over(bal.a, amountA) || over(bal.b, amountB);
      go.textContent = x === y ? t('swap.same') : over(bal.a, amountA) ? fill('swap.noFunds', { symbol: x.symbol })
        : over(bal.b, amountB) ? fill('swap.noFunds', { symbol: y.symbol }) : amountA === 0n || amountB === 0n ? t('swap.enter') : t('swap.add');
    };
    const fillButtons = () => {
      $('add-a-slot').innerHTML = tokenButton('add-a', tokens[a]);
      $('add-b-slot').innerHTML = tokenButton('add-b', tokens[b]);
      $('add-a').onclick = () => pickToken(tokens, (i) => { a = i; limit = null; fillButtons(); showBalances().then(() => follow('a')); });
      $('add-b').onclick = () => pickToken(tokens, (i) => { b = i; limit = null; fillButtons(); showBalances().then(() => follow('a')); });
    };
    box.querySelectorAll('[data-part]').forEach((button) => button.addEventListener('click', () => {
      const side = button.dataset.side;
      const [x, other] = side === 'a' ? [tokens[a], tokens[b]] : [tokens[b], tokens[a]];
      const have = spendable(x, bal[side]);
      if (have === null) return;
      let base = have;
      limit = null;
      const r = ratio();
      const otherHave = spendable(other, bal[side === 'a' ? 'b' : 'a']);
      if (r && otherHave !== null) {
        // An existing pool takes only as much as the balance of the other token allows.
        const [mine, theirs] = side === 'a' ? r : [r[1], r[0]];
        const cap = (otherHave * mine) / theirs;
        if (cap < base) {
          base = cap;
          limit = { by: other, other: x };
        }
      }
      const amount = (base * BigInt(button.dataset.part)) / 100n;
      // The whole token balance goes into the field exactly, so no tiny remainder is left after a deposit. Other amounts are rounded.
      const exact = button.dataset.part === '100' && !limit && !x.native;
      (side === 'a' ? form.amountA : form.amountB).value = amount > 0n ? (exact ? ethers.formatUnits(amount, x.decimals).replace(/\.0$/, '') : trimmed(amount, x.decimals)) : '';
      follow(side);
    }));
    $('pool-search').addEventListener('input', (e) => { filter = e.target.value; shown = POOL_ROWS; drawTable(); });
    fillButtons();
    await Promise.all([showBalances(), drawList()]);
    follow('a');
    form.amountA.addEventListener('input', () => { limit = null; follow('a'); });
    form.amountB.addEventListener('input', () => { limit = null; follow('b'); });
    txButton(go, $('add-msg'), async (s) => {
      await nothingPending(s);
      const [x, y] = [tokens[a], tokens[b]];
      if (x === y) throw new Error(t('swap.same'));
      const [amountA, amountB] = [parseAmount(form.amountA.value, x.decimals), parseAmount(form.amountB.value, y.decimals)];
      if (amountA === 0n || amountB === 0n) throw new Error(t('swap.enter'));
      const signed = at('SwapRouter', d.swap.router, s);
      const address = await s.getAddress();
      const deadline = Math.floor(Date.now() / 1000) + SWAP_DEADLINE_S;
      const floor = (v) => v - (v * BigInt(slippageBps)) / 10000n;
      if (x.native || y.native) {
        const [token, amountToken, amountNative] = x.native ? [y, amountB, amountA] : [x, amountA, amountB];
        await approveToken(token, d.swap.router, amountToken, s);
        return signed.addLiquidityNative(token.address, amountToken, floor(amountToken), floor(amountNative), address, deadline, { value: amountNative });
      }
      await approveToken(x, d.swap.router, amountA, s);
      await approveToken(y, d.swap.router, amountB, s);
      return signed.addLiquidity({ tokenA: x.address, tokenB: y.address, desiredA: amountA, desiredB: amountB, minA: floor(amountA), minB: floor(amountB) }, address, deadline);
    }, async () => {
      form.amountA.value = '';
      form.amountB.value = '';
      limit = null;
      await drawList();
      await showBalances();
      follow('a');
      return t('swap.added');
    });
    pageTick = () => { showBalances().then(() => follow()); };
  }

  async function pageSwap(q) {
    const d = await deployment();
    const title = head(t('nav.swap'));
    if (!d?.swap?.router) {
      app.innerHTML = `${title}<div class="notice"><strong>${t('swap.notReady')}</strong><br>${t('swap.notReadyBody')}</div>`;
      return;
    }
    const pools = q.get('view') === 'pools';
    const tab = (view, label, on) => `<a class="tab${on ? ' active' : ''}" href="/swap?view=${view}">${label}</a>`;
    app.innerHTML = `<div class="trade-page">${title}<div class="tabs">${tab('swap', t('swap.tabSwap'), !pools)}${tab('pools', t('swap.tabPools'), pools)}</div><div id="swap-body"></div></div>`;
    const tokens = await swapTokens(d);
    if (pools) await poolsForm(d, tokens);
    else swapForm(d, tokens);
  }

  // ------------------------------------------------------------- P2P
  // Offers of QU for a coin on another chain, settled by atomic swaps (P2PExchange). The page only reads the chain;
  // the price comes solely from TradeFilled, which the contract emits when the QU lock of a trade is claimed.
  const P2P_FILLED_TOPIC = ethers.id('TradeFilled(uint256,uint256,uint64,address,uint256,uint256)');
  const P2P_INTERVALS = [[900, '15m'], [3600, '1H'], [14400, '4H'], [86400, '1D']];
  const P2P_VIDEO = 'https://quinvium.com/video/';
  const P2P_PAGE = Number(window.AETHER_TEST_P2P_PAGE) || 500;   // logs per call, the node's maximum (tests use a small page)
  const P2P_GAS_LOCK = 200000;     // gas for approve + lock on the other chain, to check the wallet can pay the fee
  const P2P_GAS_CLAIM = 100000;    // gas for claim or refund there
  // The exchange lets a buyer sign the Quinvium steps for someone else to send (P2PExchange.*For). The page signs only the
  // report of the buyer's lock, for a wallet that ran short of QU on the way: the buyer takes and claims from their own wallet
  // (see quMissing). A signed step's fee covers the sender's gas twice over and comes out of the QU the buyer receives; the
  // same figures tell a buyer how much QU their own steps need.
  const P2P_RELAY_GAS = { Take: 320000n, ReportCounterLock: 90000n, Claim: 160000n };
  const P2P_SIGN_TTL = 3 * 3600;
  const P2P_TYPES = {
    Take: [
      { name: 'offerId', type: 'uint256' }, { name: 'quAmount', type: 'uint256' }, { name: 'takerCounterAddress', type: 'address' },
      { name: 'hashlock', type: 'bytes32' }, { name: 'fee', type: 'uint256' }, { name: 'deadline', type: 'uint256' },
    ],
    ReportCounterLock: [{ name: 'tradeId', type: 'uint256' }, { name: 'counterLockId', type: 'bytes32' }, { name: 'fee', type: 'uint256' }, { name: 'deadline', type: 'uint256' }],
    Claim: [{ name: 'lockId', type: 'bytes32' }, { name: 'fee', type: 'uint256' }, { name: 'deadline', type: 'uint256' }],
  };
  const P2P_TRADE_PAGES = 40;       // up to 20,000 completed trades for the candles and 24 h figures
  const P2P_OFFER_PAGE = 200;       // open offers per call
  const P2P_LEVELS = 15;            // price levels per side before "show all"
  const P2P_TRADE_ROWS = 200;       // completed trades in the scrolling table
  const P2P_ACTIVITY = ['OfferPosted(uint256,address,bool,uint256,uint256,uint64,address,uint64)', 'OfferCancelled(uint256)', 'TradeOpened(uint256,uint256,address,uint256,uint256)', 'TradeReleased(uint256)', 'TradeFailed(uint256)', 'TradeFilled(uint256,uint256,uint64,address,uint256,uint256)'].map((e) => ethers.id(e));
  // Deadlines of a swap. The buyer locks the other coin first and longest; the seller locks QU only when that lock still
  // runs at least P2P_SELLER_LOCK + P2P_MARGIN, so after the buyer claims QU (and reveals the secret) the seller has hours to claim.
  const P2P_RESERVE = 2 * 3600;       // P2PExchange.RESERVE_TTL
  const P2P_BUYER_LOCK = 12 * 3600;
  const P2P_SELLER_LOCK = 6 * 3600;
  const P2P_MARGIN = 2 * 3600;
  // The buyer reveals the secret only while the seller's lock runs at least this long, so the claim has time to get in.
  const P2P_CLAIM_MARGIN = 15 * 60;
  const P2P_SENT_WAIT = 15 * 60 * 1000;  // fallback for steps outside the buyer's payment and claim
  const P2P_MY_TRADES = 20;
  const P2P_MY_OFFERS = 50;
  const P2P_STATE = { reserved: 1n, locked: 2n, filled: 3n, failed: 4n, released: 5n };
  const LOCK_OPEN = 1n;               // AtomicSwap.State.Locked
  const LOCK_REFUNDED = 3n;
  /** The P2P exchange from deployments.json, only when its code matches the build (anyone could deploy something else there). */
  let p2pCache;
  // The first exchange (December 2026) has the same functions except the signed steps of a buyer without QU. It keeps working
  // until deployments.json names the new one; the page then simply never offers to sign instead of paying the fee.
  const P2P_V1_SHA256 = '19c9004e5a9dcd01761952066bf4f215274907f3e37a41a4eecf3b9190753d72';
  // The second exchange (5 December 2026) has the signed steps, but its offers hold no coins and makers can cancel them.
  // Since the third one every offer is paid for in advance and stays locked until it expires.
  const P2P_V2_SHA256 = '3b80d3338096a5e25fca98e907cd9664e9279c6c58d1c8002e779bd782ee0397';
  const P2P_OLD_ABI = ['function cancelOffer(uint256 id)', 'function postOffer(bool makerSellsQU, uint256 amount, uint256 minAmount, uint256 price, uint64 counterChainId, address counterToken, address makerCounterAddress, uint64 expiresAt) returns (uint256 id)'];
  const P2P_VAULT_ABI = ['function getDeposit(uint256 id) view returns (tuple(address owner, address token, uint256 amount, uint64 unlockAt))',
    'function userDeposits(address owner, uint256 end, uint256 count) view returns (uint256[] ids, uint256 total)'];
  /** Exchanges whose offers hold their coins (the current build), by lowercase address. */
  const p2pHeld = new Set();
  let p2pSigned = false;
  async function p2pExchange(previous = false) {
    if (!previous && p2pCache !== undefined) return p2pCache;
    const d = await deployment().catch(() => null);
    const want = previous ? d?.p2pPrevious : d?.p2pExchange;
    let found = null;
    let signed = false;
    if (want && contracts.P2PExchange?.runtimeSha256) {
      const code = await provider().getCode(want).catch(() => '0x');
      const hash = code !== '0x' ? await sha256Hex(ethers.getBytes(code)) : null;
      if (hash === contracts.P2PExchange.runtimeSha256 || hash === P2P_V1_SHA256 || hash === P2P_V2_SHA256) found = want;
      signed = hash === contracts.P2PExchange.runtimeSha256 || hash === P2P_V2_SHA256;
      if (hash === contracts.P2PExchange.runtimeSha256) p2pHeld.add(want.toLowerCase());
    }
    if (previous) return found;
    p2pSigned = signed;
    p2pCache = found;
    return found;
  }
  /** Open offers on the previous exchange: apps up to 2.18.0 still post there (they carry their own copy of these pages). */
  async function p2pPreviousOpen(address) {
    const c = at('P2PExchange', address);
    const [count, block] = await Promise.all([c.offerCount(), provider().getBlock('latest')]);
    const now = block.timestamp;
    const ids = Array.from({ length: Number(count) }, (_, i) => i + 1);
    const offers = await Promise.all(ids.map((id) => c.getOffer(id).catch(() => null)));
    return offers.filter((o) => o && o.open && o.remaining > 0n && Number(o.expiresAt) > now).length;
  }

  // ------------------------------------------------------------- P2P bell
  /**
   * The bell in the header for a connected wallet: P2P trades where it is the wallet's turn (counted on the bell) and the ones
   * where it waits for the other side (wish of 19 December 2026). It reads the chain every minute while the tab is visible;
   * a trade that newly needs the wallet also shows a notification. The desktop app has its own bell in its top bar.
   */
  const BELL_EVERY = window.AETHER_TEST_BELL_MS || 60_000;
  let labBell = false;
  const bell = { items: [], seen: null, timer: null, run: 0, remote: new Map() };
  const bellRemote = (rpc) => {
    if (!rpc) return null;
    if (!bell.remote.has(rpc)) bell.remote.set(rpc, new ethers.JsonRpcProvider(rpc, undefined, { staticNetwork: true }));
    return bell.remote.get(rpc);
  };
  function bellText(x) {
    if (x.lab) return x.text;
    const a = { qu: units(x.qu, 18, 4), other: units(x.other, x.pair.decimals, 4), coin: coin(), symbol: x.pair.symbol, network: x.pair.network };
    return fill(`bell.${x.kind}`, a);
  }
  function bellWatch() {
    clearTimeout(bell.timer);
    bell.seen = null;
    bell.items = [];
    bell.run += 1;
    drawBell();
    if (walletSeen && !embedded) checkBell();
  }
  async function checkBell() {
    clearTimeout(bell.timer);
    const run = bell.run;
    const me = walletSeen;
    if (!me || embedded || labBell || !window.QuinviumP2PAlerts) return;
    if (!hiddenTab()) {
      try {
        const exchange = await p2pExchange();
        const pairs = exchange && contracts.P2PExchange && contracts.AtomicSwap ? (await deployment())?.p2pPairs ?? [] : [];
        const found = (await Promise.all(pairs.map((pair, i) => window.QuinviumP2PAlerts.check({
          ethers, provider: provider(), contracts, exchange, pair, account: me, remote: bellRemote(pair.rpc),
        }).then((list) => list.map((x) => ({ ...x, pair, pairIndex: i }))).catch(() => [])))).flat();
        if (run !== bell.run) return;
        const fresh = found.filter((x) => x.act && bell.seen && !bell.seen.has(`${x.id}:${x.kind}`));
        bell.seen = new Set(found.map((x) => `${x.id}:${x.kind}`));
        bell.items = found;
        drawBell();
        if (!$('bell-pop').classList.contains('open')) for (const x of fresh.slice(0, 2)) toast(`<b>${esc(t('bell.title'))}</b><br>${esc(bellText(x))}`, bellHref(x));
      } catch { /* the next round tries again */ }
    }
    if (run === bell.run) bell.timer = setTimeout(checkBell, BELL_EVERY);
  }
  const bellHref = (x) => `/p2p?${x.lab ? 'exchange=4&' : ''}${x.pairIndex ? `pair=${x.pairIndex}&` : ''}trade=${x.id}`;
  /** Read again soon, after a step on the P2P page changed a trade. */
  const bellSoon = () => { if (walletSeen && !embedded) { clearTimeout(bell.timer); bell.timer = setTimeout(checkBell, 4000); } };
  function drawBell() {
    const wrap = $('bell-wrap');
    if (!wrap) return;
    wrap.classList.toggle('hidden', !walletSeen || embedded);
    const act = bell.items.filter((x) => x.act);
    const badge = $('bell-badge');
    badge.hidden = !act.length;
    badge.textContent = act.length > 9 ? '9+' : String(act.length);
    $('bell-btn').classList.toggle('has-act', !!act.length);
    $('bell-btn').setAttribute('aria-label', act.length ? `${t('bell.title')} (${act.length})` : t('bell.title'));
    const now = Date.now() / 1000;
    const row = (x) => `<a class="bell-item${x.act ? ' act' : ''}" href="${esc(bellHref(x))}"><span class="bell-dot" aria-hidden="true"></span><div>
        <b>${esc(t(x.iSell ? 'p2p.sideSell' : 'p2p.sideBuy'))} ${esc(units(x.qu, 18, 4))} ${esc(coin())} <span class="muted">#${x.id}</span></b>
        <span>${esc(bellText(x))}</span>${x.deadline && x.deadline > now ? `<small title="${esc(when(x.deadline))}">${esc(timeLeft(x.deadline - now))}</small>` : ''}</div></a>`;
    const list = [...act, ...bell.items.filter((x) => !x.act)];
    $('bell-pop').innerHTML = `<div class="bell-head"><strong>${esc(t('bell.title'))}</strong><a href="/p2p${labBell ? '?exchange=4' : ''}">${esc(t('bell.open'))}</a></div>
      ${list.length ? `<div class="bell-list">${list.map(row).join('')}</div>` : `<p class="bell-empty">${IC.bell}<span>${esc(t(P2P_MARKET ? 'bell.empty' : 'bell.emptyMine'))}</span></p>`}`;
  }
  document.addEventListener('visibilitychange', () => { if (!hiddenTab() && walletSeen && !embedded && bell.seen) checkBell(); });

  async function pageP2P(q) {
    // The local v4 lab requires explicit selection and never falls back to another exchange.
    const lab = q.get('exchange') === '4';
    let v4;
    if (lab) {
      const d = await deployment();
      if (!P2P_MARKET || Number(stats.chainId) !== 52414 || !d?.p2pExchange4 || !d?.p2pPairs?.length) {
        app.innerHTML = '<div class="notice">P2P v4 is available only on the local development networks.</div>';
        return;
      }
      const api = await import('./p2p-v4.js');
      v4 = await api.localExchange({ ethers, contracts, origin: location.origin, rpc: rpcBase, chainId: stats.chainId,
        address: d.p2pExchange4, pair: d.p2pPairs[0], node: provider(), sha256Hex });
      v4.takeFields = api.takeFields;
      v4.autoCollector = api.autoCollector;
      labBell = true;
      bellWatch();
    }
    const contractName = lab ? 'P2PExchange4' : 'P2PExchange';
    const title = P2P_MARKET ? head(t('p2p.title'), esc(fill('p2p.sub', { coin: coin() })), '', { crumb: t('nav.p2p') })
      : head(t('p2p.mineTitle'), esc(t('p2p.mineSub')), '', { crumb: t('nav.p2p') });
    const previous = q.get('exchange') === 'previous';
    const previousAddress = lab ? null : await p2pExchange(true);
    const address = lab ? v4.ex.target : previous ? previousAddress : await p2pExchange();
    const signedSteps = lab || p2pSigned;
    if (!address) {
      app.innerHTML = `${title}<div class="notice"><strong>${t('p2p.notReady')}</strong><br>${t('p2p.notReadyBody')}</div>
        ${P2P_MARKET && contracts.P2PExchange ? `<div class="card tool-card form-page"><h2>${t('p2p.deployTitle')}</h2><p class="tool-hint">${esc(t('p2p.deployHint'))}</p>
          <p class="tool-note">${esc(t('prof.source'))}</p><div class="tool-actions"><button type="button" class="ghost-btn" id="p2p-deploy">${esc(t('p2p.deploy'))}</button></div><div class="tool-output hidden" id="p2p-deploy-out"></div></div>` : ''}`;
      const b = $('p2p-deploy');
      if (b) {
        b.onclick = async () => {
          const o = $('p2p-deploy-out');
          b.disabled = true;
          o.className = 'tool-output hidden';
          let tx = null;
          try {
            const c = await new ethers.ContractFactory(contracts.P2PExchange.abi, contracts.P2PExchange.bytecode, await signer()).deploy();
            tx = c.deploymentTransaction();
            showTx(o, 'sent', { tx });
            const r = await provider().waitForTransaction(tx.hash);
            if (!r?.status || !r.contractAddress) throw new Error(t('tool.failed'));
            showTx(o, 'done', { tx, block: r.blockNumber, note: t('p2p.deployed') }, `<dl class="tool-result"><dt>${esc(t('prof.address'))}</dt><dd><a class="hash" href="/address/${esc(r.contractAddress)}">${esc(r.contractAddress)}</a></dd></dl>`);
          } catch (err) { showTxError(o, err, tx); } finally { b.disabled = false; }
        };
      }
      return;
    }
    extraLabels.set(address.toLowerCase(), 'P2P Exchange');
    const d = await deployment();
    const pairs = lab ? [d.p2pPairs[0]] : d?.p2pPairs ?? [];
    if (!pairs.length) {
      app.innerHTML = `${title}<div class="notice">${t('p2p.noPairs')}</div>`;
      return;
    }
    const index = Math.min(Math.max(Number(q.get('pair') ?? 0) || 0, 0), pairs.length - 1);
    const pair = pairs[index];
    const tab = (i, x) => `<a class="tab${i === index ? ' active' : ''}" href="/p2p?pair=${i}${previous ? '&exchange=previous' : ''}">${esc(coin())} / ${esc(x.symbol)} <small>${esc(x.network)}</small></a>`;
    const skel = `<div class="card">${'<div class="skel skel-row"></div>'.repeat(6)}</div>`;
    app.innerHTML = `<div class="p2p-page">${title}<div id="p2p-previous"></div>${pairs.length > 1 ? `<div class="tabs">${pairs.map((x, i) => tab(i, x)).join('')}</div>` : ''}<div id="p2p-body">${P2P_MARKET ? `<div id="p2p-market">${skel}</div>
      <div class="p2p-grid"><div id="p2p-lists" class="p2p-lists"></div><div id="p2p-act" class="p2p-act"></div></div>
      <div class="card pc p2p-trades" id="p2p-trades"></div><div id="p2p-how"></div><div id="p2p-videos"></div>` : `<div class="card pc p2p-trades" id="p2p-trades">${skel}</div>`}</div></div>`;

    // A wallet may navigate away and reopen this route while a previous
    // transaction is waiting. Its callbacks must never draw on the new page.
    const tradePage = $('p2p-body');
    // How a swap works: three steps, each with a short title and what happens in it.
    const howStep = (n, head, text) => `<li><span class="step-n">${n}</span><div><b>${esc(head)}</b><p>${esc(text)}</p></div></li>`;
    if (P2P_MARKET && !lab) $('p2p-how').innerHTML = `<div class="card pc how-card"><div class="card-header"><h2>${t('p2p.howTitle')}</h2><a class="link-btn" href="/address/${esc(address)}">${esc(t('p2p.contract'))}: P2P Exchange</a></div><ol class="steps">
      ${howStep(1, t('p2p.how1t'), t('p2p.how1'))}${howStep(2, t('p2p.how2t'), fill('p2p.how2', { symbol: pair.symbol, network: pair.network, coin: coin() }))}${howStep(3, t('p2p.how3t'), fill('p2p.how3', { symbol: pair.symbol, coin: coin() }))}</ol></div>`;
    // Video guides, hosted on quinvium.com; they load only when played.
    const video = (file, head) => `<figure class="p2p-video"><video controls preload="none" playsinline poster="${P2P_VIDEO}${file}.jpg" src="${P2P_VIDEO}${file}.mp4"></video><figcaption>${esc(head)}</figcaption></figure>`;
    if (P2P_MARKET && !lab) $('p2p-videos').innerHTML = `<div class="card pc video-card"><div class="card-header"><h2>${t('p2p.videos')}</h2><span class="muted">${esc(t('p2p.videoNote'))}</span></div><div class="p2p-videos">
      ${video('p2p-trade', t('p2p.videoTrade'))}${video('p2p-refund', t('p2p.videoRefund'))}</div></div>`;
    if (lab) {
      $('p2p-previous').innerHTML = '<div class="notice info" data-lab>Local P2P v4 · Test coins only. Keep this browser profile and its site data. A seller needs the stored secrets to collect payments.</div>';
      $('p2p-how').innerHTML = '<div class="card pc"><h2>Sell offers in this lab</h2><p>Taking a sale locks QU for eight hours. The buyer then locks payment for up to four hours. The seller must collect it before the last hour. Either party can then release QU to the buyer. Expired locks require a refund transaction.</p></div>';
    }
    const ex = lab ? v4.ex : at(contractName, address);
    // Offers of this exchange hold their coins: QU here for a sale, a deposit in P2PVault on the other chain for a purchase.
    const held = lab || p2pHeld.has(address.toLowerCase());
    // Trades of the previous exchange lock the other coin in the AtomicSwap of that time; P2PVault is an AtomicSwap too.
    const swapAddress = (previous && pair.swapPrevious) || pair.swap;
    if (previous) {
      $('p2p-previous').innerHTML = `<div class="notice info">${IC.info}<span>${esc(t(P2P_MARKET ? 'p2p.prevHere' : 'p2p.prevHereMine'))} <a href="/p2p${index ? `?pair=${index}` : ''}">${esc(t('p2p.prevBack'))}</a></span></div>`;
    } else if (previousAddress && !P2P_MARKET) {
      $('p2p-previous').innerHTML = `<div class="notice info">${IC.info}<span>${esc(t('p2p.prevMine'))} <a href="/p2p?exchange=previous${index ? `&pair=${index}` : ''}">${esc(t('p2p.prevShow'))}</a></span></div>`;
    } else if (previousAddress) {
      p2pPreviousOpen(previousAddress).then((n) => {
        const box = $('p2p-previous');
        if (n > 0 && box) box.innerHTML = `<div class="notice info">${IC.info}<span>${esc(fill('p2p.prevOffers', { n: '\u0000' })).replace('\u0000', `<b>${num(n)}</b>`)} <a href="/p2p?exchange=previous${index ? `&pair=${index}` : ''}">${esc(t('p2p.prevShow'))}</a></span></div>`;
      }).catch(() => {});
    }
    const mine = (chainId, token) => BigInt(chainId) === BigInt(pair.chainId) && token.toLowerCase() === pair.token.toLowerCase();
    const priceOf = (qu, other) => Number(ethers.formatUnits(other, pair.decimals)) / Number(ethers.formatEther(qu));
    const symbol = esc(pair.symbol);
    const unit = esc(fill('swap.priceUnit', { quote: pair.symbol, base: coin() }));
    const state = { trades: [], seen: new Set(), filledTotal: -1, partial: false, offers: [], activity: '', key: '' };
    let interval = Number(store.get('aether.p2pInterval')) || 3600;
    if (!P2P_INTERVALS.some(([s]) => s === interval)) interval = 3600;
    let expanded = { asks: false, bids: false };
    let picked = null;   // the price level open in the trade panel, as "asks:price" or "bids:price"
    let tview = null;    // the trades list the visitor chose; until then My trades shows once it has something

    const toTrade = (l) => {
      const e = ex.interface.parseLog(l);
      if (!e || !mine(e.args.counterChainId, e.args.counterToken)) return null;
      return { id: `${l.hash}:${l.topics[1]}`, tradeId: BigInt(l.topics[1]), time: l.timestamp, number: l.number, hash: l.hash, qu: e.args.quAmount, other: e.args.counterAmount, price: priceOf(e.args.quAmount, e.args.counterAmount), volume: Number(ethers.formatUnits(e.args.counterAmount, pair.decimals)) };
    };
    /**
     * Completed trades whose other coin really moved. The exchange emits TradeFilled when the QU lock is claimed and cannot see
     * the other chain, so a maker who takes their own offer from a second address could put any price on the chart for the gas
     * alone (audit of 22 December 2026, Q-1). A trade counts only when the buyer's lock on the other chain carries the trade's
     * secret hash, the pair's coin, at least the trade's amount and the seller's address there, and is claimed or still running
     * (the seller claims it after the buyer has claimed the QU). A trade without such a lock never shows. A definite answer is
     * kept in this browser; when the other chain does not answer, or the pair has no node there, the trade shows as before.
     */
    const P2P_LOCK_CLAIMED = 2n;
    const fillKey = (id) => lab ? `quinvium.p2p4.fill.${stats.chainId}.${address.toLowerCase()}.${id}`
      : `aether.p2pFill.${address.toLowerCase()}.${id}`;
    async function realFill(x) {
      const kept = store.get(fillKey(x.tradeId));
      if (kept === '1' || kept === '0') return kept === '1';
      if (!remote) return null;
      try {
        const tr = await ex.getTrade(x.tradeId);
        const o = await ex.getOffer(tr.offerId);
        const sellerCounter = o.makerSellsQU ? o.makerCounterAddress : tr.takerCounterAddress;
        if (tr.counterLockId === ethers.ZeroHash) { store.set(fillKey(x.tradeId), '0'); return false; }
        const c = await remoteSwap.getLock(tr.counterLockId);
        const fits = c.recipient.toLowerCase() === sellerCounter.toLowerCase() && c.token.toLowerCase() === pair.token.toLowerCase()
          && c.amount >= tr.counterAmount && c.hashlock === tr.hashlock;
        if (lab && o.makerSellsQU) {
          return fits && c.amount === tr.counterAmount && c.state === P2P_LOCK_CLAIMED
            && same(c.sender, tr.takerCounterAddress) && c.timelock === await ex.counterTimelockOf(x.tradeId);
        }
        if (fits && c.state === LOCK_OPEN) return true;   // not kept: the seller has yet to claim it
        const ok = fits && c.state === P2P_LOCK_CLAIMED;
        store.set(fillKey(x.tradeId), ok ? '1' : '0');
        return ok;
      } catch { return null; }
    }
    async function realFills(list) {
      const out = [];
      for (let i = 0; i < list.length; i += 8) {
        const part = list.slice(i, i + 8);
        const checks = await Promise.all(part.map(realFill));
        part.forEach((x, k) => { if (lab ? checks[k] === true : checks[k] !== false) out.push(x); });
      }
      return out;
    }
    /** Completed trades, newest first. The first load pages through the history; later only the newest page is merged in. */
    async function loadTrades() {
      const head = await rpc('aether_contractLogs', [address, P2P_FILLED_TOPIC, P2P_PAGE, 0]);
      const fresh = head.total - state.filledTotal;
      if (fresh === 0) return false;
      let items = head.items;
      if (state.filledTotal < 0 || fresh > P2P_PAGE) {
        state.trades = [];
        state.seen.clear();
        for (let offset = P2P_PAGE; offset < Math.min(head.total, P2P_PAGE * P2P_TRADE_PAGES); offset += P2P_PAGE) {
          items = items.concat((await rpc('aether_contractLogs', [address, P2P_FILLED_TOPIC, P2P_PAGE, offset])).items);
        }
        state.partial = head.total > P2P_PAGE * P2P_TRADE_PAGES;
      }
      const added = items.map(toTrade).filter((x) => x && !state.seen.has(x.id));
      for (const x of added) state.seen.add(x.id);
      const real = await realFills(added);
      state.trades = [...real, ...state.trades].sort((a, b) => b.number - a.number || b.time - a.time);
      state.filledTotal = head.total;
      return true;
    }
    /** The whole open order book in pages; read again only when an offer or a trade changed something. */
    async function loadOffers() {
      const events = lab ? [...P2P_ACTIVITY, ethers.id('HashesAdded(uint256,bytes32,uint256)')] : P2P_ACTIVITY;
      const totals = await Promise.all(events.map((topic) => rpc('aether_contractLogs', [address, topic, 1, 0]).then((r) => r.total)));
      const activity = totals.join(':');
      if (activity === state.activity) return false;
      const count = Number(await ex.openOfferCount());
      const pages = [];
      for (let start = 0; start < count; start += P2P_OFFER_PAGE) pages.push(ex.openOffers(start, P2P_OFFER_PAGE));
      const now = Date.now() / 1000;
      state.offers = (await Promise.all(pages)).flatMap(([ids, list]) => list.map((o, i) => ({ id: Number(ids[i]), o })))
        .filter((x) => x.o.open && Number(x.o.expiresAt) > now && x.o.remaining > 0n && mine(x.o.counterChainId, x.o.counterToken));
      if (lab) {
        const ready = await Promise.all(state.offers.map(async (x) => !x.o.makerSellsQU || await ex.nextHashlock(x.id) !== ZERO));
        state.offers = state.offers.filter((_, i) => ready[i]);
      }
      state.offers = await coverOffers(state.offers);
      state.activity = activity;
      return true;
    }
    /** What a maker holds now: QU here for a sell offer, the pair's coin on its own chain for a buy offer; null when unknown. */
    const fundsOf = (maker, sells) => (sells ? provider().getBalance(maker) : remote ? new ethers.Contract(pair.token, TOKEN_ABI, remote).balanceOf(maker) : Promise.resolve(null)).catch(() => null);
    /**
     * What a deposit in P2PVault holds for a buy offer: only a deposit of the maker's address there, in the pair's coin and
     * locked at least until the offer expires counts (0n otherwise); null when the other chain does not answer.
     */
    const depositFunds = async (id, o) => {
      if (!id || !remote) return id ? null : 0n;
      try {
        const d = await new ethers.Contract(swapAddress, vaultAbi, remote).getDeposit(id);
        return same(d.owner, o.makerCounterAddress) && same(d.token, pair.token) && d.unlockAt >= o.expiresAt ? d.amount : 0n;
      } catch { return null; }
    };
    /**
     * Each offer shows only what pays for it now, the oldest offer first; an offer of which nothing can be taken leaves the
     * book. On this exchange a sale holds its QU in the contract and needs no check, a purchase is paid by its deposit in
     * P2PVault. On the previous ones offers hold nothing: a seller's QU less the lock fee and a buyer's coin on the other
     * chain cover them. `offered` keeps the full amount.
     */
    async function coverOffers(list) {
      const deposits = new Map();
      if (held) await Promise.all(list.filter((x) => !x.o.makerSellsQU).map(async (x) => deposits.set(x.id, await ex.counterDepositOf(x.id).catch(() => 0n))));
      const keyOf = ({ id, o }) => (held ? (o.makerSellsQU ? null : `d:${deposits.get(id) ?? 0n}`) : `${o.makerSellsQU ? 'q' : 'c'}:${o.maker.toLowerCase()}`);
      const funds = new Map();
      for (const x of list) {
        const k = keyOf(x);
        if (k && !funds.has(k)) funds.set(k, held ? depositFunds(deposits.get(x.id), x.o) : fundsOf(x.o.maker, x.o.makerSellsQU));
      }
      const have = new Map(await Promise.all([...funds].map(async ([k, p]) => [k, await p])));
      const left = new Map();
      const out = [];
      for (const x of [...list].sort((a, b) => a.id - b.id)) {
        const { o } = x;
        const sells = o.makerSellsQU;
        const k = keyOf(x);
        const plain = { maker: o.maker, makerSellsQU: sells, open: o.open, expiresAt: o.expiresAt, remaining: o.remaining, minAmount: o.minAmount, price: o.price, counterChainId: o.counterChainId, counterToken: o.counterToken, makerCounterAddress: o.makerCounterAddress, offered: o.remaining, deposit: deposits.get(x.id) ?? 0n };
        if (lab && k && have.get(k) == null) continue;
        if (!k || have.get(k) === null || have.get(k) === undefined) { out.push({ id: x.id, o: plain }); continue; }
        if (!left.has(k)) {
          const free = have.get(k) - (sells ? ethers.parseEther(FEE_RESERVE) : 0n);
          left.set(k, free > 0n ? free : 0n);
        }
        const free = left.get(k);
        let qu = sells ? free : (free * WEI_PER_COIN) / o.price;
        if (qu > o.remaining) qu = o.remaining;
        // The contract allows a trade below the minimum only for all that remains of the offer.
        if (qu === 0n || (qu < o.remaining && qu < o.minAmount)) continue;
        left.set(k, free - (sells ? qu : (qu * o.price) / WEI_PER_COIN));
        out.push({ id: x.id, o: { ...plain, remaining: qu } });
      }
      return out;
    }
    async function load() {
      if (!P2P_MARKET) return false;
      const [a, b] = await Promise.all([loadTrades(), loadOffers()]);
      return a || b;
    }

    /** Offers at the same price are one level of the book, as on an exchange; the best price first. */
    const levels = (list, sells) => {
      const map = new Map();
      for (const { o } of list) {
        const l = map.get(o.price) ?? { price: o.price, qu: 0n, other: 0n, count: 0 };
        l.qu += o.remaining;
        l.other += (o.remaining * o.price) / 10n ** 18n;
        l.count += 1;
        map.set(o.price, l);
      }
      return [...map.values()].sort((a, b) => (sells ? (a.price < b.price ? -1 : 1) : (a.price > b.price ? -1 : 1)));
    };
    const book = (side, heading, list, sells) => {
      const rows = levels(list, sells);
      const shown = expanded[side] ? rows : rows.slice(0, P2P_LEVELS);
      // The bar behind a level is the depth of the book: all the coins offered at this price or a better one, against all
      // the shown levels of the side. It grows away from the middle, so one large offer does not leave the others as stubs.
      const all = shown.reduce((s, l) => s + l.qu, 0n) || 1n;
      let depth = 0n;
      for (const l of shown) {
        depth += l.qu;
        l.bar = Math.max(2, Number((depth * 1000n) / all) / 10);
      }
      // Sells are listed from the highest price down, so the cheapest one sits just above the middle of the book.
      if (sells) shown.reverse();
      const more = rows.length > P2P_LEVELS ? `<button type="button" class="link-btn ob-more" data-expand="${side}">${expanded[side] ? esc(t('p2p.showLess')) : esc(fill('p2p.showAll', { n: num(rows.length) }))}</button>` : '';
      const row = (l) => {
        const hint = `${l.count > 1 ? `${fill('p2p.offerCount', { n: num(l.count) })} · ` : ''}${t('p2p.clickHint')}`;
        return `<button type="button" class="ob-row ${sells ? 'ask' : 'bid'}" data-side="${side}" data-price="${l.price}" aria-pressed="${picked === `${side}:${l.price}`}" title="${esc(hint)}" style="--d:${l.bar}%"><span class="ob-p">${priceText(Number(ethers.formatUnits(l.price, pair.decimals)))}</span><span>${units(l.qu, 18, 4)}</span><span>${units(l.other, pair.decimals, 4)}</span></button>`;
      };
      return `<div class="ob-list ${side}${expanded[side] ? ' scroll-box' : ''}" role="group" aria-label="${esc(heading)}"><span class="ob-lbl ${sells ? 'ask' : 'bid'}">${esc(heading)}</span>
        ${sells ? more : ''}${shown.length ? shown.map(row).join('') : `<p class="ob-none">${t('p2p.noOffers')}</p>`}${sells ? '' : more}</div>`;
    };
    /** The chart, or before the first completed trade an empty grid with a line on what fills it. */
    const CHART_IC = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>';
    const plot = () => {
      const box = $('p2p-plot');
      if (!box) return;
      box.classList.toggle('none', !state.trades.length);
      if (!state.trades.length) {
        box.innerHTML = `<svg aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<line x1="0" x2="100%" y1="${12 + i * 44}" y2="${12 + i * 44}" class="${i === 4 ? 'axis' : 'grid'}"/>`).join('')}</svg><div class="mk-empty">${CHART_IC}<span>${esc(t('p2p.chartEmpty'))}</span></div>`;
        return;
      }
      candleChart(box, [...state.trades].reverse(), interval, { empty: t('p2p.chartEmpty'), format: priceText, volume: (v) => `${v.toLocaleString(locale(), { maximumFractionDigits: 2 })} ${pair.symbol}` });
    };
    /** The trades card shows the completed trades or mine; with nothing chosen, mine as soon as there is something in it. */
    const showTrades = () => {
      if (!tradePage.isConnected) return;
      const box = $('p2p-trades');
      if (!box || !P2P_MARKET) return;
      const has = !!mineState.me && (mineState.trades.length + mineState.offers.length + mineState.pending.length + mineState.incoming.length > 0);
      const view = tradable ? (tview ?? (has ? 'mine' : 'done')) : 'done';
      box.querySelectorAll('[data-tlist]').forEach((b) => { const on = b.dataset.tlist === view; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
      $('p2p-done').hidden = view !== 'done';
      if ($('p2p-mine')) $('p2p-mine').hidden = view !== 'mine';
    };
    const draw = () => {
      if (!tradePage.isConnected || !P2P_MARKET) return;
      const now = Date.now() / 1000;
      const { trades, offers } = state;
      const asks = offers.filter((x) => x.o.makerSellsQU);
      const bids = offers.filter((x) => !x.o.makerSellsQU);
      const best = (list, pick) => list.reduce((m, x) => (m === null || pick(x.o.price, m) ? x.o.price : m), null);
      const ask = best(asks, (a, b) => a < b);
      const bid = best(bids, (a, b) => a > b);
      const spread = ask !== null && bid !== null && ask > 0n ? fill('p2p.spread', { p: ((Number(ask - bid) / Number(ask)) * 100).toLocaleString(locale(), { maximumFractionDigits: 2 }) }) : '';
      const last = trades[0] ?? null;
      const dayAgo = trades.find((x) => x.time <= now - DAY_S);
      const recent = trades.filter((x) => x.time > now - DAY_S);
      const move = last && dayAgo ? last.price / dayAgo.price - 1 : null;
      const change = move === null ? '—' : `<span class="${move >= 0 ? 'up' : 'down'}">${move >= 0 ? '+' : ''}${(move * 100).toLocaleString(locale(), { maximumFractionDigits: 2 })} %</span>`;
      const range = recent.length ? `${priceText(Math.min(...recent.map((x) => x.price)))} – ${priceText(Math.max(...recent.map((x) => x.price)))}` : '—';
      const stat = (label, value, sub = '') => `<div><dt>${label}</dt><dd>${value}${sub ? ` <small>${sub}</small>` : ''}</dd></div>`;
      const glyph = { USDT: '₮', USDC: '$' }[pair.symbol] ?? esc(String(pair.symbol).slice(0, 1));
      $('p2p-market').innerHTML = `<div class="card pc p2p-market">
          <div class="mk-top"><div class="mk-pair"><span class="pair-ic" aria-hidden="true">${COIN_ICON}<i class="pair-q">${glyph}</i></span><div><h2>${esc(coin())} / ${symbol}</h2><small>${esc(fill('p2p.pairNote', { symbol: pair.symbol, network: pair.network }))}</small></div></div>
            <div class="mk-price"><strong>${last ? priceText(last.price) : '—'}</strong><span>${unit}</span></div>
            <dl class="mk-stats">
              ${stat(t('swap.change'), change)}
              ${stat(t('p2p.range'), range)}
              ${stat(t('swap.volume'), `${units(recent.reduce((s, x) => s + x.other, 0n), pair.decimals, 2)}${state.partial ? '+' : ''} ${symbol}`, `${esc(t('p2p.tradesShort'))}: ${num(recent.length)}`)}
              ${stat(t('p2p.open'), num(offers.length), esc(spread))}
            </dl></div>
          <div class="mk-chart"><div class="mk-ch-h"><h3 class="chart-title">${t('swap.priceChart')}</h3><div class="seg" role="group" aria-label="${esc(t('p2p.interval'))}">${P2P_INTERVALS.map(([s, label]) => `<button type="button" data-interval="${s}" class="${s === interval ? 'active' : ''}">${label}</button>`).join('')}</div></div>
            <div class="plot candles" id="p2p-plot"></div>
            <p class="note">${t('p2p.chartNote')}</p></div>
        </div>`;
      const priceOfLevel = (p) => (p === null ? '—' : priceText(Number(ethers.formatUnits(p, pair.decimals))));
      const gap = ask !== null && bid !== null && ask > 0n ? `${((Number(ask - bid) / Number(ask)) * 100).toLocaleString(locale(), { maximumFractionDigits: 2 })} %` : '—';
      const tone = last && trades[1] ? (last.price >= trades[1].price ? ' up' : ' down') : '';
      $('p2p-lists').innerHTML = `<div class="card pc p2p-book"><div class="card-header"><h2>${t('p2p.book')}</h2><span class="pc-meta">${esc(fill('p2p.bookCount', { a: num(asks.length), b: num(bids.length) }))}</span></div>
          <div class="ob-cols" aria-hidden="true"><span>${t('tokens.price')} (${symbol})</span><span>${t('qu.amount')} (${esc(coin())})</span><span>${t('p2p.total')} (${symbol})</span></div>
          ${book('asks', t('p2p.asks'), asks, true)}
          <div class="ob-spread"><div class="ob-last"><b class="${tone}">${last ? priceText(last.price) : '—'}</b><span>${t('p2p.lastTrade')}</span></div>
            <dl class="ob-best"><div><dt>${t('p2p.bestSell')}</dt><dd class="ask">${priceOfLevel(ask)}</dd></div><div><dt>${t('p2p.bestBuy')}</dt><dd class="bid">${priceOfLevel(bid)}</dd></div><div><dt>${t('p2p.spreadShort')}</dt><dd>${gap}</dd></div></dl></div>
          ${book('bids', t('p2p.bids'), bids, false)}
          <p class="ob-foot">${IC.info}<span>${t('p2p.pickHint')}</span></p></div>`;
      const askBox = $('p2p-lists').querySelector('.ob-list.asks.scroll-box');
      if (askBox) askBox.scrollTop = askBox.scrollHeight;
      // The new offer's price can start from the best offer on either side.
      const quick = $('p2p-quick');
      if (quick) quick.innerHTML = [[t('p2p.bestSell'), ask], [t('p2p.bestBuy'), bid]].filter(([, p]) => p !== null)
        .map(([label, p]) => `<button type="button" class="chip-btn" data-price="${ethers.formatUnits(p, pair.decimals)}">${esc(label)} ${priceOfLevel(p)}</button>`).join('');
      $('p2p-done').innerHTML = trades.length ? `<div class="table-wrap scroll-box"><table class="compact"><thead><tr><th>${t('t.age')}</th><th class="num">${esc(coin())}</th><th class="num">${symbol}</th><th class="num">${t('tokens.price')}</th></tr></thead><tbody>
          ${trades.slice(0, P2P_TRADE_ROWS).map((x) => `<tr class="rowlink" data-href="/tx/${esc(x.hash)}" title="${esc(when(x.time))}"><td>${ago(x.time)}</td><td class="num">${units(x.qu, 18, 4)}</td><td class="num">${units(x.other, pair.decimals, 4)}</td><td class="num">${priceText(x.price)}</td></tr>`).join('')}</tbody></table></div>
          <p class="tl-foot">${esc(fill('p2p.tradesTotal', { n: `${num(state.filledTotal)}` }))}</p>`
        : emptyState('swap', esc(t('p2p.noTrades')), esc(t('p2p.noTradesHint')));
      showTrades();
      plot();
      $('p2p-body').querySelectorAll('.ob-row').forEach((r) => r.addEventListener('click', () => takeDialog(r.dataset.side, BigInt(r.dataset.price))));
      $('p2p-body').querySelectorAll('[data-expand]').forEach((b) => b.addEventListener('click', () => { expanded[b.dataset.expand] = !expanded[b.dataset.expand]; draw(); }));
      $('p2p-body').querySelectorAll('[data-interval]').forEach((b) => b.addEventListener('click', () => {
        interval = Number(b.dataset.interval);
        store.set('aether.p2pInterval', String(interval));
        $('p2p-body').querySelectorAll('[data-interval]').forEach((x) => x.classList.toggle('active', x === b));
        plot();
      }));
    };
    // ---- Trading. The page drives both sides of the swap from the wallet: every step of a trade is one button with its deadline.
    // The secret of the buyer stays in this browser only; the seller's page checks the buyer's lock on the other chain itself.
    const gas = pair.currency ?? { name: 'BNB', symbol: 'BNB', decimals: 18 };
    const net = { name: pair.network, rpc: pair.rpc, currency: gas };
    const tradable = !!(pair.rpc && swapAddress && swapAddress !== ethers.ZeroAddress && contracts.AtomicSwap);
    const remote = lab ? v4.other : tradable ? new ethers.JsonRpcProvider(pair.rpc, undefined, { staticNetwork: true }) : null;
    const remoteSwap = tradable ? at('AtomicSwap', swapAddress, remote) : null;
    const vaultAbi = contracts.P2PVault?.abi ?? P2P_VAULT_ABI;
    const v = { coin: coin(), symbol: pair.symbol, network: pair.network, gas: gas.symbol };
    const ZERO = ethers.ZeroHash;
    const WEI_PER_COIN = 10n ** 18n;
    // The amount shows the balance it comes from (QU here when selling, the other coin when buying) and fills itself with Max.
    const amountField = `<div class="field p2p-amount"><div class="p2p-amount-head"><label for="p2p-amount">${esc(fill('p2p.amount', v))}</label><span class="p2p-bal" hidden>${esc(t('swap.balance'))}: <b id="p2p-bal"></b></span></div>
      <div class="in-wrap"><input id="p2p-amount" name="amount" inputmode="decimal" autocomplete="off" placeholder="0,0"><button type="button" class="in-btn" id="p2p-max">${esc(t('swap.max'))}</button></div></div>`;
    const days = [1, 7, 30, 90].map((n) => `<button type="button" data-days="${n}"${n === 7 ? ' class="active" aria-pressed="true"' : ' aria-pressed="false"'}>${esc(t(`p2p.d${n}`))}</button>`).join('');
    if (P2P_MARKET) $('p2p-act').innerHTML = tradable ? `<div class="card pc p2p-new"><div class="card-header"><h2>${esc(t('p2p.newOffer'))}</h2><span class="pc-meta">${esc(t('p2p.postCost'))}</span></div>
        <form id="p2p-form" class="p2p-form" data-side="sell"><input type="hidden" name="side" value="sell"><input type="hidden" name="days" value="7">
          <div class="seg p2p-side" role="group" aria-label="${esc(t('p2p.newOffer'))}"><button type="button" data-side="sell" class="active" aria-pressed="true">${esc(fill('p2p.iSell', v))}</button><button type="button" data-side="buy" aria-pressed="false">${esc(fill('p2p.iBuy', v))}</button></div>
          ${amountField}
          <div class="field"><label for="p2p-price">${esc(fill('p2p.price', v))}</label><input id="p2p-price" name="price" inputmode="decimal" autocomplete="off" placeholder="0,0"><div class="quick" id="p2p-quick"></div></div>
          <div class="field"><span id="p2p-days">${esc(t('p2p.valid'))}</span><div class="seg p2p-days" role="group" aria-labelledby="p2p-days">${days}</div></div>
          <details class="adv"><summary>${esc(fill('p2p.min', v))}</summary><input name="min" inputmode="decimal" autocomplete="off" placeholder="0,0" aria-label="${esc(fill('p2p.min', v))}"></details>
          <p class="sum" id="p2p-total"></p><p class="hint" id="p2p-note"></p>
          <button type="button" class="primary-btn p2p-go" id="p2p-post">${esc(t('p2p.post'))}</button></form></div>`
      : `<div class="notice">${esc(fill('p2p.noTrading', v))}</div>`;
    // Trades: the completed ones, and on a pair that can be traded also my offers and trades, one list at a time.
    if (!P2P_MARKET) $('p2p-trades').innerHTML = tradable ? '<div id="p2p-mine" class="tl"></div>' : `<div class="notice">${esc(fill('p2p.noTrading', v))}</div>`;
    else $('p2p-trades').innerHTML = `<div class="card-header"><h2>${esc(t('p2p.tradesTitle'))}</h2>${tradable ? `<div class="seg" role="group" aria-label="${esc(t('p2p.tradesTitle'))}"><button type="button" data-tlist="done">${esc(t('p2p.done'))}</button><button type="button" data-tlist="mine">${esc(t('p2p.mine'))}</button></div>` : ''}</div>
      <div id="p2p-done" class="tl"></div>${tradable ? '<div id="p2p-mine" class="tl" hidden></div>' : ''}`;
    $('p2p-trades').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tlist]');
      if (!b) return;
      tview = b.dataset.tlist;
      showTrades();
    });
    const key = (kind, hash) => `quinvium.${lab ? 'p2p4' : 'p2p'}.${kind}.${stats.chainId}.${address}.${hash}`.toLowerCase();
    const secretOf = (hash) => store.get(key('secret', hash));
    /**
     * Ids of the buyer's locks on the other chain sent from this browser for one trade, oldest first. A second attempt adds
     * its id and never replaces the first: on 21 December 2026 a repeated click replaced the id of a lock that had gone
     * through with one that never existed, and the trade asked for "Lock USDT" ever after.
     */
    const counterIds = (hash) => String(store.get(key('counter', hash)) ?? '').split(',').filter(Boolean);
    const addCounterId = (hash, id) => store.set(key('counter', hash), [...counterIds(hash).filter((x) => x !== id), id].join(','));
    /** A new secret is saved before it is used, so a closed page never loses the key to coins already locked. */
    const newSecret = () => {
      const secret = ethers.hexlify(ethers.randomBytes(32));
      const hash = ethers.sha256(secret);
      store.set(key('secret', hash), secret);
      if (lab && secretOf(hash) !== secret) throw new Error(t('p2p.journal'));
      return hash;
    };
    const chainNow = async (p) => (await p.getBlock('latest')).timestamp;
    const salt = () => ethers.hexlify(ethers.randomBytes(32));
    const mined = async (progress, tx, step, lockId) => {
      progress({ tx, step, lockId });
      let r;
      try {
        r = await tx.wait();
      } catch (e) {
        // A wallet speed-up uses the same sender and nonce but a new hash.
        // An arbitrary replacement is not evidence that the requested call succeeded.
        const next = e?.replacement;
        if (e?.code !== 'TRANSACTION_REPLACED' || !next || !same(next.from, tx.from) || next.nonce !== tx.nonce
          || next.chainId !== tx.chainId || !same(e.receipt?.hash, next.hash) || e.receipt?.status !== 1) throw e;
        if (e.reason === 'cancelled' && same(next.from, next.to) && next.value === 0n && next.data === '0x') {
          throw Object.assign(new Error(t('tool.failed')), { code: 'ACTION_REJECTED', cancelledHash: tx.hash });
        }
        if (e.reason !== 'repriced' || !same(next.to, tx.to) || next.value !== tx.value || next.data !== tx.data) throw e;
        progress({ tx: next, step, lockId, replaces: tx.hash });
        tx = next;
        r = e.receipt;
      }
      if (!r.status || (lab && (r.status !== 1 || !same(r.hash, tx.hash)))) throw new Error(t('tool.failed'));
      progress({ tx, r, step, lockId });
      return r;
    };
    async function checkLab() {
      if (!lab) return;
      if (rpcBase !== location.origin || provider() !== ex.runner || route().name !== 'p2p' || route().query.get('exchange') !== '4') throw new Error(t('p2p.notConfirmed'));
      await v4.check();
    }
    async function checkWallet(chainId) {
      if (lab && BigInt(await wallet().request({ method: 'eth_chainId' })) !== BigInt(chainId)) throw new Error(t('p2p.notConfirmed'));
    }
    const onQuinvium = async (progress, call, step) => {
      progress(t('p2p.working'));
      const s = await signer();
      await checkWallet(stats.chainId);
      const c = new ethers.Contract(address, held ? contracts[contractName].abi : [...contracts.P2PExchange.abi, ...P2P_OLD_ABI], s);
      return mined(progress, await call(c, await s.getAddress()), step);
    };
    /** What a step costs in QU at today's fee, and whether this wallet can pay it itself. */
    async function relayFee(type, node = provider()) {
      const f = await node.getFeeData();
      return P2P_RELAY_GAS[type] * (f.maxFeePerGas ?? f.gasPrice ?? 10n ** 9n) * 2n;
    }
    async function canPay(type, node = provider()) {
      const me = await connectedAddress();
      if (!me || !signedSteps) return true;
      const [have, fee] = await Promise.all([node.getBalance(me), relayFee(type, node)]);
      return have >= fee;
    }
    /**
     * The QU this wallet lacks to send the given steps itself, or 0n when it has enough. A buyer takes and claims from their
     * own wallet: signed for the seller to send, the claim waits at the nodes with the secret in it, and a seller who reads
     * it there can take the coins on the other chain and never send the claim, so the QU goes back to them. Buying without
     * QU comes back with an exchange that gives the buyer QU for the fee when the seller locks.
     */
    async function quMissing(types, node = provider()) {
      const me = await connectedAddress();
      if (!me) return 0n;
      const [have, ...fees] = await Promise.all([node.getBalance(me), ...types.map((type) => relayFee(type, node))]);
      const need = fees.reduce((a, b) => a + b, 0n);
      return have >= need ? 0n : need;
    }
    /**
     * A step of a buyer with no QU: the wallet signs it (no fee, nothing leaves the wallet) and a Quinvium node takes the
     * call, checks it and passes it to the other nodes. The seller's page finds it there and sends it.
     * The call goes to one of the network's own nodes when one answers: a community node could keep it to itself.
     */
    async function handOver(progress, type, value, fn, args, node = null) {
      progress(t('p2p.signing'));
      const s = await signer();
      await checkWallet(stats.chainId);
      if (lab && type === 'Take' && !same(await s.getAddress(), value.takerCounterAddress)) throw new Error(t('p2p.notConfirmed'));
      const sig = await s.signTypedData({ name: 'Quinvium P2P', version: lab ? '2' : '1', chainId: stats.chainId, verifyingContract: address }, { [type]: lab && type === 'Take' ? v4.takeFields : P2P_TYPES[type] }, value);
      const data = ex.interface.encodeFunctionData(fn, [...args, value.fee, value.deadline, sig]);
      const to = node ?? (await trustedProvider()) ?? provider();
      await to.send('quinvium_sendSignedCall', [{ to: address, data }]);
      progress(fill('p2p.handed', { ...v, fee: units(value.fee, 18, 6) }), 'good');
    }
    const signDeadline = async (node = provider()) => BigInt(await chainNow(node) + P2P_SIGN_TTL);
    /**
     * The trade as one of the network's own nodes shows it, with both parties and the seller's address on the other chain.
     * The steps that lock coins or reveal the secret use this copy, not the one on screen: the page may be reading from a
     * community node, and such a node could show another trade, another address or a lock that does not exist.
     */
    async function sure(x) {
      const node = await trustedProvider();
      if (!node) throw new Error(t('p2p.noTrusted'));
      const c = at(contractName, address, node);
      const [tr, now] = await Promise.all([c.getTrade(x.id), chainNow(node)]);
      const [o, lock] = await Promise.all([c.getOffer(tr.offerId), tr.lockId !== ZERO ? c.getLock(tr.lockId) : null]);
      if (!mine(o.counterChainId, o.counterToken)) throw new Error(t('p2p.notConfirmed'));
      const [seller, buyer] = o.makerSellsQU ? [o.maker, tr.taker] : [tr.taker, o.maker];
      return { id: x.id, tr, o, seller, buyer, sellerCounter: o.makerSellsQU ? o.makerCounterAddress : tr.takerCounterAddress, lock, now, node };
    }
    const same = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
    /** Steps of buyers waiting at the nodes for this exchange, decoded. */
    async function signedCalls() {
      if (!signedSteps) return [];
      const list = await provider().send('quinvium_signedCalls', [address]).catch(() => []);
      return list.map((c) => {
        try {
          const d = ex.interface.parseTransaction({ data: c.data });
          return { data: c.data, name: d.name, args: d.args, deadline: Number(c.deadline) };
        } catch { return null; }
      }).filter(Boolean);
    }
    /** The seller (or anyone) sends a buyer's signed step as their own transaction, after checking it still passes. */
    async function relay(progress, data) {
      progress(t('p2p.working'));
      const s = await signer();
      await checkWallet(stats.chainId);
      await provider().call({ to: address, data, from: await s.getAddress() });
      return mined(progress, await s.sendTransaction({ to: address, data }));
    }

    /** Steps on the other chain: the wallet switches there and comes back only after the receipt, as on the Bridge page. */
    async function onOther(progress, fn) {
      await connect();
      progress(fill('p2p.switching', v));
      await switchChain(pair.chainId, net);
      try {
        await checkWallet(pair.chainId);
        const s = await new ethers.BrowserProvider(wallet()).getSigner();
        progress(t('p2p.working'));
        return await fn(s, await s.getAddress());
      } finally {
        await switchChain(stats.chainId).catch(() => {});
      }
    }

    /** What is wrong with the buyer's lock on the other chain, or null when the seller can safely lock QU. */
    function counterProblem(x) {
      const c = x.counter;
      if (!c || c.state !== LOCK_OPEN) return 'missing';
      if (c.recipient.toLowerCase() !== x.sellerCounter.toLowerCase()) return 'recipient';
      if (c.token.toLowerCase() !== pair.token.toLowerCase()) return 'token';
      if (c.amount < x.tr.counterAmount) return 'amount';
      if (c.hashlock !== x.tr.hashlock) return 'hash';
      if (x.rNow === null || Number(c.timelock) < x.rNow + P2P_SELLER_LOCK + P2P_MARGIN) return 'time';
      return null;
    }

    /** The wallet pays the fee on the other chain itself: without its coin there the step fails in the wallet with an unclear error. */
    async function feeCheck(gasLimit) {
      const me = await connectedAddress();
      const [have, fee] = await Promise.all([remote.getBalance(me), remote.getFeeData()]);
      const need = BigInt(gasLimit) * (fee.maxFeePerGas ?? fee.gasPrice ?? 0n);
      if (have < need) throw new Error(fill('p2p.lowGas', { ...v, have: units(have, gas.decimals, 6), need: units(need, gas.decimals, 6) }));
    }

    /**
     * The buyer's lock on the other chain that this browser saved before sending it, read again a few times. A public node
     * there can fail a call or answer from a block before the lock (reported 21 December 2026: USDT locked for trade #16, the
     * page offered "Lock USDT" again and then said the wallet had no USDT left). Returns the lock, null when no lock was saved,
     * or throws when the chain cannot be read: then nothing new may be locked, or the buyer would pay twice.
     */
    async function savedCounterLock(hash, tries = 4) {
      const ids = counterIds(hash);
      if (!ids.length) return null;
      let unread = false;
      for (let i = 0; i < tries; i++) {
        if (i) await new Promise((r) => setTimeout(r, 1500 * i));
        unread = false;
        const locks = await Promise.all(ids.map((id) => remoteSwap.getLock(id).catch(() => { unread = true; return null; })));
        const open = locks.findIndex((l) => l?.state === LOCK_OPEN);
        if (open >= 0) return { id: ids[open], lock: locks[open] };
        if (!unread && (i === tries - 1 || locks.some((l) => l?.state))) {
          const known = locks.findIndex((l) => l?.state);
          return known < 0 ? { id: ids.at(-1), lock: locks.at(-1) } : { id: ids[known], lock: locks[known] };
        }
      }
      throw new Error(fill('p2p.lockUnread', v));
    }

    async function report(x, id, p) {
      if (await canPay('ReportCounterLock')) return onQuinvium(p, (c, from) => {
        if (!same(from, x.buyer)) throw new Error(t('p2p.notConfirmed'));
        return c.reportCounterLock(x.id, id);
      }, 'report');
      const value = { tradeId: BigInt(x.id), counterLockId: id, fee: await relayFee('ReportCounterLock'), deadline: await signDeadline() };
      await handOver(p, 'ReportCounterLock', value, 'reportCounterLockFor', [BigInt(x.id), id]);
      store.set(key('signed', `${x.tr.hashlock}.report`), String(value.deadline));
      return null;
    }

    // Keep an id across a lost connection. A wallet rejection or a mined revert is a definite failure, so it
    // must not strand the buyer in recovery. A timeout and a not-yet-indexed transaction are not such evidence.
    async function sendLock(hash, id, progress, send) {
      addCounterId(hash, id);
      if (!counterIds(hash).includes(id)) throw new Error(t('p2p.notConfirmed'));
      try {
        return await mined(progress, await send(), 'lockOther', id);
      } catch (e) {
        if (e?.code === 'ACTION_REJECTED' || e?.code === 4001 || e?.receipt?.status === 0) {
          store.set(key('counter', hash), counterIds(hash).filter((x) => x !== id).join(','));
        }
        throw e;
      }
    }

    // Local v4 sell offers reverse the lock order. Re-read both networks and
    // use the same validated next action before signing and when drawing a card.
    const sale4 = (x) => lab && x.o.makerSellsQU;
    async function readSale(x, expected, me) {
      await checkLab();
      const real = await sure(x);
      if (!sale4(real) || !same(me, x.iSell ? real.seller : real.buyer)
        || real.tr.hashlock !== x.tr.hashlock || real.tr.lockId !== x.tr.lockId) throw new Error(t('p2p.notConfirmed'));
      const [counter, rNow] = await Promise.all([remoteSwap.getLock(real.tr.counterLockId).catch(() => null), chainNow(remote).catch(() => null)]);
      const s = await v4.inspect({ ...real, iSell: x.iSell, qNow: real.now, rNow, counter });
      if (s.action?.run !== expected) throw new Error(t('p2p.notConfirmed'));
      return real;
    }
    // Automatic collection: reads the seller's trades itself, so it also works while the wallet is locked or on another account.
    const auto = lab ? v4.autoCollector({ ethers, other: remote, vault: v4.vault, claimGas: P2P_GAS_CLAIM,
      slot: { get: () => store.get(key('auto', 'helper')), set: (x) => store.set(key('auto', 'helper'), x), del: () => store.del(key('auto', 'helper')) } }) : null;
    const autoState = { left: null, error: '', sending: new Set() };
    async function autoCollect() {
      const seller = auto?.seller();
      if (!seller || p2pRunning) return;
      autoState.left = await auto.claimsLeft().catch(() => autoState.left);
      const [ids] = await ex.userTrades(seller, ethers.MaxUint256, P2P_MY_TRADES);
      for (const id of ids) {
        const tr = await ex.getTrade(id);
        const secret = tr.state === P2P_STATE.locked && secretOf(tr.hashlock);
        if (!secret || ethers.sha256(secret) !== tr.hashlock) continue;
        // Not paid yet, already collected or too late: readSale refuses it, the same check as before the button's step.
        const real = await readSale({ id: Number(id), tr, iSell: true }, 'v4Collect', seller).catch(() => null);
        if (!real) continue;
        autoState.sending.add(Number(id));
        try {
          await auto.collect(real.tr.counterLockId, secret);
          autoState.error = '';
        } catch {
          autoState.error = `Trade #${id} could not be collected automatically. Use its button.`;
        } finally { autoState.sending.delete(Number(id)); }
      }
    }
    if (lab) {
      const every = window.AETHER_TEST_BELL_MS || 20_000;
      const turn = async () => {
        if (!tradePage.isConnected) return;
        // One tab at a time: two would pay for the same claim twice.
        const run = () => autoCollect().catch(() => {});
        if (navigator.locks) await navigator.locks.request(key('auto', 'run'), { ifAvailable: true }, (l) => (l ? run() : null)).catch(() => {});
        else await run();
        if (tradePage.isConnected && auto.seller()) await refreshMine();
        if (tradePage.isConnected) setTimeout(turn, every);
      };
      setTimeout(turn, every);
    }
    const autoPanel = () => {
      if (!auto || !mineState.me) return '';
      const on = auto.seller();
      if (!on && !mineState.offers.some((x) => x.o.makerSellsQU) && !mineState.trades.some((x) => x.iSell)) return '';
      if (on && !same(on, mineState.me)) return `<div class="notice info" data-auto="other">Automatic collection runs for ${esc(short(on, 6))} in this browser.</div>`;
      const low = on && autoState.left !== null && autoState.left < 3;
      return `<div class="notice info" data-auto="${on ? 'on' : 'off'}"><p>${on
        ? `<b>Automatic collection is on.</b> Payments for your offers are collected while this page is open, also when the wallet is locked.${autoState.left === null ? '' : ` Fees left for about ${num(autoState.left)} payments.`}`
        : '<b>Automatic collection is off.</b> A helper key in this browser can collect payments for you. It gets only a little money for fees and the payments always go to your address.'}</p>
        ${low ? '<p class="hint need">The helper is running out of fee money.</p>' : ''}${autoState.error ? `<p class="hint need">${esc(autoState.error)}</p>` : ''}
        ${!on || low ? `<button type="button" class="primary-btn" data-auto-on>${on ? 'Add fee money' : 'Turn on'}</button>` : ''}
        ${on ? '<button type="button" class="ghost-btn" data-auto-off>Turn off and return fee money</button>' : ''}</div>`;
    };
    const sellerHashes = () => Array.from({ length: 8 }, () => newSecret());
    const actions = {
      async v4Pay(x, p) {
        const { tr, o } = await readSale(x, 'v4Pay', await connectedAddress());
        await feeCheck(P2P_GAS_LOCK);
        await onOther(p, async (s, me) => {
          if (!same(me, tr.takerCounterAddress)) throw new Error(t('p2p.notConfirmed'));
          const token = new ethers.Contract(pair.token, TOKEN_ABI, s);
          const amount = tr.counterAmount;
          if (await token.balanceOf(me) < amount) throw new Error(t('p2p.noBalance'));
          const until = await ex.counterTimelockOf(x.id);
          const id = await remoteSwap.lockId(me, o.makerCounterAddress, pair.token, amount, tr.hashlock, until, ZERO);
          if (id !== tr.counterLockId) throw new Error(t('p2p.notConfirmed'));
          if (await token.allowance(me, swapAddress) < amount) {
            if (sentStep(x.id)?.step === 'approve') throw new Error(t('p2p.sending'));
            await mined(p, await token.approve(swapAddress, amount), 'approve');
          }
          await readSale(x, 'v4Pay', me);
          await checkWallet(pair.chainId);
          if (!same(await connectedAddress(), me)) throw new Error(t('p2p.notConfirmed'));
          await sendLock(tr.hashlock, id, p, () => v4.vault.connect(s).lock(o.makerCounterAddress, pair.token, amount, tr.hashlock, until, ZERO));
        });
      },
      async v4Collect(x, p) {
        await feeCheck(P2P_GAS_CLAIM);
        return onOther(p, async (s, me) => {
          const { tr } = await readSale(x, 'v4Collect', me);
          const secret = secretOf(tr.hashlock);
          if (!secret || ethers.sha256(secret) !== tr.hashlock) throw new Error('The seller secret is missing from this test profile.');
          return mined(p, await v4.vault.connect(s).claim(tr.counterLockId, secret), 'v4Collect');
        });
      },
      v4Settle: (x, p) => onQuinvium(p, async (c, me) => {
        const { tr } = await readSale(x, 'v4Settle', me);
        const secret = await remoteSwap.revealed(tr.hashlock);
        if (secret === ZERO || ethers.sha256(secret) !== tr.hashlock) throw new Error(t('p2p.notConfirmed'));
        return c.claim(tr.lockId, secret);
      }, 'claimQu'),
      v4RefundQu: (x, p) => onQuinvium(p, async (c, me) => {
        const { tr } = await readSale(x, 'v4RefundQu', me);
        return c.refund(tr.lockId);
      }, 'v4RefundQu'),
      v4RefundOther: (x, p) => onOther(p, async (s, me) => {
        const { tr } = await readSale(x, 'v4RefundOther', me);
        return mined(p, await v4.vault.connect(s).refund(tr.counterLockId), 'v4RefundOther');
      }),
      commit: (x, p) => onQuinvium(p, (c) => c.commit(x.id, newSecret())),
      release: (x, p) => onQuinvium(p, (c) => c.release(x.id)),
      async claimQu(x, p) {
        // The secret goes out only for a lock that one of the network's own nodes shows: open, for this wallet and with time
        // left to claim. A node that showed a lock that does not exist would pass the secret to the seller, who could then
        // take the buyer's coins on the other chain.
        const real = await sure(x);
        const l = real.lock;
        const secret = secretOf(real.tr.hashlock);
        if (!secret) throw new Error(fill('p2p.noSecret', v));
        if (real.tr.state !== P2P_STATE.locked || l?.state !== LOCK_OPEN || !same(l.recipient, await connectedAddress()) || !same(real.buyer, l.recipient)
          || l.hashlock !== real.tr.hashlock || Number(l.timelock) <= real.now + P2P_CLAIM_MARGIN) throw new Error(t('p2p.notConfirmed'));
        const need = await quMissing(['Claim'], real.node);
        if (need) throw new Error(fill('p2p.needQuClaim', { ...v, fee: units(need, 18, 6) }));
        return onQuinvium(p, (c, from) => {
          if (!same(from, real.buyer)) throw new Error(t('p2p.notConfirmed'));
          return c.claim(real.tr.lockId, secret);
        }, 'claimQu');
      },
      relay: (x, p) => relay(p, x.signed.data),
      refundQu: (x, p) => onQuinvium(p, (c) => c.refund(x.tr.lockId)),
      report: (x, p) => actions.lockOther(x, p, true),
      async lockQu(x, p) {
        // Read again where nobody can fake it: the trade from one of the network's own nodes, the buyer's lock from the other
        // chain's public node. A community node could point to a lock there that pays someone else.
        const real = await sure(x);
        if (real.tr.state !== P2P_STATE.reserved || real.tr.counterLockId === ZERO || !same(real.seller, await connectedAddress())) throw new Error(t('p2p.notConfirmed'));
        real.counter = await remoteSwap.getLock(real.tr.counterLockId);
        real.rNow = await chainNow(remote);
        const why = counterProblem(real);
        if (why) throw new Error(fill('p2p.sBadLock', { ...v, why: t(`p2p.why.${why}`) }));
        // The earlier of the two clocks: a node that shows a later time must not stretch this lock past the buyer's one.
        const until = BigInt(Math.min(real.now, real.rNow) + P2P_SELLER_LOCK);
        // A sale on this exchange already holds the QU: it is locked out of the offer, nothing leaves the wallet.
        if (held && real.o.makerSellsQU) return onQuinvium(p, (c) => c.lockFromOffer(real.id, until, salt()));
        return onQuinvium(p, (c) => c.lock(real.buyer, ethers.ZeroAddress, real.tr.quAmount, real.tr.hashlock, until, salt(), { value: real.tr.quAmount }));
      },
      async lockOther(x, p, reportOnly = false) {
        // The seller's address there and the amount come from one of the network's own nodes: a community node could name
        // another address, and the coins would wait there for a seller who never locks QU.
        const real = await sure(x);
        const me = await connectedAddress();
        if (real.tr.state !== P2P_STATE.reserved || !same(real.buyer, me) || real.tr.counterLockId !== ZERO
          || real.tr.hashlock !== x.tr.hashlock || real.now >= Number(real.tr.reservedAt) + P2P_RESERVE) throw new Error(t('p2p.notConfirmed'));
        const hash = real.tr.hashlock;
        const amount = real.tr.counterAmount;
        // Locked already from this browser: only record it on Quinvium, never lock the same trade twice.
        const saved = await savedCounterLock(hash);
        if (saved) {
          const l = saved.lock;
          if (l.state !== LOCK_OPEN || l.hashlock !== hash || !same(l.token, pair.token) || !same(l.recipient, real.sellerCounter)
            || l.amount !== amount || !same(l.sender, held && !real.o.makerSellsQU ? swapAddress : me)) throw new Error(fill('p2p.checkPrevious', v));
          return report(real, saved.id, p);
        }
        if (reportOnly || x.counterId || real.now >= Number(real.tr.reservedAt) + P2P_RESERVE - 900) throw new Error(t('p2p.notConfirmed'));
        if (!secretOf(hash)) throw new Error(fill('p2p.noSecret', v));
        // The maker of a purchase on this exchange pays from the deposit the offer names; the lock's sender is P2PVault.
        if (held && !real.o.makerSellsQU) {
          const dep = await at(contractName, address, real.node).counterDepositOf(real.tr.offerId);
          const d = await new ethers.Contract(swapAddress, vaultAbi, remote).getDeposit(dep);
          if (!same(d.owner, me) || d.amount < amount) throw new Error(fill('p2p.noDeposit', v));
          await feeCheck(P2P_GAS_LOCK);
          const until = BigInt(await chainNow(remote) + P2P_BUYER_LOCK);
          const s = salt();
          const id = await remoteSwap.lockId(swapAddress, real.sellerCounter, pair.token, amount, hash, until, s);
          await onOther(p, (signerThere, from) => {
            if (!same(from, me)) throw new Error(t('p2p.notConfirmed'));
            return sendLock(hash, id, p, () => at('P2PVault', swapAddress, signerThere).lockFromDeposit(dep, real.sellerCounter, amount, hash, until, s));
          });
          return report(real, id, p);
        }
        const have = await new ethers.Contract(pair.token, TOKEN_ABI, remote).balanceOf(me);
        if (have < amount) throw new Error(fill('p2p.lowOther', { ...v, have: units(have, pair.decimals, 4) }));
        await feeCheck(P2P_GAS_LOCK);
        const until = BigInt(await chainNow(remote) + P2P_BUYER_LOCK);
        const s = salt();
        const id = await remoteSwap.lockId(me, real.sellerCounter, pair.token, amount, hash, until, s);
        await onOther(p, async (signerThere, from) => {
          if (!same(from, me)) throw new Error(t('p2p.notConfirmed'));
          const token = new ethers.Contract(pair.token, TOKEN_ABI, signerThere);
          if (await token.allowance(from, swapAddress) < amount) {
            // The wallet RPC can lag behind the public RPC that saw the approval.
            if (sentStep(x.id)?.step === 'approve') throw new Error(fill('p2p.checkPrevious', v));
            await mined(p, await token.approve(swapAddress, amount), 'approve');
          }
          await sendLock(hash, id, p, () => at('AtomicSwap', swapAddress, signerThere).lock(real.sellerCounter, pair.token, amount, hash, until, s));
        });
        return report(real, id, p);
      },
      async claimOther(x, p) {
        // The secret must open the buyer's lock there (read from that chain); a wrong one would only cost the fee.
        if (!x.counter || !x.revealed || x.revealed === ZERO || ethers.sha256(x.revealed) !== x.counter.hashlock) throw new Error(t('p2p.notConfirmed'));
        await feeCheck(P2P_GAS_CLAIM);
        return onOther(p, async (s) => mined(p, await at('AtomicSwap', swapAddress, s).claim(x.counterId, x.revealed)));
      },
      async refundOther(x, p) {
        await feeCheck(P2P_GAS_CLAIM);
        return onOther(p, async (s) => mined(p, await at('AtomicSwap', swapAddress, s).refund(x.counterId)));
      },
    };

    /**
     * After an offer expires its maker takes back what nobody took: the QU of a sale straight from the exchange, the deposit
     * of a purchase from P2PVault on the other chain (closing the offer here first, so it leaves the book).
     */
    async function takeBack(x, p) {
      if (x.o.open) await onQuinvium(p, (c) => c.closeExpired(x.id));
      if (x.o.makerSellsQU || !remote) return;
      const dep = await ex.counterDepositOf(x.id);
      const d = dep ? await new ethers.Contract(swapAddress, vaultAbi, remote).getDeposit(dep) : null;
      if (!d || d.amount === 0n || !same(d.owner, await connectedAddress())) return;
      await feeCheck(P2P_GAS_CLAIM);
      await onOther(p, async (s) => mined(p, await at('P2PVault', swapAddress, s).withdraw(dep)));
    }

    const mineState = { me: null, trades: [], offers: [], deposits: [], pending: [], incoming: [], busy: false, html: '', now: null };
    /** Takes this browser signed that no seller has sent yet: hash -> { offerId, quAmount, deadline } as JSON. */
    const pendingKey = () => key('pending', lab ? `takes.${mineState.me}` : 'takes');
    const pendingTakes = () => { try { return JSON.parse(store.get(pendingKey()) ?? '{}'); } catch { return {}; } };
    const savePending = (all) => store.set(pendingKey(), JSON.stringify(all));
    function sentStep(id) {
      try {
        const sent = JSON.parse(store.get(key('sent', id)) ?? 'null');
        return ethers.isHexString(sent?.hash, 32) ? sent : null;
      } catch { return null; }
    }
    // The injected wallet supplies a hash only after sending. Check that the
    // browser can retain it before prompting for a payment or a claim.
    function checkJournal(id) {
      const k = key('probe', id);
      try {
        if (localStorage.getItem(key('sent', id)) !== null && !sentStep(id)) throw new Error();
        const probe = '0'.repeat(512);
        localStorage.setItem(k, probe);
        if (localStorage.getItem(k) !== probe) throw new Error();
      } catch {
        throw new Error(t('p2p.journal'));
      } finally { store.del(k); }
    }
    function forgetStep(id, hash) {
      // Another tab may already have moved on from approval to lock or report.
      if (sentStep(id)?.hash === hash) store.del(key('sent', id));
    }
    // A wallet timeout is not a rejection. Only the matching chain can confirm a
    // broadcast. A receipt can also arrive before a node shows the updated trade.
    async function waitingForStep(x) {
      const sent = sentStep(x.id);
      if (!sent) return null;
      const { tr, qNow } = x;
      const { hash, step, lockId } = sent;
      const reserving = tr.state === P2P_STATE.reserved && tr.counterLockId === ZERO
        && qNow < Number(tr.reservedAt) + P2P_RESERVE;
      const claiming = tr.state === P2P_STATE.locked && qNow < Number(x.lock?.timelock);
      if (sale4(x) && ['v4Collect', 'v4RefundQu', 'v4RefundOther'].includes(step)) {
        const qRefund = step === 'v4RefundQu';
        const rpc = qRefund ? ex.runner : remote;
        const done = qRefund ? tr.state === P2P_STATE.failed : x.counter?.state === (step === 'v4Collect' ? 2n : LOCK_REFUNDED);
        const receipt = done ? null : await rpc.getTransactionReceipt(hash).catch(() => null);
        if (!done && !(receipt?.status === 0 && same(receipt.hash, hash)) && !(step === 'v4Collect' && !claiming)) return hash;
        forgetStep(x.id, hash);
        return null;
      }
      const payment = step === 'approve' || step === 'lockOther' || step === 'report';
      const payWindow = sale4(x) ? claiming && !x.counter?.state : reserving;
      if (payment || step === 'claimQu') {
        // A tab still displaying the reservation must not discard a later claim.
        if (step === 'claimQu' && tr.state === P2P_STATE.reserved) return hash;
        // Never hide a later step, an expired reservation or a refund behind an old send.
        if ((payment ? !payWindow : !claiming) || (step === 'lockOther' && x.counter?.state && same(x.counterId, lockId))) {
          forgetStep(x.id, hash);
          return null;
        }
        const node = step === 'approve' || step === 'lockOther' ? remote : await trustedProvider().catch(() => null);
        if (!node) return hash;
        const receipt = await node.getTransactionReceipt(hash).catch(() => null);
        if (sentStep(x.id)?.hash !== hash) return sentStep(x.id)?.hash ?? null;
        if (!receipt || !same(receipt.hash, hash)) return hash;
        if (receipt.status === 0) {
          if (step === 'lockOther' && lockId) {
            store.set(key('counter', tr.hashlock), counterIds(tr.hashlock).filter((id) => id !== lockId).join(','));
          }
          forgetStep(x.id, hash);
          return null;
        }
        if (step === 'approve' && receipt.status === 1) {
          const token = new ethers.Contract(pair.token, TOKEN_ABI, remote);
          const allowance = await token.allowance(x.buyer, swapAddress).catch(() => null);
          // Keep the approval marker until the next broadcast, including if the user declines the lock.
          if (allowance !== null && allowance >= tr.counterAmount) return null;
        }
        return hash;
      }
      // Older versions saved just the hash. Keep checking both networks while
      // the buyer could otherwise repeat a payment or claim.
      const found = await Promise.all([provider(), remote].map((n) => n.getTransactionReceipt(hash).catch(() => null)));
      const timedOut = Date.now() - Number(sent.at) > P2P_SENT_WAIT;
      if (found.some((r) => same(r?.hash, hash) && (r.status === 0 || r.status === 1)) || (timedOut && (x.iSell || !(reserving || claiming)))) {
        forgetStep(x.id, hash);
        return null;
      }
      return hash;
    }

    // Wallet events and new blocks may race. Publish a complete snapshot
    // at once so the click handler sees the same step as the rendered card.
    let requested = 0;
    let applied = 0;
    async function loadMine() {
      const revision = ++requested;
      const me = tradable ? await connectedAddress() : null;
      if (!tradePage.isConnected || revision < applied) return;
      if (!me || (mineState.me && !same(me, mineState.me))) {
        applied = revision;
        Object.assign(mineState, { me: null, trades: [], offers: [], deposits: [], incoming: [], pending: [], now: null });
        if (!me) return;
      }
      const [[tradeIds], [offerIds]] = await Promise.all([ex.userTrades(me, ethers.MaxUint256, P2P_MY_TRADES), ex.userOffers(me, ethers.MaxUint256, P2P_MY_OFFERS)]);
      const offers = new Map();
      const offer = (id) => {
        if (!offers.has(String(id))) offers.set(String(id), ex.getOffer(id));
        return offers.get(String(id));
      };
      const [qNow, rNow] = await Promise.all([chainNow(provider()), chainNow(remote).catch(() => null)]);
      const trades = await Promise.all(tradeIds.map(async (id) => {
        const tr = await ex.getTrade(id);
        const o = await offer(tr.offerId);
        if (!mine(o.counterChainId, o.counterToken)) return null;
        const [seller, buyer] = o.makerSellsQU ? [o.maker, tr.taker] : [tr.taker, o.maker];
        let counterId = tr.counterLockId !== ZERO ? tr.counterLockId : null;
        const [lock, saved, revealed] = await Promise.all([
          tr.lockId !== ZERO ? ex.getLock(tr.lockId) : null,
          counterId ? remoteSwap.getLock(counterId).then((l) => ({ id: counterId, lock: l }), () => undefined)
            : tr.hashlock !== ZERO ? savedCounterLock(tr.hashlock, 1).catch(() => undefined) : null,
          tr.state === P2P_STATE.filled ? ex.revealed(tr.hashlock) : null,
        ]);
        // A saved lock that could not be read keeps its id, so the card does not mistake it for no lock at all.
        if (!counterId && tr.hashlock !== ZERO) counterId = saved?.id ?? counterIds(tr.hashlock).at(-1) ?? null;
        const counter = saved === undefined ? undefined : saved?.lock ?? null;
        return { id: Number(id), tr, o, seller, buyer, sellerCounter: o.makerSellsQU ? o.makerCounterAddress : tr.takerCounterAddress, iSell: seller.toLowerCase() === me.toLowerCase(), counterId, lock, counter: counter ?? null, counterUnread: counter === undefined, revealed, qNow, rNow };
      }));
      const current = trades.filter(Boolean);
      await Promise.all(current.map(async (x) => {
        if (sale4(x)) x.v4 = await v4.inspect(x);
        x.sending = await waitingForStep(x);
      }));
      if (!tradePage.isConnected || revision < applied) return;
      // A signed take is a trade only once someone sent it; until then it waits here, then it is gone.
      const pending = pendingTakes();
      const known = new Set(current.map((x) => x.tr.hashlock.toLowerCase()));
      for (const h of Object.keys(pending)) if (known.has(h) || (await ex.tradeByHashlock(h)) !== 0n) delete pending[h];
      if (!tradePage.isConnected || revision < applied) return;
      savePending(pending);
      const waiting = Object.entries(pending).map(([hash, x]) => ({ hash, quAmount: BigInt(x.quAmount), counterAmount: BigInt(x.counterAmount ?? 0), deadline: Number(x.deadline), late: qNow > Number(x.deadline) }));
      // Steps that buyers signed and that concern me as the seller: takes of my offers, reports and claims of my trades.
      const calls = await signedCalls();
      const myOffers = new Set(offerIds.map(String));
      for (const x of current) {
        if (!x.iSell) continue;
        x.signed = calls.find((c) => (c.name === 'reportCounterLockFor' && String(c.args[0]) === String(x.id) && x.tr.counterLockId === ZERO)
          || (c.name === 'claimFor' && c.args[0] === x.tr.lockId && x.tr.state === P2P_STATE.locked)) ?? null;
      }
      // A node drops a sent call only at its next check, so a take that already made a trade is skipped here.
      const takes = calls.filter((c) => c.name === 'takeFor' && myOffers.has(String(c.args[1])));
      const fresh = await Promise.all(takes.map((c) => ex.tradeByHashlock(c.args[4]).then((id) => id === 0n, () => false)));
      const incoming = takes.filter((_, i) => fresh[i]).map((c) => ({ ...c, quAmount: c.args[2], fee: c.args[lab ? 6 : 5] }));
      const openOffers = (await Promise.all(offerIds.map(async (id) => ({ id: Number(id), o: await offer(id) }))))
        .filter((x) => x.o.open && mine(x.o.counterChainId, x.o.counterToken));
      if (lab) await Promise.all(openOffers.filter(sale4).map(async (x) => {
        x.empty = x.o.remaining > 0n && await ex.nextHashlock(x.id) === ZERO;
      }));
      const deposits = await looseDeposits(me, openOffers).catch(() => []);
      if (!tradePage.isConnected || revision < applied) return;
      applied = revision;
      Object.assign(mineState, { me, now: qNow, trades: current, pending: waiting, incoming, offers: openOffers, deposits });
    }

    /**
     * My deposits in P2PVault that no open offer pays from and that still hold coins: a purchase whose offer then failed to
     * post (issue #234), or an offer closed before its deposit was withdrawn. Each is withdrawn after its unlock time.
     */
    async function looseDeposits(me, openOffers) {
      if (!held || !remote) return [];
      const vault = new ethers.Contract(swapAddress, vaultAbi, remote);
      const [ids] = await vault.userDeposits(me, ethers.MaxUint256, P2P_MY_OFFERS);
      const used = new Set((await Promise.all(openOffers.filter((x) => !x.o.makerSellsQU)
        .map((x) => ex.counterDepositOf(x.id).catch(() => 0n)))).map(String));
      const list = await Promise.all(ids.filter((id) => !used.has(String(id))).map(async (id) => ({ id: Number(id), d: await vault.getDeposit(id) })));
      return list.filter((x) => x.d.amount > 0n && same(x.d.token, pair.token)).map((x) => ({ id: x.id, amount: x.d.amount, unlockAt: Number(x.d.unlockAt) }));
    }

    /** Where a trade stands for me and the one thing I can do now: text, tone and an optional button. */
    function stepOf(x) {
      const { tr, qNow, rNow, counter: c } = x;
      const a = { ...v, qu: units(tr.quAmount, 18, 4), other: units(tr.counterAmount, pair.decimals, 4) };
      const say = (k, extra = {}) => fill(k, { ...a, ...extra });
      const act = (run, k) => ({ run, label: say(k) });
      const reserveEnd = Number(tr.reservedAt) + (tr.counterLockId !== ZERO ? 2 : 1) * P2P_RESERVE;
      const late = qNow >= reserveEnd;
      if (x.sending) return { text: say('p2p.sending'), tone: 'wait' };
      if (sale4(x)) {
        if (autoState.sending.has(x.id)) return { text: 'Collecting the payment automatically.', tone: 'wait' };
        if (x.v4.action?.run === 'v4Collect' && !secretOf(tr.hashlock)) {
          return { text: 'Open the seller’s original browser profile to collect this test payment.', tone: 'bad' };
        }
        return x.v4;
      }
      const expired = { text: say('p2p.sExpired'), tone: 'bad', action: act('release', 'p2p.aRelease') };
      // The buyer's own lock on the other chain, once the trade cannot finish any more.
      const back = () => {
        if (x.iSell) return null;
        if (!c?.state) return x.counterId ? { text: say('p2p.checkPrevious'), waiting: true } : null;
        if (c.state === LOCK_REFUNDED) return { text: say('p2p.sRefundedOther') };
        if (c.state !== LOCK_OPEN) return null;
        if (rNow !== null && rNow >= Number(c.timelock)) return { text: say('p2p.sRefundOtherNow'), action: act('refundOther', 'p2p.aRefundOther') };
        return { text: say('p2p.sRefundOther', { time: when(c.timelock) }), waiting: true };
      };
      const ended = (k, tone) => {
        const b = back();
        return { text: b ? `${say(k)} ${b.text}` : say(k), tone: b?.action ? 'act' : b?.waiting && tone === 'off' ? 'wait' : tone, action: b?.action ?? null };
      };
      if (tr.state === P2P_STATE.released) return ended('p2p.sReleased', 'off');
      if (tr.state === P2P_STATE.failed) return ended(!x.iSell ? 'p2p.sFailed' : held && x.o.makerSellsQU ? 'p2p.sFailedOffer' : 'p2p.sFailedSeller', 'off');
      if (x.iSell) {
        if (tr.state === P2P_STATE.reserved) {
          if (late) return expired;
          if (tr.hashlock === ZERO) return { text: say('p2p.sWaitCommit', { time: when(reserveEnd) }), tone: 'wait' };
          if (tr.counterLockId === ZERO && x.signed) return { text: say('p2p.relayReport', { fee: units(x.signed.args[2], 18, 6) }), tone: 'act', action: act('relay', 'p2p.aRelay') };
          if (tr.counterLockId === ZERO) return { text: say(held && x.o.makerSellsQU ? 'p2p.sWaitOtherHeld' : 'p2p.sWaitOther', { time: when(reserveEnd) }), tone: 'wait' };
          if (x.counterUnread) return { text: say('p2p.lockUnread'), tone: 'wait' };
          const why = counterProblem(x);
          if (why) return { text: say('p2p.sBadLock', { why: t(`p2p.why.${why}`) }), tone: 'bad' };
          return { text: say('p2p.sLockQu', { until: when(c.timelock), time: when(reserveEnd) }), tone: 'act', action: act('lockQu', 'p2p.aLockQu') };
        }
        if (tr.state === P2P_STATE.locked) {
          if (qNow >= Number(x.lock.timelock)) return { text: say('p2p.sRefundQu'), tone: 'act', action: act('refundQu', 'p2p.aRefundQu') };
          // An honest seller sends the buyer's claim first, then claims the other coin with the secret it reveals.
          if (x.signed) return { text: say('p2p.relayClaim', { fee: units(x.signed.args[2], 18, 6) }), tone: 'act', action: act('relay', 'p2p.aRelay') };
          return { text: say('p2p.sWaitClaim', { time: when(x.lock.timelock) }), tone: 'wait' };
        }
        if (c?.state === LOCK_OPEN && x.counterId) {
          if (rNow !== null && rNow < Number(c.timelock) && (!x.revealed || x.revealed === ZERO || ethers.sha256(x.revealed) !== c.hashlock)) {
            return { text: t('p2p.notConfirmed'), tone: 'wait' };
          }
          if (rNow !== null && rNow < Number(c.timelock)) return { text: say('p2p.sClaimOther', { time: when(c.timelock) }), tone: 'act', action: act('claimOther', 'p2p.aClaimOther') };
          return { text: say('p2p.sLateOther'), tone: 'bad' };
        }
        return { text: say(c?.state === 2n ? 'p2p.sDoneSell' : 'p2p.sDoneQu'), tone: 'done' };
      }
      if (tr.state === P2P_STATE.filled) return { text: say('p2p.sDoneBuy'), tone: 'done' };
      if (tr.state === P2P_STATE.reserved) {
        if (tr.hashlock === ZERO) return late ? expired : { text: say('p2p.sBuyCommit', { time: when(reserveEnd) }), tone: 'act', action: act('commit', 'p2p.aCommit') };
        if (late) return { ...ended('p2p.sExpired', 'bad'), action: back()?.action ?? act('release', 'p2p.aRelease') };
        if (tr.counterLockId === ZERO) {
          const sentReport = Number(store.get(key('signed', `${tr.hashlock}.report`)) ?? 0);
          if (c?.state === LOCK_OPEN && sentReport > qNow) return { text: say('p2p.sWaitReportSent', { time: when(reserveEnd) }), tone: 'wait' };
          if (c?.state === LOCK_OPEN) return { text: say('p2p.sReport'), tone: 'act', action: act('report', 'p2p.aReport') };
          if (!secretOf(tr.hashlock)) return { text: say('p2p.noSecret'), tone: 'bad' };
          if (x.counterId && (x.counterUnread || !c || c.state === 0n)) return { text: say('p2p.sCheckLock', { time: when(reserveEnd) }), tone: 'act', action: act('report', 'p2p.aReport') };
          if (x.counterId) return { text: say('p2p.checkPrevious'), tone: 'wait' };
          if (qNow >= reserveEnd - 900) return { text: say('p2p.sExpired'), tone: 'bad' };
          return { text: say('p2p.sLockOther', { time: when(reserveEnd) }), tone: 'act', action: act('lockOther', 'p2p.aLockOther') };
        }
        return { text: say('p2p.sWaitSellerLock', { time: when(reserveEnd) }), tone: 'wait' };
      }
      // Locked: the QU waits for the buyer.
      if (qNow >= Number(x.lock.timelock)) return ended('p2p.sLateQu', 'bad');
      if (!secretOf(tr.hashlock)) return ended('p2p.noSecret', 'bad');
      const sentClaim = Number(store.get(key('signed', `${tr.hashlock}.claim`)) ?? 0);
      if (sentClaim > qNow) return { text: say('p2p.sWaitClaimSent', { time: when(x.lock.timelock) }), tone: 'wait', action: act('claimQu', 'p2p.aClaimQu') };
      return { text: say('p2p.sClaimQu', { time: when(x.lock.timelock) }), tone: 'act', action: act('claimQu', 'p2p.aClaimQu') };
    }

    /**
     * One running trade as a card (new look of 19 December 2026): who buys what for how much, the four stages of the swap,
     * where it stands with the time left, the secret key as one quiet row and the one button the visitor can press now.
     */
    function tradeCard(x, s) {
      const a = { ...v, qu: units(x.tr.quAmount, 18, 4), other: units(x.tr.counterAmount, pair.decimals, 4) };
      const keep = !sale4(x) && !x.iSell && s.tone !== 'done' && s.tone !== 'off' && secretOf(x.tr.hashlock);
      const price = priceText(priceOf(x.tr.quAmount, x.tr.counterAmount));
      const reached = sale4(x) ? (s.tone === 'done' ? 4 : x.counter?.state === 2n ? 3 : x.counter?.state === LOCK_OPEN ? 2 : 1)
        : x.tr.state === P2P_STATE.filled ? 4 : x.tr.state === P2P_STATE.locked ? 3 : x.counter?.state === LOCK_OPEN ? 2 : 1;
      const refund = !x.iSell && x.counter?.state === LOCK_OPEN
        ? fill(held && same(x.counter.sender, swapAddress) ? 'p2p.refundDeposit' : 'p2p.refundWallet', { time: when(x.counter.timelock) }) : '';
      // reached = stages behind the trade; the next one is where it stands now.
      const stage = (n, label) => `<li class="${n <= reached ? 'done' : n === reached + 1 ? 'now' : ''}"${n === reached + 1 ? ' aria-current="step"' : ''}><i aria-hidden="true"></i><span>${esc(label)}</span></li>`;
      const until = x.tr.state === P2P_STATE.locked && x.lock ? Number(x.lock.timelock)
        : x.tr.state === P2P_STATE.reserved ? Number(x.tr.reservedAt) + (x.tr.counterLockId !== ZERO ? 2 : 1) * P2P_RESERVE : null;
      const time = until && s.tone !== 'bad' && until > (x.qNow ?? 0) ? `<span class="pt-time" title="${esc(when(until))}">${IC.clock ?? ''}${esc(timeLeft(until - x.qNow))}</span>` : '';
      const badge = { act: 'p2p.yourTurn', wait: 'p2p.theirTurn', bad: 'p2p.problem', done: 'p2p.stDone', off: 'p2p.stOff' }[s.tone] ?? 'p2p.theirTurn';
      return `<article class="p2p-trade pt ${s.tone}" data-trade="${x.id}" id="trade-${x.id}">
        <header class="pt-head"><span class="pt-side ${x.iSell ? 'sell' : 'buy'}">${esc(t(x.iSell ? 'p2p.sideSell' : 'p2p.sideBuy'))}</span>
          <div class="pt-amt"><b>${esc(a.qu)} ${esc(coin())}</b><span class="pt-swap" aria-hidden="true">⇄</span><b>${esc(a.other)} ${esc(pair.symbol)}</b></div>
          <span class="pt-meta"><span>${esc(price)} ${unit}</span><span class="pt-id">#${x.id}</span></span></header>
        <ol class="pt-steps">${stage(1, sale4(x) ? fill('p2p.stepQu', a) : t('p2p.stepReserved'))}${stage(2, fill('p2p.stepCounter', a))}${stage(3, sale4(x) ? 'Payment collected' : fill('p2p.stepQu', a))}${stage(4, t('p2p.stepDone'))}</ol>
        <div class="pt-status"><span class="pt-badge">${esc(t(badge))}</span>${time}<p>${esc(s.text)}</p>${refund ? `<p class="muted" data-refund-route>${esc(refund)}</p>` : ''}</div>
        ${keep || s.action ? `<footer class="pt-foot">${keep ? `<div class="pt-key">${IC.key ?? ''}<span>${esc(t('p2p.secretNote'))}</span><button type="button" class="ghost-btn small" data-copy="${x.id}">${esc(t('p2p.copySecret'))}</button></div>` : '<span></span>'}
          ${s.action ? `<button type="button" class="primary-btn${p2pRunning === String(x.id) ? ' busy' : ''}" data-run="${s.action.run}" data-id="${x.id}"${p2pRunning ? ' disabled' : ''}>${esc(s.action.label)}</button>` : ''}</footer>` : ''}</article>`;
    }

    function drawMine(force = false) {
      if (!tradePage.isConnected) return;
      const box = $('p2p-mine');
      if (!box || ((mineState.busy || p2pRunning) && !force)) return;
      let html;
      if (!mineState.me) {
        html = emptyState('wallet', esc(t('p2p.noMine')), esc(t(P2P_MARKET ? 'p2p.connectHint' : 'p2p.connectMine')));
      } else {
        // Trades that still need something stay as cards; finished and failed ones are one row each in a table below
        // (wish of 14 December 2026: a column of grey cards repeating "did not finish" said nothing).
        const steps = mineState.trades.map((x) => ({ x, s: stepOf(x) }));
        const over = (s) => (s.tone === 'done' || s.tone === 'off') && !s.action;
        // A precomputed counter ID is not a payment notification. The local
        // bell and the card use one validated view of both locks.
        if (lab && labBell && !embedded && same(mineState.me, walletSeen)) {
          bell.items = steps.filter(({ s }) => !over(s)).map(({ x, s }) => ({
            lab: true, text: s.text, act: !!s.action, id: x.id, iSell: x.iSell,
            qu: x.tr.quAmount, other: x.tr.counterAmount, pair,
          }));
          drawBell();
        }
        const history = steps.filter(({ s }) => over(s)).map(({ x, s }) => {
          const a = { qu: units(x.tr.quAmount, 18, 4), other: units(x.tr.counterAmount, pair.decimals, 4) };
          const at = Number(x.tr.reservedAt) * 1000;
          return `<tr data-trade="${x.id}" title="${esc(s.text)}"><td class="muted">#${x.id}</td><td>${at ? esc(new Date(at).toLocaleDateString(locale())) : '—'}</td>
            <td class="${x.iSell ? 'sell' : 'buy'}">${esc(t(x.iSell ? 'p2p.sideSell' : 'p2p.sideBuy'))}</td><td class="num">${a.qu}</td><td class="num">${a.other}</td>
            <td class="num"><span class="badge ${s.tone === 'done' ? 'ok' : ''}">${esc(t(s.tone === 'done' ? 'p2p.stDone' : 'p2p.stOff'))}</span></td></tr>`;
        }).join('');
        const trades = steps.filter(({ s }) => !over(s)).map(({ x, s }) => tradeCard(x, s)).join('');
        const money = (qu, other) => ({ ...v, qu: units(qu, 18, 4), other: units(other, pair.decimals, 4) });
        // An offer of this exchange cannot be cancelled: it says it is locked, and once it expires the maker takes the rest back.
        const offerAction = (x) => (!held ? `<button type="button" class="text-btn" data-cancel="${x.id}">${esc(t('p2p.cancel'))}</button>`
          : Number(x.o.expiresAt) <= (mineState.now ?? Date.now() / 1000) ? `<button type="button" class="text-btn" data-back="${x.id}">${esc(t('p2p.takeBack'))}</button>`
            : x.empty ? `<button type="button" class="text-btn" data-more-hashes="${x.id}">Add 8 seller secrets</button>`
            : `<span class="muted" title="${esc(fill('p2p.lockedUntil', { time: when(x.o.expiresAt) }))}">${IC.lock ?? ''}${esc(t('p2p.locked'))}</span>`);
        const pending = mineState.pending.map((x) => `<div class="p2p-trade ${x.late ? 'off' : 'wait'}"><div class="p2p-trade-head"><strong>${esc(fill('p2p.youBuy', money(x.quAmount, x.counterAmount)))}</strong></div>
            <p>${esc(fill(x.late ? 'p2p.sTakeExpired' : 'p2p.sWaitTakeSent', { ...v, time: when(x.deadline) }))}</p></div>`).join('');
        const incoming = mineState.incoming.map((c, i) => `<div class="p2p-trade act"><div class="p2p-trade-head"><strong>${esc(fill('p2p.relayHead', money(c.quAmount, 0n)))}</strong><span class="muted">${esc(short(c.args[0], 6))}</span></div>
            <p>${esc(fill('p2p.relayTake', { ...money(c.quAmount, 0n), fee: units(c.fee, 18, 6), time: when(c.deadline) }))}</p>
            <button type="button" class="primary-btn" data-relay="${i}">${esc(t('p2p.aRelay'))}</button></div>`).join('');
        const offers = mineState.offers.map((x) => `<tr data-trade="o${x.id}"><td class="${x.o.makerSellsQU ? 'sell' : 'buy'}">${esc(t(x.o.makerSellsQU ? 'p2p.sideSell' : 'p2p.sideBuy'))}</td><td class="num">${units(x.o.remaining, 18, 4)}</td>
          <td class="num">${priceText(Number(ethers.formatUnits(x.o.price, pair.decimals)))}</td><td title="${esc(when(x.o.expiresAt))}">${esc(new Date(Number(x.o.expiresAt) * 1000).toLocaleDateString(locale()))}</td>
          <td class="num">${offerAction(x)}</td></tr>`).join('');
        // The other chain's clock decides the unlock; this page's clock is close enough to offer the button.
        const nowS = Date.now() / 1000;
        const deposits = (mineState.deposits ?? []).map((x) => `<tr><td class="buy">${esc(fill('p2p.depositId', { id: x.id }))}</td><td class="num">${units(x.amount, pair.decimals, 4)} ${esc(pair.symbol)}</td>
          <td title="${esc(when(x.unlockAt))}">${esc(new Date(x.unlockAt * 1000).toLocaleString(locale()))}</td>
          <td class="num">${x.unlockAt <= nowS ? `<button type="button" class="text-btn" data-withdraw="${x.id}">${esc(t('p2p.withdraw'))}</button>`
            : `<span class="muted" title="${esc(fill('p2p.lockedUntil', { time: when(x.unlockAt) }))}">${IC.lock ?? ''}${esc(t('p2p.locked'))}</span>`}</td></tr>`).join('');
        const depositTable = deposits ? `<h3 class="p2p-sub">${esc(fill('p2p.deposits', v))}</h3><p class="muted">${esc(fill('p2p.depositsNote', v))}</p>
          <div class="table-wrap"><table class="compact"><thead><tr><th></th><th class="num">${esc(pair.symbol)}</th><th>${esc(t('p2p.unlocks'))}</th><th></th></tr></thead><tbody>${deposits}</tbody></table></div>` : '';
        const past = history ? `<h3 class="p2p-sub">${esc(t('p2p.history'))}</h3><div class="table-wrap p2p-history"><table class="compact"><thead><tr><th>#</th><th>${esc(t('f.time'))}</th><th>${esc(t('p2p.colTrade'))}</th>
          <th class="num">${esc(coin())}</th><th class="num">${esc(pair.symbol)}</th><th class="num">${esc(t('f.status'))}</th></tr></thead><tbody>${history}</tbody></table></div>` : '';
        html = `${autoPanel()}${incoming}${pending}${trades || (pending || incoming || history ? '' : emptyState('swap', esc(t('p2p.noMine'))))}
          ${offers ? `<h3 class="p2p-sub">${esc(t('p2p.myOffers'))}</h3><div class="table-wrap"><table class="compact"><thead><tr><th></th><th class="num">${esc(coin())}</th><th class="num">${t('tokens.price')}</th><th>${esc(t('p2p.until'))}</th><th></th></tr></thead><tbody>${offers}</tbody></table></div>` : ''}${depositTable}${past}`;
      }
      showTrades();
      if (html === mineState.html && !force) return;
      mineState.html = html;
      box.innerHTML = html;
      // From the bell: /p2p?trade=6 opens My trades at that trade once.
      const wanted = q.get('trade');
      const card = wanted && !mineState.pointed ? $(`trade-${wanted}`) : null;
      if (card) {
        mineState.pointed = true;
        tview = 'mine';
        showTrades();
        card.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        card.classList.add('flash');
      }
    }
    const refreshMine = async () => { if (!tradePage.isConnected) return; await loadMine().catch(() => {}); drawMine(); };

    /** Runs one step; the output under the button shows the progress, then the list is read again. */
    // The progress of a step is a notification in the top right corner (wish of 14 December 2026), not a box under the button.
    async function runStep(button, fn, doneText = t('tool.done'), tradeId = null) {
      const note = txToast();
      // A step shows text, or { tx } while its transaction waits and { tx, r } once it is in a block; a closing text joins the last notice.
      let waiting = null;
      let last = null;
      const show = (text, cls = '') => {
        if (text?.tx && tradeId !== null) {
          if (!text.r) {
            if (!text.replaces || sentStep(tradeId)?.hash === text.replaces) {
              store.set(key('sent', tradeId), JSON.stringify({ hash: text.tx.hash, step: text.step, lockId: text.lockId, at: Date.now() }));
            }
          } else if (!text.step) forgetStep(tradeId, text.tx.hash);
        }
        if (text?.tx) { waiting = text.r ? null : text.tx; last = text.r ? text : null; note.set(text.r ? 'done' : 'sent', { tx: text.tx, block: text.r?.blockNumber }); return; }
        if (cls === 'good' && last) { note.set('done', { tx: last.tx, block: last.r.blockNumber, note: text }); last = { ...last, said: true }; return; }
        if (cls === 'bad') { note.set('fail', { title: text }); return; }
        note.set(cls === 'good' ? 'done' : 'wait', { title: text });
      };
      // One step at a time (21 December 2026: while one step ran, a redraw after another gave its button back, and a second
      // click locked or claimed the same trade twice).
      if (p2pRunning) { note.set('wait', { title: t('p2p.oneStep') }); return false; }
      button.disabled = true;
      button.classList.add('busy');
      mineState.busy = true;
      p2pRunning = tradeId === null ? 'other' : String(tradeId);
      try {
        if (lab) await checkLab();
        await fn(show);
        mineState.busy = false;
        if (last) { if (!last.said) note.set('done', { tx: last.tx, block: last.r.blockNumber, note: doneText }); } else note.set('done', { title: doneText });
        return true;
      } catch (e) {
        if (tradeId !== null && waiting && (e?.receipt?.status === 0 || e?.cancelledHash === waiting.hash)) forgetStep(tradeId, waiting.hash);
        if (lab && button.dataset.run === 'v4Collect') note.set('fail', { title: 'The test payment could not be collected. Check the original seller profile and both locks.' });
        else note.error(e, waiting);
        button.disabled = false;
        return false;
      } finally {
        mineState.busy = false;
        p2pRunning = null;
        button.classList.remove('busy');
        bellSoon();
      }
    }
    const forceOffers = async () => { if (!tradePage.isConnected) return; state.activity = ''; await load().catch(() => {}); draw(); };

    $('p2p-mine')?.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.copy) {
        const x = mineState.trades.find((y) => String(y.id) === b.dataset.copy);
        await navigator.clipboard?.writeText(secretOf(x.tr.hashlock)).catch(() => {});
        b.textContent = t('p2p.copied');
        return;
      }
      if (b.dataset.relay !== undefined) {
        const c = mineState.incoming[Number(b.dataset.relay)];
        if (c && await runStep(b, (p) => relay(p, c.data))) { await refreshMine(); await forceOffers(); }
        return;
      }
      if (lab && b.dataset.autoOn !== undefined) {
        const ok = await runStep(b, (p) => onOther(p, async (s, me) => {
          if (!same(me, mineState.me)) throw new Error(t('p2p.notConfirmed'));
          const value = await auto.topUp();
          if (await remote.getBalance(me) < value) throw new Error(t('p2p.noBalance'));
          return mined(p, await s.sendTransaction({ to: auto.create(me), value }), 'autoOn');
        }));
        if (ok) { autoState.left = await auto.claimsLeft().catch(() => null); await refreshMine(); }
        return;
      }
      if (lab && b.dataset.autoOff !== undefined) {
        if (await runStep(b, () => auto.close())) { Object.assign(autoState, { left: null, error: '' }); await refreshMine(); }
        return;
      }
      if (lab && b.dataset.moreHashes) {
        const id = BigInt(b.dataset.moreHashes);
        const ok = await runStep(b, (p) => onQuinvium(p, async (c, me) => {
          const offer = await ex.getOffer(id);
          if (!same(offer.maker, me) || !offer.makerSellsQU || !offer.open || await ex.nextHashlock(id) !== ZERO) throw new Error(t('p2p.notConfirmed'));
          return c.addHashlocks(id, salt(), sellerHashes());
        }));
        if (ok) { await refreshMine(); await forceOffers(); }
        return;
      }
      if (b.dataset.back) {
        const x = mineState.offers.find((y) => String(y.id) === b.dataset.back);
        if (x && await runStep(b, (p) => takeBack(x, p), t('p2p.takenBack'))) { await refreshMine(); await forceOffers(); }
        return;
      }
      if (b.dataset.withdraw) {
        const dep = BigInt(b.dataset.withdraw);
        const done = await runStep(b, async (p) => {
          await feeCheck(P2P_GAS_CLAIM);
          await onOther(p, async (s) => mined(p, await at('P2PVault', swapAddress, s).withdraw(dep)));
        }, fill('p2p.withdrawn', v));
        if (done) await refreshMine();
        return;
      }
      if (b.dataset.cancel) {
        if (await runStep(b, (p) => onQuinvium(p, (c) => c.cancelOffer(b.dataset.cancel)), t('p2p.cancelled'))) { await refreshMine(); await forceOffers(); }
        return;
      }
      const x = mineState.trades.find((y) => String(y.id) === b.dataset.id);
      if (!x || !actions[b.dataset.run]) return;
      const run = async (p) => {
        if (sale4(x) || ['lockOther', 'report', 'claimQu'].includes(b.dataset.run)) checkJournal(x.id);
        if (await waitingForStep(x)) throw new Error(t('p2p.sending'));
        if (stepOf(x).action?.run !== b.dataset.run) throw new Error(t('p2p.notConfirmed'));
        return actions[b.dataset.run](x, p);
      };
      // Two tabs may both have rendered the button before either wallet prompt.
      const done = await runStep(b, (p) => navigator.locks
        ? navigator.locks.request(key('running', x.id), { ifAvailable: true }, (lock) => {
          if (!lock) throw new Error(t('p2p.oneStep'));
          return run(p);
        }) : run(p), undefined, x.id);
      await refreshMine();
      if (done) await forceOffers();
    });

    /** The offer form: the price is per 1 QU in the other coin, the offer lives for the chosen number of days. */
    const form = $('p2p-form');
    if (form) {
      const side = () => form.side.value === 'sell';
      const hint = () => {
        const amount = parseAmount(form.amount.value, 18);
        const price = parseAmount(form.price.value, pair.decimals);
        const pay = `<b>${esc(units(amount > 0n && price > 0n ? (amount * price) / WEI_PER_COIN : 0n, pair.decimals, 4))} ${esc(pair.symbol)}</b>`;
        $('p2p-total').innerHTML = side() ? fillHtml('p2p.youGet', { get: pay }) : fillHtml('p2p.youPayGet', { pay, get: `<b>${esc(units(amount > 0n ? amount : 0n, 18, 4))} ${esc(coin())}</b>` });
        $('p2p-note').textContent = fill(held ? (side() ? 'p2p.postNoteSellHeld' : 'p2p.postNoteBuyHeld') : (side() ? 'p2p.postNoteSell' : 'p2p.postNoteBuy'), v);
      };
      /** What the offer can be paid from: QU in this wallet when selling, the other coin on its own chain when buying. */
      const balance = async () => {
        const me = await connectedAddress();
        if (!me) return null;
        return side() ? provider().getBalance(me) : new ethers.Contract(pair.token, TOKEN_ABI, remote).balanceOf(me);
      };
      /** What my other open offers on this side already promise: QU when selling, the other coin when buying. */
      const promised = () => {
        // On this exchange the coins of my other offers have already left the wallet.
        if (held) return 0n;
        const now = Date.now() / 1000;
        return mineState.offers.filter((x) => x.o.open && x.o.makerSellsQU === side() && Number(x.o.expiresAt) > now)
          .reduce((sum, x) => sum + (side() ? x.o.remaining : (x.o.remaining * x.o.price) / WEI_PER_COIN), 0n);
      };
      /** The most QU this offer may have: the balance less the network fees (the offer now, the lock later) and my other offers. */
      const most = async (price) => {
        const have = await balance().catch(() => null);
        if (have === null) return null;
        let amount;
        if (side()) amount = have - 2n * ethers.parseEther(FEE_RESERVE) - promised();
        else {
          if (price <= 0n) return null;
          amount = ((have - promised()) * WEI_PER_COIN) / price;
        }
        amount -= amount % 10n ** 12n;
        return amount > 0n ? amount : 0n;
      };
      /** Reconcile the previous transaction before checking the wallet balance. An interrupted buy may already
       *  hold the entire payment in its deposit. Keep the receipt hash even if the page closes during tx.wait(). */
      async function purchaseFor(me, cost, p) {
        const k = key('purchase', `${me}.${pair.chainId}.${pair.token}.${swapAddress}`);
        const legacy = key('deposit', 'pending');
        const vault = new ethers.Contract(swapAddress, vaultAbi, remote);
        const saved = JSON.parse(store.get(k) ?? '{}');
        const save = (next) => {
          const value = JSON.stringify(next);
          store.set(k, value);
          if (store.get(k) !== value) throw new Error(t('p2p.notConfirmed'));
        };
        const track = (step, id) => (msg, cls) => {
          if (msg?.tx && !msg.r) save({ step, hash: msg.tx.hash, id: id && String(id), amount: String(cost) });
          p(msg, cls);
        };
        const deposited = (r) => {
          const e = r.logs.filter((log) => same(log.address, swapAddress)).map((log) => {
            try { return vault.interface.parseLog(log); } catch { return null; }
          }).find((event) => event?.name === 'Deposited' && same(event.args.owner, me) && same(event.args.token, pair.token));
          if (!e) throw new Error(fill('p2p.checkPrevious', v));
          save({ id: String(e.args.id) });
          return { id: e.args.id, unlockAt: e.args.unlockAt };
        };
        let approved = false;
        if (saved.hash) {
          const node = saved.step === 'post' ? provider() : remote;
          const receipt = await node.getTransactionReceipt(saved.hash);
          if (receipt?.status == null) throw new Error(t('p2p.sending'));
          if (receipt.status === 1) {
            if (saved.step === 'post') {
              store.del(k);
              return { posted: true };
            }
            if (saved.step === 'deposit') saved.id = String(deposited(receipt).id);
            approved = saved.step === 'approve' && saved.amount === String(cost);
          } else if (saved.id) save({ id: saved.id });
          else store.del(k);
        }
        const previous = saved.id ?? JSON.parse(store.get(legacy) ?? 'null')?.id;
        let deposit = null;
        if (previous) {
          const d = await vault.getDeposit(previous);
          const own = same(d.owner, me) && same(d.token, pair.token);
          if (saved.id && !own) throw new Error(fill('p2p.checkPrevious', v));
          if (own && d.amount >= cost && Number(d.unlockAt) > (await chainNow(provider())) + 3600) {
            deposit = { id: BigInt(previous), unlockAt: d.unlockAt };
            save({ id: String(previous) });
            if (!saved.id) store.del(legacy);
          }
        }
        const create = (until) => onOther(p, async (s, from) => {
          if (!same(from, me)) throw new Error(t('p2p.notConfirmed'));
          const token = new ethers.Contract(pair.token, TOKEN_ABI, s);
          if (await token.allowance(from, swapAddress) < cost) {
            if (approved) throw new Error(fill('p2p.checkPrevious', v));
            await mined(track('approve'), await token.approve(swapAddress, cost));
          }
          const vaultThere = at('P2PVault', swapAddress, s);
          return deposited(await mined(track('deposit'), await vaultThere.deposit(pair.token, cost, until)));
        });
        return { deposit, create, progress: (id) => track('post', id), clear: () => store.del(k) };
      }
      let balanceSeq = 0;
      const showBalance = async () => {
        const seq = ++balanceSeq;
        const sells = side();
        const have = await balance().catch(() => null);
        const box = $('p2p-bal');
        if (seq !== balanceSeq || !box) return;
        box.parentElement.hidden = have === null;
        box.textContent = have === null ? '' : `${units(have, sells ? 18 : pair.decimals, 4)} ${sells ? coin() : pair.symbol}`;
      };
      form.querySelectorAll('[data-days]').forEach((b) => b.addEventListener('click', () => {
        form.days.value = b.dataset.days;
        form.querySelectorAll('[data-days]').forEach((y) => { y.classList.toggle('active', y === b); y.setAttribute('aria-pressed', String(y === b)); });
      }));
      $('p2p-quick').addEventListener('click', (e) => {
        const b = e.target.closest('[data-price]');
        if (!b) return;
        form.price.value = b.dataset.price;
        hint();
      });
      form.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => {
        form.side.value = b.dataset.side;
        form.dataset.side = b.dataset.side;
        form.querySelectorAll('[data-side]').forEach((y) => { y.classList.toggle('active', y === b); y.setAttribute('aria-pressed', String(y === b)); });
        hint();
        showBalance();
      }));
      // Max: all QU less the network fees (one for the offer now, one for the lock later), or as much QU as the other coin pays for at the price.
      $('p2p-max').addEventListener('click', async () => {
        if (!(await connectedAddress())) { await connect().catch(() => {}); refreshMine(); }
        showBalance();
        const price = parseAmount(form.price.value, pair.decimals);
        if (!side() && price <= 0n) { form.price.focus(); return; }
        const amount = await most(price);
        if (amount === null) return;
        form.amount.value = amount > 0n ? ethers.formatEther(amount).replace(/\.0$/, '') : '0';
        hint();
      });
      form.addEventListener('input', hint);
      hint();
      showBalance();
      $('p2p-post').addEventListener('click', async (e) => {
        const post = e.currentTarget;
        const ok = await runStep(post, async (p) => {
          const amount = parseAmount(form.amount.value, 18);
          const price = parseAmount(form.price.value, pair.decimals);
          const min = parseAmount(form.min.value, 18);
          const sells = side();
          if (amount <= 0n || price <= 0n) throw new Error(t('p2p.badNumber'));
          // An offer may promise only what the wallet holds, network fees included: QU here, or the other coin on its chain.
          if (!(await connectedAddress())) await connect();
          await refreshMine().catch(() => {});
          const owner = await connectedAddress();
          const buy = held && !sells ? await purchaseFor(owner, (amount * price) / WEI_PER_COIN, p) : null;
          if (buy?.posted) { p(t('p2p.posted'), 'good'); return; }
          if (!buy?.deposit) {
            const max = await most(price);
            if (max === null) throw new Error(t('p2p.noBalance'));
            if (amount > max) throw new Error(fill('p2p.overBalance', { ...v, max: units(max, 18, 4) }));
            if (!sells) await feeCheck(P2P_GAS_LOCK);
          }
          // A purchase locks the other coin first and posts the offer on Quinvium after that: a wallet with no QU for that
          // fee (and the later steps of its trades) would leave the coin in a deposit with no offer (issue #234).
          if (!sells) {
            const need = 2n * ethers.parseEther(FEE_RESERVE);
            if (await provider().getBalance(await connectedAddress()) < need) throw new Error(fill('p2p.needQu', { ...v, fee: units(need, 18, 6) }));
          }
          const until = BigInt(await chainNow(provider()) + Number(form.days.value) * DAY_S);
          if (side() !== sells || !same(owner, await connectedAddress())) throw new Error(t('p2p.notConfirmed'));
          if (!held) await onQuinvium(p, (c, me) => c.postOffer(sells, amount, min, price, pair.chainId, pair.token, me, until));
          else if (lab && sells) await onQuinvium(p, (c, me) => {
            if (!same(owner, me)) throw new Error(t('p2p.notConfirmed'));
            return c.postSellOffer(amount, min, price, pair.chainId, pair.token, me, until, salt(), sellerHashes(), { value: amount });
          });
          else if (sells) await onQuinvium(p, (c, me) => c.postSellOffer(amount, min, price, pair.chainId, pair.token, me, until, { value: amount }));
          else {
            const { id, unlockAt } = buy.deposit ?? await buy.create(until);
            await onQuinvium(buy.progress(id), (c, me) => {
              if (!same(owner, me)) throw new Error(t('p2p.notConfirmed'));
              return c.postBuyOffer(amount, min, price, pair.chainId, pair.token, me, unlockAt < until ? unlockAt : until, id);
            });
            buy.clear();
          }
          p(t('p2p.posted'), 'good');
        });
        // A trade step stays locked after success (a second click would send it twice); the form is ready for the next offer.
        post.disabled = false;
        if (ok) { form.amount.value = ''; form.min.value = ''; hint(); showBalance(); await forceOffers(); await refreshMine(); }
      });
    }

    /** A small sample on demand. Only count the maker's sales on this pair following a reported counter-lock.
     *  These are observations on Quinvium, not a rating or proof that the other asset changed hands. */
    async function sellerHistory(maker) {
      const [[ids], now] = await Promise.all([ex.userTrades(maker, ethers.MaxUint256, 8), chainNow(provider())]);
      const offers = new Map();
      const results = await Promise.all(ids.map(async (id) => {
        const tr = await ex.getTrade(id);
        if (same(tr.taker, maker) || tr.counterLockId === ZERO) return null;
        if (!offers.has(tr.offerId)) offers.set(tr.offerId, ex.getOffer(tr.offerId));
        const o = await offers.get(tr.offerId);
        if (!o.makerSellsQU || !same(o.maker, maker) || !mine(o.counterChainId, o.counterToken)) return null;
        if (tr.lockId !== ZERO) return 'locked';
        return now >= Number(tr.reservedAt) + 2 * P2P_RESERVE ? 'expired' : null;
      }));
      return { locked: results.filter((r) => r === 'locked').length, expired: results.filter((r) => r === 'expired').length };
    }

    /** A price level of the book opens its offers; choosing one asks only for the amount. */
    let openTake = null;
    function takeDialog(sideName, price) {
      if (!tradable) { toast(esc(fill('p2p.noTrading', v))); return; }
      const sells = sideName === 'asks';
      const list = state.offers.filter((x) => x.o.makerSellsQU === sells && x.o.price === price).sort((a, b) => (a.o.remaining > b.o.remaining ? -1 : 1));
      if (!list.length) return;
      const me = (mineState.me ?? '').toLowerCase();
      const priceShown = priceText(Number(ethers.formatUnits(price, pair.decimals)));
      openTake?.();
      const box = document.createElement('div');
      box.className = 'card pc p2p-take-card';
      box.innerHTML = `<div class="p2p-take" role="region" aria-label="${esc(t('p2p.take'))}">
        <div class="card-header"><h2 tabindex="-1">${esc(fill(sells ? 'p2p.takeBuy' : 'p2p.takeSell', v))}</h2><button type="button" class="link-btn" data-close>${IC.plus}${esc(t('p2p.newOffer'))}</button></div>
        <div class="p2p-take-body"><p class="take-top"><b class="${sells ? 'ask' : 'bid'}">${esc(fill('p2p.takeTitle', { price: priceShown, symbol: pair.symbol }))}</b></p><div class="table-wrap"><table class="compact"><thead><tr><th>${esc(t('p2p.maker'))}</th><th class="num">${esc(t('p2p.remaining'))}</th><th class="num">${esc(t('p2p.minShort'))}</th><th></th></tr></thead><tbody>
        ${list.map((x, i) => {
    const own = x.o.maker.toLowerCase() === me;
    return `<tr><td class="hash">${esc(short(x.o.maker, 6))}${own ? ` <em class="muted">${esc(t('p2p.yours'))}</em>` : ''}</td><td class="num">${units(x.o.remaining, 18, 4)}</td><td class="num">${x.o.minAmount > 0n ? units(x.o.minAmount, 18, 4) : '—'}</td>
          <td class="num"><button type="button" class="ghost-btn" data-pick="${i}"${own ? ' disabled' : ''}>${esc(t('p2p.choose'))}</button></td></tr>`;
  }).join('')}</tbody></table></div>
        <form class="p2p-take-form" hidden><div data-facts></div><div class="field"><label for="p2p-take-amount">${esc(fill('p2p.amount', v))}</label><input id="p2p-take-amount" name="amount" inputmode="decimal" autocomplete="off"></div>
          <p class="sum" data-total></p><p class="hint" data-budget hidden></p><p class="hint" data-history hidden></p>
          <p class="hint">${lab && sells ? 'QU locks immediately. Lock the test tokens on the other network after the trade appears.' : esc(fill(sells ? 'p2p.takeNoteBuy' : 'p2p.takeNoteSell', v))}</p>
          ${lab && sells ? '<label class="hint"><input type="checkbox" data-v4-relay> Sign a relayed take instead of sending it. The displayed fee comes from the QU you receive.</label><p class="hint" data-v4-fee></p>' : ''}<p class="hint need" data-need hidden></p>
          <button type="button" class="primary-btn p2p-go ${sells ? 'buy' : 'sell'}" data-go>${esc(fill(sells ? 'p2p.takeBuy' : 'p2p.takeSell', v))}</button></form></div></div>`;
      const newOffer = $('p2p-act').querySelector('.p2p-new');
      const close = () => {
        box.remove();
        document.removeEventListener('keydown', esc_);
        if (newOffer) newOffer.hidden = false;
        if (openTake === close) { openTake = null; picked = null; }
        $('p2p-lists')?.querySelectorAll('.ob-row[aria-pressed="true"]').forEach((r) => r.setAttribute('aria-pressed', 'false'));
      };
      const esc_ = (e) => { if (e.key === 'Escape') close(); };
      document.addEventListener('keydown', esc_);
      openTake = close;
      picked = `${sideName}:${price}`;
      $('p2p-lists')?.querySelectorAll('.ob-row').forEach((r) => r.setAttribute('aria-pressed', String(`${r.dataset.side}:${r.dataset.price}` === picked)));
      const f = box.querySelector('form');
      let chosen = null;
      const total = () => {
        const amount = parseAmount(f.amount.value, 18);
        const usdt = `<b>${esc(units(amount > 0n ? (amount * price) / WEI_PER_COIN : 0n, pair.decimals, 4))} ${esc(pair.symbol)}</b>`;
        const qu = `<b>${esc(units(amount > 0n ? amount : 0n, 18, 4))} ${esc(coin())}</b>`;
        f.querySelector('[data-total]').innerHTML = amount > 0n ? (sells ? fillHtml('p2p.youPayGet', { pay: usdt, get: qu }) : fillHtml('p2p.youGetFor', { get: usdt, give: qu })) : '';
      };
      const pick = (x) => {
        chosen = x;
        const history = f.querySelector('[data-history]');
        history.hidden = true;
        if (sells) sellerHistory(x.o.maker).then((sample) => {
          if (chosen !== x || !(sample.locked || sample.expired)) return;
          history.textContent = fill('p2p.sellerHistory', sample);
          history.classList.toggle('need', sample.expired > 0);
          history.hidden = false;
        }).catch(() => {});
        box.querySelector('.table-wrap').hidden = list.length === 1;
        box.querySelectorAll('[data-pick]').forEach((b) => b.classList.toggle('active', Number(b.dataset.pick) === list.indexOf(x)));
        f.hidden = false;
        // The chosen offer: who posted it, how much is left, the smallest trade and until when it is valid.
        f.querySelector('[data-facts]').innerHTML = kv([[esc(t('p2p.maker')), `<a class="hash" href="/address/${esc(x.o.maker)}">${esc(short(x.o.maker, 6))}</a>`],
          [esc(t('p2p.remaining')), `${units(x.o.remaining, 18, 4)} ${esc(coin())}`], [esc(t('p2p.minShort')), x.o.minAmount > 0n ? `${units(x.o.minAmount, 18, 4)} ${esc(coin())}` : '—'],
          [esc(t('p2p.until')), esc(when(x.o.expiresAt))]]);
        f.amount.value = ethers.formatEther(x.o.remaining).replace(/\.0$/, '');
        total();
        f.amount.focus({ preventScroll: true });
      };
      f.addEventListener('input', total);
      // A buyer pays the Quinvium steps from their own wallet (see quMissing); one without enough QU learns it before anything starts.
      const BUYER_STEPS = ['Take', 'ReportCounterLock', 'Claim'];
      let quotedFee;
      if (lab && sells) {
        relayFee('Take').then((fee) => {
          quotedFee = fee;
          f.querySelector('[data-v4-fee]').textContent = `Optional relay fee · ${ethers.formatEther(fee)} ${coin()}`;
        }).catch(() => {});
      } else if (sells) {
        Promise.all([remote.getFeeData(), ...BUYER_STEPS.map((type) => relayFee(type))]).then(([fee, ...fees]) => {
          const bnb = (fee.maxFeePerGas ?? fee.gasPrice) * BigInt(P2P_GAS_LOCK);
          const qu = fees.reduce((sum, amount) => sum + amount, 0n);
          const note = f.querySelector('[data-budget]');
          note.textContent = fill('p2p.feeReserve', { ...v, qu: units(qu, 18, 8), bnb: units(bnb, gas.decimals, 8) });
          note.hidden = false;
        }).catch(() => {});
        quMissing(BUYER_STEPS).then((need) => {
          const note = box.querySelector('[data-need]');
          if (!need || !note) return;
          note.textContent = fill('p2p.needQu', { ...v, fee: units(need, 18, 6) });
          note.hidden = false;
        }).catch(() => {});
      }
      box.addEventListener('click', async (e) => {
        if (e.target.closest('[data-close]')) { close(); return; }
        const p = e.target.closest('[data-pick]');
        if (p) { pick(list[Number(p.dataset.pick)]); return; }
        const go = e.target.closest('[data-go]');
        if (!go || !chosen) return;
        const ok = await runStep(go, async (progress) => {
          const amount = parseAmount(f.amount.value, 18);
          if (amount <= 0n) throw new Error(t('p2p.badNumber'));
          if (lab) {
            const me = await connectedAddress();
            const offer = await ex.getOffer(chosen.id);
            if (!me || !same(offer.maker, chosen.o.maker) || !offer.open || offer.makerSellsQU !== sells
              || offer.price !== chosen.o.price || !mine(offer.counterChainId, offer.counterToken) || amount > chosen.o.remaining
              || amount > offer.remaining || (amount < offer.minAmount && amount !== offer.remaining)) throw new Error(t('p2p.notConfirmed'));
            if (!sells) {
              const deposit = await depositFunds(await ex.counterDepositOf(chosen.id), offer);
              if (deposit == null || deposit < (amount * offer.price) / WEI_PER_COIN) throw new Error(fill('p2p.noDeposit', v));
              return onQuinvium(progress, (c, from) => c.take(chosen.id, amount, from));
            }
            const [hash, now, otherNow] = await Promise.all([ex.nextHashlock(chosen.id), chainNow(provider()), chainNow(remote)]);
            if (hash === ZERO || Math.abs(now - otherNow) > 300) throw new Error(t('p2p.notConfirmed'));
            if (Number(pendingTakes()[hash]?.deadline ?? 0) > now) throw new Error(t('p2p.sending'));
            const until = BigInt(now + 4 * 3600);
            if (f.querySelector('[data-v4-relay]').checked) {
              if (!quotedFee || quotedFee >= amount) throw new Error('Wait for a relay fee smaller than the trade amount.');
              const deadline = now + 900;
              const value = { offerId: chosen.id, quAmount: amount, takerCounterAddress: me, hashlock: hash,
                counterTimelock: until, fee: quotedFee, deadline };
              await handOver(progress, 'Take', value, 'takeFor', [me, chosen.id, amount, me, hash, until], ex.runner);
              savePending({ ...pendingTakes(), [hash]: { offerId: chosen.id, quAmount: String(amount),
                counterAmount: String((amount * offer.price) / WEI_PER_COIN), deadline } });
              return;
            }
            return onQuinvium(progress, (c, from) => {
              if (!same(me, from)) throw new Error(t('p2p.notConfirmed'));
              return c.takeSell(chosen.id, amount, from, hash, until);
            });
          }
          const need = sells ? await quMissing(BUYER_STEPS) : 0n;
          if (need) throw new Error(fill('p2p.needQu', { ...v, fee: units(need, 18, 6) }));
          await onQuinvium(progress, (c, from) => c.take(chosen.id, amount, from, sells ? newSecret() : ZERO));
        }, t('p2p.taken'));
        if (ok) { close(); tview = 'mine'; await refreshMine(); await forceOffers(); $('p2p-trades')?.scrollIntoView({ block: 'nearest' }); }
      });
      $('p2p-act').prepend(box);
      if (newOffer) newOffer.hidden = true;
      // On a narrow screen the panel is under the order book: it comes into view.
      const top = box.getBoundingClientRect().top;
      if (top < 0 || top > innerHeight - 160) box.scrollIntoView({ block: 'start', behavior: 'smooth' });
      box.querySelector('h2').focus({ preventScroll: true });
      // The largest offer of someone else is open right away, as in the design; the list above lets the taker switch.
      const others = list.filter((x) => x.o.maker.toLowerCase() !== me);
      if (others.length) pick(others[0]);
    }

    await Promise.all([load(), loadMine().catch(() => {})]);
    if (!tradePage.isConnected) return;
    draw();
    drawMine(true);
    // Live: every new block reads the trades again; the page is redrawn only when something changed.
    walletTick = () => { if (route().name === 'p2p' && !mineState.busy && !p2pRunning) refreshMine(); };
    pageTick = async () => {
      if (route().name !== 'p2p') return;
      const changed = await load();
      if (!tradePage.isConnected) return;
      if (changed) draw(); else if (P2P_MARKET) plot();
      if (!mineState.busy && !p2pRunning) { await loadMine().catch(() => {}); drawMine(); }
    };
    if (!P2P_MARKET) return;
    const resize = new ResizeObserver(() => { if (route().name === 'p2p' && $('p2p-plot')) plot(); else resize.disconnect(); });
    resize.observe($('p2p-body'));
  }

  // ------------------------------------------------------------- navigace
  // Pages have plain addresses like /tx/0x…, the home page is just /. Older links with #/ from the app, the wallet
  // and saved bookmarks convert themselves on opening, so they keep working.
  function legacyHash() {
    if (!location.hash.startsWith('#/')) return false;
    history.replaceState(null, '', location.hash.slice(1) || '/');
    return true;
  }
  function route() {
    const parts = location.pathname.replace(/^\/+|\/+$/g, '').split('/');
    return { name: ONLY_PAGE ?? (parts[0] || 'home'), arg: parts[1] ? decodeURIComponent(parts[1]) : undefined, query: new URLSearchParams(location.search) };
  }
  /** Navigating to another page without a reload. The back button returns to the previous one. */
  function navigate(path, { replace = false } = {}) {
    const target = path.startsWith('#/') ? path.slice(1) : path;
    if (ONLY_PAGE && !new RegExp(`^/${ONLY_PAGE}(?:[?#]|$)`).test(target)) { window.open(`${window.AETHER_CONFIG.elsewhere}${target}`); return; }
    if (target === `${location.pathname}${location.search}`) { render(); return; }
    if (replace) history.replaceState(null, '', target); else history.pushState(null, '', target);
    window.scrollTo(0, 0);
    render();
  }
  const NAV_PARENT = { pool: 'pools', block: 'blocks', tx: 'txs', token: 'tokens' };
  const CRUMB_KIND = { address: 't.address' };
  const NAV_WIDTH = 1120;           // below this width the menu does not fit into the header
  const NAV_WIDTH_EMBEDDED = 860;   // in the app the brand and its name are missing, so it fits even into a narrower window
  // Pages that take the app's own look (colours, type, sheets) when the Quinvium app shows them.
  const HIVE_PAGES = new Set(['p2p']);
  function closeNav() {
    $('main-nav').classList.remove('open');
    $('menu-btn').setAttribute('aria-expanded', 'false');
    document.querySelectorAll('.nav-group.open').forEach((g) => { g.classList.remove('open'); g.querySelector('button').setAttribute('aria-expanded', 'false'); });
  }
  // Each render has its own sequence number. A page the user has left in the meantime no longer shows an error
  // (for example "Cannot set properties of null" from an element that disappeared) and if it still finishes later, the new one is drawn again.
  let renderSeq = 0;
  let renderDone = 0;
  // These pages check their render sequence before committing asynchronous results.
  const guardedRoutes = new Set(['home', 'blocks', 'block', 'txs', 'tx', 'address', 'charts']);
  // The page drawn last. Another page shows its outline at once, so a slow node never leaves the previous page in view under the new address.
  let drawnRoute = '';
  /** Title, description and canonical address of the page for search engines and shared links. */
  function pageMeta() {
    const h1 = app.querySelector('h1')?.textContent?.trim();
    const name = stats?.network && stats.network !== 'mainnet' ? `Quinvium Explorer · ${stats.network}` : 'Quinvium Explorer';
    if (ONLY_PAGE) { document.title = h1 || 'Quinvium'; return; }
    document.title = h1 && h1 !== 'Quinvium Explorer' ? `${h1} · ${name}` : name;
    const canonical = document.querySelector('link[rel=canonical]');
    if (canonical) canonical.href = `${location.origin}${location.pathname}`;
  }
  let starting = true;
  async function render() {
    // Desktop route requests may arrive before the first stats response.
    // Show the requested page immediately, then let init load its data once.
    if (starting && embedded && !ONLY_PAGE) return showRoute(route());
    const seq = ++renderSeq;
    // Carry a queued head notification across navigation without waiting for the old page.
    if (missedBlocks) queueLiveTick();
    let r;
    try {
      r = route();
      const out = await renderPage(r);
      if (seq === renderSeq) { pageMeta(); fillNames().catch(() => {}); }
      document.querySelectorAll('.js-search').forEach(attachSuggest);
      return out;
    } catch (e) {
      if (seq === renderSeq) app.innerHTML = errorBox(e.message);
      return undefined;
    } finally {
      if (seq === renderSeq) renderDone = seq;
      // A discarded read must not start another render and erase a new search or filter.
      else if (!guardedRoutes.has(r?.name) && (renderDone === renderSeq || (drawnRoute === 'home' && !$('home-live')))) render();
    }
  }
  /** Highlights the page in the menu, again also when placeNav has moved a link under More after the page was drawn. */
  function markNav(r = route()) {
    const active = NAV_PARENT[r.name] ?? r.name;
    document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === active));
    document.querySelectorAll('.nav-group').forEach((g) => g.classList.toggle('active', g.dataset.group.split(',').includes(active)));
  }
  function showRoute(r) {
    markNav(r);
    document.body.classList.toggle('home', r.name === 'home');
    document.body.classList.toggle('hive', embedded && HIVE_PAGES.has(r.name));
    closeNav();
    if (r.name === drawnRoute) return;
    drawnRoute = r.name;
    if (r.name === 'home') homeShell();
    else app.innerHTML = skeleton();
  }
  async function renderPage(r) {
    if (labBell) { labBell = false; bellWatch(); }
    pageTick = null;
    walletTick = null;
    hidePreview();
    previews.clear();
    showRoute(r);
    {
      switch (r.name) {
        case 'home': return await pageHome(false, renderSeq === 1 && !nodeDown ? stats : null);
        case 'blocks': return await pageBlocks(r.query);
        case 'block': return await pageBlock(r.arg, r.query);
        case 'txs': return await pageTxs(r.query);
        case 'tx': return await pageTx(r.arg, r.query);
        case 'address': return await pageAddress(r.arg, r.query);
        case 'mempool': return await pageMempool(r.query);
        case 'richlist': return await pageRich(r.query);
        case 'network': return await pageNetwork(r.query);
        case 'charts': return await pageCharts(r.query);
        case 'miners': return await pageMiners(r.query);
        case 'mining': return pageMining();
        case 'apps': return pageApps();
        case 'pools': return r.arg === 'new' ? await pageNewPool() : await pagePools(r.query);
        case 'pool': return await pagePool(r.arg, r.query);
        case 'swap': return await pageSwap(r.query);
        case 'p2p': return await pageP2P(r.query);
        case 'tokens': return await pageTokens();
        case 'token': return await pageToken(r.arg, r.query);
        case 'bridge': return await pageBridge(r.query);
        case 'api': return pageApi(r.arg);
        case 'verify': return await pageVerify(r.query);
        default: app.innerHTML = `${head(t('nf.title'))}<div class="card not-found"><p>${t('nf.body')}</p><p><a href="/">${t('nf.home')}</a></p></div>`; return undefined;
      }
    }
  }

  /** Swap, P2P and Bridge stay in the main menu only on a network where they run; elsewhere they move under More, marked soon. */
  function placeNav(d) {
    const more = document.querySelector('.nav-group[data-group^="apps"]');
    const menu = more?.querySelector('.nav-menu');
    for (const [id, ready] of [['swap', !!d?.swap?.router], ['p2p', !!d?.p2pExchange && !!d?.p2pPairs?.length], ['bridge', !!d?.gateway]]) {
      const link = document.querySelector(`.main-nav > a[data-nav="${id}"]`);
      if (ready || !link || !menu) continue;
      const item = document.createElement('a');
      item.href = link.getAttribute('href');
      item.dataset.nav = id;
      item.innerHTML = `<span data-t="nav.${id}">${esc(t(`nav.${id}`))}</span> <span class="nav-soon" data-t="nav.soon">${esc(t('nav.soon'))}</span>`;
      menu.append(item);
      link.remove();
      more.dataset.group += `,${id}`;
    }
    markNav();
  }

  function theme(v) {
    document.documentElement.setAttribute('data-theme', v);
    store.set('aether.theme', v);
  }

  /** Header menus: only one is open at a time; a click outside or Escape closes it. */
  function menus() {
    const pairs = [['hnet-btn', 'hnet-pop'], ['lang-btn', 'lang-pop'], ['bell-btn', 'bell-pop']];
    const closeAll = () => {
      for (const [b, p] of pairs) { $(p).classList.remove('open'); $(b).setAttribute('aria-expanded', 'false'); }
      $('account-pop').classList.remove('open');
    };
    for (const [b, p] of pairs) {
      $(b).onclick = (e) => {
        e.stopPropagation();
        const open = $(p).classList.contains('open');
        closeAll();
        if (!open) { $(p).classList.add('open'); $(b).setAttribute('aria-expanded', 'true'); }
      };
    }
    document.addEventListener('click', (e) => { if (!e.target.closest('.pop') && !e.target.closest('#login-btn')) closeAll(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
    $('lang-pop').addEventListener('click', (e) => {
      const b = e.target.closest('[data-lang]');
      if (!b) return;
      lang = b.dataset.lang;
      store.set('aether.lang', lang);
      closeAll();
      applyLang();
      render();
    });
    $('hnet-pop').addEventListener('click', () => closeAll());
    $('bell-pop').addEventListener('click', (e) => { if (e.target.closest('a')) closeAll(); });
  }

  // ------------------------------------------------------------- search suggestions
  // While typing, the search offers matches: blocks, transactions and known addresses from the node,
  // tokens from the Swap factory, pools from the pool factory and .qu names from their contract. The filter narrows the kinds.
  const SUGGEST_FILTERS = ['all', 'addresses', 'tokens', 'blocks', 'txs', 'pools', 'names'];
  let suggestTokens = null;
  async function tokenSuggestions(q) {
    suggestTokens ??= (async () => {
      const d = await deployment().catch(() => null);
      return d?.swap?.factory ? swapTokens(d).catch(() => []) : [];
    })();
    const list = await suggestTokens;
    return list.filter((x) => !x.native && (String(x.symbol).toLowerCase().startsWith(q) || String(x.name).toLowerCase().includes(q) || x.address.toLowerCase().startsWith(q)))
      .slice(0, 4).map((x) => ({ type: 'token', id: x.address, symbol: x.symbol, name: x.name }));
  }
  async function nameSuggestion(q) {
    const name = q.replace(/\.qu$/, '');
    if (!contracts.AetherNames || !/^[a-z0-9-]{1,63}$/.test(name)) return [];
    // A community node is not trusted to say where a name points: a wrong answer would send people's coins elsewhere.
    if (NODES.length && !NODES.includes(rpcBase)) return [];
    const target = await new ethers.Contract(contracts.AetherNames.address, contracts.AetherNames.abi, provider()).resolve(name).catch(() => ethers.ZeroAddress);
    return target && target !== ethers.ZeroAddress ? [{ type: 'name', id: target, name: `${name}.qu` }] : [];
  }
  async function suggestions(q, filter) {
    const s = q.trim();
    const lower = s.toLowerCase();
    if (!s) return [];
    const want = (k) => filter === 'all' || filter === k;
    const jobs = [];
    if (want('blocks') || want('txs') || want('addresses')) {
      jobs.push(rpc('aether_suggest', [s, { type: ['blocks', 'txs', 'addresses'].includes(filter) ? filter : 'all', limit: 6 }])
        .catch(async () => { const hit = await rpc('aether_search', [s]).catch(() => null); return hit ? [{ type: hit.type, id: hit.id }] : []; }));
    }
    if (want('pools') && s.length >= 2) jobs.push(rpc('aether_pools', [{ query: lower, limit: 4 }]).then((r) => r.items.map((p) => ({ type: 'pool', id: p.address, name: p.name, fee: p.feeBps }))).catch(() => []));
    if (want('tokens') && s.length >= 2) jobs.push(tokenSuggestions(lower).catch(() => []));
    if (want('names') && !lower.startsWith('0x')) jobs.push(nameSuggestion(lower).catch(() => []));
    const seen = new Set();
    const out = [];
    for (const x of (await Promise.all(jobs)).flat()) {
      const key = `${x.type}:${String(x.id).toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(x);
    }
    return out.slice(0, 10);
  }
  const suggestHref = (x) => ({ block: `/block/${x.id}`, tx: `/tx/${x.id}`, address: `/address/${x.id}`, name: `/address/${x.id}`, token: `/token/${x.id}`, pool: `/pool/${x.id}` }[x.type]);
  function suggestRow(x) {
    const main = {
      block: () => `#${num(x.id)}`, tx: () => `<span class="hash">${esc(short(x.id, 12))}</span>`,
      address: () => `<span class="hash">${esc(short(x.id, 12))}</span>${labelOf(x.id) ? ` <b>${esc(labelOf(x.id))}</b>` : ''}`,
      token: () => `<b>${esc(x.symbol)}</b> ${esc(x.name)}`, pool: () => `<b>${esc(x.name)}</b>`, name: () => `<b>${esc(x.name)}</b>`,
    }[x.type]();
    const sub = {
      block: () => (x.hash ? short(x.hash, 10) : ''), tx: () => (x.pending ? t('sg.pending') : ''),
      address: () => (x.contract ? t('sg.contract') : x.balance !== undefined ? `${aet(BigInt(x.balance), 4)} ${coin()}` : ''),
      token: () => short(x.id, 8), pool: () => `${short(x.id, 8)} · ${percent(x.fee)}`, name: () => short(x.id, 8),
    }[x.type]();
    return `<span class="sg-type">${t(`sg.${x.type}`)}</span><span class="sg-main">${main}</span><span class="sg-sub">${esc(sub)}</span>`;
  }
  /** Attaches the suggestion list to a search form. Arrows move, Enter opens, Escape closes. */
  function attachSuggest(form) {
    if (form.suggest) return;
    const input = form.querySelector('input');
    const box = document.createElement('div');
    box.className = 'suggest';
    box.setAttribute('role', 'listbox');
    box.hidden = true;
    form.append(box);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    let items = [];
    let active = -1;
    let ticket = 0;
    let timer = 0;
    const filter = () => form.querySelector('.search-filter')?.value ?? 'all';
    const close = () => { box.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); };
    const paint = () => {
      box.innerHTML = items.length
        ? items.map((x, i) => `<a class="sg-item${i === active ? ' active' : ''}" role="option" aria-selected="${i === active}" href="${suggestHref(x)}">${suggestRow(x)}</a>`).join('')
        : `<p class="sg-empty">${t('sg.none')}</p>`;
      box.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    };
    const run = async () => {
      const q = input.value.trim();
      const mine = ++ticket;
      if (q.length < 1) { close(); return; }
      const found = await suggestions(q, filter());
      if (mine !== ticket || input.value.trim() !== q) return;
      items = found;
      active = items.length && filter() !== 'all' ? 0 : -1;
      paint();
    };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 180); });
    input.addEventListener('focus', () => { if (input.value.trim()) run(); });
    input.addEventListener('keydown', (e) => {
      if (box.hidden || !items.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : items.length - 1) + (active < 0 && e.key === 'ArrowUp' ? 1 : 0)) % items.length;
        paint();
      } else if (e.key === 'Escape') close();
    });
    form.querySelector('.search-filter')?.addEventListener('change', () => { if (input.value.trim()) run(); input.focus(); });
    box.addEventListener('mousedown', (e) => e.preventDefault());   // a click keeps the focus, the link opens normally
    box.addEventListener('click', (e) => { if (e.target.closest('.sg-item')) { close(); input.value = ''; } });
    input.addEventListener('blur', () => setTimeout(close, 120));
    form.suggest = { close, chosen: () => (!box.hidden && active >= 0 && items[active] ? suggestHref(items[active]) : null) };
  }
  const filterSelect = () => `<select class="search-filter" aria-label="${esc(t('sg.filter'))}">${SUGGEST_FILTERS.map((f) => `<option value="${f}">${esc(t(`sg.f.${f}`))}</option>`).join('')}</select>`;

  /** The Quinvium domains: the network switch moves between explorer. and testnet. instead of local ports. */
  const NET_DOMAINS = { mainnet: 'explorer.quinvium.com', testnet: 'testnet.quinvium.com' };
  /** Other addresses of the same Explorer (quinscan.org serves the mainnet one): the switch treats them as that network's domain. */
  const NET_ALIASES = { 'quinscan.org': 'explorer.quinvium.com', 'www.quinscan.org': 'explorer.quinvium.com' };

  async function init() {
    // The Quinvium app switches Explorer pages directly through this path, without the old # address. Applies right from load.
    window.explorerGo = (path) => {
      const target = String(path).replace(/^#/, '') || '/';
      // Electron can request the initial route while the first stats or charts are still loading.
      if (target === '/' && route().name === 'home' && (!renderSeq || homeRun?.seq === renderSeq)) return;
      navigate(target);
    };
    document.body.classList.toggle('embedded', embedded);
    if (ONLY_PAGE) document.body.classList.add('solo', 'only-page');
    // In the app, pages in its own look use its fonts (Sora, IBM Plex; fonts/LICENSE-*.txt). A font file loads only once a page uses it.
    if (embedded) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/fonts/fonts.css' }));
    $('lang-pop').innerHTML = Object.entries(LANGUAGES).map(([code, name]) => `<button role="menuitemradio" data-lang="${code}">${name}</button>`).join('');
    theme(store.get('aether.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    applyLang();
    menus();
    try { contracts = await (await fetch('/contracts.json', { cache: 'no-cache' })).json(); } catch { contracts = {}; }
    $('theme-btn').onclick = () => theme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');

    $('to-top').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    $('login-btn').onclick = () => (account && !wrongNetwork() ? $('account-pop').classList.toggle('open') : connect().catch(() => { /* průvodce už vše řekl */ }));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') walletCancel(); });
    // On a narrow screen the whole menu is behind one button. Groups open on click, and with a mouse also on hover.
    const narrow = matchMedia(`(max-width: ${embedded ? NAV_WIDTH_EMBEDDED : NAV_WIDTH}px)`);
    // Labels differ in length between languages, so the menu also folds whenever it does not fit next to the search.
    const navOverflows = () => {
      const nav = $('main-nav');
      const tools = document.querySelector('.head-tools');
      if (nav.scrollWidth > nav.clientWidth + 1) return true;
      if (!tools) return false;
      const n = nav.getBoundingClientRect();
      const r = tools.getBoundingClientRect();
      return document.documentElement.dir === 'rtl' ? n.left < r.right - 1 : n.right > r.left + 1;
    };
    const compactNav = () => {
      document.body.classList.remove('compact-nav');
      document.body.classList.toggle('compact-nav', narrow.matches || navOverflows());
      closeNav();
    };
    narrow.addEventListener('change', compactNav);
    let resizeTimer = 0;
    window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(compactNav, 100); });
    fitNav = compactNav;
    compactNav();
    $('menu-btn').onclick = () => $('menu-btn').setAttribute('aria-expanded', String($('main-nav').classList.toggle('open')));
    document.querySelectorAll('.nav-group').forEach((g) => {
      const button = g.querySelector('button');
      button.onclick = (e) => {
        e.stopPropagation();
        const open = !g.classList.contains('open');
        closeNav();
        $('main-nav').classList.toggle('open', narrow.matches);
        g.classList.toggle('open', open);
        button.setAttribute('aria-expanded', String(open));
      };
      g.querySelector('.nav-menu').addEventListener('click', () => g.classList.add('dismissed'));
      g.addEventListener('mouseleave', () => g.classList.remove('dismissed'));
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.nav-group') && !e.target.closest('#menu-btn')) closeNav(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeNav(); });
    document.querySelectorAll('.net-pop [data-net]').forEach((b) => {
      b.onclick = async () => {
        const domain = NET_DOMAINS[b.dataset.net];
        const here = NET_ALIASES[location.hostname] ?? location.hostname;
        if (Object.values(NET_DOMAINS).includes(here)) {
          if (domain === here) return;
          // Blocks, transactions and addresses differ between networks; other pages exist on both.
          const { name } = route();
          const same = !['block', 'tx', 'address', 'token', 'pool'].includes(name);
          location.href = `https://${domain}${same ? location.pathname : '/'}`;
          return;
        }
        const port = PORTS[b.dataset.net];
        const target = location.port === String(port) ? location.origin : `${location.protocol}//${location.hostname}:${port}`;
        // A network without a running node would show only an error; we stay on the one that works.
        const alive = await fetch(target, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }), signal: AbortSignal.timeout(2000) }).then((r) => r.ok, () => false);
        if (!alive) { toast(fill('net.off', { net: esc(b.textContent) })); return; }
        rpcBase = target;
        store.set('aether.rpc', rpcBase);
        await refreshStats();
        live();
        render();
      };
    });
    // Search is in the header and on the overview; both fields go the same way.
    document.addEventListener('submit', async (e) => {
      const form = e.target.closest('.js-search');
      if (!form) return;
      e.preventDefault();
      const input = form.querySelector('input');
      const q = input.value.trim();
      if (!q) return;
      const picked = form.suggest?.chosen();
      if (picked) { form.suggest.close(); input.value = ''; navigate(picked); return; }
      const hit = await rpc('aether_search', [q]).catch(() => null);
      if (!hit) { toast(`${t('search.none')} ${esc(q)}`); return; }
      input.value = '';
      navigate(`/${hit.type}/${hit.id}`);
    });
    // A link inside the Explorer opens without a reload. Files, new tabs and external links are left to the browser.
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a || a.target || a.hasAttribute('download')) return;
      const href = a.getAttribute('href');
      if (!href.startsWith('/') || href.startsWith('//') || /\.[a-z0-9]+(\?|$)/i.test(href.split('#')[0])) return;
      e.preventDefault();
      navigate(href);
    });
    window.addEventListener('popstate', render);
    window.addEventListener('hashchange', () => { if (legacyHash()) render(); });
    legacyHash();
    if (!P2P_MARKET) document.querySelectorAll('a[href="/p2p"]').forEach((a) => a.remove());
    if (route().name === 'home') {
      drawnRoute = 'home';
      document.body.classList.add('home');
      homeShell();
    }
    await refreshStats();
    deployment().then(placeNav).catch(() => { /* without a deployment the contract labels are not shown */ });
    walletReady = syncWallet();
    // nodes.json (community nodes) is only needed when the network's own node does not answer: the first page does not wait for it then.
    const nodesRead = savedNodes();
    if (!stats) await nodesRead;
    if (!stats && NODES.length && await pickNode()) await refreshStats();
    if (!stats && !NODES.length && rpcBase !== location.origin) { rpcBase = location.origin; store.set('aether.rpc', rpcBase); await refreshStats(); }
    live();
    starting = false;
    render();
    // Without the live connection (it may be the part that is down) the page itself is refreshed too.
    setInterval(() => {
      if (hiddenTab() || liveSeq === renderSeq || liveTimer !== null) return;
      if (ws?.readyState === 1) refreshStats();
      else queueLiveTick();
    }, 15000);
    // A node that answers but lags would not raise an error by itself. Once a minute it is compared with the others.
    // With community nodes known, a single configured node is compared too: the page can leave it when it is down and return later.
    await nodesRead;
    if (candidates().length > 1 || LOCAL.length) {
      // Right away too: a node on another branch than the majority must not stay selected for the first minute.
      if (stats) pickNode().then((moved) => { if (moved) refreshStats(); });
      setInterval(() => { if (!hiddenTab()) pickNode().then((moved) => { if (moved) refreshStats(); }); }, 60000);
    }
  }
  init();
})();
