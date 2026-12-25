# Background job queues (`@veap/queue`)

`@veap/queue` decouples deferred job execution from transport drivers through the `IJobQueue` port (`JOB_QUEUE`). Out of the box, `QueueServiceProvider` ships three drivers:

- **`MemoryJobQueue`** (default) - zero-dependency in-process queue for local development and automated tests.
- **`DatabaseJobQueue`** - persistent SQL driver reusing your `@veap/database` connection (SQLite, PostgreSQL, or MySQL) with atomic multi-worker job reservation and zero Redis infrastructure required.
- **`RedisJobQueue`** - high-throughput distributed queue backed by Redis lists and sorted sets.

## Registering `QueueServiceProvider`

Mount `@veap/queue` in your `lib/veap.ts` composition root using `.withQueue()`:

```ts
// lib/veap.ts (in-memory default)
import { Application } from "@veap/kernel";
import "@veap/queue";

export const app = Application.configure()
  .withQueue()
  .create();
```

### Persistent SQL queue without Redis (`DatabaseJobQueue`)

When your application already uses `@veap/database`, pass `{ database: true }` (or custom table and lock timeout options) to `.withQueue()`. `QueueServiceProvider` automatically resolves the `DATABASE` connection from the container and creates `veap_queue_jobs` and `veap_queue_dead_letters` on boot:

```ts
// lib/veap.ts
import { DatabaseServiceProvider } from "@veap/database";
import { Application } from "@veap/kernel";
import "@veap/queue";

export const app = Application.configure()
  .use(DatabaseServiceProvider)
  .withQueue({
    database: {
      lockTimeoutMs: 300_000,
    },
  })
  .create();
```

<!-- prettier-ignore -->
> [!NOTE]
> `@veap/database` is an optional peer dependency of `@veap/queue`. Applications using `MemoryJobQueue` or `RedisJobQueue` do not install Knex or SQLite drivers.

### Distributed Redis queue (`RedisJobQueue`)

To share queued jobs across replicas via Redis, pass a Redis-compatible client (`IRedisQueueClient`, for example `ioredis`):

```ts
import { Application } from "@veap/kernel";
import "@veap/queue";

export const app = Application.configure()
  .withQueue({
    redis: {
      client: redisClient,
      prefix: "app:queue:",
    },
  })
  .create();
```

## Enqueuing and draining jobs

Resolve `JOB_QUEUE` from the container to register job handlers, enqueue delayed or retryable jobs, and drain eligible work:

```ts
import { app } from "@veap/kernel";
import { JOB_QUEUE } from "@veap/queue";

const queue = await app(JOB_QUEUE);

queue.registerHandler<{ orderId: string }>("send-receipt", async (payload) => {
  await sendReceiptEmail(payload.orderId);
});

await queue.enqueue(
  "send-receipt",
  { orderId: "ord_123" },
  { maxRetries: 3, backoffMs: 1000, delayMs: 250 },
);

await queue.drain();
```

## Next steps

- [Background tasks, queues, and distributed cache](../../guides/background-jobs-and-cache.md) - Combine `@veap/queue` with `EventBus`, Next.js `after()`, or dedicated worker processes.
- [`@veap/queue` API reference](../../reference/packages/queue.md) - Inspect subpath exports, contracts, migrations, and provider options.
