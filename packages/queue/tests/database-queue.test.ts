import { DatabaseServiceProvider } from "@veap/database";
import { AppError, Application } from "@veap/kernel";
import knex, { type Knex } from "knex";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DatabaseJobQueue, type IJobQueue, JOB_QUEUE } from "../src/index.js";

describe("DatabaseJobQueue (SQLite / Knex)", () => {
  let db: Knex;

  beforeEach(() => {
    db = knex({
      client: "better-sqlite3",
      connection: { filename: ":memory:" },
      useNullAsDefault: true,
    });
  });

  afterEach(async () => {
    await db.destroy();
  });

  it("auto-creates schema, enqueues, and drains jobs in order", async () => {
    const queue = new DatabaseJobQueue(db);
    const processed: string[] = [];

    queue.registerHandler<{ id: string }>("send-email", async (payload) => {
      processed.push(payload.id);
    });

    await queue.enqueue("send-email", { id: "first" });
    await queue.enqueue("send-email", { id: "second" });

    expect(await queue.pendingCountAsync()).toBe(2);

    const count = await queue.drain();
    expect(count).toBe(2);
    expect(processed).toEqual(["first", "second"]);
    expect(await queue.pendingCountAsync()).toBe(0);
  });

  it("retries failed jobs up to maxRetries and persists exhausted jobs to dead letters", async () => {
    const queue = new DatabaseJobQueue(db);
    let attempts = 0;

    queue.registerHandler("flaky-task", async () => {
      attempts += 1;
      throw new Error("database timeout");
    });

    await queue.enqueue(
      "flaky-task",
      { item: 42 },
      { maxRetries: 2, backoffMs: 0 },
    );
    const count = await queue.drain();

    expect(count).toBe(3);
    expect(attempts).toBe(3);
    expect(await queue.pendingCountAsync()).toBe(0);

    const dead = await queue.getDeadLettersAsync();
    expect(dead).toHaveLength(1);
    expect(dead[0]?.error).toBe("database timeout");
    expect(dead[0]?.job.attempts).toBe(3);
    expect(dead[0]?.job.payload).toEqual({ item: 42 });

    await queue.clearAsync();
    expect(await queue.getDeadLettersAsync()).toEqual([]);
  });

  it("defers delayed jobs and moves jobs with missing handlers to dead letters", async () => {
    const queue = new DatabaseJobQueue(db);
    queue.registerHandler("delayed-task", () => {});

    await queue.enqueue("delayed-task", {}, { delayMs: 500 });
    expect(await queue.processNext()).toBe(false);
    expect(await queue.pendingCountAsync()).toBe(1);

    await queue.clearAsync();

    await queue.enqueue("unknown-task", { foo: "bar" });
    await expect(queue.processNext()).rejects.toBeInstanceOf(AppError);

    const dead = await queue.getDeadLettersAsync();
    expect(dead).toHaveLength(1);
    expect(dead[0]?.job.name).toBe("unknown-task");
    expect(dead[0]?.job.attempts).toBe(0);
  });

  it("prevents duplicate execution across concurrent workers and reclaims stale reservations", async () => {
    const workerA = new DatabaseJobQueue(db, { lockTimeoutMs: 1_000 });
    const workerB = new DatabaseJobQueue(db, { lockTimeoutMs: 1_000 });

    const executions: string[] = [];
    const handler = async ({ id }: { id: string }) => {
      executions.push(id);
    };

    workerA.registerHandler("invoice", handler);
    workerB.registerHandler("invoice", handler);

    await workerA.enqueue("invoice", { id: "inv_1" });

    const [ranA, ranB] = await Promise.all([
      workerA.processNext(),
      workerB.processNext(),
    ]);

    expect([ranA, ranB].filter(Boolean)).toHaveLength(1);
    expect(executions).toEqual(["inv_1"]);

    // Simulate a crashed worker leaving an expired `reserved_at` timestamp
    await db("veap_queue_jobs").insert({
      id: "stale-job-1",
      name: "invoice",
      payload: JSON.stringify({ id: "inv_stale" }),
      attempts: 1,
      max_retries: 2,
      backoff_ms: 0,
      available_at: Date.now() - 5_000,
      reserved_at: Date.now() - 2_000,
      created_at: Date.now() - 5_000,
    });

    expect(await workerB.processNext()).toBe(true);
    expect(executions).toEqual(["inv_1", "inv_stale"]);
  });

  it("wires automatically with @veap/database via DatabaseServiceProvider and .withQueue({ database: true })", async () => {
    const app = Application.configure()
      .isolated()
      .use(
        (c) =>
          new DatabaseServiceProvider(c, {
            config: {
              client: "better-sqlite3",
              connection: { filename: ":memory:" },
              useNullAsDefault: true,
            },
          }),
      )
      .withQueue({ database: true })
      .create();

    await app.bootstrap();

    const queue = await app.container.resolve<IJobQueue>(JOB_QUEUE);
    expect(queue).toBeInstanceOf(DatabaseJobQueue);

    const results: string[] = [];
    queue.registerHandler<{ msg: string }>("ping", async ({ msg }) => {
      results.push(msg);
    });

    await queue.enqueue("ping", { msg: "pong-from-sqlite" });
    await queue.drain();

    expect(results).toEqual(["pong-from-sqlite"]);
    await app.shutdown();
  });
});
