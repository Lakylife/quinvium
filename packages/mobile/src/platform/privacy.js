// Screens with a recovery phrase or a private key block screenshots and screen recording (on Android the screen also
// stays black in the app switcher). The web preview has no such thing.
import { usePreventScreenCapture } from 'expo-screen-capture';
import { Platform } from 'react-native';

export const usePrivateScreen = Platform.OS === 'web' ? () => {} : usePreventScreenCapture;
