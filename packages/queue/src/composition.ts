import { ApplicationBuilder } from "@veap/kernel";
import { type QueueServiceOptions, QueueServiceProvider } from "./provider.js";

export interface QueueConfig {
  /** Key prefix for distributed queue adapters (default: `"veap:queue:"`). */
  prefix?: string;
}

declare module "@veap/kernel" {
  interface ApplicationBuilder {
    /**
     * Registers the background job queue service provider (`JOB_QUEUE`).
     */
    withQueue(options?: QueueServiceOptions): this;
  }

  interface VeapConfig {
    /**
     * Background job queue configuration.
     */
    queue?: QueueConfig;
  }
}

ApplicationBuilder.prototype.withQueue = function (
  this: ApplicationBuilder,
  options?: QueueServiceOptions,
): ApplicationBuilder {
  return this.use((c) => new QueueServiceProvider(c, options));
};
