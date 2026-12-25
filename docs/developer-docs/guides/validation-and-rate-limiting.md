# Input validation and rate limiting

Veap provides lightweight, framework-agnostic primitives in `@veap/kernel/validation` to validate incoming payloads into standardized `Result<T>` responses and `@veap/rate-limit` to enforce request rate limits across Server Actions and API route handlers.

## Validating input (`@veap/kernel/validation`)

`validateInput(schema, input)` normalizes validation failures into `AppError.Validation` (`VALIDATION_ERROR`) wrapped inside a Veap `Result<T>`. It works with:

- Zod schemas (or any schema exposing `.safeParse(input)`),
- Standard Schema v1 libraries (such as Valibot or ArkType via `~standard`), and
- custom synchronous validator functions.

### Validating a Server Action with `FormData`

Use `formDataToObject()` to convert `FormData` into a plain object (preserving repeated keys as string arrays) before passing it to `validateInput()`:

```ts
// app/actions/contact.ts
"use server";

import { handleActionError, ok, type Result } from "@veap/kernel";
import { formDataToObject, validateInput } from "@veap/kernel/validation";
import { z } from "zod";

const ContactSchema = z.object({
  email: z.string().email(),
  message: z.string().min(10),
});

export async function submitContact(
  formData: FormData,
): Promise<Result<{ submitted: true }>> {
  try {
    const payload = formDataToObject(formData);
    const validated = await validateInput(ContactSchema, payload);

    if (!validated.success) {
      return validated;
    }

    await saveContactMessage(validated.data);
    return ok({ submitted: true });
  } catch (error) {
    return handleActionError(error, "Contact:Submit");
  }
}
```

### Custom validator functions

When you do not need a schema library, pass a validator function directly:

```ts
const result = await validateInput(
  (input) => {
    const data = input as { slug?: string };
    if (!data?.slug || data.slug.length < 3) {
      return {
        success: false,
        issues: [{ path: "slug", message: "Slug must be at least 3 characters." }],
      };
    }
    return { success: true, data: { slug: data.slug } };
  },
  body,
);
```

## Rate limiting requests (`@veap/rate-limit`)

`@veap/rate-limit` exports the `IRateLimiter` port (`RATE_LIMITER`), `RateLimitServiceProvider` (`.withRateLimit()`), `MemoryRateLimiter`, `DatabaseRateLimiter`, `RedisRateLimiter`, and the `assertRateLimit()` guard helper.

### Registering the rate limiter in your application

Mount `RateLimitServiceProvider` with `.withRateLimit()` in your `lib/veap.ts` composition root (or bind a custom adapter implementing `IRateLimiter` to `RATE_LIMITER`):

```ts
import { Application } from "@veap/kernel";
import "@veap/rate-limit";

export const app = Application.configure()
  .withRateLimit({ limit: 60, windowMs: 60_000 })
  .create();
```

### Protecting endpoints and Server Actions

Call `assertRateLimit(limiter, key, options?)` to consume a token for a caller key (such as an IP address or user ID). When the limit is exceeded, it throws `AppError.RateLimited` (`RATE_LIMITED`, HTTP `429`), which `handleActionError()` formats cleanly:

```ts
import { app, handleActionError, ok, type Result } from "@veap/kernel";
import { assertRateLimit, RATE_LIMITER } from "@veap/rate-limit";

export async function requestPasswordReset(
  email: string,
): Promise<Result<{ sent: true }>> {
  try {
    const limiter = await app(RATE_LIMITER);
    await assertRateLimit(limiter, `reset:${email.toLowerCase()}`, {
      limit: 5,
      windowMs: 15 * 60_000,
    });

    await sendResetEmail(email);
    return ok({ sent: true });
  } catch (error) {
    return handleActionError(error, "Auth:PasswordReset");
  }
}
```

<!-- prettier-ignore -->
> [!NOTE]
> `MemoryRateLimiter` stores counters in process memory. For multi-instance deployments, pass `{ database: true }` to `.withRateLimit()` (`DatabaseRateLimiter` reusing `@veap/database`), `{ redis: { client } }` (`RedisRateLimiter`), or bind a custom `IRateLimiter` to `RATE_LIMITER`.
