# Security — RupeeLedger

- **Secrets**: Only public `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are used client-side. The `service_role` key must never be bundled into the mobile app.
- **Session Storage**: Supabase Auth tokens are persisted exclusively in `expo-secure-store` (encrypted Android Keystore-backed storage), never plain AsyncStorage.
- **App PIN**: PINs (4–6 digits) are salted and hashed with SHA-256 via `expo-crypto` before saving in `expo-secure-store`.
- **Biometrics**: Optional `expo-local-authentication` acts as a local convenience unlock and does not replace RLS or encrypted storage.
- **Database Integrity**: Parameterized Drizzle ORM queries, `PRAGMA foreign_keys = ON`, `ON DELETE RESTRICT` on categories, soft-delete tombstones, and transactional outbox queueing.
- **Row Level Security**: Every user-owned table in Supabase enforces `auth.uid() = user_id` (`id` on `profiles`).
- **Backup Integrity**: JSON backups include a SHA-256 checksum verified prior to restore.
- **Privacy**: `ErrorBoundary` intentionally avoids logging financial figures or tokens.
