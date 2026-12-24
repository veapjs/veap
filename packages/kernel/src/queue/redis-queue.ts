import crypto from "node:crypto";
import { AppError } from "../errors/app-error.js";
import type {
  DeadLetterRecord,
  IJobQueue,
  JobHandler,
  JobOptions,
  JobRecord,
} from "./contracts.js";

/**
 * Minimal Redis-compatible client interface for {@link RedisJobQueue}
 * (compatible with `ioredis` and standard Redis clients).
 */
export interface IRedisQueueClient {
  lpush(key: string, ...values: string[]): Promise<number>;
  rpush(key: string, ...values: string[]): Promise<number>;
  rpop(key: string): Promise<string | null>;
  lrange(key: string, start: number, stop: number): Promise<string[]>;
  zadd(key: string, score: number, member: string): Promise<number | string>;
  zrangebyscore(
    key: string,
    min: number | string,
    max: number | string,
  ): Promise<string[]>;
  zrem(key: string, ...members: string[]): Promise<number>;
  del(...keys: string[]): Promise<number>;
}

export interface RedisJobQueueOptions {
  /** Key prefix for queue lists and sorted sets (default: `"veap:queue:"`). */
  prefix?: string;
}

/**
 * Distributed {@link IJobQueue} backed by Redis lists (ready + dead-letter)
 * and a Redis sorted set for delayed/backoff jobs.
 */
export class RedisJobQueue implements IJobQueue {
  private handlers = new Map<string, JobHandler<any>>();
  private readonly readyKey: string;
  private readonly delayedKey: string;
  private readonly deadKey: string;

  constructor(
    private readonly client: IRedisQueueClient,
    options: RedisJobQueueOptions = {},
  ) {
    const prefix = options.prefix ?? "veap:queue:";
    this.readyKey = `${prefix}ready`;
    this.delayedKey = `${prefix}delayed`;
    this.deadKey = `${prefix}dead`;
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
    const id = crypto.randomUUID();
    const delayMs = Math.max(0, options.delayMs ?? 0);
    const availableAt = Date.now() + delayMs;
    const record: JobRecord<TPayload> = {
      id,
      name,
      payload,
      attempts: 0,
      maxRetries: options.maxRetries ?? 0,
      backoffMs: options.backoffMs ?? 0,
      availableAt,
    };

    const serialized = JSON.stringify(record);
    if (delayMs > 0) {
      await this.client.zadd(this.delayedKey, availableAt, serialized);
    } else {
      await this.client.lpush(this.readyKey, serialized);
    }

    return id;
  }

  private async promoteDueDelayedJobs(now: number): Promise<void> {
    const due = await this.client.zrangebyscore(this.delayedKey, 0, now);
    if (due.length === 0) {
      return;
    }

    for (const raw of due) {
      const removed = await this.client.zrem(this.delayedKey, raw);
      if (removed > 0) {
        await this.client.lpush(this.readyKey, raw);
      }
    }
  }

  public async processNext(): Promise<boolean> {
    const now = Date.now();
    await this.promoteDueDelayedJobs(now);

    const raw = await this.client.rpop(this.readyKey);
    if (!raw) {
      return false;
    }

    const job = JSON.parse(raw) as JobRecord;
    const handler = this.handlers.get(job.name);
    if (!handler) {
      const dead: DeadLetterRecord = {
        job,
        error: `No handler registered for job "${job.name}"`,
        failedAt: Date.now(),
      };
      await this.client.rpush(this.deadKey, JSON.stringify(dead));
      throw AppError.Internal(
        `[Queue] No handler registered for "${job.name}"`,
      );
    }

    job.attempts += 1;

    try {
      await handler(job.payload);
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (job.attempts <= job.maxRetries) {
        const backoff = Math.max(0, job.backoffMs);
        job.availableAt = Date.now() + backoff;
        const serialized = JSON.stringify(job);
        if (backoff > 0) {
          await this.client.zadd(this.delayedKey, job.availableAt, serialized);
        } else {
          await this.client.lpush(this.readyKey, serialized);
        }
      } else {
        const dead: DeadLetterRecord = {
          job,
          error: message,
          failedAt: Date.now(),
        };
        await this.client.rpush(this.deadKey, JSON.stringify(dead));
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

  public async getDeadLettersAsync(): Promise<DeadLetterRecord[]> {
    const rows = await this.client.lrange(this.deadKey, 0, -1);
    return rows.map((row) => JSON.parse(row) as DeadLetterRecord);
  }

  public getDeadLetters(): DeadLetterRecord[] {
    return [];
  }

  public async clearAsync(): Promise<void> {
    await this.client.del(this.readyKey, this.delayedKey, this.deadKey);
  }

  public clear(): void {
    void this.clearAsync();
  }
}
