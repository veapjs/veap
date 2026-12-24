import { ConfigService, Container } from "@veap/kernel";
import { describe, expect, it, vi } from "vitest";
import { MAILER } from "../src/mailer.js";
import { MailServiceProvider } from "../src/provider.js";
import { ResendMailService } from "../src/providers/resend.provider.js";

describe("ResendMailService", () => {
  it("sends email payload to Resend REST API with authorization and attachments", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: any) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ id: "email_123" }), { status: 200 });
    }) as unknown as typeof fetch;

    const service = new ResendMailService({
      getApiKey: () => "re_test_key",
      getFromAddress: () => "noreply@veap.pl",
      getFromName: () => "Veap",
      fetchFn: mockFetch,
    });

    await service.sendMail({
      to: [{ name: "Alice", address: "alice@example.com" }],
      cc: "cc@example.com",
      bcc: "bcc@example.com",
      replyTo: "support@veap.pl",
      subject: "Welcome",
      html: "<p>Hello</p>",
      text: "Hello",
      attachments: [
        {
          filename: "hello.txt",
          content: Buffer.from("hi"),
          contentType: "text/plain",
        },
      ],
    });

    expect(calls.length).toBe(1);
    expect(calls[0]?.url).toBe("https://api.resend.com/emails");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(calls[0]?.init?.headers).toEqual({
      Authorization: "Bearer re_test_key",
      "Content-Type": "application/json",
    });

    const body = JSON.parse(String(calls[0]?.init?.body));
    expect(body).toEqual({
      from: "Veap <noreply@veap.pl>",
      to: ["Alice <alice@example.com>"],
      cc: ["cc@example.com"],
      bcc: ["bcc@example.com"],
      reply_to: "support@veap.pl",
      subject: "Welcome",
      html: "<p>Hello</p>",
      text: "Hello",
      attachments: [
        {
          filename: "hello.txt",
          content: Buffer.from("hi").toString("base64"),
          content_type: "text/plain",
        },
      ],
    });
  });

  it("throws when RESEND_API_KEY is missing or API returns an error", async () => {
    const missingKey = new ResendMailService({
      getApiKey: () => undefined,
      getFromAddress: () => "noreply@veap.pl",
    });
    await expect(
      missingKey.sendMail({ to: "a@b.com", subject: "Hi", text: "Hi" }),
    ).rejects.toThrow("RESEND_API_KEY");

    const failingFetch = vi.fn(
      async () => new Response("Invalid API key", { status: 401 }),
    ) as unknown as typeof fetch;

    const failingService = new ResendMailService({
      getApiKey: () => "bad_key",
      getFromAddress: () => "noreply@veap.pl",
      fetchFn: failingFetch,
    });
    await expect(
      failingService.sendMail({ to: "a@b.com", subject: "Hi", text: "Hi" }),
    ).rejects.toThrow("401");
  });

  it("is selected by MailServiceProvider when MAIL_TRANSPORT=resend", async () => {
    const prevTransport = process.env.MAIL_TRANSPORT;
    const prevKey = process.env.RESEND_API_KEY;
    const prevFrom = process.env.MAIL_FROM_ADDRESS;

    process.env.MAIL_TRANSPORT = "resend";
    process.env.RESEND_API_KEY = "re_test";
    process.env.MAIL_FROM_ADDRESS = "noreply@veap.pl";

    try {
      const container = new Container();
      const config = new ConfigService();
      container.register({ token: ConfigService, useValue: config });

      const provider = new MailServiceProvider(container);
      provider.register();
      await provider.boot();

      const mailer = await container.resolve(MAILER);
      expect(mailer).toBeInstanceOf(ResendMailService);
    } finally {
      if (prevTransport === undefined) delete process.env.MAIL_TRANSPORT;
      else process.env.MAIL_TRANSPORT = prevTransport;
      if (prevKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = prevKey;
      if (prevFrom === undefined) delete process.env.MAIL_FROM_ADDRESS;
      else process.env.MAIL_FROM_ADDRESS = prevFrom;
    }
  });
});
