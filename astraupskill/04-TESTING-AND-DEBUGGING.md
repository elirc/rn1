# Control the remote completion boundary

## How the harness works

The [test](../social-app/tests/crud-upskill/profile-unblock.test.mjs) is a dependency-free `node:test` file. Walk it top to bottom:

| Lines | What happens |
|---|---|
| 10-13 | Reads `src/state/queries/profile.ts` as text and slices from `function useProfileUnblockMutation()` up to `async function whenAppViewReady(`. The `assert.ok` fails loudly if either marker moves or is renamed. |
| 14 | `stripTypeScriptTypes` (from `node:module`) removes type annotations so the slice is plain JavaScript. |
| 15-18 | `loadTypeScript` (from [load-typescript.mjs](../social-app/tests/crud-upskill/load-typescript.mjs)) loads the **real** `my-blocked-accounts.ts` as an ES module in a VM, with stubs for `@atproto/api`, `@tanstack/react-query` and `#/state/session`. |
| 19-34 | `fixture()` builds a VM context providing `useSession`, `useQueryClient`, `useAgent`, `useMutation`, `AtUri`, `RQKEY_MY_BLOCKED` and `resetProfilePostsQueries` doubles, and records every call in `calls.deletes`, `calls.invalidations`, `calls.resets`. |
| 25 | `useMutation: options => options` — the adapter just returns the options object, so the test can call `mutationFn` and `onSuccess` directly. |
| 26 | The `AtUri` double takes the last `/` segment as `rkey`. It is a simplification of the real parser. |
| 27 | `RQKEY_MY_BLOCKED` is the real exported `RQKEY` from the loaded module, so the asserted key comes from production source. |
| 30 | `vm.runInNewContext(hookSource + ';useProfileUnblockMutation()', context)` executes the production function body. |
| 32 | `run` models the library lifecycle explicitly: `await mutationFn(variables)`, then `await onSuccess(value, variables)`. This is the test's own runner, not TanStack. |

The loader itself (`load-typescript.mjs:44-50`) refuses any import that is not stubbed, an allow-listed builtin, an `@/` alias or a relative path, throwing `Unstubbed external dependency`. That keeps hidden dependencies from sneaking into a "unit" test.

## The four cases

| Test (line) | Arrange | Assert |
|---|---|---|
| success (38-43) | default fixture | one delete `{repo: 'did:actor', rkey: 'block-1'}`; one invalidation `{queryKey: ['my-blocked-accounts']}`; one reset `{did: 'did:target', delay: 1000}` |
| signed out (44-48) | `account: null` | rejects with `/Not signed in/`; **all three ledgers empty** |
| remote error (49-53) | `deleteImpl` throws a specific `Error` | rejection is the *same object* (`e => e === failure`); one delete attempted; no invalidation, no reset |
| pending (54-59) | `deleteImpl` returns an unresolved promise | after one microtask: one delete, zero effects; after `resolve()`: one invalidation, one reset |

The pending case is the ordering proof. Without line 57's negative assertions, a buggy implementation that ran effects before awaiting the delete would still pass the success case.

## Debugging a failure

Inspect the ledgers in order — delete arguments, invalidation key, then reset DID and delay. Each suggests a different defect:

| Symptom | Likely cause | Where to look |
|---|---|---|
| `start >= 0 && end > start` assertion fails | hook renamed or `whenAppViewReady` moved | `profile.ts:575` and `:598` |
| delete `repo` is the target DID | identity mix-up | `profile.ts:586` |
| invalidations is `[]` on success | the fix was reverted | `profile.ts:591` |
| invalidation key differs | key function changed shape | `my-blocked-accounts.ts:12` |
| `Unstubbed external dependency` | `my-blocked-accounts.ts` gained an import | add a stub at test lines 15-18 |
| pending case sees effects early | effects moved before `await` | `profile.ts:585` vs `:590` |

A success assertion placed before resolving the deferred promise would hide the ordering boundary the fourth case is designed to expose.

## What the harness cannot see

- It never calls `useProfileBlockMutationQueue` or `useToggleMutationQueue`, so the optimistic shadow and the settle callback (`profile.ts:526-532`) are untested here.
- `queryClient.invalidateQueries` is a recording double; no cache is marked stale and nothing refetches.
- `resetProfilePostsQueries` is a double, so the real 1000 ms `setTimeout` (`post-feed.ts:632`) never runs.
- The real `AtUri` parser is not exercised.

## Running it

Run the dedicated script from `social-app`: `yarn --ignore-engines run test:crud-upskill` (script defined at `package.json:47`). The project declares `"node": ">=24.15.0"` (`package.json:5-7`); the recorded run used Node 22.16 with Yarn's engine override, which does not validate the native application on an unsupported Node version. See [verification](VERIFICATION.md).

## Exercises

**Goal:** prove the pending test guards ordering. **Check:** describe (do not commit) a mutant `mutationFn` that calls `queryClient.invalidateQueries` *before* `await agent...delete`. State which assertion at test line 57 would fail and why the success case at line 41 would still pass.

**Goal:** extend the ledger. **Check:** write the extra fixture field and assertion you would add to observe that `resetProfilePostsQueries` receives the same `queryClient` instance the hook obtained — then notice line 28 already asserts `client === queryClient`.
