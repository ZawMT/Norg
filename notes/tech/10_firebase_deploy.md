# Deploying to Firebase Hosting

The web app is a static site: plain files (HTML, JavaScript, CSS, the SQLite `.wasm` file, the presets) with no server code. Firebase Hosting serves those files for free on the Spark plan. All user data stays in each user's browser, so nothing is stored on Firebase.

- Live site: `https://norg-7a062.web.app`
- The project ID (`norg-7a062`) is in `.firebaserc`. It can't be changed.

## One-time setup (already done)

1. Install the Firebase CLI: `npm install -g firebase-tools`.
2. Log in: `firebase login`. Check the account with `firebase login:list`; switch with `firebase logout` then `firebase login`.
3. Create the project at console.firebase.google.com on the **Spark (free)** plan. Turn off Google Analytics; it isn't needed. Don't add an app there.
4. From the **repo root**, run `firebase init hosting` and answer:

| Prompt | Answer |
|---|---|
| Project Setup | Use an existing project, then pick the project |
| Public directory | `app/dist` |
| Single-page app (rewrite all urls to /index.html)? | Yes |
| Automatic builds and deploys with GitHub? | No (set up separately) |
| `app/dist/index.html` already exists. Overwrite? | **No**: Yes would replace the app with a placeholder page |
| Install agent skills? | No |

Use **Hosting**, not **App Hosting**. App Hosting is for server-rendered apps and needs the paid Blaze plan.

## Files it created

| File | What it is | Commit? |
|---|---|---|
| `firebase.json` | Hosting settings: serve `app/dist`, send every path to `index.html` | Yes |
| `.firebaserc` | Which Firebase project this folder deploys to | Yes |
| `.gitignore` (root) | Firebase's template; the useful entry is `.firebase/`, the local deploy cache | Yes |

None of them hold secrets.

The rewrite rule in `firebase.json` matters. The app's pages (for example a topic page) exist only in the browser's router, not as files. Without the rule, reloading such a page gives a 404.

## Cache headers

`firebase.json` tells browsers how long to keep each file:

| Files | Cache-Control | Why |
|---|---|---|
| `assets/*.js`, `assets/*.css` | `public, max-age=31536000, immutable` (one year) | Hashed names: see below. The contents behind a name never change, so the browser never has to check. |
| Everything else: `index.html`, every app page, `favicon.svg`, `assets/sql-wasm.wasm` | `no-cache` | Their names stay the same when their contents change. The browser keeps a copy but asks the server each time whether it changed (a small, quick check). |

### Hashed names

When Vite builds the app, it adds to each file's name a fingerprint (hash) of what's inside:

```
assets/japanese-B2sZYEDJ.js
                ^^^^^^^^ fingerprint of the contents
```

If the file changes (for example, the Japanese preset is edited) and the app is built again, the fingerprint changes, and so does the name:

```
assets/japanese-Xk91PqTz.js
```

So a name always stands for the same contents. That makes a long cache safe. After a deploy:

