import { COOKIE_STORE, REQUEST_CONTEXT } from "../http/contracts.js";
import { ServiceProvider } from "../ioc/service-provider.js";
import { HonoCookieStore, HonoRequestContext } from "./hono-http.js";

/**
 * Registers Hono HTTP transport adapters (`HonoCookieStore` and
 * `HonoRequestContext`) into the IoC container.
 */
export class HonoTransportServiceProvider extends ServiceProvider {
  override register(): void {
    this.container.register({
      token: COOKIE_STORE,
      useClass: HonoCookieStore,
      singleton: true,
    });

    this.container.register({
      token: REQUEST_CONTEXT,
      useClass: HonoRequestContext,
      singleton: true,
    });
  }
}
