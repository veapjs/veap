import { AppError, Application } from "@veap/kernel";
import { describe, expect, it } from "vitest";
import {
  assertRateLimit,
  type IRateLimiter,
  type IRedisRateLimitClient,
  MemoryRateLimiter,
  RATE_LIMITER,
  RedisRateLimiter,
} from "../src/index.js";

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

describe("MemoryRateLimiter and assertRateLimit", () => {
  it("allows requests within limit and throws AppError.RateLimited when exceeded", async () => {
    const limiter = new MemoryRateLimiter({ limit: 2, windowMs: 10_000 });

    const r1 = await assertRateLimit(limiter, "ip:1.2.3.4");
    expect(r1.remaining).toBe(1);

    const r2 = await assertRateLimit(limiter, "ip:1.2.3.4");
    expect(r2.remaining).toBe(0);

    const err = await assertRateLimit(limiter, "ip:1.2.3.4").catch((e) => e);
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).code).toBe("RATE_LIMITED");

    await limiter.reset("ip:1.2.3.4");
    const r3 = await assertRateLimit(limiter, "ip:1.2.3.4");
    expect(r3.allowed).toBe(true);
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

describe("RateLimitServiceProvider and ApplicationBuilder.withRateLimit()", () => {
  it("registers MemoryRateLimiter by default with custom options", async () => {
    const app = Application.configure()
      .isolated()
      .withRateLimit({ limit: 3, windowMs: 5_000 })
      .create();
    await app.bootstrap();

    const limiter = await app.container.resolve<IRateLimiter>(RATE_LIMITER);
    expect(limiter).toBeInstanceOf(MemoryRateLimiter);

    const res = await limiter.consume("ip:127.0.0.1");
    expect(res.limit).toBe(3);
    expect(res.remaining).toBe(2);
    await app.shutdown();
  });

  it("registers RedisRateLimiter when redis options are provided", async () => {
    const client = createMockRedisRateLimitClient();
    const app = Application.configure()
      .isolated()
      .withRateLimit({
        limit: 5,
        windowMs: 10_000,
        redis: { client, prefix: "custom:rl:" },
      })
      .create();
    await app.bootstrap();

    const limiter = await app.container.resolve<IRateLimiter>(RATE_LIMITER);
    expect(limiter).toBeInstanceOf(RedisRateLimiter);
    await app.shutdown();
  });
});
