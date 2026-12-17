# Android Build Guide — RupeeLedger

## EAS Build Profiles (`eas.json`)

- **`development`**: Internal development client APK (`developmentClient: true`).
- **`preview`**: Directly installable standalone **Android APK** (`distribution: "internal"`, `buildType: "apk"`).
- **`production`**: Google Play **AAB** (`buildType: "app-bundle"`, `autoIncrement: true`).

## Build an Installable Preview APK

1. Ensure Node.js `>=18.20` (recommended `18.20.x` or `20.x` LTS for Expo SDK 52) is installed.
2. Install dependencies and verify alignment:
   ```bash
   npm install
   npx expo install --check
   npm run typecheck
   npm run lint
   npm test
   ```
3. Configure environment variables (optional for offline-only testing):
   ```bash
   cp .env.example .env
   # Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
   ```
4. Generate Drizzle migrations (if you modify `src/db/schema.ts`):
   ```bash
   npx drizzle-kit generate
   ```
5. Verify Android Hermes bundle locally:
   ```bash
   npx expo export --platform android
   ```
6. Install EAS CLI and log in to your Expo account:
   ```bash
   npm install -g eas-cli
   eas login
   ```
7. Update `extra.eas.projectId` in `app.config.ts` via:
   ```bash
   eas init
   ```
8. Trigger the cloud Android APK build:
   ```bash
   eas build --platform android --profile preview
   ```
9. Download the generated `.apk` from the EAS build URL and install it on your Android device.

## Note on Current Sandbox Environment

EAS CLI (`eas`) and Expo account authentication are not available in this VM sandbox, so the final cloud `.apk` compilation step must be run from an authenticated machine using the exact command above. The complete Android Hermes bytecode bundle (`npx expo export --platform android`) is verified locally.
