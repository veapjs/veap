import { describe, expect, it } from "vitest";
import {
  type IRedisCacheClient,
  RedisCacheProvider,
} from "../src/cache/redis-cache.js";

function createMockRedis(): {
  store: Map<string, { value: string; ttl?: number }>;
  client: IRedisCacheClient;
} {
  const store = new Map<string, { value: string; ttl?: number }>();
  const client: IRedisCacheClient = {
    async get(key) {
      return store.get(key)?.value ?? null;
    },
    async set(key, value, mode, duration) {
      store.set(key, {
        value,
        ttl: mode === "EX" ? duration : undefined,
      });
      return "OK";
    },
    async del(...keys) {
      for (const k of keys) store.delete(k);
      return keys.length;
    },
    async keys(pattern) {
      const prefix = pattern.replace(/\*$/, "");
      return [...store.keys()].filter((k) => k.startsWith(prefix));
    },
  };
  return { store, client };
}

describe("RedisCacheProvider", () => {
  it("stores, serializes, and retrieves values with prefix and TTL", async () => {
    const { store, client } = createMockRedis();
    const cache = new RedisCacheProvider(client, { prefix: "app:" });

    await cache.set("user:1", { name: "Alice" }, 120);
    expect(store.get("app:user:1")?.ttl).toBe(120);

    const loaded = await cache.get<{ name: string }>("user:1");
    expect(loaded).toEqual({ name: "Alice" });
  });

  it("deletes individual keys and clears prefixed keys", async () => {
    const { store, client } = createMockRedis();
    await client.set("other:keep", "1");

    const cache = new RedisCacheProvider(client, { prefix: "app:" });
    await cache.set("a", 1);
    await cache.set("b", 2);

    await cache.delete("a");
    expect(await cache.get("a")).toBeNull();
    expect(await cache.get("b")).toBe(2);

    await cache.clear();
    expect(await cache.get("b")).toBeNull();
    expect(store.has("other:keep")).toBe(true);
  });
});
