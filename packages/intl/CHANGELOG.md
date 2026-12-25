# @veap/intl

## 0.1.16

### Patch Changes

- Fix plugin setup dialogs and cross-chunk service resolution in Next.js/Turbopack:
  
  - **@veap/plugins**: Add optional static `extensions` on `IPlugin`, support `persistent` extensions in `ExtensionService`, and register static plugin extensions for all plugins (including disabled ones) during `PluginRegistry.init()` so setup dialogs mount before a plugin is enabled.
  - **@veap/plugins**: Resolve `RouterService` via `pluginsContext().router` and `ROUTER_SERVICE` symbol, and resolve `IntlService` via `INTL_SERVICE` symbol so API routes and plugin locales work consistently across Turbopack chunks.
  - **@veap/intl**: Resolve `IntlService` via `INTL_SERVICE` symbol in `loader.ts` so `getMessages` and `registerMessageLoader` share the container-registered singleton.

## 0.1.15

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.5.0

## 0.1.14

### Patch Changes

- Use `@veap/kernel/hono` in the `02-hono` starter template, tighten polymorphic relation and global scope types in `@veap/database`, and resolve Biome lint warnings across packages.

## 0.1.13

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.4.0

## 0.1.12

### Patch Changes

- [`4dfffa6`](https://github.com/veapjs/veap/commit/4dfffa6d5399440cdb474e5fbdf13199d4345a92) Thanks [@codewebs-org](https://github.com/codewebs-org)! - Support isolated `Application` container and bootstrap lifecycles, align `@types/node` to v24 across packages, and expand unit test coverage for `@veap/ui` and `@veap/settings`.
- Updated dependencies [[`4dfffa6`](https://github.com/veapjs/veap/commit/4dfffa6d5399440cdb474e5fbdf13199d4345a92)]:
  - @veap/kernel@0.3.0

## 0.1.11

### Patch Changes

- Update Next.js and `eslint-config-next` to `16.5.3` across starter templates and package development dependencies.

## 0.1.10

### Patch Changes

- Add circular dependency detection and consistent token keys to the IoC container, stabilize test timeouts, and resolve linter and formatting issues across packages.
- Updated dependencies []:
  - @veap/kernel@0.2.3

## 0.1.9

### Patch Changes

- chore: bump version
- Updated dependencies []:
  - @veap/kernel@0.2.2

## 0.1.8

### Patch Changes

- Framework-independent locale detection in `@veap/intl`:
  
  - **Decoupled from Framework Globals**: Updated `getCurrentLocale` and `detectLocale` to utilize `@veap/kernel` ports (`COOKIE_STORE`, `REQUEST_CONTEXT`) for cookie reading and request headers.
  - **IntlServiceProvider Registration**: Registered locale accessor factory within `IntlServiceProvider` using `@veap/kernel` ports.
- Updated dependencies [`a7f6a1f`]:
  - @veap/kernel@0.2.1

## 0.1.7

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.2.0

## 0.1.6

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.1.6

## 0.1.5

### Patch Changes

- fix: update versions and dependencies
- Updated dependencies []:
  - @veap/kernel@0.1.5

## 0.1.4

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.1.4

## 0.1.3

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.1.3

## 0.1.2

### Patch Changes

- Decouple `@veap/intl` from direct `next/headers` imports in favor of `@veap/kernel` transport ports (`COOKIE_STORE`, `REQUEST_CONTEXT`).
- Updated dependencies []:
  - @veap/kernel@0.1.2

## 0.1.1

### Patch Changes

- Fix native Node.js ESM module resolution, eliminate path traversal vulnerabilities in message loading, add DI tokens, augment VeapConfig, and expand test coverage:
  
  - Augment `VeapConfig` from `@veap/kernel` via TypeScript Module Augmentation to declare the `intl?: Partial<IntlConfig>` configuration schema.
  - Fix missing `.js` extensions across all relative module imports/exports in `src/` ensuring full compliance with native Node.js ESM loaders (`ERR_MODULE_NOT_FOUND` resolution).
  - Add explicit `.js` extensions to dynamic imports of core locales (`en.js`, `pl.js`) in `IntlService`.
  - Sanitize `locale` parameter in `IntlService.prototype.getMessages()` using `path.basename` and alphanumeric whitelist, preventing directory traversal attacks via crafted locale strings.
  - Export `INTL_SERVICE` DI injection token (`Token<IntlService>`) in `src/common/constants.ts` and register it in `IntlServiceProvider`.
  - Add autowiring and graceful fallback in `src/services/loader.ts` to ensure `getMessages()` and `registerMessages()` work reliably in test and standalone environments without prior manual service provider registration.
  - Strengthen date parsing validation in `coerceDate()` to guard against `NaN` timestamp errors and `RangeError: Invalid time value` in `Intl.DateTimeFormat`.
  - Expand unit test suites in `tests/translator.test.ts` and `tests/intl.service.test.ts` covering date formatting, relative time calculation, path traversal rejection, dot-containing translation keys, and IoC container binding (increasing test count from 7 to 12 passing tests).
- Updated dependencies []:
  - @veap/kernel@0.1.1

## 0.1.0

### Minor Changes

- Initial public scaffold of the Veap intl.
