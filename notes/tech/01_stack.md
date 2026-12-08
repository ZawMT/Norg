# Tech stack

## Requirements that shaped the choice

1. **Runs locally first**, offline, with no server.
2. **Standalone Android app** as well as a desktop browser version.
3. **Can be hosted later**, so users can share subjects with each other.
4. **Relational data** (see [../design/03_db_design.md](../design/03_db_design.md)).

## Chosen approach: web app + Capacitor

Build **one web app**. Run it in the browser on desktop, and package it as an Android app with **Capacitor**.

| Part | Choice | What it's for |
|---|---|---|
| Language | **TypeScript** | All app code. Type checks catch mistakes early. |
| UI | **React** | Screens and components |
| Build tool | **Vite** | Dev server and production build of the web app |
| Styling | **Tailwind CSS** | Layout and styling |
| Note content | **Markdown** (rendered with a library such as `react-markdown`) | Note bodies: lists, bold, tables, code |
| Database access | **Drizzle ORM** | Type-safe queries and schema migrations. Works with SQLite and Postgres. |
| Storage on Android | **SQLite**, native, through a Capacitor SQLite plugin | A real database file in the app's private storage |
| Storage in the browser | **SQLite compiled to WebAssembly**, saved in browser storage | The same SQL schema, running inside the browser |
| Android app | **Capacitor** | Wraps the web app as an installable Android app |
| *Later:* server | A Node.js API (framework not decided) | Accounts, sharing, sync |
| *Later:* hosted database | **Postgres** | Shared data for all users |
| *Later:* sign-in | Not decided | Signed-in users only, for viewing public subjects |

The exact SQLite packages for browser and Android, and how Drizzle connects to each, will be confirmed when the project is set up.

## How Capacitor works

A Capacitor app is the web app running inside **Android System WebView**, the same Chromium engine Chrome uses, in a full-screen app window.

| | Browser tab | Capacitor app |
|---|---|---|
| Where the files come from | Downloaded from a server | Bundled inside the APK. Works fully offline. |
| Browser interface | Address bar, tabs | None. It has its own icon and splash screen. |
| Access to the phone | Limited web APIs | Plugins add native features (SQLite, files, share, back button) |
| Data storage | Browser storage, cleared if the user clears site data | The app's private storage. Removed only when the app is uninstalled. |

You can debug it with Chrome DevTools through `chrome://inspect`. Performance is fine for list- and text-based apps.

## Two storage setups

The browser has no built-in SQLite and can't open database files on disk, so storage works differently per platform:

- **Android:** JavaScript calls native code, which writes to a real SQLite file. Simple and reliable.
- **Browser:** SQLite runs in WebAssembly, and the database is saved in browser storage (for example the Origin Private File System or IndexedDB).

Consequences:

- The data code should go through **one storage interface**, so the rest of the app doesn't care which platform it runs on.
- Both platforms need testing.
- Browser storage can be wiped by "clear site data", so **export/backup** should arrive early.
- Each device has its own copy of the data until a hosted backend with sync exists.

## Alternatives considered

| Option | Why it wasn't chosen |
|---|---|
| **Next.js** (server-based web app) | Fastest way to a browser app, but it needs a running server, so it can't be a standalone offline Android app. |
| **Expo / React Native** + expo-sqlite | A good, more native mobile experience. The browser version is less mature, and it faces the same browser storage limits. The better choice if phone-first. |
| **NoSQL database** | The data is relational, especially the many-to-many tags. See [../design/03_db_design.md](../design/03_db_design.md). |

## Path to hosting

1. **Now:** one local database per device. A single local user, no sign-in.
2. **Later:** add a backend API with Postgres, and sign-in.
3. **Sync:** devices sync their local SQLite data with the server. The data model (UUIDs, `updated_at`, soft delete) is designed for this from the start.
4. **Sharing:** public subjects, search, feeds, and Follow/Ignore are served by the backend.
