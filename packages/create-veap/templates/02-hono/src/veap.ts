import { Application, container } from "@veap/kernel";
import { HonoTransportServiceProvider } from "@veap/kernel/hono";
import { AppServiceProvider } from "./providers/app.provider.js";

export const app = Application.configure()
  .use(HonoTransportServiceProvider)
  .use(AppServiceProvider)
  .create();

let bootstrapPromise: Promise<void> | null = null;

/**
 * Main system bootstrap function.
 * Boots modular services, runs startup lifecycle, and publishes system events.
 * Safe for concurrent invocations.
 */
export async function initializeSystem(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      await app.bootstrap();
    })().catch((err) => {
      bootstrapPromise = null;
      throw err;
    });
  }
  return bootstrapPromise;
}

export { container };
