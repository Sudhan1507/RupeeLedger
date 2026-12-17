# Synchronization Design — RupeeLedger

## Architecture

```text
React Native UI
  ↓
Services & Repositories
  ↓
SQLite (Primary Source of Truth) + sync_outbox (Transactional Queue)
  ↓
syncService (Push Outbox → Pull Cursor → Conflict Detection)
  ↓
Supabase PostgreSQL (RLS Protected)
```

## Core Guarantees

1. **Non-blocking Local Writes**: Every transaction, category, budget, and recurring update commits to local SQLite first and never waits for the network.
2. **Idempotent Push**: Every outbox record carries a unique `idempotency_key` (`entityType:entityId:vN:operation`) and upserts on UUID `id`.
3. **Soft-Delete Tombstones**: Deletions set `deleted_at` and bump `version`, preventing deleted records from resurrecting across devices.
4. **Explicit Conflict Handling**: When a local record has `sync_status = 'PENDING'` and a remote update arrives with a divergent `version`, a row is recorded in `sync_conflicts` so the user chooses **Keep Local** or **Keep Cloud**. Financial data is never silently overwritten.
5. **Safe Retries**: Failed pushes increment `retry_count` with `max_retries = 5` and exponential backoff metadata.
