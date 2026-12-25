import "@veap/auth";
import { DatabaseServiceProvider } from "@veap/database";
import { IntlServiceProvider } from "@veap/intl/server";
import { Application } from "@veap/kernel";
import { NextTransportServiceProvider } from "@veap/kernel/next";
import "@veap/mail";
import "@veap/plugins";
import "@veap/queue";
import "@veap/rate-limit";
import "@veap/settings";
import { StorageServiceProvider } from "@veap/storage";
import enMessages from "../locales/en.json";
import plMessages from "../locales/pl.json";
import { appMigrations } from "../migrations";
import { airbnbPlugins } from "./plugins";
import { AirbnbServiceProvider } from "./provider";

// Ensure a deterministic fallback 24-byte base64 key in local dev/tests if unset
if (!process.env.ENCRYPTION_KEY) {
  process.env.ENCRYPTION_KEY = "dmVhcC1haXJibmItZGVtby1rZXktMzItYnl0ZXMhISE=";
}

if (!process.env.DATABASE_URL && !process.env.DATABASE_FILE) {
  process.env.DATABASE_URL = "./airbnb.sqlite";
}

export const app = Application.configure()
  .use(NextTransportServiceProvider)
  .use(DatabaseServiceProvider)
  .withMail()
  .withSettings({ autoMigrate: true })
  .withAuth({
    autoMigrate: true,
    routes: {
      signIn: "/auth/signin",
      signUp: "/auth/signup",
      forgotPassword: "/auth/signin",
      resetPassword: "/auth/signin",
      verifyEmail: "/auth/signin",
      afterLogin: "/",
      afterLogout: "/",
    },
  })
  .withPlugins(airbnbPlugins)
  .withQueue({ database: true })
  .withRateLimit({ database: true, limit: 60, windowMs: 60_000 })
  .withMigrations(appMigrations)
  .use(
    (c) =>
      new IntlServiceProvider(c, {
        loaders: [
          {
            id: "airbnb-locales",
            priority: 200,
            load: async (locale) => (locale === "en" ? enMessages : plMessages),
          },
        ],
      }),
  )
  .use(StorageServiceProvider)
  .use(AirbnbServiceProvider)
  .create();

let bootstrapPromise: Promise<void> | null = null;

/**
 * Main VeapStays system bootstrap function.
 * Boots all 15 @veap/* modular packages, runs migrations, and seeds demo data.
 * Safe for concurrent invocations across layouts, pages, API routes, and server actions.
 */
export async function initializeSystem(): Promise<void> {
  if (app.isBootstrapped()) {
    return;
  }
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

export function resetSystemBootstrapState(): void {
  bootstrapPromise = null;
}
