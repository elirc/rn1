# Tier 1: Junior Missions

## Mission 1: The App's Heartbeat
**Who this is for:** Junior  
**Time estimate:** 35 minutes  
**Goal:** You will understand how the native app starts, where React first mounts, and why the provider stack exists before any screen is visible.  
**The Concept:** Mounting is the moment React Native plugs your React tree into the native app container. In this app, it feels like opening the Bluesky client at the front door: the phone gives React Native a room, `registerRootComponent` puts the app inside it, and the provider stack turns on the lights, account session, language, cache, moderation, and UI systems before the user enters the timeline.  
**Find It In The Code:** Open `index.js:1-18`, then `src/App.native.tsx:90-109`, `src/App.native.tsx:111-214`, and `src/App.native.tsx:217-274`.

Read `index.js:1-18` first:

```js
import 'react-native-gesture-handler' // Must run before navigation gestures are used.
import 'view/icons' // Registers icon side effects before UI renders.
import './src/platform/polyfills' // Makes runtime APIs consistent across devices.

import {registerRootComponent} from 'expo' // Expo's bridge between native startup and React.
import {LogBox} from 'react-native' // Lets the app silence known noisy warnings.

import App from 'src/App' // The root React component for this platform.

LogBox.ignoreLogs([...]) // Keeps known third-party warning noise out of dev output.

registerRootComponent(App) // This is the first mount handoff into React Native.
```

Now read `src/App.native.tsx:90-109`. These lines do not render UI. They prepare native startup behavior: hide the splash screen manually, lock orientation for phones, and prefetch data the app expects soon after launch.

Read `src/App.native.tsx:111-214`. `InnerApp` is the app's loaded interior. It resumes the session in `src/App.native.tsx:120-136`, reacts to a dropped session in `src/App.native.tsx:138-144`, and returns the provider stack in `src/App.native.tsx:146-214`.

```tsx
function InnerApp() {
  const [isReady, setReady] = React.useState(false) // UI waits until launch work finishes.
  const {resumeSession} = useSessionApi() // Session logic comes from context.

  React.useEffect(() => {
    const start = async () => {
      await resumeSession() // Restore account before showing account-sensitive UI.
      setReady(true) // This flips the app from startup shell to real UI.
    }
    start()
  }, [resumeSession]) // This promise is the launch handshake.

  return (
    <GestureHandlerRootView>
      <Shell /> {/* Screens mount only after all providers above have supplied app services. */}
    </GestureHandlerRootView>
  )
}
```

Finish with `src/App.native.tsx:217-274`. `App` initializes persisted state and device identity in `src/App.native.tsx:220-224`, wraps `InnerApp` in top-level providers in `src/App.native.tsx:227-271`, and exports `Sentry.wrap(App)` in `src/App.native.tsx:274-274`.

**The "Aha" Moment:** The app does not start at a screen; it starts by building the environment a screen needs in order to be truthful.  
**Checkpoint Question:** Where does React Native first receive the root React component?

<details>
<summary>Answer</summary>

`index.js:18-18` calls `registerRootComponent(App)`, which hands the root `App` component to Expo and React Native.

</details>

**Connects To:** Mission 2, Mission 6

## Mission 2: The Folder Mental Model
**Who this is for:** Junior  
**Time estimate:** 30 minutes  
**Goal:** You will understand what every top-level folder is responsible for and where to begin when hunting for code.  
**The Concept:** Think of this repo like a social app campus. `src` is where people spend the day, `assets` is the supply closet, `docs` is the handbook, `scripts` is the maintenance shed, and service folders like `bskyweb` are neighboring buildings that help the app appear on the web.  
**Find It In The Code:** Open the root listing at `README.md:1-25`, then compare it with `package.json:28-82`, `package.json:83-220`, and `docs/testing.md:1-36`.

Guided map of top-level folders:

```txt
.bundle/       # Metro or bundler support files.
.claude/       # Local assistant/project guidance.
.github/       # CI, issue templates, and repository automation.
.husky/        # Git hook scripts.
.jscodeshift/  # Codemod utilities for large code transformations.
assets/        # Images, fonts, and static app media.
bskyembed/     # Embed-specific service surface.
bskylink/      # Link service surface.
bskyogcard/    # Open Graph card generation service surface.
bskyweb/       # Web service that serves React Native Web.
code-signing/  # Release signing support.
dev-env/       # Development environment helpers.
docs/          # Human-facing project documentation.
eslint/        # Lint rules and lint support code.
jest/          # Jest setup and test environment code.
modules/       # Native or Expo modules owned by this app.
patches/       # Package patches applied to dependencies.
plugins/       # Local plugin integrations.
scripts/       # Build, audit, and maintenance scripts.
src/           # Main React Native application code.
web/           # Web-specific static/support files.
__e2e__/       # End-to-end tests.
__mocks__/     # Test doubles.
__tests__/     # Unit and integration tests.
```

Read `README.md:1-25` to confirm the app identity and that React Native plus TypeScript are the main technologies. Read `package.json:28-82` to see scripts, because scripts reveal how maintainers expect you to run, test, and inspect the app. Read `package.json:83-220` to see dependencies, because dependencies reveal the app's major capabilities. Finish with `docs/testing.md:1-36` to see how the repo expects tests to be run.

