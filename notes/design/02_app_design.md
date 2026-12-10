# App design

How Norg behaves from a user's point of view. For tables and fields, see [03_db_design.md](03_db_design.md).

## 1. Structure

**Subject → Topic → Note**

| Level | Fields | Rules |
|---|---|---|
| Subject | Title, description, visibility | Must exist before any topic or note can be created |
| Topic | Title | Belongs to one subject |
| Note | Title (**required**), body (optional, rich text), tags (optional) | Belongs to one topic. The body can be left empty and filled in later. |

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
- Tags can be **renamed** (every note using the tag updates) and **deleted**.

## 3. Note formatting

The note body uses a **rich-text editor**: formatting shows directly while typing, with no symbols to remember.

| Toolbar | |
|---|---|
| **B** / *I* / U | Bold, italic, underline |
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

There's no free colour picker. A small fixed set keeps notes consistent and readable, and it is simpler to export (and to adapt to a dark mode later).

**Pasting** from a website or a document keeps structure (bold, italic, lists, links) but drops its colours and styles, so only palette colours ever appear.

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
- Deleted notes (including those in Trash) never appear.

## 5. Home page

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

| Mode | Searches |
|---|---|
| **Quick search** | Subject title and description |
| **Deep search** | Everything: subjects, topics, note titles, note bodies, tags |

Search covers the user's own subjects and other users' public subjects. Ignored subjects are excluded.

## 7. Sign-up and sign-in

### Local version (now)

- The user signs in with an **email address only**. There is no password.
  - **New email:** a user is created and signed in.
  - **Existing email:** signs in as that user. Nothing is created.
- Emails are trimmed and compared **case-insensitively** (stored lowercase).
- The display name defaults to the part before the `@`.
- The user stays signed in after reloads and restarts until they choose **Sign out**.
- Several people can use one device. Each sees only their own subjects.

There is deliberately **no local password**. The database is on the device, so a password checked by the app would protect nothing. Device security (screen lock) is the real protection. Locally the email is not verified. It is verified when the user first signs in to the hosted version.

### Hosted version (later)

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

Sharing needs the hosted version. A device on its own can't share.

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

- One note, many notes, or **all** notes can be moved to another topic **in the same subject**.
- The target list includes **"+ New topic…"**, so a topic can be split in one step.
- Moving across subjects is **not allowed**, because tags belong to a subject.
- Tags are unchanged by a move.
- A topic left empty after a move is left as it is. The user can delete it separately.

## 10. Deleting and Trash

### Confirmation

Deleting a subject or topic deletes everything under it, and always asks first, showing what will be lost:

> **Delete topic "S3"?**
> This will delete **12 notes**. They will no longer appear in any tag, search or feed.
> [Cancel] [Delete]

### Trash

- Deleted subjects, topics and single notes go to **Trash**.
- Items stay in Trash for **30 days**, then are removed permanently.
- **Delete forever** (one item) and **Empty trash** (everything) are available.
- Items in Trash are **hidden everywhere**: study views, search, feeds, and from viewers of public subjects.

### Restore rules

- **Restoring a topic** brings back only the notes deleted **together with it**. A note deleted separately before the topic stays in Trash as its own item.
  *Example:* note A is deleted on Monday, and its topic S3 on Tuesday. Restoring S3 does **not** bring back note A.
- **Restoring a note whose topic is in Trash** also restores the topic, and the user is told.
- Restoring a subject works the same way, one level up.

## 11. Back up and restore

Notes are stored only on the device (the browser or the Android app). Clearing browser data, or the browser removing site data, loses them. Backups protect against that, and are also how notes move to another device or profile. The **Back up** button in the header opens the page.

### Back up

- **One click.** The whole current profile is saved as one file: every subject, with its topics, notes, tags (including tags no note uses) and images. Items in Trash are not included.
- **Browser:** a normal download, which goes straight to the Downloads folder, for example `norg-backup-zaw-2026-12-10.json`. Browsers don't allow saving silently anywhere else.
- **Android:** saved silently to `Documents/Norg/`.
- The page shows when the last backup was saved, with the time: **"Last backup: today at 17:04"**, or **"5 days ago (5 Dec 2026, 17:04)"**. This is remembered per profile on the device.
- A warning below the button: the app can't see the Downloads folder (on Android, `Documents/Norg`), so it doesn't know if a backup file is later deleted or moved. "Last backup" only says when one was saved. The user is told not to delete the file, and to copy it somewhere else too (a cloud drive or a USB stick).
- File format: JSON, nested subject → topic → note, with images as base64 text and a format version number. A file from a newer app version is refused with a message.

### Restore (merge)

Restore adds the backup to the current profile. **Nothing is deleted.** Before anything changes, the app compares the backup with what is on the device:

| Level | "The same" means (only live items, not Trash) | If the same | If not |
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
- Restored items keep their ids, unless the id is already used on the device (for example by another profile, or by something in Trash). Then they get new ids.
- Restored subjects are always **private**.
- Known limit: restoring the same backup **twice into a different profile on the same device** shows notes with images as conflicts, even when they look the same. Their images got new ids the first time.
