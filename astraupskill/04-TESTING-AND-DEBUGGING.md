# Control the remote completion boundary

The [test](../social-app/tests/crud-upskill/profile-unblock.test.mjs) reads the exact `useProfileUnblockMutation` section from production source, strips TypeScript types and evaluates it in a VM. Its `useMutation` adapter returns the hook options. A small runner explicitly awaits `mutationFn` and then invokes `onSuccess`; that runner models the lifecycle and does not test TanStack itself.

Four cases cover successful deletion and both cache effects, signed-out rejection before the API call, identity-preserving propagation of a remote error, and a deferred deletion whose success effects remain absent while pending. The blocked-query key comes from the actual production query module. Session, agent, URI parser, query client and feed-reset dependencies are explicit doubles.

When a case fails, inspect the call ledger in order: deletion arguments, invalidation key, then feed-reset DID and delay. A wrong record key is different from a missing cache effect. A success assertion before resolving the deferred promise would hide the ordering boundary the fourth case is designed to expose.

Run the dedicated Yarn script from `social-app`. This device has Node 22 while the application requires Node 24.15 or later; the focused harness is run with Yarn's explicit engine override. That does not validate the native application on an unsupported Node version. See [verification](VERIFICATION.md) for the captured result and command.
