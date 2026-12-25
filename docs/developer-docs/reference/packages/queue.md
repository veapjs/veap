# `@veap/queue` API reference

`@veap/queue` provides the `IJobQueue` port (`JOB_QUEUE`), `QueueServiceProvider`, `.withQueue()` fluent `ApplicationBuilder` registration, an in-memory driver (`MemoryJobQueue`), a SQL database driver (`DatabaseJobQueue`), and a distributed Redis driver (`RedisJobQueue`).

## Subpath exports

`@veap/queue` exposes six entry points in `package.json`:

| Subpath | Description |
| :--- | :--- |
| `@veap/queue` | `JOB_QUEUE`, `IJobQueue`, `QueueServiceProvider`, `MemoryJobQueue`, `DatabaseJobQueue`, `RedisJobQueue`, types, and `.withQueue()` augmentation. |
| `@veap/queue/contracts` | `JOB_QUEUE`, `IJobQueue`, `JobOptions`, `JobHandler`, `JobRecord`, and `DeadLetterRecord`. |
| `@veap/queue/providers/memory` | `MemoryJobQueue` in-memory adapter with retries, delays, and dead-letter capture. |
| `@veap/queue/providers/database` | `DatabaseJobQueue`, `IDatabaseQueueClient`, and `DatabaseJobQueueOptions` for SQLite, PostgreSQL, and MySQL. |
| `@veap/queue/providers/redis` | `RedisJobQueue`, `IRedisQueueClient`, and `RedisJobQueueOptions`. |
| `@veap/queue/migrations` | `queueMigrations` and `runQueueMigrations()` for explicit `@veap/database` schema management. |

## Primary classes and contracts

| Symbol | Signature / Members | Description |
| :--- | :--- | :--- |
| `JOB_QUEUE` | `Token<IJobQueue>` | Container token resolving the active `IJobQueue` driver. |
| `QueueServiceProvider` | `new QueueServiceProvider(container, options?)` | Binds `JOB_QUEUE` to `MemoryJobQueue` by default, `DatabaseJobQueue` when `options.database` is set, `RedisJobQueue` when `options.redis` is set, or `options.driver` when supplied. |
| `MemoryJobQueue` | `registerHandler()`, `enqueue()`, `processNext()`, `drain()`, `getDeadLetters()`, `pendingCount()`, `clear()` | In-process job queue for development, testing, and single-node runtimes. |
| `DatabaseJobQueue` | `new DatabaseJobQueue(clientOrResolver, options?)`, `ensureSchema()`, `pendingCountAsync()`, `getDeadLettersAsync()`, `clearAsync()` | Persistent SQL job queue using atomic conditional reservation updates (`reserved_at`) and stale lock recovery (`lockTimeoutMs`). |
| `RedisJobQueue` | `new RedisJobQueue(client, options?)`, `getDeadLettersAsync()`, `clearAsync()` | Distributed job queue backed by Redis lists and sorted sets for delayed and retried jobs. |
