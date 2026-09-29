# Tier 3: Senior Missions

## Mission 13: Reverse-Engineer the Architecture Decisions
**Who this is for:** Senior  
**Time estimate:** 90 minutes  
**Goal:** You will infer the constraints behind the codebase's largest architectural choices.  
**The Concept:** Senior code reading is archaeology with empathy. You are not only asking "what does this do?" You are asking "what pressure made this shape reasonable?" In a multi-platform social app, the pressures are account identity, feed freshness, navigation depth, moderation, web parity, mobile performance, and release safety.  
**Find It In The Code:** Open `src/App.native.tsx:111-214`, `src/lib/react-query.tsx:144-205`, `src/Navigation.tsx:147-158`, `src/Navigation.tsx:651-843`, `src/view/shell/createNativeStackNavigatorWithAuth.tsx:111-210`, `src/state/queries/post-feed.ts:441-495`, `src/lib/api/feed/types.ts:1-32`, and `src/state/session/index.tsx:43-103`.

Decision 1: Provider-heavy root in `src/App.native.tsx:111-214`.

```tsx
<SessionProvider>
  <QueryProvider>
    <Shell /> {/* Screens render only after shared app systems exist. */}
  </QueryProvider>
</SessionProvider>
```

Likely conversation: "Screens need session, moderation, theme, language, query cache, dialogs, and shell state. We can wire each screen manually, or establish an app environment once." They chose the environment.

Decision 2: Query client keyed by account in `src/lib/react-query.tsx:144-205`.

```tsx
<QueryClientProvider client={queryClient} key={currentDid}>
  {/* key={currentDid} forces a clean cache boundary between accounts. */}
</QueryClientProvider>
```

Alternative: one global cache. They likely rejected it because social data is account-sensitive.

Decision 3: Navigation wrapper with auth behavior in `src/view/shell/createNativeStackNavigatorWithAuth.tsx:111-210`.

```tsx
if (!hasSession) {
  // Auth gating lives close to navigation, not scattered across every screen.
}
```

Alternative: each screen checks auth. They chose centralized route protection to reduce drift.

Decision 4: Feed API interface in `src/lib/api/feed/types.ts:1-32` and factory in `src/state/queries/post-feed.ts:441-495`.

```ts
const api = createApi(feed) // Query code asks for a FeedAPI, not a concrete endpoint.
```

Alternative: branch inside every feed component. They chose polymorphism because feed sources differ but pagination UI is shared.

Decision 5: Context-split session in `src/state/session/index.tsx:43-103`.

```tsx
const StateContext = React.createContext(...) // Current session facts.
const AgentContext = React.createContext(...) // Authenticated API client.
const ApiContext = React.createContext(...) // Imperative session actions.
```

Alternative: one giant session object. They split concerns so consumers can ask for the narrow service they need.

**The "Aha" Moment:** Architecture is constraint memory: each big shape preserves a decision made under real product pressure.  
**Checkpoint Question:** Why is per-account query cache isolation important in this app?

<details>
<summary>Answer</summary>

Because social data, notifications, preferences, and moderation context are account-specific. `src/lib/react-query.tsx:144-205` uses `key={currentDid}` so switching accounts does not accidentally reuse another account's cached data.

</details>

**Connects To:** Mission 14, Mission 17

## Mission 14: Find the Bugs Before They Happen
**Who this is for:** Senior  
**Time estimate:** 100 minutes  
**Goal:** You will identify risky patterns that are not necessarily bugs today but could fail under edge cases.  
**The Concept:** Senior bug hunting is weather forecasting. You are not staring at the sunny path; you are asking what happens under bad network, weird URLs, account switching, OS lifecycle churn, or long sessions.  
**Find It In The Code:** Open `src/lib/react-query.tsx:66-77`, `src/lib/api/feed/custom.ts:121-147`, `src/state/session/reducer.ts:144-158`, `src/state/session/reducer.ts:172-185`, `src/state/session/reducer.ts:203-210`, `src/state/queries/post-feed.ts:372-414`, and `src/view/com/util/List.web.tsx:359-373`.

Risk 1: Network uncertainty can stick forever in `src/lib/react-query.tsx:66-77`.

```ts
if (nextIsOnline !== isOnline) {
  isNetworkStateUnclear = true // Risk: once true, later online changes may be ignored forever.
}
```

