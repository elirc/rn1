# Follow identity through the mutation

All paths below are relative to [social-app](../social-app). Line numbers refer to this clone.

## Call graph for one unblock tap

```text
ProfileCard / profile header (calls queueUnblock)
  -> useProfileBlockMutationQueue          src/state/queries/profile.ts:496-552
       queueUnblock                         profile.ts:543-550
         updateProfileShadow(did, {blockingUri: undefined})   optimistic overlay
         queueToggle(false)
           -> useToggleMutationQueue        src/lib/hooks/useToggleMutationQueue.ts:20-98
                runMutation(prevBlockUri, false)              profile.ts:508-524
                  -> unblockMutation.mutateAsync({did, blockUri})
                       -> useProfileUnblockMutation           profile.ts:575-596
                            mutationFn: AtUri -> rkey -> agent...block.delete
                            onSuccess: invalidate RQKEY_MY_BLOCKED(); resetProfilePostsQueries
                  ax.metric('profile:unblock')                 profile.ts:521
                finally -> onSuccess(confirmedState)           profile.ts:526-532
                  updateProfileShadow(did, {blockingUri: finalBlockingUri})
                  invalidate [RQKEY_LIST_CONVOS]
```

## `useProfileBlockMutationQueue` (profile.ts:496-552)

The queue hook takes a shadowed profile. It captures `did` (line 501) and the initial block URI from `profile.viewer?.blocking` (line 502), then builds both mutations (lines 503-504). Its `runMutation` (lines 508-524) branches on the requested direction:

- **Block** (`shouldFollow === true`, the parameter name is inherited from the follow queue): `blockMutation.mutateAsync({did})`, record the metric, return the new record's `uri`.
- **Unblock**: only if there is a previous block URI (line 516) does it call `unblockMutation.mutateAsync({did, blockUri: prevBlockUri})`; it always returns `undefined`, meaning "no block record".

`queueUnblock` (lines 543-550) first writes the optimistic shadow `blockingUri: undefined` (line 546) and only then enqueues the toggle. `queueBlock` (lines 535-541) writes the sentinel string `'pending'` (line 538).

## `useToggleMutationQueue` (src/lib/hooks/useToggleMutationQueue.ts)

This generic hook serialises toggles:

- `queueToggle` (lines 75-84) replaces any already-queued task, rejecting the replaced one with an `AbortError` (lines 78-80).
- `processQueue` (lines 39-73) returns early if a task is active (lines 40-44). It seeds `confirmedState` from `initialState` once (line 47), then feeds each server result into the next task (line 62), which is how an unblock queued behind a still-running block learns the URI it must delete.
- Two consecutive tasks with the same `isOn` are collapsed (lines 54-58).
- The caller's `onSuccess` runs in a `finally` block (lines 68-72) — **even when the mutation threw**. Despite its name it is a "settle" callback that reconciles the shadow to the last server-confirmed state.

## `useProfileUnblockMutation` (profile.ts:575-596)

```text
575 function useProfileUnblockMutation() {
576   const {currentAccount} = useSession()
577   const agent = useAgent()
578   const queryClient = useQueryClient()
579   return useMutation<void, Error, {did: string; blockUri: string}>({
580     mutationFn: async ({blockUri}) => {
581       if (!currentAccount) { throw new Error('Not signed in') }   // 581-583
584       const {rkey} = new AtUri(blockUri)
585       await agent.app.bsky.graph.block.delete({ repo: currentAccount.did, rkey })
590     onSuccess(_, {did}) {
591       void queryClient.invalidateQueries({queryKey: RQKEY_MY_BLOCKED()})   // the fix
592       resetProfilePostsQueries(queryClient, did, 1000)
```

Three identities flow through it and must not be confused:

| Identity | Source | Used for |
|---|---|---|
| `currentAccount.did` | `useSession()` (line 576) | `repo` of the delete — the block record lives in **your** repository |
| `rkey` | parsed from `blockUri` by `AtUri` (line 584) | which record in that repository |
| `did` (target) | mutation variables, read in `onSuccess` (line 590) | which profile's feeds to reset |

The `mutationFn` destructures only `blockUri`; the target `did` is never sent to the server on unblock.

## `useProfileBlockMutation` (profile.ts:554-573)

The sibling block mutation creates `{subject: did, createdAt}` in `repo: currentAccount.did` (lines 563-566) and its `onSuccess` (lines 568-571) already had both effects — invalidate `RQKEY_MY_BLOCKED()` and reset feeds. The fix makes unblock symmetric with it.

## The reader: `my-blocked-accounts.ts`

- `RQKEY_ROOT = 'my-blocked-accounts'` and `RQKEY = () => [RQKEY_ROOT]` (lines 11-12). The key has no account component; account isolation comes from the provider (below).
- `useMyBlockedAccountsQuery` (lines 15-35) is an infinite query: `getBlocks({limit: 30, cursor: pageParam})` (lines 26-29), `initialPageParam: undefined` (line 32), next cursor from `lastPage.cursor` (line 33).
- `findAllProfilesInQueryData` (lines 37-58) walks every cached page and yields profile views matching a DID. `profile-shadow.ts` imports it (line 15) and calls it from `findProfilesInCache` (line 246) so shadows also apply to rows inside the blocked list.

The only screen consumer is `src/view/screens/ModerationBlockedAccounts.tsx`, which flattens pages into `profiles` (lines 40-45), supports pull-to-refresh via `refetch` (lines 47-55) and paging via `fetchNextPage` (lines 57-65).

## The feed reset: `post-feed.ts:627-641`

`resetProfilePostsQueries(queryClient, did, timeout = 0)` schedules a `setTimeout` that calls `queryClient.resetQueries` with a predicate matching feed keys whose root is the post-feed `RQKEY_ROOT` and whose second element *contains* the DID string (lines 634-638). Note it is `includes`, a substring test on the feed descriptor, not an equality test.

## Per-account cache isolation: `src/lib/react-query.tsx`

`QueryProvider` (lines 144-160) renders `QueryProviderInner` with `key={currentDid}`; the inner component creates its `QueryClient` once in `useState` (line 177) and throws if the DID changes without a remount (lines 169-174). `App.native.tsx` additionally keys a `Fragment` on `currentAccount?.did` (lines 152-154). Because of this, `['my-blocked-accounts']` does not need the account DID in it: each account gets its own client. The default options in `createQueryClient` (lines 114-133) set `retry: false`, `refetchOnWindowFocus: false` and `structuralSharing: false`. The blocked-list key has length 1, so `isQueryPersisted` in `src/state/queries/util.ts` (lines 56-70, which requires a three-element key with `persistedVersion`) returns false — the list is not written to persisted storage.

## Exercise: draw the arrows

**Goal:** make the three identities physical.

**Check:** on paper, draw three arrows — block URI to `rkey` (profile.ts:584), `currentAccount.did` to `repo` (line 586), target `did` to `resetProfilePostsQueries` (line 592) — and a fourth, unlabeled-by-DID arrow from the mutation to `['my-blocked-accounts']` (line 591). If any arrow on your sheet connects the target DID to the delete call, it is wrong; `mutationFn` destructures only `blockUri` (line 580).
