import { describe, expect, it, vi } from "vitest";
import { S3StorageProvider } from "../src/providers/s3.js";

describe("S3StorageProvider", () => {
  it("signs and uploads files via S3-compatible endpoint and returns publicUrl", async () => {
    const calls: Array<{ url: string; method?: string; headers?: any }> = [];
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: any) => {
      calls.push({
        url: String(url),
        method: init?.method,
        headers: init?.headers,
      });
      return new Response(null, { status: 200 });
    }) as unknown as typeof fetch;

    const provider = new S3StorageProvider({
      bucket: "media",
      region: "auto",
      accessKeyId: "AKIA_TEST",
      secretAccessKey: "SECRET_TEST",
      endpoint: "https://r2.example.com",
      publicUrl: "https://cdn.example.com",
      prefix: "avatars",
      fetchFn: mockFetch,
    });

    const file = new File(["hello"], "avatar.png", { type: "image/png" });
    const result = await provider.upload(file);

    expect("url" in result).toBe(true);
    if ("url" in result) {
      expect(result.service).toBe("s3");
      expect(result.url).toMatch(
        /^https:\/\/cdn\.example\.com\/avatars\/.*\.png$/,
      );
      expect(result.serviceId).toMatch(/^avatars\/.*\.png$/);
    }

    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers?.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIA_TEST\//,
    );

    const deleted = await provider.delete("avatars/test.png");
    expect(deleted).toBe(true);
    expect(calls[1]?.method).toBe("DELETE");
  });

  it("blocks dangerous file extensions", async () => {
    const provider = new S3StorageProvider({
      bucket: "media",
      region: "us-east-1",
      accessKeyId: "AKIA_TEST",
      secretAccessKey: "SECRET_TEST",
    });

    const file = new File(["<script>alert(1)</script>"], "evil.html", {
      type: "text/html",
    });
    const result = await provider.upload(file);
    expect("error" in result).toBe(true);
  });
});