Fix:

```ts
const isConflicting = nextIsOnline !== isOnline // Compare native and fetched signals.
isNetworkStateUnclear = isConflicting // Let the flag recover when signals agree again.

if (!isConflicting) {
  onlineManager.setOnline(nextIsOnline) // Update React Query when the signal is trustworthy.
}
```

Risk 2: Manual URL interpolation in `src/lib/api/feed/custom.ts:121-147`.

```ts
const uri = `${serviceUrl}/xrpc/app.bsky.feed.getFeedSkeleton?feed=${feed}&cursor=${cursor}`
// Risk: unescaped feed or cursor values can produce malformed URLs.
```

Fix:

```ts
const url = new URL('/xrpc/app.bsky.feed.getFeedSkeleton', serviceUrl)
url.searchParams.set('feed', feed) // URLSearchParams handles encoding.
if (cursor) url.searchParams.set('cursor', cursor) // Optional params stay explicit.
```

Risk 3: Reducer side effects in `src/state/session/reducer.ts:144-158`, `src/state/session/reducer.ts:172-185`, and `src/state/session/reducer.ts:203-210`.

```ts
case 'logout':
  PushManager.unregisterToken(...) // Risk: reducer replay or test calls can trigger native side effects.
  return nextState
```

Fix direction:

```ts
dispatch({type: 'logout'}) // Reducer stays pure.
await PushManager.unregisterToken(...) // Provider or command layer performs side effect.
```

Risk 4: Broad effect dependency in `src/state/queries/post-feed.ts:372-414`.

```ts
React.useEffect(() => {
  maybeFetchMore()
}, [query]) // Risk: object identity changes can renew the effect too often.
```

Fix:

```ts
const {hasNextPage, isFetchingNextPage, fetchNextPage} = query

React.useEffect(() => {
  if (hasNextPage && !isFetchingNextPage) {
    fetchNextPage() // Dependency list now describes actual trigger inputs.
  }
}, [hasNextPage, isFetchingNextPage, fetchNextPage])
```

Risk 5: Web list renders all rows in `src/view/com/util/List.web.tsx:359-373`.

```tsx
{data.map(renderItem)} // Risk: large feeds create large DOM and memory pressure.
```

Fix:

```tsx
// Replace eager mapping with a virtualized web list implementation.
// Keep only visible rows mounted, plus a small overscan window.
```

**The "Aha" Moment:** The best bug reports describe the condition that turns ordinary code into failing code.  
**Checkpoint Question:** Why are side effects inside reducers risky?

<details>
<summary>Answer</summary>

Reducers are expected to be pure and replayable. Side effects in `src/state/session/reducer.ts:144-158`, `src/state/session/reducer.ts:172-185`, and `src/state/session/reducer.ts:203-210` can run during tests, replay, or unrelated state transitions.

</details>

**Connects To:** Mission 15, Mission 16

## Mission 15: Performance X-Ray
**Who this is for:** Senior  
**Time estimate:** 110 minutes  
**Goal:** You will audit render cost, bundle weight, list behavior, effects, and JS-thread risks.  
**The Concept:** Performance work is not "make it fast" in the abstract. It is finding where the user's scroll, tap, or launch has to wait for work that could be smaller, later, cached, or native. In a timeline app, smoothness is part of correctness.  
**Find It In The Code:** Open `src/view/com/util/List.web.tsx:359-373`, `src/screens/VideoFeed/index.tsx:423-454`, `src/state/queries/post-feed.ts:372-414`, `src/lib/react-query.tsx:80-86`, `package.json:79-80`, `package.json:119-220`, and `src/view/com/posts/PostFeed.tsx:389-689`.

Finding 1: Web list eager rendering in `src/view/com/util/List.web.tsx:359-373`.

```tsx
data.map((item, index) => renderItem({item, index})) // Impact: DOM grows with the entire feed.
```

Correction:

```tsx
// Use virtualization for web list rows.
// Keep mounted rows proportional to viewport size, not feed length.
```

Finding 2: Video feed lacks explicit item layout in `src/screens/VideoFeed/index.tsx:423-454`.

```tsx
<List
  data={videos}
  pagingEnabled
  // Impact: without getItemLayout, index jumps and measurements are more expensive.
/>
```

