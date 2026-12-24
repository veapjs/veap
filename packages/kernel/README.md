
[![Version](https://img.shields.io/npm/v/@veap%2Fkernel?style=flat-square&color=181717&logo=npm&logoColor=959da5)](https://www.npmjs.com/package/@veap/kernel)
[![Discord](https://img.shields.io/badge/Discord-join-5865F2?style=flat-square&logo=discord&logoColor=959da5)](https://discord.gg/qTkrCwpMW)

# @veap/kernel

Core dependency injection container, event bus, application lifecycle, and
system contracts for the Veap ecosystem.

## Overview

`@veap/kernel` provides the foundational runtime primitives powering Veap
applications and modular packages. It is runtime-agnostic (Node.js, Bun, Edge,
and browser-safe subsets) and ships with a zero-dependency IoC container,
strongly typed event bus, centralized configuration service, error handling
utilities, and application builder abstractions.

## Features

- **Dependency injection container**: Lightweight TypeScript IoC container
  supporting singletons, transient instances, factory providers, constructor
  injection via `@Injectable()` and `@Inject()`, circular dependency detection,
  and resolution hooks.
- **Application lifecycle builder**: Fluent `Application.configure()` builder
  orchestrating `ServiceProvider` registration, asynchronous boot sequences,
  concurrency-safe bootstrap deduplication, and optional `.isolated()` /
  `.withContainer()` per-instance isolation.
- **Typed event bus**: High-performance asynchronous pub/sub event bus with
  wildcard matching (`user:*`) and subscription lifecycle management.
- **Result type & error handling**: Unified `Result<T>`, `AppError` taxonomy
  (NotFound, Unauthorized, Forbidden, Validation, Conflict), and server-action
  error formatters (`ok`, `handleActionError`).
- **Standard service contracts**: Abstract port tokens for cookies, HTTP
  request context, caching, logging, and database connections.

## Installation

```bash
# Using bun
bun add @veap/kernel

# Using pnpm
pnpm add @veap/kernel

# Using npm
npm install @veap/kernel
```

## Usage

### IoC Container & Service Providers

Define injectable classes and custom service providers using the container:

```ts
import {
  container,
  app,
  Injectable,
  Inject,
  ServiceProvider,
} from "@veap/kernel";

export const GREETING_TOKEN = Symbol.for("app:greeting");

@Injectable()
export class GreeterService {
  constructor(@Inject(GREETING_TOKEN) private readonly prefix: string) {}

  public greet(name: string): string {
    return `${this.prefix}, ${name}!`;
  }
}

export class GreeterServiceProvider extends ServiceProvider {
  register(): void {
    this.container.register({
      token: GREETING_TOKEN,
      useValue: "Hello",
    });

    this.container.register({
      token: GreeterService,
      useClass: GreeterService,
      singleton: true,
    });
  }
}
```

### Application Composition & Bootstrap

Compose multiple service providers and boot the system safely:

```ts
import { Application } from "@veap/kernel";
import { GreeterServiceProvider } from "./greeter.provider";

export const appInstance = Application.configure()
  .use(GreeterServiceProvider)
  .create();

let bootstrapPromise: Promise<void> | null = null;

export async function initializeSystem(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      await appInstance.bootstrap();
    })().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }
  return bootstrapPromise;
}
```

### Event Bus

Publish and subscribe to typed asynchronous events:

```ts
import { eventBus } from "@veap/kernel";

// Subscribe to a specific topic
const unsubscribe = eventBus.subscribe(
  "user:registered",
  "welcome-listener",
  async (envelope) => {
    console.log("New user registered:", envelope.payload);
  },
);

// Publish an event
await eventBus.publish("user:registered", {
  userId: "usr_123",
  email: "admin@veap.pl",
});

// Clean up listener when no longer needed
unsubscribe();
```

### Result Type & Action Error Handling

Safely wrap server actions or service boundaries with standardized results:

```ts
import {
  ok,
  AppError,
  handleActionError,
  type Result,
} from "@veap/kernel";

export async function calculateRatio(
  a: number,
  b: number,
): Promise<Result<number>> {
  try {
    if (b === 0) {
      throw AppError.BadRequest("Division by zero is not allowed");
    }
    return ok(a / b);
  } catch (error) {
    return handleActionError(error, "Math:CalculateRatio");
  }
}
```

## Subpath Exports

| Export Path            | Content                                                          |
| ---------------------- | ---------------------------------------------------------------- |
| `@veap/kernel`         | All core IoC, Application, events, config, cache, and error APIs |
| `@veap/kernel/server`  | Server-specific entry points and CLI infrastructure              |
| `@veap/kernel/ioc`     | IoC container, `ServiceProvider`, and injection decorators       |
| `@veap/kernel/events`  | Event bus and event envelope types                               |
| `@veap/kernel/errors`  | `AppError`, `Result`, `ok`, and `handleActionError`              |
| `@veap/kernel/logging` | Logger contracts and console logger implementation               |
| `@veap/kernel/http`    | HTTP context, cookies, and redirect contracts                    |
| `@veap/kernel/cache`   | Cache service contracts and memory cache implementation          |
| `@veap/kernel/config`  | Configuration service and environment helpers                    |
| `@veap/kernel/cli`     | Console application, command runner, and output formatters       |
| `@veap/kernel/next`       | Next.js HTTP transport adapters (`NextTransportServiceProvider`)      |
| `@veap/kernel/hono`       | Hono HTTP transport adapters (`HonoTransportServiceProvider`)         |
| `@veap/kernel/queue`      | Job queue contracts (`IJobQueue`, `MemoryJobQueue`) with retries/DLQ  |
| `@veap/kernel/rate-limit` | Rate limiting contracts (`IRateLimiter`, `MemoryRateLimiter`)         |
| `@veap/kernel/validation` | Schema validation helpers (`validateInput`, `formDataToObject`)       |

## Documentation

For full guides and framework architecture patterns, visit:

- **Official Website**: [https://veap.pl](https://veap.pl)
- **Documentation**: [https://veap.pl/docs](https://veap.pl/docs)
- **GitHub Repository**: [https://github.com/veapjs/veap/tree/main/packages/kernel](https://github.com/veapjs/veap/tree/main/packages/kernel)

## License

MIT
