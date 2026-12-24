import type {
  CookieOptions,
  ICookieStore,
  IHttpRequestContext,
} from "../http/contracts.js";

interface HonoContextLike {
  req: {
    header(name: string): string | undefined;
  };
  redirect(url: string): Response;
}

interface HonoContextStorageModule {
  tryGetContext?: () => HonoContextLike | undefined;
}

interface HonoCookieModule {
  getCookie?: (c: HonoContextLike, name: string) => string | undefined;
  setCookie?: (
    c: HonoContextLike,
    name: string,
    value: string,
    options?: Record<string, unknown>,
  ) => void;
  deleteCookie?: (c: HonoContextLike, name: string) => void;
}

async function importOptional<T>(specifier: string): Promise<T | null> {
  try {
    return (await import(specifier)) as T;
  } catch {
    return null;
  }
}

/**
 * Hono `hono/cookie` + `hono/context-storage` adapter for {@link ICookieStore}.
 */
export class HonoCookieStore implements ICookieStore {
  public async get(name: string): Promise<string | null> {
    const storage = await importOptional<HonoContextStorageModule>(
      "hono/context-storage",
    );
    const cookieMod = await importOptional<HonoCookieModule>("hono/cookie");
    const c = storage?.tryGetContext?.();
    if (!c || !cookieMod?.getCookie) return null;
    return cookieMod.getCookie(c, name) ?? null;
  }

  public async set(
    name: string,
    value: string,
    options?: CookieOptions,
  ): Promise<void> {
    const storage = await importOptional<HonoContextStorageModule>(
      "hono/context-storage",
    );
    const cookieMod = await importOptional<HonoCookieModule>("hono/cookie");
    const c = storage?.tryGetContext?.();
    if (!c || !cookieMod?.setCookie) return;

    const sameSite = options?.sameSite
      ? `${options.sameSite.charAt(0).toUpperCase()}${options.sameSite.slice(1).toLowerCase()}`
      : undefined;

    cookieMod.setCookie(c, name, value, {
      path: options?.path ?? "/",
      secure: options?.secure,
      httpOnly: options?.httpOnly,
      expires: options?.expires,
      sameSite,
    });
  }

  public async delete(name: string): Promise<void> {
    const storage = await importOptional<HonoContextStorageModule>(
      "hono/context-storage",
    );
    const cookieMod = await importOptional<HonoCookieModule>("hono/cookie");
    const c = storage?.tryGetContext?.();
    if (!c || !cookieMod?.deleteCookie) return;
    cookieMod.deleteCookie(c, name);
  }
}

/**
 * Hono `hono/context-storage` adapter for {@link IHttpRequestContext}.
 */
export class HonoRequestContext implements IHttpRequestContext {
  public async getHeader(name: string): Promise<string | null> {
    const storage = await importOptional<HonoContextStorageModule>(
      "hono/context-storage",
    );
    const c = storage?.tryGetContext?.();
    if (!c) return null;
    return c.req.header(name) ?? null;
  }

  public redirect(url: string): never {
    throw new Error(`Redirect to ${url}`);
  }
}
