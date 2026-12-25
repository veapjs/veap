import crypto from "node:crypto";
import { AppError } from "@veap/kernel";
import type {
  DeadLetterRecord,
  IJobQueue,
  JobHandler,
  JobOptions,
  JobRecord,
} from "../contracts.js";

/**
 * Minimal Knex-compatible query builder interface required by {@link DatabaseJobQueue}.
 */
export interface IDatabaseQueueQueryBuilder {
  insert(
    data: Record<string, unknown> | Array<Record<string, unknown>>,
  ): Promise<unknown>;
  select(...columns: string[]): IDatabaseQueueQueryBuilder;
  where(
    columnOrCallback:
      | string
      | Record<string, unknown>
      | ((qb: IDatabaseQueueQueryBuilder) => void),
    operatorOrValue?: unknown,
    value?: unknown,
  ): IDatabaseQueueQueryBuilder;
  andWhere(
    columnOrCallback:
      | string
      | Record<string, unknown>
      | ((qb: IDatabaseQueueQueryBuilder) => void),
    operatorOrValue?: unknown,
    value?: unknown,
  ): IDatabaseQueueQueryBuilder;
  whereNull(column: string): IDatabaseQueueQueryBuilder;
  orWhere(
    column: string,
    operatorOrValue?: unknown,
    value?: unknown,
  ): IDatabaseQueueQueryBuilder;
  orderBy(
    column: string,
    direction?: "asc" | "desc",
  ): IDatabaseQueueQueryBuilder;
  limit(count: number): IDatabaseQueueQueryBuilder;
  first<TRow = Record<string, unknown>>(): Promise<TRow | undefined>;
  update(data: Record<string, unknown>): Promise<number>;
  del(): Promise<number>;
  count(column?: string): IDatabaseQueueQueryBuilder;
  then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2>;
}

/**
 * Minimal Knex-compatible client interface for {@link DatabaseJobQueue}.
 * Works directly with the `DATABASE` (`Knex`) connection from `@veap/database`
 * across SQLite, PostgreSQL, and MySQL.
 */
export interface IDatabaseQueueClient {
  (tableName: string): IDatabaseQueueQueryBuilder;
  schema: {
    hasTable(tableName: string): Promise<boolean>;
    createTable(
      tableName: string,
      callback: (table: any) => void,
    ): Promise<unknown>;
  };
}

export type DatabaseQueueClientSource =
  | IDatabaseQueueClient
  | (() => Promise<IDatabaseQueueClient> | IDatabaseQueueClient);

export interface DatabaseJobQueueOptions {
  /** Table storing pending, delayed, and in-flight jobs (default: `"veap_queue_jobs"`). */
  jobsTable?: string;
  /** Table storing jobs that exhausted retries (default: `"veap_queue_dead_letters"`). */
  deadLettersTable?: string;
  /**
   * Reservation visibility timeout in milliseconds before a crashed worker's
   * in-flight job becomes eligible for reclamation (default: `300000` - 5 minutes).
   */
  lockTimeoutMs?: number;
  /**
   * Automatically create queue tables if they do not exist yet (default: `true`).
   * Set to `false` if you manage schema strictly through explicit migrations.
   */
  autoCreateTables?: boolean;
}

interface RawJobRow {
  id: string;
  name: string;
  payload: string;
  attempts: number | string;
  max_retries: number | string;
  backoff_ms: number | string;
  available_at: number | string;
  reserved_at: number | string | null;
  created_at: number | string;
}

interface RawDeadLetterRow {
  id: string;
  job_id: string;
  name: string;
  payload: string;
  attempts: number | string;
  max_retries: number | string;
  backoff_ms: number | string;
  available_at: number | string;
  error: string;
  failed_at: number | string;
}

function isDatabaseQueueClient(
  source: DatabaseQueueClientSource,
): source is IDatabaseQueueClient {
  return (
    typeof source === "function" &&
    "schema" in source &&
    Boolean((source as IDatabaseQueueClient).schema)
  );
}

function parseJsonPayload<TPayload = unknown>(raw: unknown): TPayload {
  if (typeof raw !== "string") {
    return raw as TPayload;
  }
  return JSON.parse(raw) as TPayload;
}

/**
 * SQL database-backed {@link IJobQueue} supporting SQLite, PostgreSQL, and MySQL
 * via any Knex-compatible connection (including `@veap/database`).
 *
 * Uses atomic conditional reservation updates (`reserved_at`) so multiple
 * worker processes can poll the same database table concurrently without
 * executing a job twice or holding long-lived transactions during job handlers.
 */
