import "reflect-metadata";
import { AppError } from "../errors/app-error.js";
import type { Token } from "./tokens.js";

export type { Token };

export interface ProviderDef<T = any> {
  token: Token<T>;
  useClass?: new (...args: any[]) => T;
  useValue?: T;
  useFactory?: (...args: any[]) => T | Promise<T>;
  inject?: Token<any>[];
  singleton?: boolean;
}

export class Container {
  private providers = new Map<Token<any>, ProviderDef<any>>();
  private instances = new Map<Token<any>, any>();
  private inFlight = new Map<Token<any>, Promise<any>>();

  private getTokenKey(token: Token<any>): Token<any> {
    return token;
  }

  private formatToken(token: Token<any>): string {
    if (typeof token === "function") {
      return token.name || "(anonymous class)";
    }
    return String(token);
  }

  /**
   * Register a provider definition in the container.
   */
  register<T>(def: ProviderDef<T>): void {
    this.providers.set(this.getTokenKey(def.token), def);
  }

  /**
   * Check if a token is registered.
   */
  has(token: Token<any>): boolean {
    if (token === Container) return true;
    return (
      this.providers.has(this.getTokenKey(token)) ||
      this.instances.has(this.getTokenKey(token))
    );
  }

  /**
   * Resolve an instance for the given token.
   */
  async resolve<T>(token: Token<T>): Promise<T> {
    return this.resolveInternal(token, []);
  }

