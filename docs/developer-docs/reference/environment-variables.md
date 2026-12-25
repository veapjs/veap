# Environment variables reference

Veap packages read runtime configuration from standard environment variables via `ConfigService` and package-specific adapters.

## Core and runtime lifecycle (`@veap/kernel`)

| Variable         | Required | Default         | Description                                                                                                                        |
| :--------------- | :------- | :-------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`       | No       | `"development"` | Controls production optimizations, config caching, debug log suppression, and cookie `secure` flags.                               |
| `DEBUG`          | No       | -               | When `"1"` or `"true"`, enables `logger.debug()` output in production and CLI runs.                                                |
| `NEXT_PHASE`     | No       | -               | Set automatically by Next.js; when `"phase-production-build"`, `Application.bootstrap()` skips database and socket initialization. |
| `SKIP_VEAP_INIT` | No       | -               | When `"true"`, skips `Application.bootstrap()` initialization (useful in build scripts or static analysis).                        |
| `VEAP_CLI`       | No       | -               | Set to `"1"` by the `veap` CLI runner so providers skip automatic boot-time migrations and quiet info logs.                        |

## Database (`@veap/database`)

| Variable                           | Required | Default                 | Description                                                                                                                        |
| :--------------------------------- | :------- | :---------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                     | No       | SQLite file             | Connection string for PostgreSQL (`postgres://...` or `postgresql://...`), MySQL, or SQLite (`sqlite:./dev.sqlite`).               |
| `DATABASE_FILE`                    | No       | `./storage/veap.sqlite` | File path used when running SQLite without `DATABASE_URL` (redirected to `/tmp/veap.sqlite` on read-only serverless environments). |
| `DATABASE_SSL_REJECT_UNAUTHORIZED` | No       | `"true"` (in prod)      | Controls TLS certificate verification (`"true"` or `"false"`) for PostgreSQL SSL connections.                                      |
| `DATABASE_SSL_CA`                  | No       | -                       | Custom PEM Certificate Authority bundle for PostgreSQL SSL verification.                                                           |

## Authentication and security (`@veap/auth`)

| Variable         | Required            | Default | Description                                                                                                                      |
| :--------------- | :------------------ | :------ | :------------------------------------------------------------------------------------------------------------------------------- |
| `ENCRYPTION_KEY` | Yes (in production) | -       | Base64-encoded 16-, 24-, or 32-byte key (32-byte AES-256 recommended) used by `AesGcmSecretCipher` for encrypting stored secrets. |

## Mail delivery (`@veap/mail`)

| Variable            | Required                     | Default                                                  | Description                                                                      |
| :------------------ | :--------------------------- | :------------------------------------------------------- | :------------------------------------------------------------------------------- |
| `MAIL_TRANSPORT`    | No                           | `"smtp"` (falls back to `"console"` without SMTP config) | Mail transport driver (`"smtp"`, `"resend"`, `"console"`, or `"custom"`).        |
| `RESEND_API_KEY`    | When `MAIL_TRANSPORT=resend` | -                                                        | Resend API key used by `ResendMailService`.                                      |
| `MAIL_SERVICE`      | No                           | -                                                        | Well-known Nodemailer service identifier (for example `"gmail"`).                |
| `MAIL_HOST`         | When `MAIL_TRANSPORT=smtp`   | `"localhost"`                                            | SMTP server hostname.                                                            |
| `MAIL_PORT`         | No                           | `587`                                                    | SMTP server port (`465` enables implicit TLS unless overridden by `MAIL_SECURE`). |
| `MAIL_SECURE`       | No                           | `true` on port `465`                                     | Enables implicit TLS (`"true"` or `"1"`).                                        |
| `MAIL_IGNORE_TLS`   | No                           | `"false"`                                                | Skips STARTTLS upgrade when `"true"` (useful for local SMTP test servers).       |
| `MAIL_USERNAME`     | When `MAIL_TRANSPORT=smtp`   | -                                                        | SMTP authentication username (fallback: `GOOGLE_SMTP_APP_USERNAME`).             |
| `MAIL_PASSWORD`     | When `MAIL_TRANSPORT=smtp`   | -                                                        | SMTP authentication password (fallback: `GOOGLE_SMTP_APP_PASSWORD`).             |
| `MAIL_FROM_ADDRESS` | Required for `"resend"`      | -                                                        | Default sender email address for outgoing messages.                              |
| `MAIL_FROM_NAME`    | No                           | `"Veap"`                                                 | Default sender display name for outgoing messages.                               |

## Settings and file storage (`@veap/settings`, `@veap/storage`)

| Variable                | Required | Default            | Description                                                                                                 |
| :---------------------- | :------- | :----------------- | :---------------------------------------------------------------------------------------------------------- |
| `SETTINGS_AUTO_MIGRATE` | No       | `"true"`           | Automatically runs `@veap/settings` table migrations during `SettingsServiceProvider.boot()` when `"true"`. |
| `FILE_STORAGE_FOLDER`   | No       | `"public/uploads"` | Local filesystem directory used by `LocalFileProvider` in `@veap/storage` for uploaded files.               |

<!-- prettier-ignore -->
> [!NOTE]
> Never commit `.env` files containing `ENCRYPTION_KEY`, `RESEND_API_KEY`, database credentials, or SMTP passwords to version control. Use `.env.example` with placeholder values for team onboarding.
