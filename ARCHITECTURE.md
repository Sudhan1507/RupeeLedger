# Architecture — RupeeLedger

## Local-First Clean Architecture

```text
React Native UI (app/, src/components/)
        │
Application / Domain Services (src/services/)
        │
Pure Utilities & Validation (src/utils/, src/validation/)
        │
Repository Layer (src/repositories/)
        │
SQLite + Drizzle ORM (src/db/)
        │
Local Sync Outbox (sync_outbox table)
        │
Supabase Synchronization Layer (src/services/syncService.ts)
        │
Supabase PostgreSQL + RLS (supabase/migrations/)
```

## Key Design Decisions

1. **Integer Paise Arithmetic**: All monetary fields use integer paise (`₹1 = 100 paise`) to eliminate IEEE-754 floating-point errors. Pure helpers live in `src/utils/currency.ts`, `src/utils/finance.ts`, `src/utils/analytics.ts`, and `src/utils/insights.ts`.
2. **Timezone & Locale Defaults**: `Asia/Kolkata` (`UTC+05:30`) date helpers (`src/utils/date.ts`) prevent UTC midnight off-by-one bugs. Indian numbering (`1,25,000`) and Monday–Sunday reporting weeks are the default.
3. **Offline-First & Non-Blocking Writes**: Every create/update/delete commits to SQLite first and appends an idempotent event to `sync_outbox`. The UI never blocks on cloud connectivity.
4. **Explicit Conflict Preservation**: Divergent concurrent edits across devices create rows in `sync_conflicts` rather than silently overwriting financial records.
5. **Reproducible Testing**: Pure domain modules (`currency`, `date`, `analytics`, `insights`, `excel`, `sync`, `backup`, `validation`) have zero native runtime dependencies so Jest tests execute fast and deterministically.
