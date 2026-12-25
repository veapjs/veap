import { type Container, ServiceProvider } from "@veap/kernel";
import { type IJobQueue, JOB_QUEUE } from "./contracts.js";
import { MemoryJobQueue } from "./providers/memory-queue.js";
import {
  type IRedisQueueClient,
  RedisJobQueue,
  type RedisJobQueueOptions,
} from "./providers/redis-queue.js";

export interface QueueServiceOptions {
  /** Custom {@link IJobQueue} adapter instance. */
  driver?: IJobQueue;
  /** Redis client and optional prefix for {@link RedisJobQueue}. */
  redis?: RedisJobQueueOptions & {
    client: IRedisQueueClient;
  };
}

export class QueueServiceProvider extends ServiceProvider {
  constructor(
    container: Container,
    private readonly options: QueueServiceOptions = {},
  ) {
    super(container);
  }

  override register(): void {
    if (this.options.driver) {
      this.container.register({
        token: JOB_QUEUE,
        useValue: this.options.driver,
        singleton: true,
      });
      return;
    }

    if (this.options.redis) {
      const { client, prefix } = this.options.redis;
      this.container.register({
        token: JOB_QUEUE,
        useValue: new RedisJobQueue(client, { prefix }),
        singleton: true,
      });
      return;
    }

    if (!this.container.has(JOB_QUEUE)) {
      this.container.register({
        token: JOB_QUEUE,
        useClass: MemoryJobQueue,
        singleton: true,
      });
    }
  }
}
