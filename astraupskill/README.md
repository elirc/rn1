# Deleting a block and refreshing its read model

This lesson follows one unblock operation through the Bluesky social-app source in [social-app](../social-app). The remote block record is deleted through an AT Protocol agent, while the Blocked Accounts screen reads a separate cached query. Before this change, a successful block invalidated that query but a successful unblock only reset profile feeds. The unblocked account could therefore remain in the cached blocked-list data until something else refreshed it (for example a pull-to-refresh on the screen).

The correction adds one line to the success callback of `useProfileUnblockMutation` in [profile.ts](../social-app/src/state/queries/profile.ts) (line 591). It reuses the existing query-key function `RQKEY` from [my-blocked-accounts.ts](../social-app/src/state/queries/my-blocked-accounts.ts) (lines 11-12, imported into `profile.ts` at line 46 as `RQKEY_MY_BLOCKED`), so the writer and the reader share one cache identity. The pre-change source and package metadata are preserved in [snapshots](snapshots); a `diff` of `snapshots/profile.ts.original.txt` against the live file shows exactly one added line, and the package diff shows exactly one added script.

## What you are studying

Treat this as CRUD across two representations:

| Representation | Where it lives | Who changes it |
|---|---|---|
| The block record (authoritative) | The signed-in user's AT Protocol repository, collection `app.bsky.graph.block` | `agent.app.bsky.graph.block.create` / `.delete` in `profile.ts` lines 563 and 585 |
| The blocked-accounts list (read model) | TanStack Query cache under key `['my-blocked-accounts']` | `useMyBlockedAccountsQuery` in `my-blocked-accounts.ts` lines 15-35, read by `ModerationBlockedAccounts.tsx` line 38 |
| The per-profile "am I blocking them?" flag (overlay) | The profile shadow map in `src/state/cache/profile-shadow.ts` | `updateProfileShadow` (line 196), called by the mutation queue in `profile.ts` lines 528, 537, 545 |

The bug lived in the gap between row one and row two. Row three is the reason the bug was easy to miss: the shadow overlay flips the per-profile `viewer.blocking` field immediately, so a profile card can *look* unblocked while the list it sits in still contains it.

## Reading order

1. [01-CODEBASE-MAP](01-CODEBASE-MAP.md) — every file and line on the unblock path, with a call graph.
2. [02-CONCEPTS](02-CONCEPTS.md) — write vs. read model, invalidation, optimistic shadow, per-account cache.
3. [03-WORKED-CHANGE](03-WORKED-CHANGE.md) — the one-line patch, why it is shaped that way, and what it deliberately does not do.
4. [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) — how the VM-based harness extracts the production hook and what it can and cannot prove.
5. [05-PRACTICE](05-PRACTICE.md) — exercises with a Goal and a concrete **Check** each. Attempt them before reading the next file.
6. [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) — answers, a scoring rubric, and senior-review findings with file:line.
7. [07-TRACE-LAB](07-TRACE-LAB.md) — timelines for success, failure, rapid toggling and account switching.
8. [VERIFICATION](VERIFICATION.md) — exactly what was executed, on which runtime, and what remains unverified.

## Evidence boundary

The portable [test](../social-app/tests/crud-upskill/profile-unblock.test.mjs) executes the extracted production hook source and the real blocked-query key with explicit adapters. It does not mount React and does not run TanStack Query's cache engine. Invalidation *requests* a refresh; nothing in this lesson proves that a network refetch succeeded or that a rendered list changed. Keep that distinction in every answer you write.

## Goal / Check for the whole lesson

**Goal:** be able to explain, with file:line citations, why a successful remote delete did not update the Blocked Accounts screen, and why the fix is an invalidation rather than a cache edit.

**Check:** without opening the docs, write the three cache effects that follow a successful unblock (shadow update in `useProfileBlockMutationQueue`, blocked-list invalidation, feed reset) and name the file and line where each one is triggered. Compare against `profile.ts` lines 528, 591 and 592.
