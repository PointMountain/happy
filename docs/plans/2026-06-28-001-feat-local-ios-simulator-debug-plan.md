---
title: Local iOS Simulator Debugging - Plan
type: feat
date: 2026-06-28
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
execution: code
product_contract_source: ce-plan-bootstrap
---

# Local iOS Simulator Debugging - Plan

## Goal Capsule

| Field | Value |
|---|---|
| Objective | Make the Happy app reproducibly debuggable on a local Xcode iOS simulator from this fork before app PRs are opened. |
| Authority | User request, repo `AGENTS.md`, `docs/CONTRIBUTING.md`, `packages/happy-app/package.json`, `environments/environments.ts`, installed Expo CLI help. |
| Execution profile | Code change in the Happy monorepo, focused on local developer workflow and verification. |
| Stop conditions | Stop if the app must commit generated native `ios/` or `android/` directories or if production bundle identifiers or release profiles must change. Do not claim simulator proof when Xcode/iOS simulator verification is unavailable; record the concrete blocker instead. |
| Tail ownership | `ce-work` implements the plan, runs repo verification, records any simulator limitation, and leaves the branch ready for PR review. |

---

## Product Contract

### Summary

Happy already has an Expo app and a local environment manager, but the iOS simulator workflow is not explicit enough for repeated app-feature validation.
This work makes the development variant installable and reopenable on an Xcode simulator against a local Happy server, while keeping generated native projects out of git.

### Problem Frame

The current `happy-app` scripts expose `ios:dev`, and `docs/CONTRIBUTING.md` says it runs the iOS simulator.
The local environment manager also exposes `pnpm env:ios`, but it delegates to the generic `pnpm ios` path and does not document the distinction between native rebuild/install and JS-only dev-client reuse.
Developers need a repeatable path after every app change: run or reuse the local server, open the development app in the simulator, confirm it points at that server, and gather proof before opening a PR.

### Requirements

**Local iOS debug workflow**

- R1. Provide a documented command that builds or installs the development variant on an Xcode iOS simulator with Metro on the selected Expo port.
- R2. Provide a documented JS-only command that reopens an already-installed development client on the simulator without forcing a native rebuild.
- R3. Preserve the development variant identity from `app.config.js`: `Happy (dev)` and `com.slopus.happy.dev`.

**Local environment integration**

- R4. Ensure env-managed iOS runs use the current Happy environment's `EXPO_PUBLIC_HAPPY_SERVER_URL`, `EXPO_PUBLIC_LOG_SERVER_URL`, dev auth variables, and Expo port.
- R5. Keep the existing `pnpm env:server`, `pnpm env:web`, `pnpm env:cli`, and Android behavior intact.

**Repository hygiene and verification**

- R6. Do not commit generated native `ios/` or `android/` directories.
- R7. Add focused tests for any new command-shaping logic so script behavior is checked without running Xcode in unit tests.
- R8. Update contributor/developer documentation so a developer can choose rebuild vs reuse and know what local proof to attach to a PR.
- R9. Ensure documentation warns that PR proof must not expose `EXPO_PUBLIC_DEV_TOKEN`, `EXPO_PUBLIC_DEV_SECRET`, `env.sh`, or other local credentials.

### Acceptance Examples

- AE1. Given a current authenticated environment, when a developer runs the env-managed iOS rebuild command, the app starts as the development variant and reads the local server URL from the environment.
- AE2. Given the development client is already installed and native dependencies/config have not changed, when a developer runs the JS-only command, Metro opens that client on the configured port without a native rebuild.
- AE3. Given the branch is reviewed, generated native folders are absent from the diff and only scripts, tests, and docs are committed.

### Scope Boundaries

- In scope: app package scripts, a small script/helper when needed, env manager command routing, focused tests, and docs for the local simulator workflow.
- Out of scope: EAS build changes, App Store signing, production bundle identifier changes, Android workflow redesign, and committing generated native projects.
- Deferred to Follow-Up Work: CI-backed iOS simulator builds on macOS runners; this repo's current app CI is TypeScript-only on Ubuntu.

---

## Planning Contract

### Key Technical Decisions