1. The browser checks `index.html` (it's `no-cache`) and gets the new one.
2. The new `index.html` asks for `japanese-Xk91PqTz.js`. The browser has never seen that name, so it downloads it.
3. The old `japanese-B2sZYEDJ.js` is no longer asked for. It stays in the cache, unused, until the browser clears it.

The browser never shows old contents under a current name.

`index.html` can't work this way: its name never changes. Cached for a year, it would keep pointing to the old files, and users wouldn't see an update. Think of `index.html` as the table of contents, checked on every visit, and the hashed files as chapters: a new version of a chapter always comes with a new title.

Presets are built into hashed `.js` files, so they follow the same rules: new presets appear on the next page load after a deploy.

`sql-wasm.wasm` is copied as-is from `public/assets/` and has no hash in its name. That's why the long cache covers only `.js` and `.css`, not all of `assets/`. Any file added under `public/` also has no hash and gets `no-cache`.

The `**` rule comes first and the `assets` rule second; the later rule wins for the files it matches. Without any rule, Firebase caches every file for one hour.

To check on the live site: `curl -sI https://norg-7a062.web.app/ | grep -i cache-control`.

## Deploying

From the repo root:

```
cd app && npm run build && cd ..
firebase hosting:channel:deploy preview --expires 7d
```

Open the preview URL it prints and check it (see the checklist below). Then:

```
firebase deploy --only hosting
```

Always build first: Firebase uploads whatever is in `app/dist`, even an old build.

### Checklist

1. The app loads, and the browser console shows no errors. `sql-wasm.wasm` loads (Network tab).
2. Create something, reload, and it's still there.
3. Open a deeper page, reload, and it opens again (no 404).
4. Presets: all are listed and can be added.

## Why deploy a preview first

`hosting:channel:deploy` puts the build on a **separate, temporary URL** (a "preview channel"), for example `https://norg-7a062--preview-xxxxxxxx.web.app`. The live site isn't touched.

- **Same servers as the live site.** Running locally (`npm run dev`, or `firebase emulators:start --only hosting`) is close, but not the same. The preview checks what only real hosting shows: the rewrite rule, the `.wasm` file's type, HTTPS, and files that were or weren't uploaded.
- **Users never see a broken build.** If the preview fails, fix it and deploy another preview. The live site keeps running the last good version.
- **Something to share.** The link can go to a tester before release.
- **It cleans up by itself.** The channel expires after the time given (`--expires`, up to 30 days). Deploying to the same name (`preview`) again replaces it.
- **It costs nothing extra** on the Spark plan.

For a small change the preview can be skipped. Use it for releases, and whenever the build setup, `firebase.json`, or presets change.

With CI/CD, a preview is made automatically for each pull request, and the live deploy happens on merge to `main`.

## Data on different URLs

Browser storage belongs to each address (origin). So these are three separate places, each with its own data:

- `norg-7a062.web.app` (the one to use)
- `norg-7a062.firebaseapp.com` (same site, other address)
- each preview URL

Data made on a preview doesn't appear on the live site. To move it, use ☰ › **Back up and restore**: back up on one, restore on the other.

Deploying a new version doesn't touch users' data. Only the app files are replaced.

## Going back to an earlier version

Firebase keeps past releases. In the console, open **Hosting**, find the release history, and pick **Rollback** on a good version. It takes effect at once, without building.

## Free plan limits

Spark plan, roughly: 10 GB of stored files and 360 MB of downloads per day (about 10 GB a month). Each visitor downloads the app (with presets and images inside them), so keep presets light (see [09_presets.md](09_presets.md)). If a limit is reached, the site stops serving until the next day. There is no charge.

## Automatic deploys (CI/CD)

GitHub Actions builds and deploys the app, so a manual deploy is rarely needed:

| Event | Workflow file | Result |
|---|---|---|
| Push to `main` (including a merged pull request) | `.github/workflows/firebase-hosting-merge.yml` | Deployed to the live site |
| Pull request opened or updated | `.github/workflows/firebase-hosting-pull-request.yml` | Deployed to a preview; its URL is posted as a comment on the pull request |

Both run `cd app && npm ci && npm test && npm run build` on Node 24, then deploy. A failing test stops the deploy, so a broken preset never reaches users.

They run only when `app/`, `firebase.json`, `.firebaserc` or the workflow files change. A commit that touches only `notes/` doesn't build or deploy.

Progress and logs: the repo's **Actions** tab on GitHub.

### How it was set up

From the repo root: `firebase init hosting:github`, with these answers:

| Prompt | Answer |
|---|---|
| Repository | `ZawMT/Norg` |
| Run a build script before every deploy? | Yes: `cd app && npm ci && npm test && npm run build` |
| Deploy to the live channel when a PR is merged? | Yes, branch `main` |
| Install agent skills? | No |

The GitHub account authorised in the browser must have admin access to the repo, because the command saves a secret there.

The command:

- creates a service account in Google Cloud, `github-action-…`, allowed only to deploy Hosting;
- saves its key as the GitHub secret `FIREBASE_SERVICE_ACCOUNT_NORG_7A062` (repo **Settings › Secrets and variables › Actions**). The workflows refer to it by name only;
- writes the two workflow files.

Then the files were edited by hand: `actions/setup-node` pins Node 24 and caches npm downloads, and `paths:` limits when they run.

If the command fails with "Service account … does not exist" (HTTP 404), the new account hasn't reached all of Google's servers yet. Wait a minute and run it again.

Previews only run for branches in this repo, not for pull requests from other people's forks, so the deploy key can't be used by strangers.
