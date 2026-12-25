import type { VeapConfig } from "@veap/kernel";
import "@veap/intl";
import "@veap/plugins";
import "@veap/queue";
import "@veap/rate-limit";
import "@veap/settings";

const config: VeapConfig = {
  debug: false,
  privatePath: "/admin",
  intl: {
    default: "pl",
    locales: ["pl", "en"],
    cookie: "VEAP_LOCALE",
    timeZone: "Europe/Warsaw",
  },
  settings: {
    autoMigrate: true,
  },
  queue: {
    prefix: "veap:airbnb:queue:",
  },
  rateLimit: {
    limit: 60,
    windowMs: 60_000,
    prefix: "veap:airbnb:rl:",
  },
};

export default config;