- KTD1. Split native rebuild from JS-only reuse. `expo run:ios` is the right rebuild/install path, while `expo start --dev-client --ios` is the right reuse path after the native development client already matches the current native code.
- KTD2. Let the env manager supply local server and port state. `environments/environments.ts` already builds `EXPO_PUBLIC_HAPPY_SERVER_URL`, `EXPO_PUBLIC_LOG_SERVER_URL`, dev auth variables, and `EXPO_PORT`; the iOS path should consume those rather than introduce a second config source.
- KTD3. Keep command construction testable without Xcode. Unit tests should assert generated Expo arguments and environment defaults; the actual simulator build remains a local verification gate because CI runs on Ubuntu.
- KTD4. Preserve Expo prebuild hygiene. `expo run:ios` may generate native folders locally, but the committed change must not include generated `ios/` or `android/` directories.

### High-Level Technical Design

```mermaid
flowchart TB
  Dev["Developer command"] --> Env{"Env-managed?"}
  Env -->|yes| EnvMgr["environments/environments.ts builds local URLs, auth, EXPO_PORT"]
  Env -->|no| AppScript["happy-app script reads shell env defaults"]
  EnvMgr --> AppScript
  AppScript --> Mode{"Mode"}
  Mode -->|native rebuild/install| RunIos["expo run:ios --port <port>"]
  Mode -->|JS-only reuse| StartDevClient["expo start --dev-client --ios --port <port>"]
  RunIos --> Simulator["Xcode iOS simulator"]
  StartDevClient --> Simulator
  Simulator --> LocalServer["Local Happy server via EXPO_PUBLIC_HAPPY_SERVER_URL"]
```

### Assumptions

- The development workflow targets macOS machines with Xcode and an iOS simulator installed.
- The repository should continue to use pnpm workspaces only.
- `packages/happy-app` remains an Expo managed/prebuild app with generated native directories kept local.
- Local simulator proof is a developer gate and PR artifact, not a new CI requirement in this change.

### Sources and Research

- `packages/happy-app/package.json` already defines `ios`, `ios:dev`, `start:dev`, `prebuild`, and Expo SDK 55 dependencies.
- `packages/happy-app/app.config.js` defines `APP_ENV` variants and the development bundle identifier.
- `environments/environments.ts` already creates local server URL, log server URL, dev auth, and Expo port variables.
- `docs/CONTRIBUTING.md` documents `pnpm --filter happy-app ios:dev` and local server setup but not rebuild vs dev-client reuse.
- Installed Expo CLI help confirms `expo run:ios --port`, `expo start --dev-client --ios --port`, and `expo prebuild --platform ios --clean` are available in the current toolchain.

---

## Implementation Units

### U1. Add Testable Local iOS Command Builder

- **Goal:** Add a small app-side script/helper that centralizes local iOS debug command construction for rebuild/install and JS-only reuse.
- **Requirements:** R1, R2, R3, R7.
- **Dependencies:** None.
- **Files:** `packages/happy-app/sources/scripts/localIos.ts`, `packages/happy-app/sources/scripts/localIos.test.ts`, `packages/happy-app/package.json`.
- **Approach:** Export pure command-building functions that read `EXPO_PORT` with a default of `8081`, preserve `APP_ENV=development` through the package script, pass through extra simulator/device flags, and expose two modes: native run and dev-client Metro reuse.
- **Patterns to follow:** `packages/happy-app/sources/scripts/parseChangelog.ts` for colocated TS scripts; `packages/happy-app/vitest.config.ts` for test inclusion.
- **Test scenarios:** Covers AE2. With no `EXPO_PORT`, the run mode returns `expo run:ios --port 8081`; with `EXPO_PORT=19001`, it returns the selected port; with extra device flags, it preserves them after the generated defaults; reuse mode returns `expo start --dev-client --ios --port <port>`.
- **Verification:** The new script tests pass without launching Xcode, and `package.json` exposes clear commands for rebuild and reuse.

### U2. Wire Env Manager to the Local iOS Workflow

