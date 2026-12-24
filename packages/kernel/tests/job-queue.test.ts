import { describe, expect, it } from "vitest";
import { MemoryJobQueue } from "../src/queue/memory-queue.js";

describe("MemoryJobQueue", () => {
  it("enqueues and drains jobs in order", async () => {
    const queue = new MemoryJobQueue();
    const processed: string[] = [];

    queue.registerHandler<{ id: string }>("send-email", async (payload) => {
      processed.push(payload.id);
    });

    await queue.enqueue("send-email", { id: "1" });
    await queue.enqueue("send-email", { id: "2" });

    const count = await queue.drain();
    expect(count).toBe(2);
    expect(processed).toEqual(["1", "2"]);
  });

  it("retries failed jobs up to maxRetries and moves exhausted jobs to dead letters", async () => {
    const queue = new MemoryJobQueue();
    let attempts = 0;

    queue.registerHandler("flaky", async () => {
      attempts += 1;
      throw new Error("temporary failure");
    });

    await queue.enqueue("flaky", { n: 1 }, { maxRetries: 2, backoffMs: 0 });
    const count = await queue.drain();

    expect(count).toBe(3);
    expect(attempts).toBe(3);
    const dead = queue.getDeadLetters();
    expect(dead.length).toBe(1);
    expect(dead[0]?.error).toBe("temporary failure");
  });

  it("respects delayMs before making a job eligible", async () => {
    const queue = new MemoryJobQueue();
    queue.registerHandler("delayed", () => {});

    await queue.enqueue("delayed", {}, { delayMs: 50 });
    expect(await queue.processNext()).toBe(false);
    expect(queue.pendingCount()).toBe(1);
  });
});
