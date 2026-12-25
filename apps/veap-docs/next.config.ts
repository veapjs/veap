import type { NextConfig } from "next";

/**
 * The documentation was reorganised when Veap split into domain packages and
 * `docs/developer-docs` became the single source. These redirects keep the
 * previously published URLs (marketing pages, search results, bookmarks)
 * working. Keep the destinations in sync with `docs/developer-docs/meta.json`.
 */
const DOCS_REDIRECTS: Array<{ source: string; destination: string }> = [
  { source: "/docs/overview", destination: "/docs" },
  { source: "/docs/getting-started/introduction", destination: "/docs" },

  { source: "/docs/kernel", destination: "/docs/packages/kernel" },
  {
    source: "/docs/kernel/application",
    destination: "/docs/fundamentals/ioc-and-providers",
  },
  {
    source: "/docs/kernel/ioc-container",
    destination: "/docs/fundamentals/ioc-and-providers",
  },
  {
    source: "/docs/kernel/service-providers",
    destination: "/docs/fundamentals/ioc-and-providers",
  },
  {
    source: "/docs/kernel/events",
    destination: "/docs/fundamentals/events-and-cache",
  },
  {
    source: "/docs/kernel/error-handling",
    destination: "/docs/fundamentals/configuration-and-errors",
  },
  {
    source: "/docs/kernel/cache",
    destination: "/docs/fundamentals/events-and-cache",
  },
  {
    source: "/docs/kernel/http-security",
    destination: "/docs/guides/security",
  },
  {
    source: "/docs/advanced/security",
    destination: "/docs/guides/security",
  },

  { source: "/docs/database", destination: "/docs/packages/database" },
  { source: "/docs/guides/database", destination: "/docs/packages/database" },
  {
    source: "/docs/database/models",
    destination: "/docs/packages/database/models-and-relations",
  },
  {
    source: "/docs/database/relations",
    destination: "/docs/packages/database/models-and-relations",
  },
  {
    source: "/docs/database/queries-and-scopes",
    destination: "/docs/packages/database/models-and-relations",
  },
  {
    source: "/docs/database/transactions",
    destination: "/docs/packages/database/migrations-and-transactions",
  },
  {
    source: "/docs/database/migrations",
    destination: "/docs/packages/database/migrations-and-transactions",
  },

  { source: "/docs/auth", destination: "/docs/packages/auth" },
  {
    source: "/docs/auth/sessions",
    destination: "/docs/packages/auth",
  },
  {
    source: "/docs/auth/users",
    destination: "/docs/packages/auth",
  },
  {
    source: "/docs/auth/rbac",
    destination: "/docs/packages/auth/actions-and-rbac",
  },
  {
    source: "/docs/auth/email-and-reset",
    destination: "/docs/packages/auth/verification-and-security",
  },
  {
    source: "/docs/auth/extensibility",
    destination: "/docs/reference/packages/auth",
  },

  { source: "/docs/plugins", destination: "/docs/packages/plugins" },
  { source: "/docs/guides/plugins", destination: "/docs/packages/plugins" },
  {
    source: "/docs/plugins/creating-plugins",
    destination: "/docs/guides/custom-plugins",
  },
  {
    source: "/docs/plugins/plugin-routing",
    destination: "/docs/packages/plugins/routing-and-ui",
  },
  {
    source: "/docs/plugins/extensions-and-widgets",
    destination: "/docs/packages/plugins/routing-and-ui",
  },
  {
    source: "/docs/plugins/hooks",
    destination: "/docs/packages/plugins",
  },

  { source: "/docs/mail", destination: "/docs/packages/mail" },
  { source: "/docs/guides/email", destination: "/docs/packages/mail" },
  { source: "/docs/storage", destination: "/docs/packages/storage" },
  { source: "/docs/guides/storage", destination: "/docs/packages/storage" },
  { source: "/docs/settings", destination: "/docs/packages/settings" },
  { source: "/docs/guides/settings", destination: "/docs/packages/settings" },
  { source: "/docs/intl", destination: "/docs/packages/intl" },
  {
    source: "/docs/guides/internationalization",
    destination: "/docs/packages/intl",
  },
  { source: "/docs/queue", destination: "/docs/packages/queue" },
  { source: "/docs/rate-limit", destination: "/docs/packages/rate-limit" },
  {
    source: "/docs/configuration/configuration",
    destination: "/docs/fundamentals/configuration-and-errors",
  },
  {
    source: "/docs/configuration/environment-variables",
    destination: "/docs/reference/environment-variables",
  },
  { source: "/docs/cli", destination: "/docs/fundamentals/cli" },
  { source: "/docs/console", destination: "/docs/fundamentals/cli" },
  { source: "/docs/guides/cli", destination: "/docs/fundamentals/cli" },
  { source: "/docs/create-veap", destination: "/docs/packages/create-veap" },
  {
    source: "/docs/guides/create-veap",
    destination: "/docs/packages/create-veap",
  },

  { source: "/docs/guides", destination: "/docs/guides/testing" },
  {
    source: "/docs/guides/first-plugin",
    destination: "/docs/tutorials/authoring-a-plugin",
  },
  {
    source: "/docs/guides/native-applications",
    destination: "/docs/fundamentals/ioc-and-providers",
  },
  {
    source: "/docs/guides/database-setup",
    destination: "/docs/packages/database",
  },
  {
    source: "/docs/guides/crud",
    destination: "/docs/packages/database/models-and-relations",
  },
  {
    source: "/docs/guides/authentication",
    destination: "/docs/packages/auth",
  },
  {
    source: "/docs/guides/gate-plugins",
    destination: "/docs/guides/custom-plugins",
  },
  {
    source: "/docs/guides/custom-adapters",
    destination: "/docs/packages/storage/uploads-and-drivers",
  },
  {
    source: "/docs/guides/cookbook",
    destination: "/docs/tutorials/fullstack-blog-cms",
  },

  { source: "/docs/advanced", destination: "/docs/guides/testing" },
  { source: "/docs/advanced/testing", destination: "/docs/guides/testing" },
  {
    source: "/docs/advanced/production",
    destination: "/docs/guides/deployment-and-production",
  },
  {
    source: "/docs/advanced/veap-vs-nextjs",
    destination: "/docs/getting-started/nextjs-integration",
  },
  {
    source: "/docs/getting-started/veap-vs-nextjs",
    destination: "/docs/getting-started/nextjs-integration",
  },
  {
    source: "/docs/advanced/custom-providers",
    destination: "/docs/packages/storage/uploads-and-drivers",
  },
  {
    source: "/docs/deployment/production",
    destination: "/docs/guides/deployment-and-production",
  },
  {
    source: "/docs/troubleshooting",
    destination: "/docs/guides/troubleshooting",
  },
  {
    source: "/docs/advanced/troubleshooting",
    destination: "/docs/guides/troubleshooting",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [];
  },
  async redirects() {
    return [
      ...DOCS_REDIRECTS.map((redirect) => ({
        ...redirect,
        permanent: true,
      })),
      {
        source: "/security",
        destination: "/security-policy",
        permanent: true,
      },
      {
        source: "/contributing-guide",
        destination: "/contributing",
        permanent: true,
      },
      {
        source: "/contribute",
        destination: "/contributing",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
