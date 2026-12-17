# Supabase Setup Guide — RupeeLedger

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run `supabase/migrations/0001_initial_schema.sql`. This creates all cloud tables, indexes, `updated_at` triggers, the `on_auth_user_created` profile trigger, and strict Row Level Security (RLS) policies.
3. In **Authentication → Providers**, ensure **Email** sign-in is enabled.
4. Copy your **Project URL** and **Anon (public) key** from **Settings → API**.
5. Create a `.env` file locally from `.env.example`:
   ```bash
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
   ```
6. **Security Rule**: NEVER place the `service_role` key in the mobile app or commit `.env` to Git. Sessions are persisted exclusively via `expo-secure-store`.
