// Accounts: pick the account to use, rename one, or add the next account of the recovery phrase.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { formatAmount } from '../core/amounts.js';
import { shortAddress } from '../core/format.js';
import { useSettings, useT, useTheme } from '../state/settings.js';
import { accountName, useWallet } from '../state/wallet.js';
import { Button, Field, IconButton, Note } from '../ui/Controls.js';
import { CoinText } from '../ui/Coin.js';
import { Icon } from '../ui/Icon.js';
import { Screen } from '../ui/Screen.js';
import { Sheet } from '../ui/Sheet.js';
import { Avatar } from '../ui/Shapes.js';
import { T } from '../ui/Text.js';

const MAX_ACCOUNTS = 50;

export default function Accounts() {
  const w = useWallet();
  const t = useT();
  const { c } = useTheme();
  const { settings } = useSettings();
  const [balances, setBalances] = useState({});
  const [editing, setEditing] = useState(null);   // the account being renamed
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const addresses = w.accounts.map((a) => a.address).join(',');

  // The balance of every account, read once when the list opens.
  useEffect(() => {
    let gone = false;
    for (const a of w.accounts) {
      w.call('eth_getBalance', [a.address, 'latest'])
        .then((v) => { if (!gone) setBalances((b) => ({ ...b, [a.address]: BigInt(v) })); })
        .catch(() => {});
    }
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses, w.network.chainId]);

  const pick = async (i) => {
    await w.selectAccount(i);
    router.back();
  };

  const add = async () => {
    setAdding(true);
    try {
      await w.addAccount();
      router.back();
    } catch (e) {
      w.toast(String(e?.message ?? e));
    } finally {
      setAdding(false);
    }
  };

  const openRename = (acc) => {
    setEditing(acc);
    setName(acc.name ?? '');
  };

  const saveName = async () => {
    await w.renameAccount(editing.address, name);
    setEditing(null);
  };

  return (
    <Screen
      title={t('Accounts')}
      footer={w.hasPhrase
        ? <Button kind="secondary" icon="plus" title={t('Add account')} onPress={add} busy={adding} disabled={w.accounts.length >= MAX_ACCOUNTS} />
        : null}
    >
      <View style={{ marginTop: 4, marginHorizontal: 20, paddingHorizontal: 14, borderRadius: 18, backgroundColor: c.panel }}>
        {w.accounts.map((a, i) => {
          const on = i === w.selected;
          const balance = balances[a.address];
          return (
            <View key={a.address} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: i < w.accounts.length - 1 ? 1 : 0, borderBottomColor: c.line }}>
              <Pressable
                onPress={() => pick(i)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${accountName(t, a)}, ${shortAddress(a.address)}`}
                style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}
              >
                <Avatar address={a.address} size={38} />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <T weight={600} size={15} lines={1} style={{ flexShrink: 1 }}>{accountName(t, a)}</T>
                    {on ? <Icon name="check" size={16} strokeWidth={2.4} color={c.accent} /> : null}
                  </View>
                  <T kind="mono" size={12} dim>{shortAddress(a.address)}</T>
                </View>
                {balance !== undefined
                  ? <CoinText amount={formatAmount(balance, { fraction: 4, lang: settings.lang })} symbol={w.network.symbol} size={13} />
                  : <T kind="mono" size={13} dim>—</T>}
              </Pressable>
              <IconButton name="edit" label={t('Rename {name}', { name: accountName(t, a) })} color={c.dim} size={40} iconSize={17} onPress={() => openRename(a)} />
            </View>
          );
        })}
      </View>

      {w.hasPhrase ? (
        <T size={12.5} dim style={{ marginHorizontal: 24, marginTop: 10, lineHeight: 18 }}>
          {t('All accounts come from your recovery phrase, in the same order as in the Quinvium app and the browser extension.')}
        </T>
      ) : (
        <Note style={{ marginTop: 14, marginHorizontal: 20 }}>
          {t('This wallet was restored from a private key, so it has one account. A wallet with a recovery phrase can have more.')}
        </Note>
      )}

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={t('Rename account')}>
        <Field
          value={name}
          onChangeText={setName}
          placeholder={editing ? accountName(t, { ...editing, name: undefined }) : ''}
          maxLength={24}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={saveName}
          accessibilityLabel={t('Account name')}
          style={{ marginTop: 14, backgroundColor: c.card }}
        />
        <T size={12} dim style={{ marginTop: 8, marginLeft: 4 }}>{t('The name is kept on this phone only.')}</T>
        <Button title={t('Save')} onPress={saveName} style={{ marginTop: 16 }} />
      </Sheet>
    </Screen>
  );
}