  private async resolveInternal<T>(
    token: Token<T>,
    stack: Token<any>[],
  ): Promise<T> {
    if ((token as unknown) === Container) {
      return this as unknown as T;
    }
    const key = this.getTokenKey(token);
    if (stack.some((t) => this.getTokenKey(t) === key)) {
      const cycle = [...stack, token]
        .map((t) => this.formatToken(t))
        .join(" -> ");
      throw AppError.Internal(`[IoC] Circular dependency detected: ${cycle}`);
    }
    if (this.instances.has(key)) {
      return this.instances.get(key);
    }
    if (this.inFlight.has(key)) {
      return this.inFlight.get(key);
    }

    const nextStack = [...stack, token];

    const resolutionPromise = (async () => {
      try {
        const def = this.providers.get(key);
        if (!def) {
          if (typeof token === "function") {
            return await this.instantiateClass(
              token as new (
                ...args: any[]
              ) => T,
              nextStack,
            );
          }
          throw AppError.Internal(
            `[IoC] No provider found for token: ${token.toString()}`,
          );
        }

        let instance: any;

        if (def.useValue !== undefined) {
          instance = def.useValue;
        } else if (def.useFactory !== undefined) {
          const dependencies = await this.resolveDependencies(
            def.inject || [],
            nextStack,
          );
          const factory = def.useFactory;
          instance = await factory(...dependencies);
        } else if (def.useClass !== undefined) {
          let tokens: Token<any>[] = def.inject || [];
          if (!def.inject) {
            const paramTypes =
              Reflect.getMetadata("design:paramtypes", def.useClass) || [];
            const customTokens: Map<number, Token<any>> = Reflect.getMetadata(
              "ioc:inject_params",
              def.useClass,
            ) || new Map();
            tokens = paramTypes.map(
              (type: any, index: number) => customTokens.get(index) || type,
            );
          }
          const dependencies = await this.resolveDependencies(
            tokens,
            nextStack,
          );
          instance = new def.useClass(...dependencies);
        } else {
          throw AppError.Internal(
            `[IoC] Invalid provider definition for token: ${token.toString()}`,
          );
        }

        if (def.singleton !== false) {
          this.instances.set(key, instance);
        }

        return instance;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, resolutionPromise);
    return resolutionPromise;
  }

  private async resolveDependencies(
    tokens: Token<any>[],
    stack: Token<any>[] = [],
  ): Promise<any[]> {
    return Promise.all(
      tokens.map((token) => this.resolveInternal(token, stack)),
    );
  }

  private async instantiateClass<T>(
    TargetClass: new (...args: any[]) => T,
    stack: Token<any>[] = [],
  ): Promise<T> {
    if ((TargetClass as unknown) === Object) {
      throw AppError.Internal(
        "[IoC] A constructor dependency resolved to the `Object` token. " +
          "This happens when an @Injectable class injects another class " +
          "imported only via `import type` (its value is erased from " +
          "design:paramtypes metadata). Use a value import for injected classes.",
      );
    }
    const paramTypes =
      Reflect.getMetadata("design:paramtypes", TargetClass) || [];
    const customTokens: Map<number, Token<any>> = Reflect.getMetadata(
      "ioc:inject_params",
      TargetClass,
    ) || new Map();

    const dependencies = await Promise.all(
      paramTypes.map((type: any, index: number) => {
        const customToken = customTokens.get(index);
        return this.resolveInternal(customToken || type, stack);
      }),
    );

    const instance = new TargetClass(...dependencies);

    this.instances.set(this.getTokenKey(TargetClass), instance);

    return instance;
  }

  async make<T>(token: Token<T>): Promise<T> {
    return this.resolve<T>(token);
  }

  /**
   * Invoke a method on a target object or class instance, automatically
   * resolving any parameters decorated with `@Inject(token)` (or emitted
   * `design:paramtypes` class tokens) from this container.
   *
   * Any non-injected parameters are filled sequentially from `extraArgs`.
   */
  async call<T = any>(
    target: any,
    methodKey: string | symbol,
    ...extraArgs: any[]
  ): Promise<T> {
    const fn = target?.[methodKey];
    if (typeof fn !== "function") {
      return undefined as unknown as T;
    }

    const customTokens: Map<number, Token<any>> | undefined =
      Reflect.getMetadata("ioc:inject_params", target, methodKey);
    const paramTypes: any[] | undefined = Reflect.getMetadata(
      "design:paramtypes",
      target,
      methodKey,
    );

    if (
      (!customTokens || customTokens.size === 0) &&
      (!paramTypes || paramTypes.length === 0)
    ) {
      return await fn.apply(target, extraArgs);
    }

    const maxCustomIndex =
      customTokens && customTokens.size > 0
        ? Math.max(...customTokens.keys()) + 1
        : 0;
    const totalParams = Math.max(paramTypes?.length ?? 0, maxCustomIndex);

    const remainingExtras = [...extraArgs];
    const resolvedArgs: any[] = [];

    const isPrimitiveOrGeneric = (type: any): boolean =>
      !type ||
      type === Object ||
      type === Function ||
      type === String ||
      type === Number ||
      type === Boolean ||
      type === Array ||
      type === Symbol ||
      type === Promise;

    for (let i = 0; i < totalParams; i++) {
      if (customTokens?.has(i)) {
        const token = customTokens.get(i)!;
        resolvedArgs.push(await this.resolve(token));
      } else if (paramTypes?.[i] && !isPrimitiveOrGeneric(paramTypes[i])) {
        resolvedArgs.push(await this.resolve(paramTypes[i]));
      } else if (remainingExtras.length > 0) {
        resolvedArgs.push(remainingExtras.shift());
      } else {
        resolvedArgs.push(undefined);
      }
    }

    if (remainingExtras.length > 0) {
      resolvedArgs.push(...remainingExtras);
    }

    return await fn.apply(target, resolvedArgs);
  }

  clear(): void {
    this.instances.clear();
    this.inFlight.clear();
  }

  reset(): void {
    this.providers.clear();
    this.instances.clear();
    this.inFlight.clear();
  }
}

const globalForContainer = globalThis as unknown as {
  __VEAP_CONTAINER__: Container | undefined;
};

export const container =
  globalForContainer.__VEAP_CONTAINER__ || new Container();

globalForContainer.__VEAP_CONTAINER__ = container;

export function app(): Container;
export function app<T>(token: Token<T>): Promise<T>;
export function app<T>(token?: Token<T>): Container | Promise<T> {
  if (token) {
    return container.resolve<T>(token);
  }
  return container;
}
