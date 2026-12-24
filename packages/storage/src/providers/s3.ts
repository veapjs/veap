import crypto from "node:crypto";
import path from "node:path";
import type { IStorageProvider, StorageResult } from "../types.js";

const DANGEROUS_EXTENSIONS = new Set([
  ".html",
  ".htm",
  ".xhtml",
  ".shtml",
  ".svg",
  ".xml",
  ".php",
  ".phtml",
  ".asp",
  ".aspx",
  ".jsp",
  ".cgi",
  ".pl",
  ".py",
  ".sh",
  ".bash",
  ".exe",
  ".dll",
  ".bat",
  ".cmd",
  ".ps1",
  ".vbs",
  ".js",
  ".mjs",
  ".cjs",
  ".jsx",
  ".ts",
  ".tsx",
  ".phar",
]);

export interface S3StorageConfig {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Optional custom S3-compatible endpoint (for example Cloudflare R2 or MinIO). */
  endpoint?: string;
  /** Optional public base URL for generated asset URLs. */
  publicUrl?: string;
  /** Optional key prefix (for example `"uploads"`). */
  prefix?: string;
  /** Custom fetch implementation (useful for testing). */
  fetchFn?: typeof fetch;
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function encodeObjectKey(key: string): string {
  return key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * S3-compatible {@link IStorageProvider} signed with AWS Signature Version 4.
 * Works with Amazon S3, Cloudflare R2, MinIO, and DigitalOcean Spaces with
 * zero external SDK dependencies.
 */
export class S3StorageProvider implements IStorageProvider {
  public id = "s3";
  public name = "S3 Compatible Storage";
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: S3StorageConfig) {
    this.fetchImpl = config.fetchFn ?? fetch;
  }

  private buildObjectKey(originalName: string): string {
    const ext = path.extname(originalName).toLowerCase();
    const unique = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const cleanPrefix = this.config.prefix?.replace(/^\/+|\/+$/g, "");
    return cleanPrefix ? `${cleanPrefix}/${unique}` : unique;
  }

  private getBaseUrl(): URL {
    if (this.config.endpoint) {
      const base = this.config.endpoint.replace(/\/+$/, "");
      return new URL(`${base}/${this.config.bucket}`);
    }
    return new URL(
      `https://${this.config.bucket}.s3.${this.config.region}.amazonaws.com`,
    );
  }

  private signRequest(
    method: "PUT" | "DELETE",
    url: URL,
    payloadHash: string,
    extraHeaders: Record<string, string> = {},
  ): Record<string, string> {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const host = url.host;

    const headers: Record<string, string> = {
      host,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      ...extraHeaders,
    };

    const sortedKeys = Object.keys(headers)
      .map((k) => k.toLowerCase())
      .sort();

    const canonicalHeaders = sortedKeys
      .map((k) => {
        const originalKey = Object.keys(headers).find(
          (ok) => ok.toLowerCase() === k,
        )!;
        return `${k}:${headers[originalKey]!.trim()}\n`;
      })
      .join("");

    const signedHeaders = sortedKeys.join(";");
    const canonicalRequest = [
      method,
      url.pathname,
      "",
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");

    const credentialScope = `${dateStamp}/${this.config.region}/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join("\n");

    const kDate = hmacSha256(`AWS4${this.config.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, this.config.region);
    const kService = hmacSha256(kRegion, "s3");
    const kSigning = hmacSha256(kService, "aws4_request");
    const signature = crypto
      .createHmac("sha256", kSigning)
      .update(stringToSign)
      .digest("hex");

    const authorization = `AWS4-HMAC-SHA256 Credential=${this.config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    return {
      ...headers,
      Authorization: authorization,
    };
  }

  public async upload(file: File): Promise<StorageResult> {
    const ext = path.extname(file.name).toLowerCase();
    if (DANGEROUS_EXTENSIONS.has(ext)) {
      return {
        error: `Security error: Uploading files with extension "${ext}" is not allowed.`,
      };
    }

    const key = this.buildObjectKey(file.name);
    const baseUrl = this.getBaseUrl();
    const targetUrl = new URL(
      `${baseUrl.toString().replace(/\/+$/, "")}/${encodeObjectKey(key)}`,
    );

    const buffer = Buffer.from(await file.arrayBuffer());
    const payloadHash = sha256Hex(buffer);
    const contentType = file.type || "application/octet-stream";

    const headers = this.signRequest("PUT", targetUrl, payloadHash, {
      "content-type": contentType,
    });

    const response = await this.fetchImpl(targetUrl.toString(), {
      method: "PUT",
      headers,
      body: buffer,
    });

    if (!response.ok) {
      return {
        error: `S3 upload failed with status ${response.status}`,
      };
    }

    const publicBase = this.config.publicUrl?.replace(/\/+$/, "");
    const url = publicBase
      ? `${publicBase}/${encodeObjectKey(key)}`
      : targetUrl.toString();

    return {
      name: file.name,
      url,
      type: contentType,
      size: file.size,
      service: this.id,
      serviceId: key,
    };
  }

  public async delete(serviceId: string): Promise<boolean> {
    const cleanKey = serviceId.replace(/^\/+/, "");
    const baseUrl = this.getBaseUrl();
    const targetUrl = new URL(
      `${baseUrl.toString().replace(/\/+$/, "")}/${encodeObjectKey(cleanKey)}`,
    );

    const payloadHash = sha256Hex("");
    const headers = this.signRequest("DELETE", targetUrl, payloadHash);

    const response = await this.fetchImpl(targetUrl.toString(), {
      method: "DELETE",
      headers,
    });

    return response.ok || response.status === 404;
  }
}
