# `@veap/queue` API reference

`@veap/queue` provides the `IJobQueue` port (`JOB_QUEUE`), `QueueServiceProvider`, `.withQueue()` fluent `ApplicationBuilder` registration, an in-memory driver (`MemoryJobQueue`), and a distributed Redis driver (`RedisJobQueue`).

## Subpath exports

`@veap/queue` exposes four entry points in `package.json`:

| Subpath | Description |
| :--- | :--- |
| `@veap/queue` | `JOB_QUEUE`, `IJobQueue`, `QueueServiceProvider`, `MemoryJobQueue`, `RedisJobQueue`, types, and `.withQueue()` augmentation. |
| `@veap/queue/contracts` | `JOB_QUEUE`, `IJobQueue`, `JobOptions`, `JobHandler`, `JobRecord`, and `DeadLetterRecord`. |
| `@veap/queue/providers/memory` | `MemoryJobQueue` in-memory adapter with retries, delays, and dead-letter capture. |
| `@veap/queue/providers/redis` | `RedisJobQueue`, `IRedisQueueClient`, and `RedisJobQueueOptions`. |

## Primary classes and contracts

| Symbol | Signature / Members | Description |
| :--- | :--- | :--- |
| `JOB_QUEUE` | `Token<IJobQueue>` | Container token resolving the active `IJobQueue` driver. |
| `QueueServiceProvider` | `new QueueServiceProvider(container, options?)` | Binds `JOB_QUEUE` to `MemoryJobQueue` by default, `RedisJobQueue` when `options.redis` is set, or `options.driver` when supplied. |
| `MemoryJobQueue` | `registerHandler()`, `enqueue()`, `processNext()`, `drain()`, `getDeadLetters()`, `pendingCount()`, `clear()` | In-process job queue for development, testing, and single-node runtimes. |
| `RedisJobQueue` | `new RedisJobQueue(client, options?)`, `getDeadLettersAsync()`, `clearAsync()` | Distributed job queue backed by Redis lists and sorted sets for delayed and retried jobs. |
