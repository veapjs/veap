# Uploading files and cloud storage drivers

Use `StorageService` to validate, store, and delete uploaded files across local disk (`LocalFileProvider`), S3-compatible object storage (`S3StorageProvider`), or custom cloud storage adapters.

## Uploading and deleting files in Server Actions

Resolve `StorageService` from the container inside a Next.js Server Action or Route Handler:

```ts
"use server";

import { AppError, app, handleActionError, ok } from "@veap/kernel";
import { StorageService } from "@veap/storage";
import { initializeSystem } from "@/lib/veap";

export async function uploadDocumentAction(formData: FormData) {
  try {
    await initializeSystem();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw AppError.BadRequest("Attach a valid file.");
    }

    const storage = await app(StorageService);
    const result = await storage.upload(file);

    if ("error" in result) {
      throw AppError.Validation(result.error);
    }

    return ok({
      url: result.url,
      serviceId: result.serviceId,
      size: result.size,
    });
  } catch (error) {
    return handleActionError(error, "uploadDocumentAction");
  }
}
```

## Using the built-in S3-compatible driver (`S3StorageProvider`)

`@veap/storage` ships a built-in `S3StorageProvider` (`id: "s3"`) that signs `PUT` and `DELETE` requests with AWS Signature Version 4 using Node's native `crypto` and `fetch` — with zero external AWS SDK dependencies. It works with Amazon S3, Cloudflare R2, Tigris, MinIO, and DigitalOcean Spaces, and blocks executable or active-content extensions (such as `.svg`, `.html`, `.js`, and `.php`) automatically.

Register `S3StorageProvider` on `StorageService` during `boot()` and optionally set it as the default provider:

```ts
import { ServiceProvider } from "@veap/kernel";
import { S3StorageProvider, StorageService } from "@veap/storage";

export class CloudStorageServiceProvider extends ServiceProvider {
  override register(): void {}

  override async boot(): Promise<void> {
    const storage = await this.container.resolve(StorageService);

    const s3 = new S3StorageProvider({
      bucket: process.env.S3_BUCKET!,
      region: process.env.S3_REGION ?? "auto",
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      // Optional for Cloudflare R2, Tigris, or MinIO:
      endpoint: process.env.S3_ENDPOINT,
      // Optional CDN base URL for returned asset links:
      publicUrl: process.env.S3_PUBLIC_URL,
      prefix: "uploads",
    });

    storage.registerProvider(s3);
    storage.setDefaultProvider(s3.id);
  }
}
```

## Authoring a custom `IStorageProvider`

To integrate another storage backend (such as Supabase Storage or Azure Blob Storage), implement `IStorageProvider` returning `StorageResult` and register it with `StorageService`:

```ts
import { ServiceProvider } from "@veap/kernel";
import {
  type IStorageProvider,
  StorageService,
  type StorageResult,
} from "@veap/storage";

export class CustomCdnStorageProvider implements IStorageProvider {
  readonly id = "cdn";
  readonly name = "Custom CDN Storage";

  async upload(file: File): Promise<StorageResult> {
    const key = `${Date.now()}-${file.name}`;
    return {
      name: file.name,
      url: `https://cdn.example.com/${key}`,
      type: file.type || "application/octet-stream",
      size: file.size,
      service: this.id,
      serviceId: key,
    };
  }

  async delete(_serviceId: string): Promise<boolean> {
    return true;
  }
}

export class CustomStorageServiceProvider extends ServiceProvider {
  override register(): void {}

  override async boot(): Promise<void> {
    const storage = await this.container.resolve(StorageService);
    storage.registerProvider(new CustomCdnStorageProvider());
  }
}
```
