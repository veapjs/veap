import { describe, expect, it } from "vitest";
import { AppError } from "../src/errors/app-error.js";
import {
  assertRateLimit,
  MemoryRateLimiter,
} from "../src/rate-limit/memory-rate-limiter.js";
import { formDataToObject, validateInput } from "../src/validation/index.js";

describe("validateInput and formDataToObject", () => {
  it("validates with Zod-like safeParse schemas", async () => {
    const schema = {
      safeParse(input: unknown) {
        const obj = input as { email?: string };
        if (obj?.email?.includes("@")) {
          return { success: true as const, data: { email: obj.email } };
        }
        return {
          success: false as const,
          error: {
            issues: [{ path: ["email"], message: "Invalid email" }],
          },
        };
      },
    };

    const okRes = await validateInput(schema, { email: "a@b.pl" });
    expect(okRes).toEqual({ success: true, data: { email: "a@b.pl" } });

    const errRes = await validateInput(schema, { email: "bad" });
    expect(errRes.success).toBe(false);
    if (!errRes.success) {
      expect(errRes.error.code).toBe("VALIDATION_ERROR");
      expect(errRes.error.details).toEqual([
        { path: "email", message: "Invalid email" },
      ]);
    }
  });

  it("validates Standard Schema v1 validators and FormData objects", async () => {
    const standardSchema = {
      "~standard": {
        validate(val: unknown) {
          const obj = val as { tag?: string | string[] };
          if (!obj?.tag) {
            return { issues: [{ path: ["tag"], message: "Required" }] };
          }
          return { value: { tag: obj.tag } };
        },
      },
    };

    const fd = new FormData();
    fd.append("tag", "ts");
    fd.append("tag", "veap");
    const parsed = formDataToObject(fd);
    expect(parsed).toEqual({ tag: ["ts", "veap"] });

    const res = await validateInput(standardSchema, parsed);
    expect(res).toEqual({ success: true, data: { tag: ["ts", "veap"] } });
  });
});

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
