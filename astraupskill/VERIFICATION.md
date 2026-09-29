# Verification scope and reproduction

The focused suite targets [profile.ts](../social-app/src/state/queries/profile.ts) and the actual blocked-query key. It executes the exact extracted unblock hook with controlled dependencies. Four runtime cases cover success, signed-out rejection, remote failure identity and delayed completion. A modeled runner calls success only after the mutation resolves; React and TanStack are not mounted.

From `social-app`, run:

```text
yarn --ignore-engines run test:crud-upskill
```

The project requires Node 24.15 or later. The device's Node 22.16 runs this dependency-free learning harness with an explicit Yarn engine override. The first attempt without that override was rejected by Yarn before tests executed. This record must not be interpreted as native application compatibility or a successful full Jest, lint, typecheck, Expo, browser or mobile run. No translation extraction or compilation was performed.

The original production file and package metadata are stored in [snapshots](snapshots). The package change only adds the dedicated script. The test uses actual query-key source, but its agent, session, URI parser, query client and feed-reset collaborators are adapters. Consequently, it proves callback arguments and ordering, not a successful server commit, query refetch, rendered removal, session-switch safety or durable retry behavior. The captured evidence appended below is authoritative for the accepted command, terminal result and numeric test count.

## Astra execution evidence

The captured focused production-source suite executed 4 tests: all passed, zero failed and zero skipped. Read the [captured output](evidence/crud-b04-astra-runtime3.log) and [exact command and limits](evidence/results.json). Earlier check records remain preserved in the workspace.
