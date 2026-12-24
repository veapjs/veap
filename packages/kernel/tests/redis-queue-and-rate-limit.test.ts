import { describe, expect, it } from "vitest";
import {
  type IRedisQueueClient,
  RedisJobQueue,
} from "../src/queue/redis-queue.js";
import { assertRateLimit } from "../src/rate-limit/memory-rate-limiter.js";
import {
  type IRedisRateLimitClient,
  RedisRateLimiter,
} from "../src/rate-limit/redis-rate-limiter.js";

function createMockRedisQueueClient(): IRedisQueueClient {
  const lists = new Map<string, string[]>();
  const zsets = new Map<string, Array<{ score: number; member: string }>>();

  return {
    async lpush(key, ...values) {
      const list = lists.get(key) ?? [];
      list.unshift(...values);
      lists.set(key, list);
      return list.length;
    },
    async rpush(key, ...values) {
      const list = lists.get(key) ?? [];
      list.push(...values);
      lists.set(key, list);
      return list.length;
    },
    async rpop(key) {
      const list = lists.get(key) ?? [];
      const item = list.pop() ?? null;
      lists.set(key, list);
      return item;
    },
    async lrange(key, start, stop) {
      const list = lists.get(key) ?? [];
      const end = stop === -1 ? list.length : stop + 1;
      return list.slice(start, end);
    },
    async zadd(key, score, member) {
      const set = zsets.get(key) ?? [];
      const filtered = set.filter((entry) => entry.member !== member);
      filtered.push({ score, member });
      zsets.set(key, filtered);
      return 1;
    },
    async zrangebyscore(key, min, max) {
      const set = zsets.get(key) ?? [];
      const minNum = Number(min);
      const maxNum = Number(max);
      return set
        .filter((e) => e.score >= minNum && e.score <= maxNum)
        .sort((a, b) => a.score - b.score)
        .map((e) => e.member);
    },
    async zrem(key, ...members) {
      const set = zsets.get(key) ?? [];
      const before = set.length;
      const next = set.filter((e) => !members.includes(e.member));
      zsets.set(key, next);
      return before - next.length;
    },
    async del(...keys) {
      let deleted = 0;
      for (const k of keys) {
        if (lists.delete(k)) deleted += 1;
        if (zsets.delete(k)) deleted += 1;
      }
      return deleted;
    },
  };
}

function createMockRedisRateLimitClient(): IRedisRateLimitClient {
  const counts = new Map<string, { value: number; expiresAt: number }>();

  return {
    async incr(key) {
      const now = Date.now();
      const current = counts.get(key);
      if (!current || current.expiresAt <= now) {
        counts.set(key, { value: 1, expiresAt: now + 60_000 });
        return 1;
      }
      current.value += 1;
      return current.value;
    },
    async pexpire(key, ms) {
      const entry = counts.get(key);
      if (!entry) return 0;
      entry.expiresAt = Date.now() + ms;
      return 1;
    },
    async pttl(key) {
      const entry = counts.get(key);
      if (!entry) return -2;
      return Math.max(0, entry.expiresAt - Date.now());
    },
    async del(...keys) {
      let deleted = 0;
      for (const k of keys) {
        if (counts.delete(k)) deleted += 1;
      }
      return deleted;
    },
  };
}

describe("RedisJobQueue", () => {
  it("enqueues, retries, and records dead letters in Redis", async () => {
    const client = createMockRedisQueueClient();
    const queue = new RedisJobQueue(client, { prefix: "test:q:" });

    const okJobs: string[] = [];
    queue.registerHandler<{ id: string }>("ok", async ({ id }) => {
      okJobs.push(id);
    });

    let failAttempts = 0;
    queue.registerHandler("always-fail", async () => {
      failAttempts += 1;
      throw new Error("boom");
    });

    await queue.enqueue("ok", { id: "a" });
    await queue.enqueue("always-fail", {}, { maxRetries: 1, backoffMs: 0 });

    const processed = await queue.drain();
    expect(processed).toBe(3);
    expect(okJobs).toEqual(["a"]);
    expect(failAttempts).toBe(2);

    const dead = await queue.getDeadLettersAsync();
    expect(dead.length).toBe(1);
    expect(dead[0]?.error).toBe("boom");

    await queue.clearAsync();
    expect(await queue.getDeadLettersAsync()).toEqual([]);
  });

  it("defers delayed jobs until their scheduled timestamp", async () => {
    const client = createMockRedisQueueClient();
    const queue = new RedisJobQueue(client);
    queue.registerHandler("later", () => {});

    await queue.enqueue("later", {}, { delayMs: 500 });
    expect(await queue.processNext()).toBe(false);
  });
});

describe("RedisRateLimiter", () => {
  it("tracks fixed-window limits in Redis and resets cleanly", async () => {
    const client = createMockRedisRateLimitClient();
    const limiter = new RedisRateLimiter(client, {
      prefix: "test:rl:",
      defaultOptions: { limit: 2, windowMs: 10_000 },
    });

    const first = await assertRateLimit(limiter, "user:1");
    expect(first.remaining).toBe(1);

    const second = await assertRateLimit(limiter, "user:1");
    expect(second.remaining).toBe(0);

    await expect(assertRateLimit(limiter, "user:1")).rejects.toThrow(
      "Too many requests",
    );

    await limiter.reset("user:1");
    const afterReset = await assertRateLimit(limiter, "user:1");
    expect(afterReset.allowed).toBe(true);
  });
});
