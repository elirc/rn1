# Remote state and cached state on one timeline

Use a worksheet with columns for the remote block record, the profile shadow, and the blocked-list cache. Begin with the block present, the shadow empty, and a cached page containing its subject. Predict each row before reading the assertions in the [test](../social-app/tests/crud-upskill/profile-unblock.test.mjs). Paths below are relative to `social-app/`.

## Trace A — harness-observable lifecycle

This table contains only what the harness asserts.

| Event | Remote boundary | Local effect observed by harness | Test line |
|---|---|---|---|
| Hook created | No request | None | 30 |
| Mutation starts | Delete called with repository and record key | None | 56-57 |
| Promise pending | Result unknown | No success effects | 57 |
| Promise resolves | Double reports successful delete | Invalidate blocked-list key; reset target feeds | 58 |
| Promise rejects instead | Same error propagated | No success effects | 51-52 |
| No current account | Delete not called | No success effects | 46-47 |

The table deliberately stops at invalidation. It does not invent a completed refetch or an updated screen.

## Trace B — full app path, by reading

This trace adds the queue and shadow, which the harness does not execute. Every row cites the line that would run; none of it was observed at runtime.

| # | Code | Remote | Shadow (`blockingUri`) | Blocked-list cache |
|---|---|---|---|---|
| 1 | `queueUnblock` -> `updateProfileShadow` (`state/queries/profile.ts:545-547`) | block exists | `undefined` (optimistic) | contains target, stale |
| 2 | `queueToggle(false)` -> `processQueue` (`lib/hooks/useToggleMutationQueue.ts:75-84`, `39`) | — | — | — |
| 3 | `runMutation(initialUri, false)` (`profile.ts:508`, `516-519`) | delete in flight | — | — |
| 4 | delete resolves; mutation `onSuccess` (`profile.ts:590-593`) | gone | — | marked stale by line 591 |
| 5 | `resetProfilePostsQueries` timer (`state/queries/post-feed.ts:632`) | — | — | — (target feeds reset after ~1000 ms) |
| 6 | queue `finally` -> `onSuccess(undefined)` (`useToggleMutationQueue.ts:68-69`, `profile.ts:526-532`) | — | `undefined` (confirmed) | — |
| 7 | refetch of `['my-blocked-accounts']`, if the screen's query is active (`state/queries/my-blocked-accounts.ts:24-31`) | — | — | row disappears **only if** the response omits it |

Row 7 is conditional. Whether an invalidated query refetches immediately depends on whether something is observing it (the library's behaviour, not code in this repository); if the screen is not mounted, the stale data is replaced the next time it mounts.

## Trace C — the delete fails

| # | Code | Shadow | Blocked list |
|---|---|---|---|
| 1 | optimistic shadow (`profile.ts:546`) | `undefined` | stale (correctly still contains target) |
| 2 | `block.delete` rejects (`profile.ts:585`) | — | — |
| 3 | `nextTask.reject(e)` (`useToggleMutationQueue.ts:64-66`) | — | — |
| 4 | `finally` -> `onSuccess(initialUri)` (`profile.ts:528-530`) | original URI (rolled back) | unchanged |

Note that in this trace the list was never wrong: the server still has the block. Only the overlay moved and moved back.

## Trace D — rapid Block then Unblock (starting unblocked)

| # | Event | `confirmedState` | Server |
|---|---|---|---|
| 1 | `queueBlock`: shadow `'pending'` (`profile.ts:538`), task `true` | `undefined` (line 47) | create in flight |
| 2 | `queueUnblock` while 1 active: shadow `undefined`, task `false` queued; `processQueue` returns early (lines 40-44) | `undefined` | — |
| 3 | create resolves: block `onSuccess` invalidates list (`profile.ts:569`) | new URI (line 62) | record exists |
| 4 | loop takes the unblock: `runMutation(newUri, false)` | — | delete in flight |
| 5 | delete resolves: unblock `onSuccess` invalidates list (`profile.ts:591`) | `undefined` | record gone |
| 6 | `finally`: shadow `undefined`, conversation list invalidated | — | — |

Without the fix, step 3 marks the list stale (so a refetch might fetch a page *including* the target) and nothing after step 5 marks it stale again — a sharper version of the original bug.

## Trace E — account switch while pending

Introduce a session change while the delete is pending. The delete was built with account A's `currentAccount.did` (`profile.ts:576`, `:586`), and `onSuccess` closes over the `queryClient` from line 578. Switching accounts remounts `QueryProvider` with a new key (`lib/react-query.tsx:151-156`) and creates a new client (line 177), so the invalidation lands in A's discarded client and B's cache is untouched. The present tests do not exercise this; record a session fixture and a cancellation policy as follow-up work if you need runtime proof.

## Compare block and unblock

Both success callbacks (`profile.ts:568-571` and `590-593`) now express the same blocked-list refresh intent, even though one creates a remote record and the other deletes it. That symmetry is the fastest way to locate missing effects in review.

## Lab checks

**Goal:** separate observed from inferred. **Check:** mark every row in Traces B-E as "harness-observed" or "read from code". Only Trace A rows may carry the first label.

**Goal:** predict a refetch outcome. **Check:** for Trace D, write the contents of the blocked list after a refetch that happens between steps 3 and 4, and after one that happens after step 5.
