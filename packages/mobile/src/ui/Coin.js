// The coin as people chose to see it: QU (tQU on the testnet) or the Quinvium sign from the font Quinvium-Symbol.ttf.
import { Text } from 'react-native';
import { useSettings } from '../state/settings.js';
import { font } from '../theme/index.js';
import { T } from './Text.js';

export function useCoinSign() {
  const { settings } = useSettings();
  return settings.coin === 'symbol';
}

/** The unit after an amount. */
export function Unit({ symbol, size = 14, color, kind = 'mono', weight = 600 }) {
  const sign = useCoinSign();
  if (sign && /^[td]?QU$/.test(symbol)) {
    return (
      <T kind={kind} weight={weight} size={size} color={color} accessibilityLabel={symbol}>
        {symbol.slice(0, -2)}
        <Text style={{ fontFamily: 'QuinviumSymbol', fontSize: size * 1.05 }}>{''}</Text>
      </T>
    );
  }
  return <T kind={kind} weight={weight} size={size} color={color}>{symbol}</T>;
}

/** "25.0000 QU" in one line of text: the number and the unit, the unit possibly as the sign. */
export function CoinText({ amount, symbol, size = 13.5, color, kind = 'mono', weight = 600, style, lines = 1 }) {
  const sign = useCoinSign();
  const asSign = sign && /^[td]?QU$/.test(symbol);
  return (
    <T kind={kind} weight={weight} size={size} color={color} style={style} lines={lines}>
      {amount}{' '}
      {asSign
        ? <>{symbol.slice(0, -2)}<Text style={{ fontFamily: 'QuinviumSymbol', fontSize: size * 1.05 }}>{''}</Text></>
        : <Text style={{ fontFamily: font(kind, weight) }}>{symbol}</Text>}
    </T>
  );
}
