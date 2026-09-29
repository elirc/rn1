# Answers and review criteria

The delete arguments are `{repo: 'did:alice', rkey: 'block-7'}`. Alice owns the block record; Bob is its subject. The feed reset receives Bob's DID and delay 1000. The blocked-list invalidation uses `['my-blocked-accounts']`, independently of Bob's profile identity.

While deletion is pending, the success effects have not run. After resolution, the modeled lifecycle records one invalidation and one feed reset. On rejection, it records the attempted delete and propagates the same error, with no success effects. The signed-out case rejects even earlier, before deletion. These assertions concern the explicitly modeled lifecycle; they do not establish library scheduling under a mounted component.

Invalidating `['profile', did]` alone would target a different query family. The actual reader uses the blocked-list key, so the proposed substitution would leave the demonstrated mismatch unresolved. The worked patch reuses the reader's key function and preserves the existing profile-feed reset.

Award two points each for correct repository identity, target identity, pending/rejected ordering, query-key reasoning and honest test boundaries. For the integration extension, require an actual cache engine and rendered blocked-list observation before claiming UI coverage. A failed refetch after successful deletion is a read reconciliation problem; it should not be described as a rolled-back server write. Request a separate policy for session changes or ambiguous network failures rather than pretending this one-line fix solves them.
