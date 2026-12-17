# App design

How Norg behaves from a user's point of view. For tables and fields, see [03_db_design.md](03_db_design.md).

This document describes both what the app does **today** and what is **planned**. Anything not built yet is marked **Planned (not built yet)** where it appears, so it's never mistaken for a working feature.

## Status at a glance

| Section | Status |
|---|---|
| 1. Structure, lists, sorting | **Built.** Planned: the visibility setting |
| 2. Tags | **Built.** Planned: renaming and deleting tags |
| 3. Note formatting, Markdown, tables, images | **Built** |
| 4. Study mode | **Built** |
| 5. Home page (activity streams) | **Planned (not built yet).** Today the home page is the subject list |
| 6. Search | **Built:** the filter box on lists. **Planned:** quick and deep search |
| 7. Sign-in | **Built:** local sign-in by email. **Planned:** username profiles instead of email; the hosted version's sign-in |
| 8. Sharing, Follow / Ignore | **Planned (not built yet).** Needs the hosted version |
| 9. Moving notes | **Built** for one note at a time, also into another subject. Planned: moving many notes, and "+ New topic…" |
| 10. Deleting and Bin | **Built:** deleting, with confirmation; the Bin, with restore and delete permanently. **Planned:** removing items after 30 days |
| 11. Back up and restore | **Built.** Saving backups on Android is not yet tried on a device |
| 12. Presets | **Built** |
| 13. Qroulette | **Built** |

## 1. Structure

**Subject → Topic → Note**

| Level | Fields | Rules |
|---|---|---|
| Subject | Title, description, visibility (*planned*, see section 8) | Must exist before any topic or note can be created |
| Topic | Title | Belongs to one subject |
| Note | Title (**required**), body (optional, rich text), tags (optional) | Belongs to one topic. The body can be left empty and filled in later. |

**Editing:** a note's title, body and tags can be edited at any time.
A subject's title and description, and a topic's title, can be edited too: **Edit** next to **Delete** on the subject or topic page opens a small form in place of the heading.

- The title is required; Save stays disabled while it's empty. Spaces at either end are removed.
- Clearing a subject's description removes it.
- **Cancel** or **Esc** closes the form without saving.
- Saving counts as an update of that subject or topic only: it moves up when the list is sorted by last updated. Its topics and notes are unchanged, and so is the parent subject's time when a topic is renamed.
- See **Unique titles** below.

**Unique titles.** Two subjects in a profile, two topics in a subject, or two notes in a topic can't have the same title. "The same" ignores case and spaces at either end, so "AWS" and " aws " match. This is checked when creating and when renaming (or editing a note), and the item isn't saved:

- "You already have a subject named “AWS”. Choose another title."
- "This subject already has a topic named “S3”. Choose another title."
- "This topic already has a note named “Lifecycle”. Choose another title."

The same title is fine in another place: topic "S3" in two subjects, or note "Lifecycle" in two topics. Deleted items don't count. Changing only the case of an item's own title ("aws" to "AWS") is allowed. Restoring a backup or adding a preset already matches by title, so it merges into the existing subject, topic or note instead of adding a duplicate.

### Lists: subjects, topics, notes

All three lists work the same way.

- **Header:** the list name ("Subjects", "Topics" or "Notes"), then two sort buttons, then a **+ New** button at the right end.
- **+ New** opens the add form for subjects and topics, which closes after adding or on Cancel. For notes, it opens the note editor page.
- **Sort by title** (A≡ icon): A→Z, case-insensitive. Clicking it again reverses to Z→A.
- **Sort by last updated** (clock icon): newest first. Clicking it again reverses to oldest first. Creating something counts as its first update. For notes, only edits count. Moving a note doesn't.
- The active sort is highlighted with an ↑/↓ arrow, and remembered per list on the device.

## 2. Tags

- **Tags belong to a subject.** A tag `doss` in *Azure* is unrelated to a tag `doss` in *AWS*.
- A note can only use tags from **its own subject**.
- **Autocomplete:** while typing a tag, existing tags from the same subject are suggested.
- **Allowed characters:** letters, digits and `.` only. No spaces.
  - Not allowed: a dot at the start or end, or `..`
  - Maximum length: 30 characters
