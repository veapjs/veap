# @veap/queue

Background job queue port (`IJobQueue`), in-memory driver (`MemoryJobQueue`), and distributed Redis adapter (`RedisJobQueue`) for the Veap framework.

## Installation

```bash
bun add @veap/queue
```

## Usage

Register `QueueServiceProvider` via `.withQueue()` in your application composition root:

```ts
import { Application } from "@veap/kernel";
import "@veap/queue";

export const app = Application.configure()
  .withQueue()
  .create();
```

Resolve `JOB_QUEUE` to register handlers, enqueue jobs, and process work:

```ts
import { app } from "@veap/kernel";
import { JOB_QUEUE } from "@veap/queue";

const queue = await app(JOB_QUEUE);

queue.registerHandler<{ orderId: string }>("send-receipt", async (payload) => {
  console.log("Sending receipt for", payload.orderId);
});

await queue.enqueue(
  "send-receipt",
  { orderId: "ord_123" },
  { maxRetries: 3, backoffMs: 1000, delayMs: 250 },
);

await queue.drain();
```

## License

MIT
