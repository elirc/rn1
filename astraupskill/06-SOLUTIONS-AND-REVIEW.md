# Answers and review criteria

Paths are relative to `social-app/`.

## Solutions

**Exercise 1.** The delete arguments are `{repo: 'did:alice', rkey: 'block-7'}` (`profile.ts:585-588`). Alice owns the block record because blocks are records in the *blocker's* repository; Bob is only its `subject` (compare the create call at lines 563-566). The feed reset receives `(queryClient, 'did:bob', 1000)` (line 592). The invalidation key is `['my-blocked-accounts']`, independent of Bob.

**Exercise 2.** At t1 (pending): `deletes = 1`, `invalidations = 0`, `resets = 0` — the delete call is recorded synchronously when `mutationFn` starts, but no success effects have run (test lines 56-57). At t3 after resolution: `1 / 1 / 1` (line 58). On rejection: `1 / 0 / 0`, and the caller receives the *same* error object, not a wrapper (line 51). The signed-out case rejects earlier still, with `0 / 0 / 0` (line 47). These describe the modeled lifecycle only.

**Exercise 3.** The Blocked Accounts screen reads `['my-blocked-accounts']` (`my-blocked-accounts.ts:12`, used at line 24). `['profile', did]` is exactly the key of `useProfileQuery` (`profile.ts:54-55`, used at line 80), so the proposed patch would refetch Bob's profile and leave the stale list row in place. A name like "profile" matching a variable called `profile` is not evidence of a matching cache identity.

**Exercise 4.** The profile header reads a shadowed profile, so `blockingUri: undefined` written at `profile.ts:546` updates it immediately. The Blocked Accounts row is also shadowed — `findProfilesInCache` includes the blocked list (`profile-shadow.ts:246`) and `mergeShadow` overrides `viewer.blocking` (line 224) — but the row itself stays in `data.pages[].blocks`. Before the fix nothing refetched that query after unblock, so the row persisted (with an overlaid "not blocking" field) until pull-to-refresh or remount.

**Exercise 5.** Tap 1 queues `{isOn: true}`; `processQueue` starts with `confirmedState = undefined` and calls `runMutation(undefined, true)`, which awaits the create. Tap 2 queues `{isOn: false}` while tap 1 is active; `processQueue` returns early (lines 40-44). When the create resolves, `confirmedState` becomes the new URI (line 62) and the loop picks up tap 2, calling `runMutation(<new uri>, false)` — that is how the unblock learns which record to delete. If tap 3 (`true`) arrives while tap 2 is still *queued* (not active), `queueToggle` rejects tap 2's promise with `AbortError` and replaces it (lines 78-81). When tap 1 settles, the loop takes tap 3 with `prevTask` = tap 1; both have `isOn === true`, so the skip branch runs (lines 54-58). Read line 56 carefully: it calls `prevTask.reject(...)` — rejecting tap 1, whose promise already resolved (a no-op) — and `continue`s without resolving or rejecting tap 3. Net server effect: one block. Net promise effect: tap 3's promise never settles (see senior finding 7).

**Exercise 6.** `confirmedState` was seeded from `initialState` (line 47), the block URI. The failing `runMutation` never assigns it (line 62 throws), so `finally` calls `onSuccess(<original uri>)` and `profile.ts:528-530` writes the original `blockingUri` back — the optimistic unblock is visually rolled back. The invalidation at line 591 is not issued, because the mutation's own `onSuccess` only runs after a resolved delete.

**Exercise 7.** Each account gets a fresh `QueryClient` created inside a component keyed by `currentDid` (`react-query.tsx:155`, `:177`). The mutation captured A's `queryClient` via `useQueryClient()` at `profile.ts:578`, so its `onSuccess` invalidates A's discarded client; B's cache is untouched. The delete itself was issued with A's `currentAccount.did` captured at line 576. Proving this requires a mounted test that switches accounts mid-request; reading the code only establishes the expected behaviour.

**Exercise 8.** A strong answer names a real `QueryClient`, seeds `['my-blocked-accounts']` with a page containing `did:bob`, renders the screen, resolves the delete double, serves a second page without `did:bob`, and asserts the `blockedAccount-*` rows. In the failing-refetch variant, `retry: false` (`react-query.tsx:131`) means one attempt; because cached data exists, `isEmpty` (`ModerationBlockedAccounts.tsx:39`) is false and the stale list remains — the error screen at lines 103-108 only renders for an empty list. That is a read-reconciliation problem, not a rolled-back write.

**Exercise 9.** Lines 52 and 63 log "Failed to refresh my muted accounts" and "Failed to load more of my muted accounts" on the *blocked* accounts screen — evidently copied from the muted screen. Correct to "blocked". Misleading logs send an on-call engineer to the wrong query.

## Rubric

Award two points each (10 total) for: correct repository identity; correct target identity; pending/rejected ordering with negative assertions; query-key reasoning grounded in the key definition; honest evidence boundaries. For Exercise 8, require a real cache engine and rendered-row observation before awarding "UI coverage".

## Senior-review findings

1. **Fixed — asymmetric success effects.** `useProfileBlockMutation.onSuccess` invalidated the blocked list (`profile.ts:569`) but `useProfileUnblockMutation.onSuccess` did not (now line 591). Generalise: any pair of inverse mutations should share invalidations; mute/unmute already do (lines 478, 491).
2. **Misleading callback name.** `useToggleMutationQueue` invokes `onSuccess` from `finally` (`src/lib/hooks/useToggleMutationQueue.ts:68-72`). It is a settle hook. Consumers that put success-only side effects there (for example the conversation-list invalidation at `profile.ts:531`) run them after failures too. Harmless here, but worth renaming or documenting.
3. **Ambiguous failure not reconciled.** If `block.delete` commits server-side but the response is lost, the queue restores the "blocked" shadow (Exercise 6) and the list is not invalidated. A refetch-on-error policy for the blocked list would converge the UI; no such policy exists in this file.
4. **Copy-paste log strings.** `ModerationBlockedAccounts.tsx:52` and `:63` mention "muted accounts" on the blocked screen.
5. **Substring match in feed reset.** `resetProfilePostsQueries` uses `queryKey[1]?.includes(did)` (`post-feed.ts:637`). Matching by substring on a feed descriptor string is broad; it relies on DIDs not being substrings of unrelated descriptors. Worth a comment or a structured key.
6. **Test parses with a simplified `AtUri`.** The double takes the last path segment (`profile-unblock.test.mjs:26`). A malformed block URI would behave differently under the real parser; the harness cannot catch that.

7. **Skip branch settles the wrong task (reading, not executed).** In `useToggleMutationQueue.ts:54-58`, when two consecutive tasks request the same state, the code rejects `prevTask` — already settled at line 63 or 65 — and `continue`s, leaving `nextTask`'s promise pending forever. Several callers `await` these promises (`src/components/PostControls/PostMenu/PostMenuItems.tsx:425`, `src/screens/Messages/ConversationSettings/MemberMenu.tsx:103` and `:116`), so the Block / Unblock / Block-within-one-request sequence from Exercise 5 would leave such a handler suspended. The likely intent is `nextTask.resolve(confirmedState)` (or reject). Confirm with a unit test of the hook before filing.

Request a separate policy for session changes and ambiguous network failures rather than claiming this one-line fix solves them.
