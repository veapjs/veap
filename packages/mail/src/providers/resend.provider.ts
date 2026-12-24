import type {
  MailAttachment,
  MailMessage,
  MailRecipient,
} from "../mail-message.js";
import type { IMailer } from "../mailer.js";

export interface ResendMailConfig {
  getApiKey: () => string | undefined;
  getFromAddress?: () => string | undefined;
  getFromName?: () => string | undefined;
  apiUrl?: string;
  fetchFn?: typeof fetch;
}

function formatRecipient(recipient: MailRecipient): string {
  if (typeof recipient === "string") {
    return recipient;
  }
  return recipient.name
    ? `${recipient.name} <${recipient.address}>`
    : recipient.address;
}

function formatRecipients(
  recipients: MailRecipient | MailRecipient[],
): string[] {
  return Array.isArray(recipients)
    ? recipients.map(formatRecipient)
    : [formatRecipient(recipients)];
}

function formatAttachment(attachment: MailAttachment): {
  filename: string;
  content: string;
  content_type?: string;
} {
  let content = "";
  if (typeof attachment.content === "string") {
    content = Buffer.from(attachment.content).toString("base64");
  } else if (Buffer.isBuffer(attachment.content)) {
    content = attachment.content.toString("base64");
  }

  return {
    filename: attachment.filename || "attachment",
    content,
    ...(attachment.contentType ? { content_type: attachment.contentType } : {}),
  };
}

/**
 * Resend REST API transport implementing the {@link IMailer} port.
 * Uses native `fetch` against `POST https://api.resend.com/emails` with zero
 * external SDK dependencies.
 */
export class ResendMailService implements IMailer {
  private readonly apiUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: ResendMailConfig) {
    this.apiUrl = config.apiUrl ?? "https://api.resend.com/emails";
    this.fetchImpl = config.fetchFn ?? fetch;
  }

  private resolveDefaultFrom(): string {
    const fromAddress = this.config.getFromAddress?.();
    const fromName = this.config.getFromName?.();
    if (!fromAddress) {
      throw new Error(
        "[Mail] ResendMailService requires a `from` address on the message or `MAIL_FROM_ADDRESS`.",
      );
    }
    return fromName && !fromAddress.includes("<")
      ? `${fromName} <${fromAddress}>`
      : fromAddress;
  }

  public async sendMail(message: MailMessage): Promise<void> {
    const apiKey = this.config.getApiKey();
    if (!apiKey) {
      throw new Error(
        "[Mail] MAIL_TRANSPORT=resend requires `RESEND_API_KEY` to be configured.",
      );
    }

    const from = message.from
      ? formatRecipient(message.from)
      : this.resolveDefaultFrom();

    const payload: Record<string, unknown> = {
      from,
      to: formatRecipients(message.to),
      subject: message.subject,
    };

    if (message.html !== undefined) payload.html = message.html;
    if (message.text !== undefined) payload.text = message.text;
    if (message.cc !== undefined) payload.cc = formatRecipients(message.cc);
    if (message.bcc !== undefined) payload.bcc = formatRecipients(message.bcc);
    if (message.replyTo !== undefined) {
      payload.reply_to = formatRecipient(message.replyTo);
    }
    if (message.headers !== undefined) payload.headers = message.headers;
    if (message.attachments && message.attachments.length > 0) {
      payload.attachments = message.attachments.map(formatAttachment);
    }

    const response = await this.fetchImpl(this.apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(
        `[Mail] Resend API error (${response.status}): ${errorText || response.statusText}`,
      );
    }
  }
}
