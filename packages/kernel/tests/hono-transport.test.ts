import { describe, expect, it } from "vitest";
import { HonoTransportServiceProvider } from "../src/hono/hono.provider.js";
import { HonoCookieStore, HonoRequestContext } from "../src/hono/hono-http.js";
import { COOKIE_STORE, REQUEST_CONTEXT } from "../src/http/contracts.js";
import { Container } from "../src/ioc/container.js";

describe("HonoTransportServiceProvider", () => {
  it("registers HonoCookieStore and HonoRequestContext for HTTP transport ports", async () => {
    const container = new Container();
    const provider = new HonoTransportServiceProvider(container);
    provider.register();

    const cookieStore = await container.resolve(COOKIE_STORE);
    const requestContext = await container.resolve(REQUEST_CONTEXT);

    expect(cookieStore).toBeInstanceOf(HonoCookieStore);
    expect(requestContext).toBeInstanceOf(HonoRequestContext);
    expect(await cookieStore.get("session")).toBeNull();
    expect(await requestContext.getHeader("x-test")).toBeNull();
  });
});
