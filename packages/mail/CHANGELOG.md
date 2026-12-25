# @veap/mail

## 0.2.1

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.5.0

## 0.2.0

### Minor Changes

- Add `ResendMailService` transport (`MAIL_TRANSPORT=resend`) using the Resend REST API.

## 0.1.12

### Patch Changes

- Updated dependencies []:
  - @veap/kernel@0.4.0

## 0.1.11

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

- Pure transport layer refactoring in `@veap/mail`:
  
  - **Decoupled domain auth logic**: Removed `translator.ts`, global translator factory singletons, and domain-specific auth notification functions (`sendVerifyEmail`, `sendResetPassword`, `sendRecoveryCode`, `send2FACode`), which are now owned by `@veap/auth`.
  - **Pure transport contract**: Standardized `@veap/mail` as a pure transport provider exposing `IMailer`, `NodemailerMailService`, `ConsoleMailService`, `mailContext`, and `sendMail(message: MailMessage)`.
  - **Provider naming standardization**: Standardized `MailServiceProvider` class name with backward-compatible alias.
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

- Audit and modernization of `@veap/mail`:
  - Native Node.js ESM compliance: added explicit `.js` extensions across all internal imports and exports to prevent `ERR_MODULE_NOT_FOUND` resolution errors in standard Node.js module loaders.
  - IoC & Port Tokens: strongly typed `MAILER` as `Token<IMailer>` from `@veap/kernel` and added `MAIL_SERVICE` alias for unified dependency injection.
  - Template interpolation bug fix: fixed issue where default translation factory dropped placeholder parameters (e.g. `{code}`, `{recoveryCode}`) after `CommunicationServiceProvider.boot()`.
  - Flexible SMTP & Transport configuration: added support for standard SMTP server properties (`MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_IGNORE_TLS`, `MAIL_FROM_NAME`) in `NodemailerMailService` and robust fallback to `process.env` when `ConfigService` is not registered in IoC container.
  - Module Augmentation & Composition: added `ApplicationBuilder.prototype.withMail()` and `ApplicationBuilder.prototype.withCommunication()`, and augmented `VeapConfig` with `mail?: MailConfig`.
  - Test coverage expanded: added integration test coverage for bootstrap lifecycle, parameter interpolation, custom transports, and `ApplicationBuilder` fluent configuration.
- Updated dependencies []:
  - @veap/kernel@0.1.1

## 0.1.0

### Minor Changes

- Initial public scaffold of the Veap mail.
