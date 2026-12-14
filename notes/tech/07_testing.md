# Testing

Automated tests check that existing behaviour keeps working when the code changes. Run all commands in `app/`.

## Run the tests

```sh
cd app
npm test              # run every test once (about 2 seconds)
npm run test:watch    # keep running, and re-run the affected tests on every save
```

A passing run ends with a line such as `Tests 90 passed (90)`. A failing test prints its name, what was expected and what came out.

Run `npm test` before every commit. Together with `npm run typecheck` and `npm run lint`, it is the check that nothing broke.

## Tools

| Tool | What it does |
|---|---|
| **Vitest** | The test runner. Uses the same setup as Vite, so tests import the app's code as it is. |
| **sql.js** | SQLite compiled to WebAssembly, running in Node. Tests use a **real SQLite database** in memory, not a fake one. |
| **happy-dom** | A browser-like environment in Node, for code that parses HTML (note bodies). |

## How the tests reach the database

The app talks to SQLite through the Capacitor plugin, which only runs in a browser or on Android. `src/test/testDb.ts` offers the few plugin methods the app uses (`execute`, `run`, `query`, transactions) on top of sql.js. So the tests run the app's own code unchanged: the same migrations, the same Drizzle setup and the same data functions.

`src/test/setup.ts` runs before every test file and replaces three browser-only parts:

- saving the database to IndexedDB: turned off (the test database lives in memory)
- the image file store: kept in a `Map`, with the same functions
- `createImageBitmap` (reading an image's size): a stand-in that reports a fixed size

Each test starts with a fresh, empty database (`createTestDb()`), so tests never affect each other.

## What is tested

Test files sit next to the code they test, named `*.test.ts`.

| File | Covers |
|---|---|
| `src/lib/tags.test.ts` | Tag naming rules (design 02, section 2) |
| `src/lib/images.test.ts` | Image type and size limits, finding image ids in note bodies |
| `src/lib/richText.test.ts` | Note HTML is cleaned before display: no scripts, palette colours only |
| `src/lib/sort.test.ts` | Sorting by title and by time |
| `src/lib/versions.test.ts` | Version files: naming, newest first comparing numbers (10.0.0 after 9.0.0), the app's own files |
| `src/lib/markdownPaste.test.ts` | Pasting Markdown: what counts as Markdown, conversion, text indented as a whole, tables, formatted pastes left alone, code-editor clipboards, nothing unsafe kept |
| `src/lib/presets.test.ts` | Presets: every file in `app/presets/` is usable, broken files left out, adding several at once, adding again |
| `src/lib/quotes.test.ts` | Qroulette: reading quote files, random pick that never repeats the previous quote, the app's own files |
| `src/lib/tables.test.ts` | Tables in the editor: inserting by size, selected text kept, no table in a table, rows, columns and header row |
| `src/lib/sections.test.ts` | The About page's topics: splitting its text at `##` headings |
| `src/lib/text.test.ts` | Counts in words, as shown in delete confirmations |
| `src/db/migrate.test.ts` | A fresh database gets the full schema; migrations never run twice |
| `src/data/notes.test.ts` | Users, notes, tags per subject, unused tags, study by tag, "general", ownership, deleted notes hidden everywhere |
| `src/data/filter.test.ts` | The filter box: matching by own text or anything inside, formatting ignored, deleted items and other profiles left out |
| `src/data/delete.test.ts` | Deleting subjects, topics and notes: counts, everything under them hidden, shared batch ids, earlier deletes keep their own batch, ownership |
| `src/backup/format.test.ts` | Reading backup files: valid, damaged, newer version, base64 images |
| `src/backup/backup.test.ts` | Back up and restore end to end: overwrite, skip, one by one, images, other profiles, matching by title, failed restore changes nothing |

## Adding tests

- **Every new feature or rule comes with tests.** The rules in `notes/design/` are a good checklist: each rule should have a test that fails if the rule is broken.
- **When fixing a bug,** first write a test that shows the bug (it fails), then fix the code (it passes). The bug can't come back unnoticed.
- `src/test/fixtures.ts` has helpers to create users, subjects, topics, notes and images with the app's own functions.

## Later

- **Whole-app tests in a real browser** (Playwright) for a few key paths, such as sign in, create a note, back up and restore. Slower, so only a handful.
- **Run the tests on every push** with a GitHub Action, and only deploy to Firebase Hosting when they pass.
