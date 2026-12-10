# Basic Q&A

Short answers to basic questions that came up while building and running the app. Run all commands in `app/`.

## What does `npm install` do?

It downloads the libraries the app needs, so the app can build and run.

1. It reads `package.json`, which lists the libraries (**dependencies**) and the versions allowed.
2. It reads `package-lock.json`, which records the exact versions installed last time, so every install gets the same ones.
3. It downloads those libraries, and the libraries they depend on, into the `node_modules/` folder.

| File or folder | What it is | Commit it? |
|---|---|---|
| `package.json` | The list of libraries and the scripts (`dev`, `build`, and so on) | Yes |
| `package-lock.json` | The exact versions installed | Yes |
| `node_modules/` | The downloaded libraries | No. Anyone can recreate it with `npm install`. |

**When to run it:**
- The first time, after cloning or copying the project.
- After `package.json` changes, for example after adding or upgrading a library.
- When `node_modules/` was deleted or seems broken.

You don't need to run it before each `npm run dev`.

## Why are there two files: `package.json` and `package-lock.json`?

They answer different questions:

| | `package.json` | `package-lock.json` |
|---|---|---|
| Question | Which libraries does the app need, and which versions are acceptable? | Exactly which versions are installed right now? |
| Written by | You (or `npm install <library>`) | npm, automatically. Never edit it by hand. |
| Lists | Only the libraries the app uses directly | Every installed library, including the libraries those libraries depend on |
| Size | Short | Thousands of lines |

**Why both are needed:** `package.json` usually allows a range of versions. For example, `"react": "^19.3.1"` means "19.3.1 or any newer 19.x". Without a lock file, installing next month could get React 19.4.0, while installing today gets 19.3.1. Each machine could end up with different code, and a bug could appear on one machine and not another.

`package-lock.json` records the exact version that was chosen (here, React `19.3.1`, plus where it was downloaded from). `npm install` installs those exact versions, so every machine, and every rebuild later, gets the same code.

**Pinning in `package.json`:** a version with no `^`, such as `"sql.js": "1.11.0"`, allows only that one version. This project pins `sql.js` because it must match `jeep-sqlite` (see the known pitfalls in [01_stack.md](01_stack.md)).

**Upgrading:** to move to newer versions on purpose, run `npm update` (stays within the ranges in `package.json`) or `npm install <library>@<version>`. Either one updates both files. Commit both.

## Can I run and test both the web app and Android at the same time?

Yes. They run separately and don't get in each other's way.

| | Web app | Android app |
|---|---|---|
| Started with | `npm run dev` | `npm run android`, then **Run ▶** in Android Studio |
| Runs code from | `src/`, served live by Vite | `dist/`, copied into the app at the last build |
| Needs the dev server? | Yes | No. The app holds its own copy of the code. |
| Shows code changes | Straight away (live reload) | Only after `npm run build`, `npx cap sync android` and **Run ▶** again |
| Data | Browser IndexedDB | SQLite on the device |

**Things to know:**
- **They can run different code.** The browser always shows the latest code. Android shows the code from its last build and sync. When you compare them, rebuild Android first.
- **Their data is separate.** A note created in the browser doesn't appear on Android, and the other way round.
- **Building while `npm run dev` runs is fine.** `npm run build` writes to `dist/`, and the dev server serves from `src/`, so you don't need to stop it.
- **One Chrome for both.** Use a normal tab for the web app, and `chrome://inspect` for the Android app's DevTools.
- **Memory.** An emulator, Android Studio and a dev server together use a lot of memory. If the Mac slows down, use a real phone instead of the emulator.

A good routine: develop and try changes in the browser, where feedback is fastest. Then rebuild and check on Android, for the things only a phone shows (back button, keyboard, rotation, working offline).
