# Versions and release notes

The app shows its current version in the header menu (☰), with notes on what each version brought. The notes are Markdown files in `app/versions/`.

## Adding a version

1. Add a file named **`v<major>.<minor>.<patch>.md`** to `app/versions/`, for example `v0.0.2.md`.
2. Write what changed, for the people using the app. Plain Markdown: headings, lists, **bold**, *italic*, links. Start with the date, as in `v0.0.1.md`.
3. Build or restart the app. The menu now shows the new version.

The file name is the version, so the heading "Version 0.0.2" is added by the app; don't repeat it in the file.

## Which version is current

- The **highest** version number is the current one, whatever order the files were added in.
- Numbers are compared part by part, **as numbers**: 10.0.0 is newer than 9.0.0, and 0.0.10 is newer than 0.0.9.
- Files with other names (for example `README.md` or `v1.2.md`) are ignored, with a warning in the browser console.

## Where it shows

| Place | What |
|---|---|
| Header menu (☰) | **Version 0.0.2**: the current version |
| `/versions/0.0.2` | That version's notes, and a **View version history** button |
| `/versions` | Every version's notes, newest first |

The files are bundled into the app when it is built (`src/lib/versions.ts`), so they work offline, with no server.

## Semantic versioning, in short

- **Patch** (0.0.**2**): fixes and small changes.
- **Minor** (0.**1**.0): new features. Reset the patch number to 0.
- **Major** (**1**.0.0): big changes, for example a new backup file format that older versions can't read. Reset the others to 0.