export class DatabaseJobQueue implements IJobQueue {
  private handlers = new Map<string, JobHandler<any>>();
  private readonly jobsTable: string;
  private readonly deadLettersTable: string;
  private readonly lockTimeoutMs: number;
  private readonly autoCreateTables: boolean;
  private schemaPromise: Promise<void> | null = null;

  constructor(
    private readonly clientSource: DatabaseQueueClientSource,
    options: DatabaseJobQueueOptions = {},
  ) {
    this.jobsTable = options.jobsTable ?? "veap_queue_jobs";
    this.deadLettersTable =
      options.deadLettersTable ?? "veap_queue_dead_letters";
    this.lockTimeoutMs = Math.max(1_000, options.lockTimeoutMs ?? 300_000);
    this.autoCreateTables = options.autoCreateTables ?? true;
  }

  private async resolveClient(): Promise<IDatabaseQueueClient> {
    if (isDatabaseQueueClient(this.clientSource)) {
      return this.clientSource;
    }
    return await this.clientSource();
  }

  private async getReadyClient(): Promise<IDatabaseQueueClient> {
    if (this.autoCreateTables) {
      await this.ensureSchema();
    }
    return await this.resolveClient();
  }

  /**
   * Idempotently creates the jobs and dead-letter tables if they do not exist.
   */
  public async ensureSchema(): Promise<void> {
    if (!this.schemaPromise) {
      this.schemaPromise = (async () => {
        const db = await this.resolveClient();

        const hasJobs = await db.schema.hasTable(this.jobsTable);
        if (!hasJobs) {
          await db.schema.createTable(this.jobsTable, (table: any) => {
            table.string("id", 36).primary();
            table.string("name", 255).notNullable().index();
            table.text("payload").notNullable();
            table.integer("attempts").notNullable().defaultTo(0);
            table.integer("max_retries").notNullable().defaultTo(0);
            table.integer("backoff_ms").notNullable().defaultTo(0);
            table.bigInteger("available_at").notNullable();
            table.bigInteger("reserved_at").nullable();
            table.bigInteger("created_at").notNullable();
            table.index(
              ["available_at", "reserved_at"],
              `${this.jobsTable}_avail_res_idx`,
            );
          });
        }

        const hasDead = await db.schema.hasTable(this.deadLettersTable);
        if (!hasDead) {
          await db.schema.createTable(this.deadLettersTable, (table: any) => {
            table.string("id", 36).primary();
            table.string("job_id", 36).notNullable().index();
            table.string("name", 255).notNullable().index();
            table.text("payload").notNullable();
            table.integer("attempts").notNullable().defaultTo(0);
            table.integer("max_retries").notNullable().defaultTo(0);
            table.integer("backoff_ms").notNullable().defaultTo(0);
            table.bigInteger("available_at").notNullable();
            table.text("error").notNullable();
            table.bigInteger("failed_at").notNullable().index();
          });
        }
      })().catch((err) => {
        this.schemaPromise = null;
        throw err;
      });
    }

    await this.schemaPromise;
  }

  public registerHandler<TPayload = unknown>(
    name: string,
    handler: JobHandler<TPayload>,
  ): void {
    this.handlers.set(name, handler);
  }

  public async enqueue<TPayload = unknown>(
    name: string,
    payload: TPayload,
    options: JobOptions = {},
  ): Promise<string> {
    const db = await this.getReadyClient();
    const id = crypto.randomUUID();
    const now = Date.now();
    const delayMs = Math.max(0, options.delayMs ?? 0);

    await db(this.jobsTable).insert({
      id,
      name,
      payload: JSON.stringify(payload ?? null),
      attempts: 0,
      max_retries: options.maxRetries ?? 0,
      backoff_ms: Math.max(0, options.backoffMs ?? 0),
      available_at: now + delayMs,
      reserved_at: null,
      created_at: now,
    });

    return id;
  }

