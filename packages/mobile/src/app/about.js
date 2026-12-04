// About: what the Quinvium network is (its rules, where it stands right now, links) and what this wallet is (how it keeps
// keys, where it reads from, version, license). /about?part=network or /about?part=wallet.
import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';
import { formatAmount } from '../core/amounts.js';
import { formatDate, groupNumber } from '../core/format.js';
import { HD_BASE, MAINNET, NETWORKS } from '../core/networks.js';
import { hostOf } from '../core/nodes.js';
import { useSettings, useT } from '../state/settings.js';
import { useWallet } from '../state/wallet.js';
import { Group, Note, Row } from '../ui/Controls.js';
import { Tile } from '../ui/Logo.js';
import { Screen } from '../ui/Screen.js';
import { T } from '../ui/Text.js';

// The rules of the main network (packages/node/src/params.js and the whitepaper).
const MAIN = NETWORKS[MAINNET];
const LAUNCH = new Date(2026, 10, 14, 12).getTime();   // block 1 came at 00:00 CET on 14 November 2026
const REWARD = 4n * 10n ** 18n;                 // the first era's block reward, in wei
const HALVING = 8_000_000;                      // blocks between halvings
const CAP = 64_000_000;                         // the most QU there will ever be
const BLOCK_SECONDS = 15;
const SITE = 'https://quinvium.com';
const SOURCE = 'https://github.com/Lakylife/quinvium';

const open = (url) => () => Linking.openURL(url);

function Head({ title, sub }) {
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingTop: 10, paddingHorizontal: 20 }}>
      <Tile size={64} />
      <T kind="display" weight={600} size={26} accessibilityRole="header" style={{ letterSpacing: -0.6 }}>{title}</T>
      {sub ? <T size={14} dim center style={{ lineHeight: 20 }}>{sub}</T> : null}
    </View>
  );
}

const Para = ({ children }) => <T size={14} dim style={{ marginHorizontal: 24, marginTop: 14, lineHeight: 21 }}>{children}</T>;

function Network() {
  const w = useWallet();
  const t = useT();
  const { settings } = useSettings();
  const lang = settings.lang;
  const head = w.data.blocks?.[0]?.number ?? null;
  const main = w.network.chainId === MAINNET;
  // The reward of the era the main network is in now (it halves every 8,000,000 blocks).
  const era = main && head !== null ? Math.floor(head / HALVING) : 0;
  const reward = formatAmount(REWARD >> BigInt(Math.min(era, 64)), { lang, fraction: 8, fixed: false });
  const node = w.nodeStatus;
  const used = node?.used;
  return (
    <>
      <Head title="Quinvium" sub={t('A programmable proof-of-work blockchain mined on graphics cards.')} />
      <Para>{t('Miners make a block about every 15 seconds with the Ethash algorithm on ordinary graphics cards. Smart contracts and tools made for Ethereum work without changes.')}</Para>
      <Para>{t('Quinvium has no owner and no company behind it. There was no premine, presale or team share: every QU comes from block rewards. A rule changes only when the people who run nodes and mine choose to install a release with it.')}</Para>

      <Group label={t('Mainnet')}>
        <Row title={t('Launched')} value={formatDate(LAUNCH, lang)} />
        <Row title={t('Chain ID')} value={String(MAIN.chainId)} />
        <Row title={t('Block time')} value={t('About {n} s', { n: BLOCK_SECONDS })} />
        <Row title={t('Block reward')} value={`${reward} ${MAIN.symbol}`} />
        <Row title={t('Halving')} value={t('Every {n} blocks', { n: groupNumber(HALVING, lang) })} />
        <Row title={t('Supply cap')} value={`${groupNumber(CAP, lang)} ${MAIN.symbol}`} />
        <Row title={t('Premine')} value={t('None')} />
        <Row title={t('Mining')} value={t('Ethash, graphics cards')} />
        <Row title={t('Smart contracts')} value="EVM" last />
      </Group>

      <Group label={t('Right now')}>
        <Row title={t('Network')} value={t(w.network.label)} />
        <Row
          title={t('Latest block')}
          value={head !== null ? `#${groupNumber(head, lang)}` : '…'}
          chevron={head !== null}
          onPress={head !== null ? () => router.push(`/block/${head}`) : undefined}
        />
        <Row title={t('Node')} value={used ? hostOf(used.url) : t('No node in use')} chevron onPress={() => router.push('/nodes')} />
        <Row title={t('Node version')} value={used?.version ?? '…'} />
        <Row title={t('Newest release')} value={node?.release ?? '…'} last />
      </Group>

      <Note icon="info" style={{ marginTop: 16, marginHorizontal: 20 }}>{t('The network is young and no independent audit has been done yet.')}</Note>

      <Group label={t('Links')}>
        <Row title={t('Website')} value="quinvium.com" chevron onPress={open(SITE)} />
        <Row title={t('Whitepaper')} value="quinvium.com" chevron onPress={open(`${SITE}/whitepaper/`)} />
        <Row title={t('Quinvium Explorer')} value={hostOf(w.network.explorer)} chevron onPress={open(w.network.explorer)} />
        <Row title="X" value="@Quinvium" chevron onPress={open('https://x.com/Quinvium')} />
        <Row title="Telegram" value="t.me/Quinvium" chevron onPress={open('https://t.me/Quinvium')} />
        <Row title={t('Source code')} value="GitHub" chevron last onPress={open(SOURCE)} />
      </Group>
    </>
  );
}

function Wallet() {
  const t = useT();
  const version = Constants.expoConfig?.version ?? '1.1.0';
  return (
    <>
      <Head title="Quinvium Wallet" sub={t('Version {v}', { v: version })} />
      <Para>{t('A wallet for Quinvium on iOS and Android. It does not mine and has no server of its own: it reads the chain from public Quinvium nodes and prefers the one with the newest release.')}</Para>
      <Para>{t('Your recovery phrase and keys stay in this phone’s secure storage (Keychain on iOS, Keystore on Android), and every payment is signed here. The same phrase opens the same accounts in the Quinvium app and the browser extension.')}</Para>
      <Para>{t('There is no sign-up, analytics or tracking. The nodes the wallet reads from see your IP address and the addresses it asks about.')}</Para>

      <Group label={t('Details')}>
        <Row title={t('Version')} value={version} />
        <Row title={t('Account path')} value={`${HD_BASE}/n`} />
        <Row title={t('License')} value="MIT" last />
      </Group>

      <Group label={t('Links')}>
        <Row title={t('Source code')} value="GitHub" chevron onPress={open(`${SOURCE}/tree/main/packages/mobile`)} />
        <Row title={t('Report a problem')} value="GitHub" chevron last onPress={open(`${SOURCE}/issues`)} />
      </Group>
    </>
  );
}

export default function About() {
  const { part } = useLocalSearchParams();
  const t = useT();
  const wallet = part === 'wallet';
  return (
    <Screen title={wallet ? t('About the wallet') : t('About Quinvium')} contentStyle={{ paddingBottom: 32 }}>
      {wallet ? <Wallet /> : <Network />}
    </Screen>
  );
}