**The "Aha" Moment:** Folder names are a search strategy: they tell you where a responsibility should live before you know the implementation.  
**Checkpoint Question:** If you need to change a user-visible screen, where should you look first?

<details>
<summary>Answer</summary>

Start in `src/`, usually under `src/screens/`, `src/view/`, or `src/features/`, depending on whether the change is a full screen, shared UI, or feature-specific workflow.

</details>

**Connects To:** Mission 3, Mission 6

## Mission 3: Your First Component
**Who this is for:** Junior  
**Time estimate:** 35 minutes  
**Goal:** You will understand JSX, props, and the render cycle through one tiny component.  
**The Concept:** A component is a small stage direction for React. Props are the cues handed to the actor, JSX is the blocking on stage, and rendering is React asking, "Given these cues right now, what should the audience see?" In a social app, a small status dot can carry meaning without owning the whole profile menu.  
**Find It In The Code:** Open `src/features/nuxs/components/Dot.tsx:1-31` and `src/view/com/profile/ProfileMenu.tsx:251-272`.

Read `src/features/nuxs/components/Dot.tsx:1-31` line by line:

```tsx
export function Dot({top, bottom, left, right}: Props) {
  const t = useTheme() // Reads the current theme from context.

  return (
    <View
      style={[
        styles.dot, // Stable base shape: 8x8 circle.
        t.atoms.bg_contrast_975, // Theme decides the color.
        {top, bottom, left, right}, // Props decide where it sits.
      ]}
    />
  )
}
```

The props in `src/features/nuxs/components/Dot.tsx:6-11` are optional numbers. The component does not know why a dot is needed; it only knows how to draw one at the requested offset.

Now read `src/view/com/profile/ProfileMenu.tsx:251-272`. The parent decides whether the dot appears:

```tsx
{statusNudgeActive && <Dot top={1} right={1} />}
// The parent owns the condition.
// Dot owns the visual shape.
// React re-renders this area when statusNudgeActive or props change.
```

**The "Aha" Moment:** A good small component owns presentation, not the decision that makes it meaningful.  
**Checkpoint Question:** Why does `Dot` accept `top` and `right` instead of reading `statusNudgeActive` itself?

<details>
<summary>Answer</summary>

Because `Dot` is reusable presentation. `ProfileMenu` owns the product decision, while `Dot` only owns how a dot is drawn and positioned.

</details>

**Connects To:** Mission 4, Mission 12

## Mission 4: Props Are a Contract
**Who this is for:** Junior  
**Time estimate:** 40 minutes  
**Goal:** You will understand how a parent and child agree on what data and callbacks mean.  
**The Concept:** A prop contract is like a post card passed across the app: the sender promises to include the right fields, and the receiver promises to interpret them consistently. If either side changes the meaning, the user gets the wrong timeline, header, or interaction.  
**Find It In The Code:** Open `src/view/screens/Home.tsx:102-248`, `src/view/screens/Home.tsx:250-339`, `src/view/com/feeds/FeedPage.tsx:44-64`, and `src/view/com/feeds/FeedPage.tsx:139-183`.

Start at `src/view/screens/Home.tsx:102-248`. `HomeScreenReady` computes which feed is selected, which feeds are pinned, and which callbacks the feed pages need.

Then read `src/view/screens/Home.tsx:250-339`:

```tsx
{pinnedFeedInfos.map((feedInfo, index) => (
  <FeedPage
    key={feedInfo.uri} // Parent promises stable identity.
    feed={feedInfo} // Parent promises this describes the feed.
    isPageFocused={selectedPage === index} // Parent tells child whether it should be active.
    renderHeader={renderHeader} // Parent gives child a way to render shared page chrome.
  />
))}
```

Now open `src/view/com/feeds/FeedPage.tsx:44-64`. This is the contract:

```tsx
export function FeedPage({
  feed, // Required: the feed descriptor this page renders.
  isPageFocused, // Required: whether this feed should perform active-screen behavior.
  renderHeader, // Optional/shared: lets parent control header composition.
}: FeedPageProps) {
  // FeedPage can trust these names because TypeScript checks the contract.
}
```

Finish at `src/view/com/feeds/FeedPage.tsx:139-183`. `FeedPage` passes a narrower contract into `PostFeed`, including `enabled`, `feed`, callbacks, and header renderers.

**The "Aha" Moment:** Props are not just values; they are a typed promise about responsibility between two components.  
**Checkpoint Question:** Who decides which feed is focused, `HomeScreenReady` or `FeedPage`?

<details>
<summary>Answer</summary>

`HomeScreenReady` decides focus in `src/view/screens/Home.tsx:102-248` and passes it down to `FeedPage` through `isPageFocused`.

</details>

**Connects To:** Mission 5, Mission 11

