import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { COOKIE_STORE, container, REQUEST_CONTEXT } from "@veap/kernel";
import { NextTransportServiceProvider } from "@veap/kernel/next";
import { register } from "../instrumentation";
import { app, initializeSystem } from "../lib/veap";

describe("01-basic Veap integration", () => {
  const originalRuntime = process.env.NEXT_RUNTIME;

  afterEach(() => {
    process.env.NEXT_RUNTIME = originalRuntime;
  });

  it("configures the application with NextTransportServiceProvider", () => {
    assert.ok(app.providers().includes(NextTransportServiceProvider));
  });

  it("skips instrumentation registration on edge runtime", async () => {
    process.env.NEXT_RUNTIME = "edge";
    await register();
    assert.equal(container.has(COOKIE_STORE), false);
    assert.equal(container.has(REQUEST_CONTEXT), false);
  });

  it("bootstraps kernel and Next.js transport ports via nodejs instrumentation", async () => {
    process.env.NEXT_RUNTIME = "nodejs";
    await register();

    assert.equal(container.has(COOKIE_STORE), true);
    assert.equal(container.has(REQUEST_CONTEXT), true);
  });

  it("handles concurrent initializeSystem() calls idempotently", async () => {
    await Promise.all([initializeSystem(), initializeSystem()]);

    assert.equal(container.has(COOKIE_STORE), true);
    assert.equal(container.has(REQUEST_CONTEXT), true);
  });
});
