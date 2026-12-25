# @veap/queue

## 0.3.0

### Minor Changes

- Add `DatabaseJobQueue` (`@veap/queue/providers/database`) and `@veap/queue/migrations` with optional `@veap/database` integration (`.withQueue({ database: true })`), atomic multi-worker job reservation, and stale lock recovery for SQLite, PostgreSQL, and MySQL.

## 0.2.0

### Minor Changes

- Extract job queue (`@veap/queue`) and request rate limiting (`@veap/rate-limit`) out of `@veap/kernel` into standalone Layer 1 packages with dedicated `QueueServiceProvider` (`.withQueue()`) and `RateLimitServiceProvider` (`.withRateLimit()`) composition helpers.

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.5.0