- **Case-insensitive:** `CostSaving` and `costsaving` are the same tag. Tags are stored in lowercase.
- **`#` is optional:** tags are shown as `#costsaving`, and a leading `#` typed by the user is accepted and dropped.
- **Several at once:** spaces and commas separate tags, so `costsaving, storage s3` adds three.
- **Untagged notes** appear under a built-in **`general`** filter. `general` is not stored as a real tag.
- **Unused tags** (no notes left) stay visible with a count of 0.
- **Planned (not built yet):** renaming a tag (every note using it updates) and deleting a tag. Today a tag can only be removed from notes one by one; it then stays listed with a count of 0.

## 3. Note formatting

The note body uses a **rich-text editor**: formatting shows directly while typing, with no symbols to remember.

| Toolbar | |
|---|---|
| **B** / *I* / U | Bold, italic, underline |
| Font | Default, sans-serif, serif, monospace, rounded, handwriting |
| Size | Small, normal, large, extra large |
| H, bullet list, numbered list | Structure |
| Text colour | Black, red, orange, dark green, dark blue, or default |
| Highlight | Grey, light red, light orange, lime green, blue, or none |
| Clear | Removes all formatting from the selection |

**Fixed palette, in pairs.** Each pair has a dark shade for text and a light shade for background, so text stays readable:

| Pair | Text | Highlight |
|---|---|---|
| Black / grey | `#111827` | `#e5e7eb` |
| Red | `#dc2626` | `#fecaca` |
| Orange | `#ea580c` | `#fed7aa` |
| Green | `#166534` | `#bef264` |
| Blue | `#1e3a8a` | `#93c5fd` |

**Fonts are families, not named fonts.** Each one uses the device's own font of that kind, so a note looks right on every device and after a restore. Browsers and the Android app can't list the installed fonts (only desktop Chrome can, after a permission prompt).

**Sizes are named,** relative to the surrounding text (0.875×, 1.25×, 1.5×), so they also work inside headings.

There's no free colour picker. A small fixed set keeps notes consistent and readable, and it is simpler to export (and to adapt to a dark mode later).

**Pasting** from a website or a document keeps structure (bold, italic, lists, links) but drops its colours and styles, so only palette colours, listed fonts and sizes ever appear. Stored notes are checked the same way when shown.

