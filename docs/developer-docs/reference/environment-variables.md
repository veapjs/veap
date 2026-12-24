# Environment variables reference

Veap packages read runtime configuration from standard environment variables via `ConfigService` and package-specific adapters.

## Core and runtime lifecycle

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | No | `"development"` | Controls production optimizations, config caching, and cookie `secure` flags. |
| `NEXT_PHASE` | No | — | Set automatically by Next.js; when `"phase-production-build"`, `Application.bootstrap()` skips database and socket initialization. |
| `SKIP_VEAP_INIT` | No | — | When `"true"`, skips `Application.bootstrap()` initialization (useful in build scripts or static analysis). |
| `VEAP_CLI` | No | — | Set to `"1"` by the `veap` CLI runner so `MigrationServiceProvider` skips automatic boot-time migrations. |

## Database (`@veap/database`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | No | SQLite file | Connection string for PostgreSQL (`postgres://...` or `postgresql://...`), MySQL, or SQLite. |
| `DATABASE_FILE` | No | `./storage/veap.sqlite` | File path used when running SQLite without `DATABASE_URL` (redirected to `/tmp/veap.sqlite` on read-only serverless environments). |

## Authentication and security (`@veap/auth`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `ENCRYPTION_KEY` | Yes (in production) | — | Base64-encoded 32-byte key used by `AesGcmSecretCipher` for encrypting TOTP secrets and sensitive tokens. |

## Mail delivery (`@veap/mail`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `MAIL_DRIVER` | No | `"console"` | Mail transport driver (`"console"` logs messages to stdout; `"smtp"` uses Nodemailer). |
| `SMTP_HOST` | When `MAIL_DRIVER=smtp` | — | SMTP server hostname. |
| `SMTP_PORT` | No | `587` | SMTP server port. |
| `SMTP_USER` | When `MAIL_DRIVER=smtp` | — | SMTP authentication username. |
| `SMTP_PASS` | When `MAIL_DRIVER=smtp` | — | SMTP authentication password. |
| `MAIL_FROM` | No | — | Default sender address for outgoing messages. |

<!-- prettier-ignore -->
> [!NOTE]
> Never commit `.env` files containing `ENCRYPTION_KEY`, database credentials, or SMTP passwords to version control. Use `.env.example` with placeholder values for team onboarding.
