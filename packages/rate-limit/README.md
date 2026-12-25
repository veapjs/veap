# @veap/rate-limit

Request rate limiting port (`IRateLimiter`), in-memory fixed-window driver (`MemoryRateLimiter`), SQL database driver (`DatabaseRateLimiter`), distributed Redis adapter (`RedisRateLimiter`), and `assertRateLimit()` guard helper for the Veap framework.

## Installation

```bash
bun add @veap/rate-limit
```

## Usage

### In-memory driver (default)

```ts
import { Application } from "@veap/kernel";
import "@veap/rate-limit";

export const app = Application.configure()
  .withRateLimit({ limit: 60, windowMs: 60_000 })
  .create();
```

### SQL database driver (`@veap/database` / SQLite / PostgreSQL / MySQL)

Share rate-limit counters across instances using your existing SQL database without operating Redis:

```ts
import { DatabaseServiceProvider } from "@veap/database";
import { Application } from "@veap/kernel";
import "@veap/rate-limit";

export const app = Application.configure()
  .use(DatabaseServiceProvider)
  .withRateLimit({ limit: 60, windowMs: 60_000, database: true })
  .create();
```

### Protecting Server Actions or HTTP handlers

```ts
import { app, handleActionError, ok } from "@veap/kernel";
import { assertRateLimit, RATE_LIMITER } from "@veap/rate-limit";

export async function requestPasswordReset(email: string) {
  try {
    const limiter = await app(RATE_LIMITER);
    await assertRateLimit(limiter, `reset:${email.toLowerCase()}`, {
      limit: 5,
      windowMs: 15 * 60_000,
    });
    return ok({ sent: true });
  } catch (error) {
    return handleActionError(error, "Auth:PasswordReset");
  }
}
```

## License

MIT
