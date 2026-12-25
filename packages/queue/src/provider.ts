import {
  AppError,
  type Container,
  ServiceProvider,
  type Token,
} from "@veap/kernel";
import { type IJobQueue, JOB_QUEUE } from "./contracts.js";
import {
  DatabaseJobQueue,
  type DatabaseJobQueueOptions,
  type IDatabaseQueueClient,
} from "./providers/database-queue.js";
import { MemoryJobQueue } from "./providers/memory-queue.js";
import {
  type IRedisQueueClient,
  RedisJobQueue,
  type RedisJobQueueOptions,
} from "./providers/redis-queue.js";

/** Shared container token used by `@veap/database` for the primary Knex instance. */
const DATABASE_TOKEN: Token<IDatabaseQueueClient> = Symbol.for(
  "veap:kernel:database",
);

export interface QueueServiceOptions {
  /** Custom {@link IJobQueue} adapter instance. */
  driver?: IJobQueue;
  /** Redis client and optional prefix for {@link RedisJobQueue}. */
  redis?: RedisJobQueueOptions & {
    client: IRedisQueueClient;
  };
  /**
   * SQL database driver configuration for {@link DatabaseJobQueue}.
   * Pass `true` (or options without `client`) to automatically use the
   * primary `DATABASE` connection registered by `@veap/database`.
   */
  database?:
    | boolean
    | (DatabaseJobQueueOptions & {
        client?: IDatabaseQueueClient;
      });
}

export class QueueServiceProvider extends ServiceProvider {
  private dbQueue: DatabaseJobQueue | null = null;
  private autoCreateDbTables = true;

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

    if (this.options.database) {
      const dbOpts =
        typeof this.options.database === "object" ? this.options.database : {};
      this.autoCreateDbTables = dbOpts.autoCreateTables ?? true;

      const clientSource =
        dbOpts.client ??
        (async () => {
          if (this.container.has(DATABASE_TOKEN)) {
            return await this.container.resolve(DATABASE_TOKEN);
          }
          if (this.container.has("Knex")) {
            return await this.container.resolve<IDatabaseQueueClient>("Knex");
          }
          throw AppError.Internal(
            "[Queue] DatabaseJobQueue requires @veap/database (DatabaseServiceProvider) or an explicit `database.client`.",
          );
        });

      const queue = new DatabaseJobQueue(clientSource, dbOpts);
      this.dbQueue = queue;

      this.container.register({
        token: JOB_QUEUE,
        useValue: queue,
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

  override async boot(): Promise<void> {
    if (
      this.dbQueue &&
      this.autoCreateDbTables &&
      process.env.VEAP_CLI !== "1"
    ) {
      const hasExplicitClient =
        typeof this.options.database === "object" &&
        Boolean(this.options.database.client);
      if (
        hasExplicitClient ||
        this.container.has(DATABASE_TOKEN) ||
        this.container.has("Knex")
      ) {
        await this.dbQueue.ensureSchema();
      }
    }
  }
}
