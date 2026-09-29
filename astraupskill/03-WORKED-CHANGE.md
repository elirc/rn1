# Repair the missing success effect

The original unblock success callback only reset profile feeds:

```ts
onSuccess(_, {did}) {
  resetProfilePostsQueries(queryClient, did, 1000)
}
```

The revised callback uses the blocked-list key already imported by the module:

```ts
onSuccess(_, {did}) {
  void queryClient.invalidateQueries({queryKey: RQKEY_MY_BLOCKED()})
  resetProfilePostsQueries(queryClient, did, 1000)
}
```

Compare the exact [original](snapshots/profile.ts.original.txt) with [profile.ts](../social-app/src/state/queries/profile.ts). Remote deletion, the signed-out guard, URI parsing and the feed-reset delay are unchanged. The `void` convention matches the existing block callback: the mutation does not wait for a query refetch to finish before continuing its success work.

For a concrete trace, delete record `block-1` from `did:actor` while viewing `did:target`. Once deletion resolves, invalidate `['my-blocked-accounts']` and reset target feeds with delay 1000. The first operation addresses the blocked list, not a profile-specific key. If deletion rejects, neither success effect is reached in the modeled lifecycle.

A package script named `test:crud-upskill` exposes the focused harness through Yarn, following this project's command convention. No application dependencies or translation outputs were regenerated. This is a targeted read-model correction, not a redesign of the mutation queue or a guarantee about mounted user-interface timing.