**Markdown.** Markdown typed in the editor turns into formatting as you type (`## ` heading, `- ` list, `**bold**`, `` `code` ``, `> ` quote, ` ``` ` code block, `---` divider). **Pasted** Markdown is converted too: text from a `.md` file, a chat answer or a README pastes as headings, lists, bold, code and links.

- Only **plain text** is converted. A paste that already has formatting (a web page, Word) is pasted as before. Code editors put coloured text without structure on the clipboard; that counts as plain text, so Markdown copied from a code editor is converted.
- Pasting **inside a code block**, or with **Ctrl+Shift+V** (⌘⇧V on a Mac, "paste as plain text"), keeps the symbols as they are.
- The editor's rules still apply: no scripts, no web images (`![](…)`), palette colours only.
- Text that is **indented as a whole** (every line starts with spaces, as when copied from some apps) is pasted as formatting, not as one big code block. Indentation that differs between lines, such as a nested list, is kept.
- Notes are still stored as rich text (HTML). Markdown is only a way to write them.
- Known quirk (from the editor library): pasting text with spaced stars, such as `5 * 3 * 2`, can turn the part between the stars into italics. Ctrl+Shift+V avoids it.

### Tables

Notes can contain **tables**: made with the **Table** button in the toolbar, from pasted Markdown (`| a | b |` rows), or pasted from a web page. Cells have borders, and a wide table scrolls sideways on a phone instead of stretching the page.

- Click a cell to edit its text. **Tab** moves to the next cell; Tab in the last cell adds a row.
- **Table** opens a grid of squares to choose the size, up to 6 × 6 to start with. The first row is a header row and counts as one of the rows. If text is selected, the table goes after it.
- While the cursor is in a table, a second row of buttons adds a row (above, below) or a column (left, right), deletes the row, the column or the whole table, and turns the header row on or off. No row can be added above a header row, and the last row or column can't be deleted (use **Delete table**).
- A table can't be inserted inside another table.

### Images

- An image is **always on its own line**, never inside text. Inserting one in the middle of a sentence splits the line around it. After inserting, the cursor moves to the line below.
- **Adding:** the **Image** button in the toolbar (several at once is fine), pasting, or dragging into the note.
- **No captions.** Anything to say about an image goes in the text.
- **No resizing:** images show at their own size, shrunk only to fit the page width.
- **Tap or click to enlarge:** the image opens full-screen, scaled to fit. Close it with ✕, a click, or Escape.
- **Accepted:** PNG, JPEG, GIF and WebP, **up to 5 MB each**. Larger files are refused with a message advising a smaller image (for example a screenshot of just the part needed, or a resized copy). Images are never shrunk automatically. HEIC photos are refused with a message, because browsers can't show them.
- Images pasted from web pages as HTML (with a web address) are dropped. Only images stored in Norg are shown.
- Removing an image from a note and saving deletes it. Images added in the editor but never saved (the edit was cancelled) are cleaned up after a day.
- List previews show only the text.

## 4. Study mode

- **By tag:** every note with the selected tag in the subject, grouped by topic. `general` lists untagged notes.
- **By topic:** every note in the topic.
- Deleted notes (including those in the Bin) never appear.

## 5. Home page

**Planned (not built yet).** Today the home page is the list of subjects. The streams below need the activity data, and *Recent updates* needs the hosted version with sharing (section 8).

Two streams, showing the latest **3** entries each, with a "See all" link:

```
┌──────────────────────────────────────────────┐
│  My recent activities                See all →│
│  AWS · S3 lifecycle · "Move objects to…"      │
│  …                                            │
├──────────────────────────────────────────────┤
│  Recent updates                      See all →│
│  GCP (by another user) · VPC · "Global VPC…"  │
│  …                                            │
└──────────────────────────────────────────────┘
```

- **Entry format:** subject · note title · the first few words of the note body ("(no content yet)" if the body is empty).
- **My recent activities:** notes I created or edited.
- **Recent updates:** notes in **public subjects of other users**.
  - Subjects I ignore are excluded.
  - One entry per note, showing its latest change. A note edited 5 times appears once.
  - **Followed subjects come first.** The most recent updates from followed subjects fill the slots first, and any remaining slots go to the most recent other updates.
    *Example:* 7 updates, 2 of them from followed subjects → show those 2, then the single most recent of the other 5.
- **Moving notes is not an edit.** It does not appear in either stream.

## 6. Search

### Filter box (built)

Every list has a **Filter ...** box to the left of **New**. The list is filtered one second after the last key, or at once on Enter or when the box is emptied. The box is grey from the first key until the filtered list is shown, then white again.

| List | An item is shown if the text is in |
|---|---|
| Subjects | Its title or description, or any topic or note inside it |
| Topics | Its title, or any note inside it |
| Notes | Its title or body |

- Upper/lower case doesn't matter. The text is matched as one piece, so `s3 cost` finds "S3 costs" but not "cost of S3".
- Note bodies are matched as read, without their formatting. Tags are not matched.
- The filter is not remembered after leaving the page.

### Quick and deep search

**Planned (not built yet).**

| Mode | Searches |
|---|---|
| **Quick search** | Subject title and description |
| **Deep search** | Everything: subjects, topics, note titles, note bodies, tags |

Search covers the user's own subjects and other users' public subjects. Ignored subjects are excluded.

## 7. Sign-up and sign-in

### Local version (now)

- **Planned change (not built yet):** profiles will be chosen by a **username** instead of an email address, since nothing is checked locally. Existing email profiles will keep their notes.
- The user signs in with an **email address only**. There is no password.
  - **New email:** a user is created and signed in.
  - **Existing email:** signs in as that user. Nothing is created.
- Emails are trimmed and compared **case-insensitively** (stored lowercase).
- The display name defaults to the part before the `@`.
- **About page first:** after typing an email, the user sees the About page (its text is in `app/texts/about.md`). It starts with a list of its topics, made from the `##` headings; clicking one jumps to that section. **Let's go** at the end leads to the subject list; for a new profile, the presets are offered in between (section 12). It is shown at every sign-in, but not after a reload or restart while still signed in. It can be opened any time from ☰ › **About**.
- The user stays signed in after reloads and restarts until they choose **Sign out**.
- Several people can use one device. Each sees only their own subjects.

There is deliberately **no local password**. The database is on the device, so a password checked by the app would protect nothing. Device security (screen lock) is the real protection. Locally the email is not verified. It is verified when the user first signs in to the hosted version.

### Hosted version (later)

**Planned (not built yet).** There is no server yet: everything below describes the future hosted version.

**Self-registration by email, confirmed with a one-time code (OTP):**

1. The user enters their email address.
2. The server emails a one-time code.
3. The user enters the code and is signed in. A new account is created on first sign-in.

The same flow is used to sign in again later, so there are no passwords to remember.

**Moving from local to hosted:** after a successful sign-in, the device's local data is attached to the account that signed in. The **verified** email decides, not the one typed locally, so a typo can't put data under the wrong address.

**Sending email:** through Gmail's SMTP server, using a Gmail **app password** (this requires 2-Step Verification on the sending Google account).

- The app password is a secret. It lives **only on the server** (as an environment variable) and is never included in the web or Android app, where anyone could extract it.
- Gmail limits how many emails an account can send per day, and messages may land in spam. That's fine for a small number of users. With more users, switch to a transactional email service (for example Amazon SES). Only the server's mail settings change.

**Proposed defaults (to confirm):**

| Rule | Value |
|---|---|
| Code | 6 digits |
| Valid for | 10 minutes, single use |
| Wrong attempts | At most 5 per code, then a new code is needed |
| Resend | At most once a minute |
| Storage | Only a hash of the code is stored, never the code itself |
| Display name | Asked for after the first sign-in |

## 8. Sharing (hosted version)

**Planned (not built yet).** Sharing, visibility and Follow / Ignore need the hosted version, which doesn't exist yet. Today every subject is private to its profile on the device.

- **Shared unit:** a whole **subject**. All of it is shared or none of it.
- **Visibility:** `private` (owner only, the default) or `public` (any **signed-in** user).
- **Viewers can only read.** No editing, commenting or copying.
- **Live:** the owner keeps editing as usual, and viewers always see the latest version.
- The owner can **switch visibility at any time**. A subject made private disappears from search and feeds immediately.

### Follow / Ignore

Any public subject owned by someone else can be marked:

- **Follow:** its updates get priority in *Recent updates*.
- **Ignore:** hidden from search and *Recent updates*. Ignored subjects are listed in one place where they can be un-ignored.

A subject can't be followed and ignored at the same time. If a followed subject goes private and later becomes public again, the follow is restored automatically.

No notifications (push or email) are planned.

## 9. Moving notes

**Move** on a note's page opens a dialog in steps:

1. Two choices: **Move to a topic in "AWS"** (the note's own subject) and **Move to another subject**. Each shows how many topics or subjects it leads to. A choice with nothing to offer is disabled and says why ("No other topic in this subject", "You have no other subject").
2. **Another subject** lists the user's other subjects by title, each with its number of topics. A subject without topics is disabled.
3. The chosen subject's topics, with their note counts. Pick one and click **Move**.

Each step after the first has **‹ Back**. After the move, the note's page shows its new topic (and subject) in the breadcrumbs.

- A note can move to a topic **in the same subject or another of the user's subjects**.
- **Titles stay unique.** If the target topic already has a note with the same title (ignoring case and spaces at either end, as in section 1), the move fails: "Topic “Glacier” already has a note named “Lifecycle”. Change this note’s title first, then move it." The note stays where it was.
- A move is **not an edit**: "Last edited" stays the same, and the note keeps its place when sorted by time.
- **Planned (not built yet):** moving many or **all** notes of a topic in one step, and a **"+ New topic…"** choice in the list, so a topic can be split in one step.
- **Tags follow by name.** Tags belong to a subject, so when a note moves to another subject, that subject's tags of the same names are used, and any it doesn't have are added. The old subject keeps its tags; their note counts go down. The dialog says so when another subject's topic is picked. Within a subject, tags are unchanged.
- **Images go with the note**, into the new subject.
- **Planned, with public subjects (section 8):** moving a note from a private subject into a public one makes it public, so the dialog should warn about that.
- A topic left empty after a move is left as it is. The user can delete it separately.

## 10. Deleting and the Bin

### Confirmation

Subjects, topics and notes each have a **Delete** button on their page. Deleting a subject or topic deletes everything under it. Every delete asks first, in the app's own dialog (not the browser's), showing what will be lost, counted when the dialog opens:

> **Delete topic "S3"?**
> This also deletes everything in it: **12 notes and 1 image**.
> The subject's tags stay; their note counts go down.
> They will no longer appear anywhere, including tag views and backups. You can restore them from the **Bin**, in the menu.
> [Cancel] [Delete]

- A subject's dialog lists its topics, notes and images, plus all its tags. A note's dialog mentions its images.
- **Cancel** has the focus, so pressing Enter by accident never deletes. Esc, or a click outside the dialog, also cancels.
- After deleting, the app goes one level up: a note → its topic, a topic → its subject, a subject → the subject list.
- Deleting never changes "last edited", so it never shows up as an edit.
- Deleting is a soft delete (see [03_db_design.md](03_db_design.md), "Soft delete"). Items are hidden everywhere but kept, with their image files, in the **Bin** below, so they can be restored. The dialog says so.

### Bin

**Built.** **Bin** in the menu lists everything deleted, in three groups: **Deleted subjects**, **Deleted topics** and **Deleted notes**, most recently deleted first. Each entry shows where it was (for example "In AWS › S3"), what was deleted with it, and when.

- Only the item that was deleted is listed. A deleted subject is one entry: its topics and notes aren't listed, and can't be opened. The same goes for a deleted topic's notes.
- A topic or note deleted **on its own, before** its subject or topic, is listed separately (see Restore rules).
- Items in the Bin are **hidden everywhere**: lists, study views, search, backups, and (planned) feeds and viewers of public subjects.
- Every entry has **Restore** and **Delete permanently**, one item at a time. There is no "empty the Bin" and no "restore all".
- **Delete permanently** asks first and can't be undone. Deleting a subject or topic permanently also removes everything in it, including its items listed separately in the Bin. Image files are removed too.
- **Planned (not built yet):** removing items for good automatically after 30 days.

### Restore rules

- **Restoring brings back what was deleted together** (one batch, see [03_db_design.md](03_db_design.md)), with its tags and images. "Last edited" doesn't change.
- **Restoring a topic** brings back only the notes deleted **together with it**. A note deleted separately before the topic stays in the Bin as its own item.
  *Example:* note A is deleted on Monday, and its topic S3 on Tuesday. Restoring S3 does **not** bring back note A.
- **The parent comes first.** A note whose topic is in the Bin, or a topic whose subject is in the Bin, can't be restored yet: its Restore button is disabled and says what to restore first.
- **Names taken in the meantime.** If a live item with the same title now exists (same rule as **Unique titles**), the restored item gets " Restored " and the time stamp to the second added: "AWS" becomes "AWS Restored 20261217140512". The Bin says so.

## 11. Back up and restore

Notes are stored only on the device (the browser or the Android app). Clearing browser data, or the browser removing site data, loses them. Backups protect against that, and are also how notes move to another device or profile. **Back up and restore** in the header menu (☰) opens the page.

### Back up

- **One click.** The whole current profile is saved as one file: every subject, with its topics, notes, tags (including tags no note uses) and images. Items in the Bin are not included.
- **Browser:** a normal download, which goes straight to the Downloads folder, for example `norg-backup-zaw-2026-12-10.json`. Browsers don't allow saving silently anywhere else.
- **Android:** saved silently to `Documents/Norg/`. *Built, but not yet tried on a real device.*
- The page shows when the last backup was saved, with the time: **"Last backup: today at 17:04"**, or **"5 days ago (5 Dec 2026, 17:04)"**. This is remembered per profile on the device.
- A warning below the button: the app can't see the Downloads folder (on Android, `Documents/Norg`), so it doesn't know if a backup file is later deleted or moved. "Last backup" only says when one was saved. The user is told not to delete the file, and to copy it somewhere else too (a cloud drive or a USB stick).
- File format: JSON, nested subject → topic → note, with images as base64 text and a format version number. A file from a newer app version is refused with a message.

### Restore (merge)

Restore adds the backup to the current profile. **Nothing is deleted.** Before anything changes, the app compares the backup with what is on the device:

| Level | "The same" means (only live items, not the Bin) | If the same | If not |
|---|---|---|---|
| Subject | Same id, or else same title (ignoring upper/lower case), in this profile | Merged: its own title and description stay | Added |
| Topic | Inside a matched subject: same id, or else same title | Merged: its notes are compared | Added |
| Note | Inside a matched topic: same id, or else same title | Same title, body and tags: left alone quietly. Different: a **conflict** | Added |

Tags are matched by name in the subject, and missing ones are added.

**Conflicts.** When some notes differ, the user chooses once:

1. **Overwrite all**: the backup's version replaces each one.
2. **Skip all**: the notes on the device are kept.
3. **Decide one by one**: each conflict shows both versions side by side (title, last edit time, tags, text), with **Overwrite** and **Skip**. A **"Don't ask anymore"** checkbox applies the choice to all the remaining conflicts.

**Cancel** is possible at any step before the restore runs, and nothing changes. The restore itself runs as one step: if it fails, nothing is changed. At the end, a summary shows what happened (added, overwritten, skipped, already up to date).

Details:

- An overwritten note keeps the backup's "last edited" time. Images the backup version doesn't use are removed.
- Restored items keep their ids, unless the id is already used on the device (for example by another profile, or by something in the Bin). Then they get new ids.
- Restored subjects are always **private**.
- Known limit: restoring the same backup **twice into a different profile on the same device** shows notes with images as conflicts, even when they look the same. Their images got new ids the first time.

## 12. Presets

Presets are ready-made subjects with notes (for example an exam syllabus, or a language's basics), so a new user has something to start from or learn with.

- **New profile:** after a new profile is created and the user clicks **Let's go** on the About page, the app shows **"Welcome to Norg"** with the list of presets, each with a checkbox, its description and its number of topics and notes. **Add selected** adds the ticked ones; **Skip, start empty** goes to the empty subject list. The offer is shown only once. It is skipped automatically if the app has no presets, and going anywhere from the menu leaves it.
- **Later:** **Presets** in the header menu (☰) shows the same list at any time.
- **Adding a preset is a normal restore** (section 11): new subjects, topics and notes are added; ones with the same id or title are merged; a note that differs from the user's is a conflict, with the same choices (Overwrite all, Skip all, Decide one by one). Nothing is deleted. Adding the same preset again changes nothing unless the preset or the user's notes changed.
- Several ticked presets are added together, in one step.
- Presets are bundled with the app, so they work offline. They are loaded only when the list opens.

How preset files are made: see [../tech/09_presets.md](../tech/09_presets.md).

## 13. Qroulette

A roulette for quotes: **Qroulette** in the header menu (☰) shows a random quote in a panel with a random (always light) background colour. Choosing it again gives another random quote, never the same one twice in a row. The last quote is remembered only until the tab or app is closed. **Go back home** leads to the subject list. The app doesn't explain the name.

Each quote is one `.md` file in `app/texts/quotes/`, as plain text in up to three parts with an empty line between them:

1. The quote. It can have several lines, for example the original and its translation.
2. The source, shown in bold.
3. The author or other source info (optional), shown smaller and in italics.

New files are picked up when the app is built.
