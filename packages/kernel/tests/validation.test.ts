import { describe, expect, it } from "vitest";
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
