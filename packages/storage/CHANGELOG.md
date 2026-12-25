# @veap/storage

## 0.2.2

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.5.0

## 0.2.1

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.4.0

## 0.2.0

### Minor Changes

- Add `@veap/kernel/hono` transport adapters, `RedisCacheProvider`, `@veap/kernel/queue` (`MemoryJobQueue` with retries and dead letters), `@veap/kernel/validation`, `@veap/kernel/rate-limit` (`MemoryRateLimiter`), and `S3StorageProvider` in `@veap/storage`.

### Patch Changes

- [`4dfffa6`](https://github.com/veapjs/veap/commit/4dfffa6d5399440cdb474e5fbdf13199d4345a92) Thanks [@codewebs-org](https://github.com/codewebs-org)! - Support isolated `Application` container and bootstrap lifecycles, align `@types/node` to v24 across packages, and expand unit test coverage for `@veap/ui` and `@veap/settings`.
- Updated dependencies [[`4dfffa6`](https://github.com/veapjs/veap/commit/4dfffa6d5399440cdb474e5fbdf13199d4345a92)]:
  - @veap/kernel@0.3.0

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

- Updated dependencies []:
  - @veap/kernel@0.1.2

## 0.1.1

### Patch Changes

- Fix native Node.js ESM module resolution, add IoC storage token, normalize local file URLs, and add comprehensive test coverage:
  - Fix missing `.js` extensions across all relative module imports/exports in `src/` and `tests/` ensuring full compliance with native Node.js ESM loaders (`ERR_MODULE_NOT_FOUND` resolution).
  - Add explicit subpath exports (`./providers/local`, `./types`) in `package.json`.
  - Export `STORAGE_SERVICE` DI injection token (`Token<IStorageService>`) and `IStorageService` interface in `src/types.ts`.
  - Register both `StorageService` and `STORAGE_SERVICE` alias token in `StorageServiceProvider`.
  - Add `storageService.getDefaultProviderId()` method to inspect the currently configured default storage driver.
  - Normalize uploaded file URLs in `LocalFileProvider` to always guarantee a leading slash (`/`), avoiding client-side workarounds.
  - Convert `LocalFileProvider` file operations (`mkdir`, `writeFile`, `unlink`) to asynchronous `fs.promises` to avoid blocking the Node.js event loop on file I/O.
  - Add comprehensive test suite in `tests/storage-service.test.ts` covering multi-provider management, fallback handling, IoC container binding, and automatic boot configuration (increasing test count from 4 to 9 passing tests).
- Updated dependencies []:
  - @veap/kernel@0.1.1

## 0.1.0

### Minor Changes

- Initial public scaffold of the Veap storage.
