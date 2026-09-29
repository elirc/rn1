# Tier 2: Mid-Level Missions

## Mission 7: State Has a Home
**Who this is for:** Mid  
**Time estimate:** 55 minutes  
**Goal:** You will understand where state lives, why it lives there, and how to choose the right owner for new state.  
**The Concept:** State ownership is like deciding who gets to pin a post in a busy social app. If only one component cares, keep it local. If an entire area of the app cares, put it in context. If it comes from the server, let the query cache own it. If it must survive restarts, persist it.  
**Find It In The Code:** Open `src/view/com/posts/PostFeed.tsx:220-275`, `src/state/session/index.tsx:43-103`, `src/state/session/index.tsx:105-260`, `src/lib/react-query.tsx:88-134`, `src/lib/react-query.tsx:144-205`, `src/state/persisted/index.ts:17-92`, `src/state/modals/index.tsx:1-117`, and `src/state/shell/index.tsx:1-36`.

Read local UI state in `src/view/com/posts/PostFeed.tsx:220-275`:

```tsx
const [isRefreshing, setIsRefreshing] = React.useState(false) // Local: only this feed render cares.
const [hasNew, setHasNew] = React.useState(false) // Local: display hint for this feed instance.
const query = usePostFeedQuery({feed, enabled}) // Server: React Query owns fetched feed data.
```

Read app-wide session state in `src/state/session/index.tsx:43-103`. The contexts separate current session values, the agent, and imperative API operations. Then read `src/state/session/index.tsx:105-260` to see the provider own login, logout, account creation, and resume.

Read server cache state in `src/lib/react-query.tsx:88-134` and `src/lib/react-query.tsx:144-205`. The `QueryProvider` creates a query client per account DID, so account-specific server data does not bleed between users.

Read persisted state in `src/state/persisted/index.ts:17-92`. This module owns state that must survive app restarts.

Read UI overlay state in `src/state/modals/index.tsx:1-117` and shell composition in `src/state/shell/index.tsx:1-36`. These are context-owned because many unrelated components need to open or react to shell UI.

**The "Aha" Moment:** Put state at the narrowest level that can still answer every component that truthfully needs it.  
**Checkpoint Question:** Why does feed data belong in React Query instead of `useState` inside `PostFeed`?

<details>
<summary>Answer</summary>

Feed data is server data with caching, pagination, refresh, and account identity concerns. `usePostFeedQuery` in `src/state/queries/post-feed.ts:177-227` lets React Query own those responsibilities.

</details>

**Connects To:** Mission 8, Mission 10

## Mission 8: The Hook Ecosystem
**Who this is for:** Mid  
**Time estimate:** 75 minutes  
**Goal:** You will understand the custom hook landscape and how hooks turn repeated workflows into reusable app language.  
**The Concept:** Hooks are the app's internal verbs. Screens do not say "manually create an agent, fetch pages, moderate posts, listen to app state, and memoize rows"; they say `usePostFeedQuery`. That compression is what lets mid-level engineers read features instead of drowning in mechanics.  
**Find It In The Code:** Open `src/state/session/index.tsx:428-454`, `src/state/queries/post-feed.ts:129-417`, `src/state/queries/profile.ts:64-143`, `src/state/queries/notifications/unread.tsx:220-224`, `src/features/liveEvents/context.tsx:98-136`, `src/features/liveNow/index.tsx:95-183`, `src/lib/appState.ts:15-22`, `src/lib/hooks/useDebouncedValue.ts:7-16`, and `src/components/hooks/useRefreshOnFocus.ts:4-13`.

Generate the full hook inventory from the repo root when you want the exhaustive list:

```powershell
rg -n "(^export function use[A-Z]|^export const use[A-Z]|^function use[A-Z]|^const use[A-Z])" src --glob "*.{ts,tsx}"
# This finds exported and private hook declarations.
# Group the output by path prefix: src/state, src/lib, src/features, src/components, src/screens.
```

Group the hooks by purpose:

```txt
Session and identity:
  src/state/session/index.tsx:428-454

Server data and mutations:
  src/state/queries/post-feed.ts:129-417
  src/state/queries/profile.ts:64-143
  src/state/queries/notifications/unread.tsx:220-224

Feature workflow hooks:
  src/features/liveEvents/context.tsx:98-136
  src/features/liveNow/index.tsx:95-183

Platform and lifecycle hooks:
  src/lib/appState.ts:15-22

Small UI utility hooks:
  src/lib/hooks/useDebouncedValue.ts:7-16
  src/components/hooks/useRefreshOnFocus.ts:4-13
```

Walk through the most complex one, `src/state/queries/post-feed.ts:129-417`. Read `src/state/queries/post-feed.ts:129-176` first; it gathers preferences, moderation options, feed descriptors, and the agent. Read `src/state/queries/post-feed.ts:177-227`; this is the network-backed infinite query. Read `src/state/queries/post-feed.ts:220-360`; this selects and transforms raw pages into moderated feed slices. Read `src/state/queries/post-feed.ts:360-417`; this auto-fetches more pages when moderation hides too much content.

```ts
export function usePostFeedQuery(...) {
  const agent = useAgent() // Session hook supplies authenticated API access.
  const query = useInfiniteQuery({...}) // Query hook supplies server cache behavior.
  const slices = React.useMemo(...) // React hook avoids recalculating shaped feed rows.

  React.useEffect(() => {
    // Effect hook fills the feed if filtering removed too many visible posts.
  }, [query])

  return {...query, slices} // One app-specific hook hides many lower-level hooks.
}
```

Without this hook, every feed screen would repeat API selection, pagination, moderation, memoization, and top-up logic.

**The "Aha" Moment:** A custom hook earns its place when it names a business workflow, not just when it saves a few lines.  
**Checkpoint Question:** What problem does `usePostFeedQuery` solve that `useInfiniteQuery` alone does not?

<details>
<summary>Answer</summary>

`useInfiniteQuery` only fetches and caches pages. `usePostFeedQuery` in `src/state/queries/post-feed.ts:129-417` also chooses the feed API, applies preferences and moderation, shapes feed slices, and auto-fetches when visible content is too thin.

</details>

**Connects To:** Mission 9, Mission 10

## Mission 9: Side Effects Are Promises to the App
**Who this is for:** Mid  
**Time estimate:** 60 minutes  
**Goal:** You will understand what important effects promise to synchronize and how dependency arrays control those promises.  
**The Concept:** A side effect is a standing appointment with the outside world. The render says what the UI should look like; the effect says what must be synchronized after render, such as session resume, unread polling, or foreground feed refresh.  
**Find It In The Code:** Open `src/App.native.tsx:120-136`, `src/state/queries/notifications/unread.tsx:81-92`, `src/view/com/posts/PostFeed.tsx:346-366`, `src/view/shell/index.tsx:63-73`, and `src/view/shell/index.tsx:83-94`.

Effect 1, launch resume in `src/App.native.tsx:120-136`:

```tsx
React.useEffect(() => {
  const start = async () => {
    await resumeSession() // Promise: restore account before app is ready.
    setReady(true) // Promise: release the UI only after launch work.
  }
  start()
}, [resumeSession]) // Rerun only if the session API function identity changes.
```

If removed, the app could render without restoring the last active account.

Effect 2, unread notification polling in `src/state/queries/notifications/unread.tsx:81-92`:

```tsx
React.useEffect(() => {
  const interval = setInterval(checkUnread, 30e3) // Promise: keep badge counts fresh.
  return () => clearInterval(interval) // Promise: no orphan timer after unmount.
}, [checkUnread]) // New polling callback means new timer.
```

If removed, notification badges would go stale unless another event updated them.

Effect 3, feed foreground polling in `src/view/com/posts/PostFeed.tsx:346-366`:

```tsx
useOnAppStateChange(state => {
  if (state === 'active') {
    pollLatest() // Promise: refresh feed when the app returns to foreground.
  }
})
```

