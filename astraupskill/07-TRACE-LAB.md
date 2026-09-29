# Remote state and cached state on one timeline

Use a two-column worksheet: the remote block record and the local blocked-list cache. Begin with the block present and a cached page containing its subject. Predict each row before reading the assertions in the [test](../social-app/tests/crud-upskill/profile-unblock.test.mjs).

| Event | Remote boundary | Local effect observed by harness |
|---|---|---|
| Hook created | No request | None |
| Mutation starts | Delete called with repository and record key | None |
| Promise pending | Result unknown | No success effects |
| Promise resolves | Double reports successful delete | Invalidate blocked-list key; reset target feeds |
| Promise rejects instead | Error propagated | No success effects |
| No current account | Delete not called | No success effects |

The table deliberately stops at invalidation. It does not invent a completed refetch or an updated screen. Add those as separate rows only in a future test with a real query client and controlled read response.

Now introduce a session change while deletion is pending. Which account owns the request, and which cache does the callback address? The present tests do not answer that lifecycle question. Record the needed session fixture and cancellation policy as follow-up work. Finally, compare block and unblock success callbacks: both should express the same blocked-list refresh intent even though one creates a remote record and the other deletes it. That symmetry helps locate missing effects during code review.
