# Follow identity through the mutation

In [profile.ts](../social-app/src/state/queries/profile.ts), `useProfileBlockMutationQueue` chooses between block and unblock mutations. For an unblock, it supplies the target DID and the existing block URI. `useProfileUnblockMutation` reads the current account and agent, parses the record key from the URI, and calls `agent.app.bsky.graph.block.delete` with the current account's repository DID and that record key.

The mutation's `onSuccess` receives the target DID separately. It now invalidates `RQKEY_MY_BLOCKED()` and retains `resetProfilePostsQueries(queryClient, did, 1000)`. These are different cache effects: one refreshes the account-level blocked list; the other resets profile feeds for the target.

[my-blocked-accounts.ts](../social-app/src/state/queries/my-blocked-accounts.ts) defines the key as `['my-blocked-accounts']`. Its infinite query loads pages with `getBlocks`, a limit of thirty and an optional cursor. The mutation imports this key rather than spelling a new cache identity.

Draw three arrows: block URI to record key, signed-in account to repository, and target DID to feed reset. Then add the account-level invalidation. Keeping those identities separate helps catch a deletion aimed at the wrong repository or an invalidation aimed at an unrelated profile. The test models URI parsing and session state; native agent and cache behavior remain outside its boundary.