## Mission 5: Following the Data
**Who this is for:** Junior  
**Time estimate:** 45 minutes  
**Goal:** You will understand where persisted data first enters the app and how feed data moves toward the screen.  
**The Concept:** Data in this app moves like posts moving through a moderation queue: first it is fetched or restored, then shaped, then handed to UI that can display it. The important skill is not memorizing every function; it is learning to follow the handoff points.  
**Find It In The Code:** Open `src/state/persisted/index.ts:17-92`, `src/state/session/util.ts:10-13`, `src/state/session/agent.ts:48-88`, `src/App.native.tsx:217-274`, `src/state/queries/post-feed.ts:177-227`, and `src/view/com/posts/PostFeed.tsx:220-275`.

Start with persisted state in `src/state/persisted/index.ts:17-92`:

```ts
export async function init() {
  const stored = await BSKY_STORAGE.getString(DATA_KEY) // Reads saved app data.
  _state = stored ? schema.parse(JSON.parse(stored)) : defaults // Validates before use.
}

export function get<K extends keyof Schema>(key: K) {
  return _state[key] // Consumers get typed persisted values.
}
```

Then read `src/App.native.tsx:217-274`. The root app calls persisted initialization before rendering the inner app.

For session data, read `src/state/session/util.ts:10-13` and `src/state/session/agent.ts:48-88`. The last active account is read from storage, then an authenticated agent is resumed when possible.

For feed data, jump to `src/state/queries/post-feed.ts:177-227`:

```ts
const query = useInfiniteQuery({
  queryKey, // Cache identity for this feed.
  queryFn: async ({pageParam}) => {
    const res = await api.fetch({cursor: pageParam}) // Network data enters here.
    return res // React Query stores the page result.
  },
})
```

Finally read `src/view/com/posts/PostFeed.tsx:220-275`. The UI calls `usePostFeedQuery`, receiving data that has already moved through the query layer.

```txt
AsyncStorage
  -> src/state/persisted/index.ts:17-92
  -> src/App.native.tsx:217-274
  -> src/state/session/agent.ts:48-88
  -> provider context
  -> screens and queries

Network feed API
  -> src/state/queries/post-feed.ts:177-227
  -> React Query cache
  -> src/view/com/posts/PostFeed.tsx:220-275
  -> visible feed rows
```

**The "Aha" Moment:** Data becomes understandable when you follow ownership changes: storage owns raw saved data, query hooks own remote data, and components own display.  
**Checkpoint Question:** Which layer stores feed pages after they are fetched?

<details>
<summary>Answer</summary>

React Query stores feed pages through `useInfiniteQuery` in `src/state/queries/post-feed.ts:177-227`.

</details>

**Connects To:** Mission 7, Mission 10

## Mission 6: Navigation = the App's Skeleton
**Who this is for:** Junior  
**Time estimate:** 50 minutes  
**Goal:** You will understand the navigation map and how route configuration turns into screens.  
**The Concept:** Navigation is the app's skeleton because it decides what can be reached, what stacks on top of what, and which screens are sibling destinations. In Bluesky terms, tabs are your main neighborhoods, stacks are the path deeper into a conversation, and modals are temporary overlays that ask for attention without changing where you live.  
**Find It In The Code:** Open `src/Navigation.tsx:147-158`, `src/Navigation.tsx:160-230`, `src/Navigation.tsx:520-647`, `src/Navigation.tsx:651-690`, `src/Navigation.tsx:700-843`, `src/Navigation.tsx:851-910`, `src/Navigation.tsx:1010-1075`, and `src/routes.ts:9-98`.

Start with navigator creation in `src/Navigation.tsx:147-158`:

```tsx
export const navigationRef = createNavigationContainerRef() // Global escape hatch for navigation.
const Tab = createBottomTabNavigator() // Main native tab shell.
const Stack = createNativeStackNavigatorWithAuth() // Stack wrapper with auth-aware behavior.
```

Read `src/Navigation.tsx:160-230`, then `src/Navigation.tsx:520-647`. These sections define route names and the components they open.

Read `src/Navigation.tsx:651-690`. `TabsNavigator` defines the main tab map.

```txt
TabsNavigator
  HomeTab
  SearchTab
  NotificationsTab
  MyProfileTab
  MessagesTab
```

Read `src/Navigation.tsx:700-843`. Each tab gets a stack, so a tab can start at one screen and push deeper screens like profiles, threads, or settings.

Read `src/Navigation.tsx:851-910` and `src/routes.ts:9-98`. These lines connect URLs and deep links to navigation state.

Finish at `src/Navigation.tsx:1010-1075`:

```tsx
<NavigationContainer
  ref={navigationRef} // Lets non-screen code navigate when needed.
  linking={LINKING} // Converts incoming URLs into navigation state.
  onReady={...} // Marks navigation as initialized.
  onStateChange={...} // Reacts to route changes for analytics and app behavior.
>
  {children}
</NavigationContainer>
```

**The "Aha" Moment:** Navigation is not just moving between screens; it is the app's typed map of possible user journeys.  
**Checkpoint Question:** What is the difference between the tab navigator and the stack navigators here?

<details>
<summary>Answer</summary>

The tab navigator in `src/Navigation.tsx:651-690` defines the main top-level destinations. The stack navigators in `src/Navigation.tsx:700-843` let each tab push deeper screens on top of its root.

</details>

**Connects To:** Mission 7, Mission 13
