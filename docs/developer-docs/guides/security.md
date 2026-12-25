# Application security and HTTP hardening

Veap provides defense-in-depth security primitives across `@veap/kernel`, `@veap/auth`, `@veap/rate-limit`, and `@veap/storage` so production applications protect state-changing endpoints, user credentials, encrypted secrets, and uploaded files by default.

## Same-origin request verification (`verifySameOrigin`)

While Next.js Server Actions validate origin headers automatically, custom HTTP Route Handlers (`app/api/**/route.ts`) and Hono or Node.js endpoints must guard state-changing methods (`POST`, `PUT`, `PATCH`, `DELETE`) against Cross-Site Request Forgery (CSRF) when using cookie-based sessions.

`@veap/kernel/http` exports `verifySameOrigin(request)`, which checks the W3C Fetch Metadata `Sec-Fetch-Site` header (rejecting `"cross-site"` requests) and verifies that `Origin` matches `X-Forwarded-Host` or `Host`:

```ts
// app/api/account/email/route.ts
import { NextResponse } from "next/server";
import { AppError, httpStatusForErrorCode, verifySameOrigin } from "@veap/kernel";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    const err = AppError.Forbidden("Cross-origin state-changing request rejected.");
    return NextResponse.json(err.toJSON(), {
      status: httpStatusForErrorCode(err.code),
    });
  }

  // Process authenticated state change...
  return NextResponse.json({ updated: true });
}
```

## Encryption keys, sessions, and password hashing (`@veap/auth`)

`@veap/auth` enforces strict cryptographic boundaries between browser bundles and server runtimes:

- **AES-GCM secret encryption (`ENCRYPTION_KEY`)**: Sensitive database columns (such as TOTP two-factor secrets and OAuth tokens) are encrypted at rest with AES-GCM via `AesGcmSecretCipher`. Generate a strong 32-byte base64 key before deploying to production:
  ```bash
  openssl rand -base64 32
  ```
  Set the output as `ENCRYPTION_KEY` in your production secrets store. `@veap/auth` rejects missing or weak keys rather than falling back to hardcoded defaults.
- **Hashed session tokens & HTTP-only cookies**: Raw session tokens are transmitted exclusively in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies, while only the cryptographic hash of the token is persisted in the `sessions` table.
- **Password hashing & RBAC**: User passwords are hashed with `bcrypt`, and fine-grained permissions are enforced server-side through Role-Based Access Control (`checkSecurity`, roles, and permissions).
- **Client/server bundle isolation**: `@veap/auth/client` never imports Node cryptography or server session internals; automated architectural checks (`bun run check:arch`) verify that server secrets cannot leak into client bundles.

## Brute-force and abuse protection (`@veap/rate-limit`)

Protect authentication flows, password resets, OTP verification, and public mutation endpoints with `@veap/rate-limit`. In multi-instance deployments, share counters across replicas using your SQL database (`{ database: true }`) or Redis (`{ redis: { client } }`):

```ts
import { app, handleActionError, ok, type Result } from "@veap/kernel";
import { assertRateLimit, RATE_LIMITER } from "@veap/rate-limit";

export async function verifyOtpAction(
  userId: string,
  code: string,
): Promise<Result<{ verified: true }>> {
  try {
    const limiter = await app(RATE_LIMITER);
    await assertRateLimit(limiter, `otp:${userId}`, {
      limit: 5,
      windowMs: 10 * 60_000,
    });

    await verifyUserOtp(userId, code);
    return ok({ verified: true });
  } catch (error) {
    return handleActionError(error, "Auth:VerifyOtp");
  }
}
```

## Input validation (`@veap/kernel/validation`)

Never trust unvalidated `FormData` or JSON bodies. Pass every external input through `validateInput(schema, input)` (supporting Zod, Valibot, ArkType, and Standard Schema v1) so malformed payloads fail early with structured `VALIDATION_ERROR` responses before reaching your Active Record models.

## Safe file uploads (`@veap/storage`)

Both `LocalFileProvider` and `S3StorageProvider` in `@veap/storage` apply upload hardening out of the box:

- **Active-content & executable extension blocking**: Uploads with dangerous extensions (including `.html`, `.svg`, `.xml`, `.js`, `.mjs`, `.ts`, `.php`, `.sh`, and `.exe`) are rejected to prevent stored XSS and remote script execution on asset origins.
- **Randomized keys & path-traversal prevention**: User-supplied filenames are never trusted as raw filesystem paths; stored objects receive randomized UUID identifiers while original names are recorded strictly as metadata.

<!-- prettier-ignore -->
> [!IMPORTANT]
> Serve user-uploaded files from a dedicated object storage bucket or CDN domain (for example via `S3StorageProvider` with Cloudflare R2 or Amazon S3) rather than your primary application origin whenever untrusted users can upload public files.
