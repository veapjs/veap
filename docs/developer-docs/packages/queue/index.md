# Background job queues (`@veap/queue`)

`@veap/queue` decouples deferred job execution from transport drivers through the `IJobQueue` port (`JOB_QUEUE`). Out of the box, `QueueServiceProvider` registers `MemoryJobQueue` for local development and tests, and ships `RedisJobQueue` for distributed multi-instance deployments.

## Registering `QueueServiceProvider`

Mount `@veap/queue` in your `lib/veap.ts` composition root using `.withQueue()`:

```ts
// lib/veap.ts
import { Application } from "@veap/kernel";
import "@veap/queue";

export const app = Application.configure()
  .withQueue()
  .create();
```

To share queued jobs across multiple application instances with Redis, pass a Redis-compatible client (`IRedisQueueClient`, for example `ioredis`):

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

Resolve `JOB_QUEUE` from the container to register job handlers, enqueue delayed or retryable jobs, and inspect dead-letter records:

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
- [`@veap/queue` API reference](../../reference/packages/queue.md) - Inspect subpath exports, contracts, and provider options.
