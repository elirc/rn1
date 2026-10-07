# Verification scope and reproduction

## What the focused suite targets

The suite in [profile-unblock.test.mjs](../social-app/tests/crud-upskill/profile-unblock.test.mjs) targets `useProfileUnblockMutation` in [profile.ts](../social-app/src/state/queries/profile.ts) (lines 575-596) and the real blocked-query key in [my-blocked-accounts.ts](../social-app/src/state/queries/my-blocked-accounts.ts) (line 12). It executes the exact extracted hook source with controlled dependencies. Four runtime cases cover success, signed-out rejection, remote-failure identity and delayed completion. A modeled runner (test line 32) calls `onSuccess` only after `mutationFn` resolves; React and TanStack Query are not mounted.

## Reproduction command

From `social-app`, the recorded command is:

```text
yarn --ignore-engines run test:crud-upskill
```

The script (`package.json:47`) runs `node --experimental-vm-modules --test tests/crud-upskill/profile-unblock.test.mjs`. The flag is needed because [load-typescript.mjs](../social-app/tests/crud-upskill/load-typescript.mjs) uses `vm.SourceTextModule` and `vm.SyntheticModule`; the test also relies on `stripTypeScriptTypes` from `node:module`.

The project declares `"node": ">=24.15.0"` (`package.json:5-7`). According to the recorded evidence, the run used Node 22.16 with Yarn's engine override, and an earlier attempt without the override was rejected by Yarn before any test ran. That is not evidence of native application compatibility, nor of a successful full Jest, lint, typecheck, Expo, browser or mobile run. No translation extraction or compilation was performed.

## Preserved originals

[snapshots](snapshots) holds `profile.ts.original.txt` and `package.json.original.txt`. Diffing each against the live file shows one added line in `profile.ts` (line 591, the invalidation) and one added script in `package.json` (line 47). Nothing else in the application changed.

## What is and is not proven

| Claim | Status |
|---|---|
| Delete is called with `{repo: currentAccount.did, rkey}` | Asserted (test line 40) |
| Success invalidates exactly `['my-blocked-accounts']` | Asserted (line 41), key from production source |
| Feed reset receives target DID and 1000 | Asserted (line 42) |
| Signed-out rejects before any call | Asserted (lines 46-47) |
| Remote error propagates by identity, no effects | Asserted (lines 51-52) |
| No effects before the delete resolves | Asserted (line 57) |
| TanStack actually refetches after invalidation | **Not tested** |
| Blocked Accounts screen removes the row | **Not tested** |
| Optimistic shadow and settle callback (`profile.ts:526-550`) | **Not tested** — queue not executed |
| Real `AtUri` parsing | **Not tested** — double at test line 26 |
| Session-switch safety, retry, idempotency | **Not tested** |

The agent, session, URI parser, query client and feed-reset collaborators are adapters. The suite therefore proves callback arguments and ordering, not a successful server commit, a query refetch, a rendered removal, session-switch safety or durable retry behaviour.

## Astra execution evidence

[results.json](evidence/results.json) records one check: the command above, exit code 0, `"executedTests": 4`, `"passed": true`, started `2026-09-22T02:20:53Z`, about 19 seconds elapsed. Its `cwd` is a staging directory on the original machine, not this clone. The `log` field names `crud-b04-astra-runtime3.log`, but that log file is **not included in this repository** (`evidence/` contains only `results.json`), so the per-test terminal output cannot be inspected here. Treat the JSON as the recorded summary and re-run the command if you need first-hand output.

## Re-verification checklist

**Goal:** confirm the lesson's claims against your own checkout.

**Check:**
1. `git diff --no-index astraupskill/snapshots/profile.ts.original.txt social-app/src/state/queries/profile.ts` shows one `+` line.
2. `social-app/package.json` line 47 contains `test:crud-upskill`.
3. On a Node version satisfying `>=24.15.0`, the script runs without `--ignore-engines` and `node:test` reports 4 passing tests.
4. Revert line 591 locally; the success case (test line 41) and the pending case (line 58) fail, the other two still pass.
