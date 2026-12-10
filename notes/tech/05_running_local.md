# Running locally (browser)

The quickest way to use and try the app is in a desktop browser. Run all commands in `app/`. For Android, see [06_running_android.md](06_running_android.md).

## Start the app

```sh
cd app
npm install     # first time only, and again after package.json changes
npm run dev
```

- **`npm install`** downloads the libraries into `node_modules/` (see [04_basic_q_a.md](04_basic_q_a.md)).
- **`npm run dev`** first runs the `predev` script, which copies SQLite's WebAssembly file (`sql-wasm.wasm`) into `public/assets/` so the database can run in the browser. Then **Vite** starts a local web server.

Open the address the terminal prints, usually **http://localhost:5173**.

- **Live reload:** while the server runs, the page updates each time you save a file in `src/`.
- **Stop:** press `Ctrl+C` in the terminal.

## Where the data is saved

Notes are saved in the browser's **IndexedDB**, and they survive reloads and restarts.

The browser keeps separate storage for each **origin** (scheme + host + port):

| Address | Storage |
|---|---|
| `http://localhost:5173` | One IndexedDB |
| `http://localhost:5174` | A different, separate IndexedDB |
| `http://127.0.0.1:5173` | Different again |

**Pitfall: the port can change.** `vite.config.ts` doesn't set a port. If 5173 is already in use (for example, by a dev server left running in another terminal), Vite quietly uses 5174, 5175 and so on. The app then opens with **no notes**. They aren't lost: they're still stored under the old port.

- **To find the old port:** in Chrome, open `chrome://settings/content/all` and search for `localhost`.
- **To run on a given port:** `npm run dev -- --port 5174 --strictPort`. The `--` passes the options on to Vite, and `--strictPort` makes Vite stop with an error instead of switching ports.
- **To fix the port for good:** add `server: { port: 5173, strictPort: true }` to `defineConfig` in `vite.config.ts`.

There's no export or import yet, so notes can't be moved between ports or browsers.

**To start with an empty app:** DevTools → **Application** → **Storage** → **Clear site data**, then reload.

## Trying it out

Chrome DevTools (`Cmd+Option+I`) is the main tool:

| Tab | Use it to |
|---|---|
| **Console** | See errors and warnings |
| **Application → IndexedDB** | See the saved database |
| **Network** | Check that files such as `sql-wasm.wasm` load |
| **Device toolbar** (`Cmd+Shift+M`) | See the app at phone size |

A good quick check: create a subject, a topic and a note with tags, reload the page, and check that everything is still there.

## Trying the production build

`npm run dev` runs a development version. To try exactly what users get:

```sh
npm run build     # type check, then build into dist/
npm run preview   # serve dist/, usually at http://localhost:4173
```

`preview` uses its own port, so it has its **own, separate data** (see above).

`npm run dev` does not type-check, so the app can work in `dev` while `npm run build` fails. Check before calling a change done:

```sh
npm run typecheck   # TypeScript errors
npm run lint        # code issues
```

## Common problems

| Problem | Likely cause |
|---|---|
| The app opens with no notes | A different port or address than last time (see above) |
| WebAssembly `LinkError` at startup | `sql.js` and `jeep-sqlite` versions don't match (see the known pitfalls in [01_stack.md](01_stack.md)) |
| `sql-wasm.wasm` not found | The `predev` copy didn't run. Run `node scripts/copy-wasm.mjs`, or start with `npm run dev` rather than calling `vite` directly. |
| `Cannot find module ...` | Run `npm install` |
