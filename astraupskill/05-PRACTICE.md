# Predict, debug, and extend

Work each exercise on paper before opening [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md). Every exercise has a **Goal** and a **Check** — a concrete thing you can compare against code or the solutions file.

## Exercise 1 — Delete arguments

Current account `did:alice`, target `did:bob`, block URI `at://did:alice/app.bsky.graph.block/block-7`.

**Goal:** trace identities through `useProfileUnblockMutation` (`social-app/src/state/queries/profile.ts:575-596`).

**Check:** write the exact object passed to `agent.app.bsky.graph.block.delete`, the arguments `resetProfilePostsQueries` receives, and the invalidation key. Explain in one sentence why `did:bob` is not the `repo`.

## Exercise 2 — Timeline with a pending promise

**Goal:** separate "request sent" from "request committed".

**Check:** draw a timeline where the API promise is pending at t1, resolved at t2, and cache effects run at t3. State the number of entries in each harness ledger (`deletes`, `invalidations`, `resets`) at t1 and t3. Repeat for a rejection at t2, stating what the caller receives (compare with `profile-unblock.test.mjs:49-53`).

## Exercise 3 — Review a wrong key

A proposed patch invalidates `['profile', did]` instead of `RQKEY_MY_BLOCKED()`.

**Goal:** judge a fix by query identity, not by name similarity.

**Check:** cite the key the Blocked Accounts screen reads (`my-blocked-accounts.ts:12`, consumed at `ModerationBlockedAccounts.tsx:38`) and state whether the patch removes the stale row. Then find what key family `useProfileQuery` actually uses (`profile.ts:54-55`, consumed at line 80) and say what the proposed invalidation *would* refresh instead.

## Exercise 4 — Overlay vs. row

**Goal:** explain why the bug could go unnoticed in manual testing.

**Check:** list the two places a user could look after unblocking (profile header and Blocked Accounts list), and for each say whether the shadow written at `profile.ts:546` changes what they see, citing `profile-shadow.ts:246` and `:224`. State which one still showed stale data before the fix and in what form (a row that is present, but whose `viewer.blocking` is overlaid).

## Exercise 5 — Rapid toggle

The user taps Block, then Unblock before the block request returns. Initial state: not blocking (`initialState` undefined).

**Goal:** read `useToggleMutationQueue` (`src/lib/hooks/useToggleMutationQueue.ts`).

**Check:** list, in order, every `runMutation` call with its `prevState` argument, and say where the unblock gets the block URI it deletes (line 62). Then add a third tap (Block again) arriving while the unblock task is still only *queued*, and say which promise is rejected with `AbortError` (lines 78-80).

## Exercise 6 — Failure and the settle callback

**Goal:** confirm what the user sees when unblock fails.

**Check:** with `block.delete` rejecting, state the value of `confirmedState` when `finally` runs (`useToggleMutationQueue.ts:47`, `:62`, `:68-69`) and therefore the `blockingUri` written back into the shadow by `profile.ts:528-530`. Is the blocked-list invalidation at line 591 issued?

## Exercise 7 — Switching accounts mid-request

**Goal:** reason about cache scope from the provider.

**Check:** the user starts an unblock on account A and switches to account B before it resolves. Using `src/lib/react-query.tsx:151-156` and `:177`, say which `QueryClient` the `onSuccess` at `profile.ts:591` invalidates, and whether B's blocked list is affected. Name what you would need to observe to prove it (a mounted test, not a reading).

## Exercise 8 — Design a mounted integration test

**Goal:** close the evidence gap the harness leaves open.

**Check:** write a test plan that includes: a real `QueryClient`; a seeded first page containing `did:bob`; a successful delete double; a controlled second `getBlocks` response without `did:bob`; and an assertion on rendered rows (for example `testID` values `blockedAccount-N` from `ModerationBlockedAccounts.tsx:80`). Add a variant where the refetch fails and say what the screen shows given `retry: false` (`react-query.tsx:131`). Keep this design separate from anything executed.

## Exercise 9 — Spot the copy-paste

**Goal:** practise a reviewer's reading of adjacent code.

**Check:** read `ModerationBlockedAccounts.tsx:47-65` and find two log messages that describe the wrong screen. Write the corrected strings and say why such drift matters when triaging production logs.

## Scoring

Score each answer on identity tracing, operation order, negative assertions and evidence limits (two points each, see the rubric in the next file). Keep design extensions separate from executed checks.
