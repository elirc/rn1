# Repair the missing success effect

## The diff

The original unblock success callback (see [the snapshot](snapshots/profile.ts.original.txt), around line 590) only reset profile feeds:

```ts
onSuccess(_, {did}) {
  resetProfilePostsQueries(queryClient, did, 1000)
}
```

The revised callback in [profile.ts](../social-app/src/state/queries/profile.ts) lines 590-593 uses the blocked-list key already imported by the module at line 46:

```ts
onSuccess(_, {did}) {
  void queryClient.invalidateQueries({queryKey: RQKEY_MY_BLOCKED()})
  resetProfilePostsQueries(queryClient, did, 1000)
}
```

`diff snapshots/profile.ts.original.txt ../social-app/src/state/queries/profile.ts` reports a single added line (`590a591`). Remote deletion, the signed-out guard (lines 581-583), URI parsing (line 584) and the feed-reset delay are unchanged.

The second diff, `snapshots/package.json.original.txt` against `social-app/package.json`, adds one script at line 47:

```json
"test:crud-upskill": "node --experimental-vm-modules --test tests/crud-upskill/profile-unblock.test.mjs",
```

No application dependency, translation catalog or native file changed.

## Why this shape

1. **Reuse the reader's key function.** `RQKEY_MY_BLOCKED` is `RQKEY` from `my-blocked-accounts.ts:12`. Writing a literal `['my-blocked-accounts']` would work today and break silently the day the key gains a parameter.
2. **Mirror the sibling.** The block mutation's `onSuccess` (lines 568-571) has the identical two lines. Symmetry is the review heuristic that finds this class of bug: every success callback that changes list membership should invalidate the list.
3. **Fire and forget.** `void` matches line 569. The mutation must not wait for, or fail because of, the refetch.
4. **Invalidate, don't edit.** `setQueryData` over `InfiniteData` would need to find the row across pages and leave cursors consistent; the server already does that on refetch.
5. **Order.** The invalidation is placed before the feed reset, but the order between them is not observable to the user: the feed reset is deferred by `setTimeout(..., 1000)` inside `resetProfilePostsQueries` (`post-feed.ts:632-640`), while the invalidation is issued synchronously.

## Concrete trace

Delete record `block-1` from `did:actor` while viewing `did:target`, block URI `at://did:actor/app.bsky.graph.block/block-1` (the same values the test uses at `profile-unblock.test.mjs:35`).

| Step | Code | Observable |
|---|---|---|
| 1 | `queueUnblock` (profile.ts:543) | shadow for `did:target` gets `blockingUri: undefined` |
| 2 | `runMutation` (line 516) | `prevBlockUri` is truthy, so unblock runs |
| 3 | `mutationFn` (lines 580-589) | `block.delete({repo: 'did:actor', rkey: 'block-1'})` |
| 4 | delete resolves; `onSuccess` (line 590) | `invalidateQueries({queryKey: ['my-blocked-accounts']})` |
| 5 | same callback (line 592) | a 1000 ms timer is scheduled to reset feeds whose key includes `did:target` |
| 6 | back in queue, line 521 | metric `profile:unblock` |
| 7 | queue `finally` -> lines 526-532 | shadow set to `blockingUri: undefined` (confirmed); conversation list invalidated |

If step 3 rejects, steps 4-6 do not happen, the error propagates out of `runMutation` and is passed to `nextTask.reject` (`useToggleMutationQueue.ts:64-66`), and step 7 still runs with `confirmedState` equal to the original URI — restoring the "blocked" shadow.

## What this change deliberately does not do

- It does not optimistically remove the row from cached pages.
- It does not change the toggle queue, the signed-out guard or error handling.
- It does not add reconciliation for ambiguous network failures (delete committed, response lost).
- It does not touch `ModerationBlockedAccounts.tsx`.

## Exercises

**Goal:** reproduce the diff yourself. **Check:** running `git -C <repo> diff --no-index astraupskill/snapshots/profile.ts.original.txt social-app/src/state/queries/profile.ts` prints exactly one `+` line containing `RQKEY_MY_BLOCKED`.

**Goal:** apply the symmetry heuristic elsewhere. **Check:** in `profile.ts`, list every `onSuccess` and the keys it invalidates (lines 233, 285, 445, 477, 490, 526, 568, 590). Identify any pair of opposite mutations whose effects are not symmetric, and justify whether the asymmetry is a bug. (Start with the two mute callbacks at lines 477 and 490.)