Correction:

```tsx
<List
  data={videos}
  pagingEnabled
  getItemLayout={(_, index) => ({
    length: height, // Full-screen page height.
    offset: height * index, // Constant-time index positioning.
    index,
  })}
/>
```

Finding 3: Feed top-up effect depends on whole query object in `src/state/queries/post-feed.ts:372-414`.

```ts
React.useEffect(() => {
  topUpFeed()
}, [query]) // Impact: object identity can cause unnecessary effect runs.
```

Correction:

```ts
React.useEffect(() => {
  topUpFeed()
}, [hasNextPage, isFetchingNextPage, fetchNextPage, visiblePostCount])
// Dependencies now match the actual reason to fetch more.
```

Finding 4: Network interval wakes every 2 seconds in `src/lib/react-query.tsx:80-86`.

```ts
setInterval(checkNetworkState, 2e3) // Impact: background wakeups and battery pressure.
```

Correction:

```ts
// Tie checks to app foreground state and use slower backoff when offline.
// Keep polling aggressive only while a user is active and the signal is uncertain.
```

Finding 5: Bundle contributors visible in `package.json:119-220`; audit scripts are in `package.json:79-80`.

```jsonc
"web:analyze": "...", // Use this to inspect web bundle contributors.
"deps:why": "..." // Use this to understand why large packages are installed.
```

**The "Aha" Moment:** Performance findings are strongest when they name the user-visible delay and the code path creating it.  
**Checkpoint Question:** Why does virtualization matter more for feeds than for small settings screens?

<details>
<summary>Answer</summary>

Feeds can grow without a practical upper bound. Eager rendering in `src/view/com/util/List.web.tsx:359-373` scales DOM and memory with feed length, while settings screens usually have a fixed small number of rows.

</details>

**Connects To:** Mission 16, Mission 17

## Mission 16: The Testing Gap Analysis
**Who this is for:** Senior  
**Time estimate:** 95 minutes  
**Goal:** You will map existing tests, identify high-risk gaps, and write one runnable test.  
**The Concept:** Testing is a risk budget. You do not test everything equally; you put the strongest tests where a quiet regression would hurt users, accounts, data integrity, or navigation safety.  
**Find It In The Code:** Open `package.json:314-350`, `jest/jestSetup.js:1-112`, `docs/testing.md:1-36`, `src/state/session/__tests__/session-test.ts:24-128`, `src/screens/Search/__tests__/utils.test.ts:1-43`, `src/screens/Search/utils.ts:1-44`, `src/state/messages/__tests__/convo.test.ts:1-67`, and `src/analytics/metrics/client.ts:1-118`.

What is tested:

```txt
Session reducer behavior:
  src/state/session/__tests__/session-test.ts:24-128

Search query utility behavior:
  src/screens/Search/__tests__/utils.test.ts:1-43

Jest environment setup:
  package.json:314-350
  jest/jestSetup.js:1-112
```

What is weakly tested or missing:

```txt
Messages behavior:
  src/state/messages/__tests__/convo.test.ts:1-67
  # Mostly TODO coverage, so chat state is high risk.

Metrics retry and flushing:
  src/analytics/metrics/client.ts:1-118
  # Timers, app state, fetch, and sendBeacon behavior deserve focused tests.

Feed query shaping and pagination:
  src/state/queries/post-feed.ts:177-417
  # Central timeline behavior has many branches and user-visible impact.
```

Top 3 untested risky behaviors:

```txt
1. Feed pagination plus moderation top-up in src/state/queries/post-feed.ts:360-417.
2. Metrics retry/flush behavior in src/analytics/metrics/client.ts:1-118.
3. Message conversation state in src/state/messages/__tests__/convo.test.ts:1-67.
```

Complete test to add for search utility behavior, using existing patterns from `src/screens/Search/__tests__/utils.test.ts:1-43` and implementation in `src/screens/Search/utils.ts:1-44`:

```ts
import {makeSearchLink, parseSearchQuery} from '../utils'

describe('search query helpers', () => {
  it('round-trips a query with special characters', () => {
    const query = 'hello @bsky.app #react native' // Input contains spaces and symbols.

    const href = makeSearchLink(query) // Function under test should encode safely.
    const parsed = parseSearchQuery(href) // Function under test should recover user intent.

    expect(parsed).toEqual(query) // The visible search term should survive URL conversion.
  })
})
```

