// Face ID, Touch ID or a fingerprint as a quicker way to unlock and confirm. The PIN always works too.
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

/** 'face', 'fingerprint', 'iris' or null when the phone has nothing set up. */
export async function biometricKind() {
  if (Platform.OS === 'web') return null;
  try {
    if (!(await LocalAuthentication.hasHardwareAsync()) || !(await LocalAuthentication.isEnrolledAsync())) return null;
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'face';
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'fingerprint';
    if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) return 'iris';
    return null;
  } catch {
    return null;
  }
}

/**
 * Asks for the face or finger. The phone's own passcode is not accepted instead: the wallet's PIN is the fallback.
 * Returns true only on success.
 */
export async function biometricCheck(promptMessage, labels = {}) {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: labels.cancel,
      fallbackLabel: labels.fallback,
      disableDeviceFallback: true,
    });
    return !!r.success;
  } catch {
    return false;
  }
}
