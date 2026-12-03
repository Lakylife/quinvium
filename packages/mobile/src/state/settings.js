// Settings of this phone: network, theme, language, how amounts look, auto-lock, biometrics and nodes.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { translate } from '../i18n/index.js';
import { store } from '../platform/store.js';
import { palettes } from '../theme/index.js';

export const DEFAULT_SETTINGS = {
  chainId: 52401,
  theme: 'light',      // light | dark | auto
  lang: 'en',          // English is the default everywhere
  coin: 'code',        // code (QU) | symbol (the Quinvium sign)
  autoLock: 5,         // minutes in the background before the wallet locks; 0 = at once
  biometrics: false,
  nodes: {},           // chainId -> { mode: 'auto' | 'custom', url }
};

const Ctx = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    store.get('settings', {}).then((saved) => setSettings({ ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) }));
  }, []);

  const update = useCallback((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      store.set('settings', next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(() => ({ settings: settings ?? DEFAULT_SETTINGS, ready: !!settings, update }), [settings, update]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSettings = () => useContext(Ctx);

/** The function that translates a text of the code into the chosen language: t(text, params). */
export function useT() {
  const { settings } = useSettings();
  const lang = settings.lang;
  return useCallback((text, params) => translate(lang, text, params), [lang]);
}

export function useTheme() {
  const { settings } = useSettings();
  const system = useColorScheme();
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && system === 'dark');
  return useMemo(() => ({ c: palettes[dark ? 'dark' : 'light'], dark }), [dark]);
}
