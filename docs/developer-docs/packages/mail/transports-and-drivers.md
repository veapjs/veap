# Transports and custom drivers

`@veap/mail` selects its active mail driver (`IMailer`) based on environment variables and container bindings registered before `MailServiceProvider.boot()`.

## Built-in transports and environment variables

Configure email delivery through environment variables in your `.env` file:

| Variable | Description |
| :--- | :--- |
| `MAIL_TRANSPORT` | Transport mode: `"smtp"` (default when SMTP credentials are set), `"resend"`, `"console"`, or `"custom"`. |
| `RESEND_API_KEY` | Resend API key used by the built-in `ResendMailService` when `MAIL_TRANSPORT=resend`. |
| `MAIL_SERVICE` | Nodemailer well-known service name (for example `"gmail"`). |
| `MAIL_HOST` / `MAIL_PORT` | SMTP server hostname and port (defaults to `587`). |
| `MAIL_SECURE` / `MAIL_IGNORE_TLS` | Force direct TLS (`"true"` / `"false"`) or skip TLS certificate checks in local test servers. |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | SMTP authentication credentials. |
| `MAIL_FROM_ADDRESS` | Default sender `From` email address (required when `MAIL_TRANSPORT=resend`). |
| `MAIL_FROM_NAME` | Optional default sender display name (for example `"Acme"`). |

## Using the built-in Resend driver (`ResendMailService`)

`@veap/mail` ships a zero-dependency `ResendMailService` powered by native `fetch` against `https://api.resend.com/emails`. Enable it by setting three environment variables — no extra SDK installation or custom `ServiceProvider` is required:

```bash
MAIL_TRANSPORT=resend
RESEND_API_KEY=re_123456789
MAIL_FROM_ADDRESS=noreply@example.com
MAIL_FROM_NAME="Acme App"
```

You can also instantiate `ResendMailService` directly in tests or custom multi-mailer setups:

```ts
import { ResendMailService } from "@veap/mail";

const resend = new ResendMailService({
  getApiKey: () => process.env.RESEND_API_KEY,
  getFromAddress: () => "noreply@example.com",
  getFromName: () => "Acme App",
});
```

## Registering a custom mail driver (`CUSTOM_MAILER`)

To send transactional emails through another third-party HTTP provider (for example Postmark, SendGrid REST, or AWS SES), implement `IMailer`, bind it to the `CUSTOM_MAILER` token in your composition root, and set `MAIL_TRANSPORT=custom`:

```ts
import { ServiceProvider } from "@veap/kernel";
import { CUSTOM_MAILER, type IMailer, type MailMessage } from "@veap/mail";

export class PostmarkMailer implements IMailer {
  async sendMail(message: MailMessage): Promise<void> {
    // Dispatch message via Postmark HTTP API
  }
}

export class CustomMailProvider extends ServiceProvider {
  override register(): void {
    this.container.register({
      token: CUSTOM_MAILER,
      useClass: PostmarkMailer,
      singleton: true,
    });
  }
}
```