  /**
   * Atomically claims the oldest eligible job using an optimistic conditional
   * `UPDATE`, preventing duplicate execution across concurrent workers without
   * dialect-specific locking clauses.
   */
  private async claimNextJob(
    db: IDatabaseQueueClient,
  ): Promise<JobRecord | null> {
    const maxClaimAttempts = 5;

    for (let i = 0; i < maxClaimAttempts; i++) {
      const now = Date.now();
      const staleCutoff = now - this.lockTimeoutMs;

      const candidate = await db(this.jobsTable)
        .select(
          "id",
          "name",
          "payload",
          "attempts",
          "max_retries",
          "backoff_ms",
          "available_at",
          "reserved_at",
          "created_at",
        )
        .where("available_at", "<=", now)
        .andWhere((qb) => {
          qb.whereNull("reserved_at").orWhere("reserved_at", "<=", staleCutoff);
        })
        .orderBy("available_at", "asc")
        .orderBy("created_at", "asc")
        .first<RawJobRow>();

      if (!candidate) {
        return null;
      }

      const nextAttempts = Number(candidate.attempts) + 1;

      const updated = await db(this.jobsTable)
        .where("id", candidate.id)
        .andWhere((qb) => {
          qb.whereNull("reserved_at").orWhere("reserved_at", "<=", staleCutoff);
        })
        .update({
          reserved_at: now,
          attempts: nextAttempts,
        });

      if (updated === 1) {
        return {
          id: candidate.id,
          name: candidate.name,
          payload: parseJsonPayload(candidate.payload),
          attempts: nextAttempts,
          maxRetries: Number(candidate.max_retries),
          backoffMs: Number(candidate.backoff_ms),
          availableAt: Number(candidate.available_at),
        };
      }
    }

    return null;
  }

  private async moveToDeadLetters(
    db: IDatabaseQueueClient,
    job: JobRecord,
    error: string,
  ): Promise<void> {
    await db(this.deadLettersTable).insert({
      id: crypto.randomUUID(),
      job_id: job.id,
      name: job.name,
      payload: JSON.stringify(job.payload ?? null),
      attempts: job.attempts,
      max_retries: job.maxRetries,
      backoff_ms: job.backoffMs,
      available_at: job.availableAt,
      error,
      failed_at: Date.now(),
    });
    await db(this.jobsTable).where("id", job.id).del();
  }

  public async processNext(): Promise<boolean> {
    const db = await this.getReadyClient();
    const job = await this.claimNextJob(db);
    if (!job) {
      return false;
    }

    const handler = this.handlers.get(job.name);
    if (!handler) {
      // Undo the attempt increment before recording dead-letter metadata,
      // matching MemoryJobQueue and RedisJobQueue semantics.
      const unattemptedJob: JobRecord = {
        ...job,
        attempts: Math.max(0, job.attempts - 1),
      };
      await this.moveToDeadLetters(
        db,
        unattemptedJob,
        `No handler registered for job "${job.name}"`,
      );
      throw AppError.Internal(
        `[Queue] No handler registered for "${job.name}"`,
      );
    }

    try {
      await handler(job.payload);
      await db(this.jobsTable).where("id", job.id).del();
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (job.attempts <= job.maxRetries) {
        const nextAvailableAt = Date.now() + Math.max(0, job.backoffMs);
        await db(this.jobsTable).where("id", job.id).update({
          reserved_at: null,
          available_at: nextAvailableAt,
        });
      } else {
        await this.moveToDeadLetters(db, job, message);
      }
      return true;
    }
  }

  public async drain(): Promise<number> {
    let processed = 0;
    while (await this.processNext()) {
      processed += 1;
    }
    return processed;
  }

  public async pendingCountAsync(): Promise<number> {
    const db = await this.getReadyClient();
    const row = await db(this.jobsTable)
      .count("id as count")
      .first<{ count?: number | string }>();
    return Number(row?.count ?? 0);
  }

  public async getDeadLettersAsync(): Promise<DeadLetterRecord[]> {
    const db = await this.getReadyClient();
    const rows = (await db(this.deadLettersTable)
      .select(
        "job_id",
        "name",
        "payload",
        "attempts",
        "max_retries",
        "backoff_ms",
        "available_at",
        "error",
        "failed_at",
      )
      .orderBy("failed_at", "asc")) as RawDeadLetterRow[];

    return rows.map((row) => ({
      job: {
        id: row.job_id,
        name: row.name,
        payload: parseJsonPayload(row.payload),
        attempts: Number(row.attempts),
        maxRetries: Number(row.max_retries),
        backoffMs: Number(row.backoff_ms),
        availableAt: Number(row.available_at),
      },
      error: row.error,
      failedAt: Number(row.failed_at),
    }));
  }

  public getDeadLetters(): DeadLetterRecord[] {
    return [];
  }

  public async clearAsync(): Promise<void> {
    const db = await this.getReadyClient();
    await db(this.jobsTable).del();
    await db(this.deadLettersTable).del();
  }

  public clear(): void {
    void this.clearAsync();
  }
}
