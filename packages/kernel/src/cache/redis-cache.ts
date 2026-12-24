import type { ICacheProvider } from "./contracts.js";

/**
 * Minimal Redis-compatible client interface (compatible with `ioredis`,
 * `node-redis` wrappers, or Upstash clients).
 */
export interface IRedisCacheClient {
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    mode?: string,
    duration?: number,
  ): Promise<unknown>;
  del(...keys: string[]): Promise<unknown>;
  keys?(pattern: string): Promise<string[]>;
}

export interface RedisCacheOptions {
  /** Key prefix applied to all cache entries (default: `"veap:"`). */
  prefix?: string;
}

/**
 * Distributed {@link ICacheProvider} backed by a Redis-compatible client.
 */
export class RedisCacheProvider implements ICacheProvider {
  private readonly prefix: string;

  constructor(
    private readonly client: IRedisCacheClient,
    options: RedisCacheOptions = {},
  ) {
    this.prefix = options.prefix ?? "veap:";
  }

  private prefixKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  public async get<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(this.prefixKey(key));
    if (raw === null || raw === undefined) {
      return null;
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }

  public async set<T>(
    key: string,
    value: T,
    ttlSeconds?: number,
  ): Promise<void> {
    const serialized = JSON.stringify(value);
    const fullKey = this.prefixKey(key);
    if (ttlSeconds && ttlSeconds > 0) {
      await this.client.set(fullKey, serialized, "EX", Math.ceil(ttlSeconds));
    } else {
      await this.client.set(fullKey, serialized);
    }
  }

  public async delete(key: string): Promise<void> {
    await this.client.del(this.prefixKey(key));
  }

  public async clear(): Promise<void> {
    if (!this.client.keys) {
      return;
    }
    const matchingKeys = await this.client.keys(`${this.prefix}*`);
    if (matchingKeys.length > 0) {
      await this.client.del(...matchingKeys);
    }
  }
}