Run it with the Jest setup defined in `package.json:314-350`:

```powershell
yarn test src/screens/Search/__tests__/utils-extra.test.ts
# This runs only the new focused test file.
```

**The "Aha" Moment:** A good test suite protects user promises, not implementation trivia.  
**Checkpoint Question:** Which untested behavior would you prioritize first and why?

<details>
<summary>Answer</summary>

Feed pagination plus moderation top-up in `src/state/queries/post-feed.ts:360-417`, because it directly affects whether users see enough timeline content and combines network, cache, and moderation logic.

</details>

**Connects To:** Mission 17

## Mission 17: Write the Onboarding Doc That Doesn't Exist
**Who this is for:** Senior  
**Time estimate:** 120 minutes  
**Goal:** You will produce the architecture guide a new mid-level engineer needs for their first week.  
**The Concept:** An onboarding doc is a map of tradeoffs, not a list of facts. It should teach where to start, what patterns are intentional, and where to be careful when changing behavior.  
**Find It In The Code:** Open `README.md:1-25`, `src/App.native.tsx:217-274`, `src/App.native.tsx:111-214`, `src/Navigation.tsx:1010-1075`, `src/lib/react-query.tsx:144-205`, `src/state/session/index.tsx:43-103`, `src/state/queries/post-feed.ts:129-417`, `src/view/shell/index.tsx:209-254`, and `docs/testing.md:1-36`.

Draft README section:

```md
## Architecture Guide for New Engineers

This app is a React Native and React Native Web client for Bluesky. Start by reading `README.md:1-25` for the product and platform context, then read `src/App.native.tsx:217-274` to understand startup.

### Startup Model

Native startup enters through `index.js:1-18`, then `src/App.native.tsx:217-274` initializes persisted state and device state before rendering `InnerApp`. `InnerApp` in `src/App.native.tsx:111-214` resumes the session and builds the provider stack. Screens should assume shared app systems come from providers, not local bootstrapping.

### App Environment

The provider stack supplies session, query cache, moderation, theme, language, dialogs, shell state, and platform services. Add new cross-cutting app services near the provider layer only when multiple distant features need them.

### Navigation

Navigation is centralized in `src/Navigation.tsx:1010-1075`. Tabs represent primary product areas, while stack navigators let each area push deeper routes. URL mapping and deep-link parsing live in `src/Navigation.tsx:851-910` and `src/routes.ts:9-98`.

### Session and Account Boundaries

Session state is split across contexts in `src/state/session/index.tsx:43-103`. Use `useSession`, `useSessionApi`, and `useAgent` from `src/state/session/index.tsx:428-454` instead of passing auth objects through screens. Query state is scoped per account in `src/lib/react-query.tsx:144-205`; preserve that boundary when adding account-specific data.

### Server Data

Server data should usually enter through React Query hooks. Feed data is the most important example: `src/state/queries/post-feed.ts:129-417` chooses the feed API, fetches pages, applies preferences and moderation, and returns shaped feed data to UI.

### UI Composition

Prefer small display components and typed prop contracts. Use props for specific parent-child data, such as a feed page's selected feed. Use context for app-wide services such as theme, session, modals, and shell state.

### Testing

Use `docs/testing.md:1-36` for test commands and `package.json:314-350` for Jest configuration. Prioritize tests around session, feed behavior, navigation parsing, messages, and code that coordinates timers or native lifecycle.

### Change Safety

Before changing a feature, identify its owner:

- Local component state for one-screen display behavior.
- Context for shared UI or service state.
- React Query for server state.
- Persisted state for restart-safe preferences or session facts.

When in doubt, follow existing ownership patterns before introducing a new abstraction.
```

**The "Aha" Moment:** The best onboarding doc teaches engineers how to make the next correct change, not just how the current code is arranged.  
**Checkpoint Question:** What three files should a new engineer read first to understand app startup, navigation, and server state?

<details>
<summary>Answer</summary>

Read `src/App.native.tsx:217-274` for startup, `src/Navigation.tsx:1010-1075` for navigation, and `src/state/queries/post-feed.ts:129-417` for server-state flow.

</details>

**Connects To:** Mission 13, Mission 16
