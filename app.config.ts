import type { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'RupeeLedger',
  slug: 'rupeeledger-expense-tracker',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'rupeeledger',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  splash: {
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#0F172A',
  },
  android: {
    package: 'com.rupeeledger.expensetracker',
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#0F172A',
    },
    permissions: ['USE_BIOMETRIC', 'USE_FINGERPRINT', 'RECEIVE_BOOT_COMPLETED', 'VIBRATE'],
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-secure-store',
    [
      'expo-local-authentication',
      {
        faceIDPermission: 'Allow RupeeLedger to authenticate using biometrics.',
      },
    ],
    [
      'expo-notifications',
      {
        color: '#10B981',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    eas: {
      projectId: 'cdda1ecf-fb8a-464d-9eab-b1c4d46b8492',
    },
  },
});
