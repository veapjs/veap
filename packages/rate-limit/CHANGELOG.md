# @veap/rate-limit

## 0.3.0

### Minor Changes

- Add `DatabaseRateLimiter` (`@veap/rate-limit/providers/database`) and `@veap/rate-limit/migrations` with optional `@veap/database` integration (`.withRateLimit({ database: true })`), portable Compare-And-Swap counters, and `pruneExpired()` cleanup for SQLite, PostgreSQL, and MySQL.

## 0.2.0

### Minor Changes

- Extract job queue (`@veap/queue`) and request rate limiting (`@veap/rate-limit`) out of `@veap/kernel` into standalone Layer 1 packages with dedicated `QueueServiceProvider` (`.withQueue()`) and `RateLimitServiceProvider` (`.withRateLimit()`) composition helpers.

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.5.0
