import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const PIN_HASH_KEY = 'rupeeledger_app_pin_hash';
const BIOMETRIC_ENABLED_KEY = 'rupeeledger_biometric_enabled';

export async function hashPin(pin: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `rupeeledger::v1::${pin}`,
  );
}

export const securityService = {
  async hasPinConfigured(): Promise<boolean> {
    const stored = await SecureStore.getItemAsync(PIN_HASH_KEY);
    return Boolean(stored);
  },

  async setPin(pin: string): Promise<void> {
    if (!/^\d{4,6}$/.test(pin)) {
      throw new Error('PIN must be 4 to 6 digits.');
    }
    const hashed = await hashPin(pin);
    await SecureStore.setItemAsync(PIN_HASH_KEY, hashed);
  },

  async verifyPin(pin: string): Promise<boolean> {
    const stored = await SecureStore.getItemAsync(PIN_HASH_KEY);
    if (!stored) return false;
    const candidate = await hashPin(pin);
    return stored === candidate;
  },

  async clearPin(): Promise<void> {
    await SecureStore.deleteItemAsync(PIN_HASH_KEY);
  },

  async isBiometricAvailable(): Promise<boolean> {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    return hasHardware && isEnrolled;
  },

  async isBiometricEnabled(): Promise<boolean> {
    const val = await SecureStore.getItemAsync(BIOMETRIC_ENABLED_KEY);
    return val === 'true';
  },

  async setBiometricEnabled(enabled: boolean): Promise<void> {
    await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, enabled ? 'true' : 'false');
  },

  async authenticateWithBiometrics(): Promise<boolean> {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock RupeeLedger',
      fallbackLabel: 'Use PIN',
    });
    return result.success;
  },
};
