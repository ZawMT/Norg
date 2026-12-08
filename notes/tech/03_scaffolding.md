# Scaffolding

**Scaffolding** means creating a project's starting structure: folders, config files, dependencies, and a minimal working app to build on.

## Where the starting code comes from

The starting code comes from the **official setup tools** of each technology, no matter who or what runs them:

| Part | Tool |
|---|---|
| React + TypeScript web app | `npm create vite@latest` (React + TypeScript template) |
| Styling | The Tailwind CSS setup for Vite |
| Database schema and migrations | `drizzle-kit` |
| Android app | Capacitor CLI (`npx cap init`, `npx cap add android`) |

Beyond running these, scaffolding means wiring the parts together: the storage interface for browser and Android, the database schema, the folder layout, linting and formatting, and the first screens.

## Who does the scaffolding?

The project can be scaffolded by hand, or by an AI coding agent such as Claude Code or Antigravity. Antigravity is an AI coding environment (an editor with a built-in agent), not a scaffolding tool. It is an alternative to Claude Code, not to Vite.

| | Claude Code | Antigravity (or a similar AI coding environment) |
|---|---|---|
| Where you work | Terminal, alongside any editor | Its own editor, with a visual agent and browser preview |
| Project context | Reads the repo, including these notes | Reads the repo, including these notes |
| Output | Normal code in the repo | Normal code in the repo |
| Lock-in | None | None |

**In practice:** use whichever agent already has the design context, and keep that context **in the repo** (this `notes/` folder). Then any tool, or any person, can pick up the project later. Because the output is a standard project, switching tools costs nothing.

## Lock-in

**Lock-in** means being stuck with a tool or service because leaving it would be hard or expensive.

- **High lock-in:** your work exists only in the tool's own format or platform. Leaving means rebuilding or rewriting.
- **Low or no lock-in:** the tool produces standard files or uses standard technology that works elsewhere.

### Examples of high lock-in

| Area | Example | Why |
|---|---|---|
| App builders | **Bubble** (no-code) | The app lives only inside Bubble and its source code can't be exported. Leaving means rebuilding from scratch. |
| Databases | **Firebase Firestore** | The data can be exported, but all the code uses Firestore's own API and security rules. Moving to Postgres means rewriting. |
| Business platforms | **Salesforce** or **Power Apps** custom apps | The logic is written in the platform's own language or format, and only runs there. |
| Cloud services | **DynamoDB**, **Lambda + Step Functions** | AWS-only APIs and workflow formats. Moving to another cloud means redesigning. |
| Note apps | **Notion**, **OneNote** | Export exists, but structure (database links, views, layout) is lost or flattened. |

### The cloud trade-off

| Higher lock-in | Lower lock-in |
|---|---|
| DynamoDB (AWS-only API) | RDS for PostgreSQL (standard Postgres that runs anywhere) |
| Lambda + Step Functions (AWS workflow format) | Containers on ECS/EKS (a standard Docker image runs on any cloud) |

Provider-specific services are often easier and cheaper to run, but harder to leave. Choosing them can be a sensible, deliberate trade-off.

### Lock-in in Norg's stack

Norg deliberately uses low lock-in choices:

- **SQLite and Postgres**: standard SQL databases.
- **React, TypeScript, Vite, Drizzle, Tailwind**: open source and widely used.
- **Data**: plain tables that can be exported at any time.
- **Capacitor**: the closest thing to lock-in, and mild, because the app inside is still a normal web app.

## Planned scaffolding steps (not started)

1. Create the Vite + React + TypeScript project.
2. Add Tailwind CSS, linting and formatting.
3. Add Drizzle and define the schema from [../design/03_db_design.md](../design/03_db_design.md).
4. Set up the storage interface: SQLite in WebAssembly for the browser, the native SQLite plugin for Android.
5. Add Capacitor and the Android platform.
6. Build the first screens: subjects → topics → notes, with tags.
