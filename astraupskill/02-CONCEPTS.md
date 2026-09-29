# A successful write can leave a stale read

A server mutation and a cached query serve different purposes. Deleting the block record changes authoritative state. The query cache still contains the result of an earlier read until it is updated, invalidated and refetched, or discarded. Returning success from a mutation therefore does not automatically establish that the blocked-list view has current data.

Invalidation is a request to reconsider cached data. It is weaker than directly proving a successful refresh, but avoids inventing a second local implementation of paginated server state. This change follows the existing blocking path's invalidation convention. It does not optimistically remove an item from every page or manufacture a replacement response.

The callback belongs after successful deletion. If the remote operation rejects, the modeled lifecycle skips `onSuccess`; a failed delete must not be presented as a committed state change. However, a network failure can be ambiguous: the server might have committed before a response was lost. Handling that ambiguity requires a deliberate retry and reconciliation policy, which this small patch does not add.

Query identity also matters. The target profile DID identifies the feed to reset, whereas `RQKEY_MY_BLOCKED()` identifies the blocked list for the active session. Session-switch behavior, cancellation and account-scoped cache clearing require separate evidence. Review the real [key definition](../social-app/src/state/queries/my-blocked-accounts.ts) instead of assuming that similar function names address the same cached data.