- **Goal:** Make `pnpm env:ios` use the development iOS workflow with the current environment's server/auth/port variables, and add an env-managed JS-only reuse command.
- **Requirements:** R1, R2, R4, R5.
- **Dependencies:** U1.
- **Files:** `environments/environments.ts`, `package.json`.
- **Approach:** Route the existing iOS env command through the new app-side development run script, add a sibling env command for dev-client reuse, and keep Android/web/server/CLI routing unchanged.
- **Patterns to follow:** Existing `commandRun` service switch in `environments/environments.ts`; existing root `env:*` script naming in `package.json`.
- **Test scenarios:** Covers AE1 and AE2. With a mocked or inspected command path, `ios` resolves to the development run script and inherits `EXPO_PUBLIC_HAPPY_SERVER_URL`; the reuse command resolves to the dev-client start script and inherits the same env; unknown services still fail through the existing default.
- **Verification:** TypeScript accepts the env manager changes, command help lists both iOS paths, and the old Android/web commands still have the same script targets.

### U3. Document Rebuild, Reuse, and PR Proof

- **Goal:** Teach contributors and future agents how to locally debug app changes on the iOS simulator before opening a PR.
- **Requirements:** R6, R8, R9.
- **Dependencies:** U1, U2.
- **Files:** `docs/CONTRIBUTING.md`, `.agents/skills/dev/SKILL.md`.
- **Approach:** Update the mobile app section with the normal sequence: create or reuse an authenticated env, use native rebuild only when the dev client is missing or native config/dependencies changed, use JS-only reuse for ordinary app code changes, attach simulator proof to PRs, and redact local credentials from logs or screenshots.
- **Patterns to follow:** Existing concise command blocks in `docs/CONTRIBUTING.md`; existing Happy monorepo command summaries in `.agents/skills/dev/SKILL.md`.
- **Test scenarios:** Test expectation: none -- documentation-only change.
- **Verification:** Documentation names the exact commands, says generated native folders stay uncommitted, warns against leaking local dev credentials, and matches the scripts added in U1/U2.

### U4. Run Local Verification and Diff Hygiene

- **Goal:** Prove the workflow is usable enough for local PR gating and leave no generated native artifacts in the diff.
- **Requirements:** R6, R7, R8.
- **Dependencies:** U1, U2, U3.
- **Files:** `packages/happy-app/sources/scripts/localIos.test.ts`, `docs/CONTRIBUTING.md`.
- **Approach:** Run script unit tests and app typecheck. If Xcode is available, run a simulator smoke command far enough to prove the development iOS path starts or report the concrete environment blocker. Inspect the diff for generated native directories before handoff.
- **Patterns to follow:** `docs/CONTRIBUTING.md` requires proof that app changes work in a real running app; `.github/workflows/typecheck.yml` uses `pnpm --filter happy-app typecheck` as the CI gate for app changes.
- **Test scenarios:** Covers AE3. Unit tests pass for command generation; typecheck passes; generated `packages/happy-app/ios/` and `packages/happy-app/android/` are absent from staged changes.
- **Verification:** Verification output records test/typecheck results and either simulator smoke success or an explicit Xcode/simulator blocker.

---

## Verification Contract

| Gate | Command | Applies to | Done Signal |
|---|---|---|---|
| Script unit tests | `pnpm --filter happy-app exec vitest run sources/scripts/localIos.test.ts` | U1, U2 | Command builder behavior passes without launching Xcode. |
| App typecheck | `pnpm --filter happy-app typecheck` | U1, U2 | TypeScript completes with no errors. |
| Expo command sanity | `pnpm --filter happy-app exec expo run:ios --help` and `pnpm --filter happy-app exec expo start --help` | U1 | Installed Expo CLI still supports the command flags used by the scripts. |
| Optional simulator smoke | `pnpm env:ios` or the app-side rebuild command on a macOS/Xcode machine | U2, U4 | Development variant starts or the blocker is recorded with the failing tool output. |
| Diff hygiene | `git status --short` plus targeted diff inspection | All units | No generated native folders or unrelated files are included. |

---

## Definition of Done

- The branch exposes a repeatable iOS simulator development workflow for the Happy app's development variant.
- Env-managed iOS commands use the current environment's local server URL, log server URL, dev auth values, and Expo port.
- Developers can choose native rebuild/install or JS-only dev-client reuse from documented commands.
- Generated native folders remain uncommitted.
- Focused unit tests and `happy-app` typecheck pass, with simulator smoke attempted when the local Xcode environment allows it.
- Documentation and `.agents/skills/dev/SKILL.md` match the implemented command names.
- Any abandoned experimental script or generated artifact is removed before commit.
