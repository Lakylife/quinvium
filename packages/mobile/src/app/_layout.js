// The root of the app: fonts, settings, the wallet, and which screens exist in each state of the wallet.
// No wallet: welcome, create, restore. Locked: the PIN screen. Unlocked: the wallet. When the state changes, a screen
// that is no longer allowed redirects to the first screen of the new state, so locking always lands on the PIN screen.
import '../platform/random.js';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono/600SemiBold';
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';
import { Sora_400Regular } from '@expo-google-fonts/sora/400Regular';
import { Sora_600SemiBold } from '@expo-google-fonts/sora/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SettingsProvider, useSettings, useTheme } from '../state/settings.js';
import { P2PProvider } from '../state/p2p.js';
import { WalletProvider, useWallet } from '../state/wallet.js';
import { brand } from '../theme/index.js';
import { PinPrompt, PrivacyCover, Toast } from '../ui/Overlays.js';
import { P2PNotice } from '../ui/P2PTrade.js';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Root() {
  const [fontsLoaded, fontError] = useFonts({
    Sora_400Regular, Sora_600SemiBold,
    IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold,
    IBMPlexMono_400Regular, IBMPlexMono_500Medium, IBMPlexMono_600SemiBold,
    QuinviumSymbol: require('../../assets/quinvium-symbol.ttf'),
  });
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <WalletProvider>
          <P2PProvider>
            <App fontsReady={fontsLoaded || !!fontError} />
          </P2PProvider>
        </WalletProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

function App({ fontsReady }) {
  const { status } = useWallet();
  const { ready } = useSettings();
  const { c, dark } = useTheme();
  const loading = !fontsReady || !ready || status === 'loading';

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync().catch(() => {});
  }, [loading]);

  if (loading) return <View style={{ flex: 1, backgroundColor: brand.pane }} />;

  // Where a screen that is not allowed in this state leads.
  const home = status === 'none' ? '/welcome' : status === 'locked' ? '/unlock' : '/';

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark || status !== 'ready' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'slide_from_right' }}>
        <Stack.Protected guard={status === 'none'} redirectTo={home}>
          <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
          <Stack.Screen name="create" />
          <Stack.Screen name="verify" />
          <Stack.Screen name="restore" />
          <Stack.Screen name="set-pin" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'locked'} redirectTo={home}>
          <Stack.Screen name="unlock" options={{ animation: 'fade', gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'ready'} redirectTo={home}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="send" />
          <Stack.Screen name="receive" />
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="tx/[id]" />
          <Stack.Screen name="asset" />
          <Stack.Screen name="block/[n]" />
          <Stack.Screen name="p2p" />
          <Stack.Screen name="accounts" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="nodes" />
          <Stack.Screen name="about" />
          <Stack.Screen name="backup" />
        </Stack.Protected>
      </Stack>
      <Toast />
      <P2PNotice />
      <PrivacyCover />
      <PinPrompt />
    </View>
  );
}
