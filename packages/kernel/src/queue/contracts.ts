import type { Token } from "../ioc/tokens.js";

export interface JobOptions {
  /** Maximum retry attempts after initial failure (default: 0). */
  maxRetries?: number;
  /** Delay in milliseconds before retry (default: 0). */
  backoffMs?: number;
  /** Initial delay in milliseconds before the job becomes eligible to run. */
  delayMs?: number;
}

export type JobHandler<TPayload = unknown> = (
  payload: TPayload,
) => Promise<void> | void;

export interface JobRecord<TPayload = unknown> {
  id: string;
  name: string;
  payload: TPayload;
  attempts: number;
  maxRetries: number;
  backoffMs: number;
  availableAt: number;
}

export interface DeadLetterRecord<TPayload = unknown> {
  job: JobRecord<TPayload>;
  error: string;
  failedAt: number;
}

export interface IJobQueue {
  registerHandler<TPayload = unknown>(
    name: string,
    handler: JobHandler<TPayload>,
  ): void;
  enqueue<TPayload = unknown>(
    name: string,
    payload: TPayload,
    options?: JobOptions,
  ): Promise<string>;
  processNext(): Promise<boolean>;
  drain(): Promise<number>;
  getDeadLetters(): DeadLetterRecord[];
  clear(): void;
}

export const JOB_QUEUE: Token<IJobQueue> = Symbol.for("veap:kernel:job-queue");
