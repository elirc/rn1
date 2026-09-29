# Predict, debug, and extend

First, write the remote delete arguments for a current account `did:alice`, target `did:bob`, and block URI ending in `/block-7`. Explain why the target DID is not the repository owner passed to delete. Identify which values later reach the feed reset and which identify the blocked-list query.

Second, draw a timeline with the API promise pending at time one, resolved at time two, and cache effects at time three. State how many invalidations and feed resets should exist before resolution. Repeat with rejection, preserving the original error object in your expected result.

Third, review a proposed patch that invalidates `['profile', did]` instead of `RQKEY_MY_BLOCKED()`. Use the actual blocked-query definition to explain whether that patch addresses the demonstrated stale list. Do not accept matching variable names as evidence of matching query identities.

Fourth, design a mounted integration test. Include a cached blocked-list page, successful remote deletion, the library's actual invalidation behavior, a refetch response and an assertion about rendered items. Add a failed-refetch variant and distinguish stale display from failed deletion.

Score each answer on identity tracing, operation order, negative assertions and evidence limits. Keep the design extension separate from executed checks. Solutions follow in the next chapter; try the trace before reading them so the exercise tests reasoning rather than recall.
