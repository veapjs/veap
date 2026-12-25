# @veap/queue

Background job queue port (`IJobQueue`), in-memory driver (`MemoryJobQueue`), SQL database driver (`DatabaseJobQueue`), and distributed Redis adapter (`RedisJobQueue`) for the Veap framework.

## Installation

```bash
bun add @veap/queue
```

## Usage

### In-memory driver (default)

```ts
import { Application } from "@veap/kernel";
import "@veap/queue";

export const app = Application.configure()
  .withQueue()
  .create();
```

### SQL database driver (`@veap/database` / SQLite / PostgreSQL / MySQL)

Use your existing SQL database without running Redis — `DatabaseJobQueue` automatically reuses the `DATABASE` connection from `@veap/database` and creates the queue tables on boot:

```ts
import { DatabaseServiceProvider } from "@veap/database";
import { Application } from "@veap/kernel";
import "@veap/queue";

export const app = Application.configure()
  .use(DatabaseServiceProvider)
  .withQueue({ database: true })
  .create();
```

### Enqueuing and processing jobs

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