If removed, users returning to the app would be less likely to see fresh posts.

Read `src/view/shell/index.tsx:63-73` and `src/view/shell/index.tsx:83-94` for native shell effects that synchronize Android back behavior and video visibility with navigation state.

**The "Aha" Moment:** Dependency arrays are not performance decorations; they define when your synchronization promise is renewed.  
**Checkpoint Question:** Why does a cleanup function matter in polling effects?

<details>
<summary>Answer</summary>

Without cleanup, timers can keep running after the component unmounts. `src/state/queries/notifications/unread.tsx:81-92` clears the interval to avoid duplicate polling and memory leaks.

</details>

**Connects To:** Mission 10, Mission 15

## Mission 10: The API Layer
**Who this is for:** Mid  
**Time estimate:** 75 minutes  
**Goal:** You will understand which components trigger network calls, which functions execute them, where responses land, and how errors are handled.  
**The Concept:** The API layer is the app's mailroom. Components request deliveries, query hooks label and cache them, feed API classes choose the route, and errors decide whether the user sees a retry, fallback, or silent miss.  
**Find It In The Code:** Open `src/view/com/posts/PostFeed.tsx:220-275`, `src/state/queries/post-feed.ts:177-227`, `src/state/queries/post-feed.ts:441-495`, `src/lib/api/feed/types.ts:1-32`, `src/lib/api/feed/following.ts:1-40`, `src/lib/api/feed/custom.ts:1-90`, `src/lib/api/feed/custom.ts:100-162`, `src/lib/api/feed/home.ts:1-107`, `src/lib/api/index.ts:59-200`, and `src/lib/async/retry.ts:1-35`.

Map the main feed path:

```txt
src/view/com/posts/PostFeed.tsx:220-275
  -> calls usePostFeedQuery
src/state/queries/post-feed.ts:177-227
  -> runs useInfiniteQuery queryFn
src/state/queries/post-feed.ts:441-495
  -> creates the correct FeedAPI implementation
src/lib/api/feed/types.ts:1-32
  -> defines the FeedAPI contract
src/lib/api/feed/following.ts:1-40
  -> fetches timeline
src/lib/api/feed/custom.ts:1-90
  -> fetches custom feed when logged in
src/lib/api/feed/custom.ts:100-162
  -> fetches custom feed when logged out
```

Study the interface in `src/lib/api/feed/types.ts:1-32`:

```ts
export interface FeedAPI {
  fetch: (opts: FetchFeedOptions) => Promise<FeedResponse>
  // Query code can call fetch without knowing whether this is home, author, list, or custom feed.
}
```

Error handling:

```ts
// src/lib/api/index.ts:181-198
try {
  await agent.com.atproto.repo.applyWrites(...)
} catch (e) {
  // Writes are caught and converted into app-level error handling.
}

// src/lib/async/retry.ts:1-35
export async function retry(...) {
  // Some operations get controlled retry behavior instead of one-shot failure.
}
```

Robustness rating: 3.5 out of 5. The app centralizes many server interactions through typed hooks and API classes, which is strong. The weaker spots are inconsistent error surface areas across features and manual URL construction in `src/lib/api/feed/custom.ts:121-147`, which deserves hardening.

**The "Aha" Moment:** Good API architecture lets screens ask for intent, while lower layers decide transport, pagination, and cache behavior.  
**Checkpoint Question:** Where does a feed response first land after the network call?

<details>
<summary>Answer</summary>

It lands in React Query through `useInfiniteQuery` in `src/state/queries/post-feed.ts:177-227`.

</details>

**Connects To:** Mission 13, Mission 14

