# Making presets

Presets are ready-made subjects users can add (see [../design/02_app_design.md](../design/02_app_design.md), section 12). Each preset is one JSON file in **`app/presets/`**.

## Create a preset

1. In the app, build the subject (topics, notes, tags, images) in a profile. A separate profile just for presets keeps it apart from your own notes.
2. Open ☰ › **Back up and restore** and click **Back up**. The backup file is a preset file: same format.
3. Copy the file into `app/presets/` and give it a short name, for example `japanese.json`. The name is only used inside the app; users see the subject's title and description.
4. Build or restart the app. The preset appears in the list.

Tips:

- One subject per file keeps the choice simple for users. A file with several subjects shows as one preset, titled with all their names.
- Write a clear **subject description**: it is shown under the title in the list.
- **Updating a preset:** change the subject in the same profile and back up again. The ids stay the same, so users who add the new version get the changed notes as conflicts (their choice), and new notes added.
- The backup's `"profile"` field (the name of the profile it came from) is ignored and never shown for presets. The files are bundled into the app, which anyone can download, so it's best to clear it anyway: `"profile": ""`.
- Images are stored inside the file as text, about a third bigger than the images. Keep presets light: each one is downloaded with the app.

## Checks

- A file that isn't a valid backup is left out of the list, with a warning in the browser console.
- The test `src/lib/presets.test.ts` loads every file in `app/presets/` and fails if any can't be used. Run `npm test` after adding or changing a preset.
