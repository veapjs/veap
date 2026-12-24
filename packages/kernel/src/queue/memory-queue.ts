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
 * In-memory {@link IJobQueue} supporting delayed execution, automatic retries,
 * and dead-letter capture for failed jobs.
 */
export class MemoryJobQueue implements IJobQueue {
  private handlers = new Map<string, JobHandler<any>>();
  private queue: JobRecord[] = [];
  private deadLetters: DeadLetterRecord[] = [];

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
    const delayMs = options.delayMs ?? 0;
    this.queue.push({
      id,
      name,
      payload,
      attempts: 0,
      maxRetries: options.maxRetries ?? 0,
      backoffMs: options.backoffMs ?? 0,
      availableAt: Date.now() + Math.max(0, delayMs),
    });
    return id;
  }

  public async processNext(): Promise<boolean> {
    const now = Date.now();
    const idx = this.queue.findIndex((job) => job.availableAt <= now);
    if (idx === -1) {
      return false;
    }

    const [job] = this.queue.splice(idx, 1);
    if (!job) {
      return false;
    }

    const handler = this.handlers.get(job.name);
    if (!handler) {
      this.deadLetters.push({
        job,
        error: `No handler registered for job "${job.name}"`,
        failedAt: Date.now(),
      });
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
        job.availableAt = Date.now() + Math.max(0, job.backoffMs);
        this.queue.push(job);
      } else {
        this.deadLetters.push({
          job,
          error: message,
          failedAt: Date.now(),
        });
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

  public getDeadLetters(): DeadLetterRecord[] {
    return [...this.deadLetters];
  }

  public pendingCount(): number {
    return this.queue.length;
  }

  public clear(): void {
    this.queue = [];
    this.deadLetters = [];
  }
}
