# A successful write can leave a stale read

## 1. Write model vs. read model

A server mutation and a cached query serve different purposes. Deleting the block record (`profile.ts:585-588`) changes authoritative state in the signed-in user's repository. The query cache entry `['my-blocked-accounts']` still contains the pages returned by an earlier `getBlocks` call (`my-blocked-accounts.ts:26-29`) until it is updated, invalidated and refetched, or discarded. A resolved mutation therefore does not by itself establish that the Blocked Accounts screen has current data.

The blocked list is a *derived* view: the server computes it from records, paginates it with a cursor, and the client stores whatever pages it has fetched so far. Any client-side attempt to "just remove the row" has to guess at page boundaries and cursors that only the server knows.

## 2. Invalidation, not editing

`queryClient.invalidateQueries({queryKey})` marks matching cached queries as stale so the library will fetch them again; it does not edit the cached data. That is weaker than proving a refresh happened, but it avoids writing a second, client-side implementation of paginated server state. The block path already uses this convention (`profile.ts:569`), and so do both mute mutations (`profile.ts:478` and `:491` each invalidate `RQKEY_MY_MUTED()`). The fix follows the house style rather than introducing `setQueryData` surgery over `InfiniteData` pages.

The `void` prefix (line 591) discards the promise returned by `invalidateQueries`. The mutation's success work does not wait for the refetch, so a slow or failing `getBlocks` call cannot delay or fail the unblock itself.

## 3. Success effects belong after the commit

The invalidation sits in `onSuccess`, which a mutation library calls only after `mutationFn` resolves. If the remote delete rejects, success effects must not run: a failed delete must not be presented as a committed state change. The harness models exactly this ordering (`profile-unblock.test.mjs:32`, `run` awaits `mutationFn` before calling `onSuccess`).

A network failure is ambiguous, though: the server might have committed before the response was lost. In that case the client reports failure while the record is gone. Handling that needs a deliberate reconciliation policy (for example a refetch on error as well as on success); this one-line patch does not add one, and you should not claim it does.

## 4. Optimistic overlays are not list membership

`queueUnblock` writes `updateProfileShadow(queryClient, did, {blockingUri: undefined})` before any network call (`profile.ts:543-550`). `updateProfileShadow` (`src/state/cache/profile-shadow.ts:196-208`) finds every cached copy of that profile — including rows inside the blocked list, via `findProfilesInCache` at line 246 — and stores an overlay that `mergeShadow` (lines 210-239) applies to `viewer.blocking` (line 224). Components that call `useProfileShadow` (for example `src/components/ProfileCard.tsx:399` and `:482`) see the overlay.

The overlay changes a *field* on a profile; it does not remove the profile from `data.pages[].blocks`. Only a refetch of `['my-blocked-accounts']` changes membership. That is the precise reason the bug could hide: the card in the list could read as unblocked while the row stayed.

## 5. "onSuccess" in the toggle queue means "on settle"

`useToggleMutationQueue` calls its `onSuccess` from a `finally` block (`src/lib/hooks/useToggleMutationQueue.ts:68-72`), so the queue's callback in `profile.ts:526-532` runs after success *and* after failure. It writes the last server-confirmed `confirmedState` back into the shadow. On failure that state is still the pre-unblock URI, which effectively rolls back the optimistic overlay. Read callback names as hints, then confirm against the call site.

## 6. Query identity and account scope

The target profile DID identifies the feeds to reset (`resetProfilePostsQueries`, `post-feed.ts:627-641`, which matches feed keys whose descriptor string `includes(did)`). `RQKEY_MY_BLOCKED()` identifies the blocked list. The list key carries no account DID because the whole `QueryClient` is per account: `QueryProvider` is keyed by `currentDid` (`src/lib/react-query.tsx:151-156`) and the client is created inside that keyed component (line 177). Do not assume similar function names address the same cache — check the key definition (`my-blocked-accounts.ts:11-12`).

## 7. Defaults that shape the refresh

`createQueryClient` (`react-query.tsx:114-133`) disables query retries (`retry: false`) and window-focus refetch. So if the invalidation-triggered refetch fails, the screen falls back to its error path (`ModerationBlockedAccounts.tsx:103-108`, shown only when the list is empty) or keeps old rows; it will not silently retry. The blocked list is not persisted to storage (its one-element key fails `isQueryPersisted`, `util.ts:56-70`), so an app restart always refetches it.

## Concept checks

1. **Goal:** distinguish overlay from membership. **Check:** name the file and line that changes `viewer.blocking` for a row in the blocked list, and the line that would cause the row to disappear. (Answers: `profile-shadow.ts:224` via the shadow; only a refetch of the query at `my-blocked-accounts.ts:24-31`.)
2. **Goal:** read callback semantics from code. **Check:** state whether `profile.ts:526-532` runs when `block.delete` rejects, citing `useToggleMutationQueue.ts:68`. (It does, from `finally`.)
3. **Goal:** reason about account scope. **Check:** explain in one sentence why `['my-blocked-accounts']` cannot leak between accounts, citing `react-query.tsx:155` and `:177`.
