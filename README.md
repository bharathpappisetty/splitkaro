# SplitKaro

Make managing group expenses extremely simple, even when users don't have internet connectivity.

Offline-first group expense splitter for Android (Vue 3, Quasar, TypeScript, Capacitor, local SQLite).
No account, no backend, no network needed for core use.

## Documentation

The agreed baseline lives in [`docs/`](docs/):

- [`01-SplitKaro-Requirements-PRD.md`](docs/01-SplitKaro-Requirements-PRD.md): product requirements and financial rules.
- [`02-SplitKaro-UX-Design-Specification.md`](docs/02-SplitKaro-UX-Design-Specification.md): screens and interaction design.
- [`03-SplitKaro-Technical-Architecture.md`](docs/03-SplitKaro-Technical-Architecture.md): architecture, data model and build plan.

## Architecture

```
Pages / Components (Quasar)
        |
Pinia stores / application use cases
        |
Domain (pure TypeScript: money, splits, balances, settlements)   <- src/domain
        |
Repository interfaces -> SQLite implementations                  <- src/repositories
        |
Capacitor SQLite plugin (Android)
```

`src/domain` must not import Vue, Quasar, Pinia, Capacitor, SQLite or other app layers.
ESLint enforces this boundary (`no-restricted-imports` in `eslint.config.js`).

Money is stored and calculated as integer minor units (`bigint` in the domain), never as floating point.

## Commands

| Command              | Purpose                                                     |
| -------------------- | ----------------------------------------------------------- |
| `npm install`        | Install dependencies                                        |
| `npm run dev`        | Run the web app in the browser                              |
| `npm test`           | Run unit tests (Vitest)                                     |
| `npm run typecheck`  | Type-check with vue-tsc                                     |
| `npm run lint:check` | Prettier check and ESLint                                   |
| `npm run build`      | Production web build (`dist/spa`)                           |
| `npm run cap:sync`   | Build the Android project and APK via Quasar Capacitor mode |

## Requirements

- Node.js 24 or later (Capacitor 9 CLI requirement).
- JDK 21.
- Android SDK (set `ANDROID_HOME` or `ANDROID_SDK_ROOT`) for Android builds.

## Pinned versions

Capacitor 9.2.0, `@capacitor-community/sqlite` 8.1.1, Quasar 2.36 (`@quasar/app-vite` 3.10), TypeScript 5.9.
Versions are exact in `package.json` and `src-capacitor/package.json`. Upgrade deliberately, not via ranges.

## Status

Phase 1 (foundation) is complete: Quasar app shell, theme tokens (light/dark/system), navigation,
placeholder screens, Capacitor Android shell. Domain logic and persistence are the next phases.