## Mission 11: Context vs Props - When and Why
**Who this is for:** Mid  
**Time estimate:** 55 minutes  
**Goal:** You will understand when this app uses props and when it uses context.  
**The Concept:** Props are a direct message. Context is the shared room channel. Use props when the receiver is nearby and the data describes this specific rendering. Use context when many distant components need the same living service, like session, theme, modal controls, or shell state.  
**Find It In The Code:** Open `src/view/screens/Home.tsx:250-339`, `src/view/com/feeds/FeedPage.tsx:44-64`, `src/state/session/index.tsx:43-103`, `src/state/session/index.tsx:428-454`, `src/features/nuxs/components/Dot.tsx:1-31`, and `src/alf/index.tsx:120-124`.

Props example in `src/view/screens/Home.tsx:250-339`:

```tsx
<FeedPage
  feed={feedInfo} // Props: this child needs this exact feed.
  isPageFocused={selectedPage === index} // Props: this rendering has a specific focused state.
/>
```

The receiving contract is in `src/view/com/feeds/FeedPage.tsx:44-64`.

Context example in `src/state/session/index.tsx:43-103` and `src/state/session/index.tsx:428-454`:

```tsx
export function useSession() {
  return React.useContext(StateContext) // Context: many distant components need session.
}

export function useAgent() {
  return React.useContext(AgentContext) // Context: network hooks need authenticated API access.
}
```

Theme context appears in the tiny `Dot` component:

```tsx
// src/features/nuxs/components/Dot.tsx:12-31
const t = useTheme() // Context: theme is global visual state, not a parent-specific prop.
```

The theme hook itself is exported in `src/alf/index.tsx:120-124`.

**The "Aha" Moment:** Props describe this relationship; context describes a shared environment.  
**Checkpoint Question:** Why should `feed` be a prop but `theme` be context?

<details>
<summary>Answer</summary>

`feed` is specific to one `FeedPage` instance, so it belongs in props. `theme` affects many distant components, so it belongs in context via `useTheme` in `src/alf/index.tsx:120-124`.

</details>

**Connects To:** Mission 12, Mission 13

## Mission 12: The Component Composition Pattern
**Who this is for:** Mid  
**Time estimate:** 70 minutes  
**Goal:** You will understand how complex screens are assembled from focused child components and render callbacks.  
**The Concept:** Composition is a conversation thread made of smaller posts. Each reply adds meaning, but no single reply has to own the entire discussion. A complex screen stays readable when each child handles one part of the story.  
**Find It In The Code:** Open `src/view/com/posts/PostFeed.tsx:185-230`, `src/view/com/posts/PostFeed.tsx:389-689`, `src/view/com/posts/PostFeed.tsx:757-865`, `src/screens/PostThread/index.tsx:60-220`, and `src/screens/Profile/Header/index.tsx:1-220`.

Start with `src/view/com/posts/PostFeed.tsx:185-230`. The prop list shows how the component accepts feed identity, rendering hooks, behavior toggles, and callbacks.

Read `src/view/com/posts/PostFeed.tsx:389-689`. This section composes raw query data into typed `FeedRow` objects.

Then read `src/view/com/posts/PostFeed.tsx:757-865`:

```tsx
const renderItem = React.useCallback(({item}) => {
  switch (item.type) {
    case 'post':
      return <FeedItem item={item} /> // One row type becomes one child component.
    case 'slice':
      return <FeedSlice slice={item} /> // Composition keeps row-specific logic local.
    case 'header':
      return renderHeader?.() // Parent can inject header without owning the whole feed.
  }
}, [renderHeader])
```

Read `src/screens/PostThread/index.tsx:60-220` to see a screen compose a thread query, list behavior, composer reply behavior, and analytics. Read `src/screens/Profile/Header/index.tsx:1-220` to see header composition switch between profile header variants.

**The "Aha" Moment:** Composition keeps complex UI understandable by turning branching behavior into named children and render slots.  
**Checkpoint Question:** Why is `renderHeader` passed into `PostFeed` instead of hardcoded inside it?

<details>
<summary>Answer</summary>

Because different parents need different header behavior. `PostFeed` owns list rendering, while the parent owns page-specific header composition through `renderHeader`.

</details>

**Connects To:** Mission 13, Mission 15
