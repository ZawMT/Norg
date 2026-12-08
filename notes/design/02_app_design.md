# App design

How Norg behaves from a user's point of view. For tables and fields, see [03_db_design.md](03_db_design.md).

## 1. Structure

**Subject → Topic → Note**

| Level | Fields | Rules |
|---|---|---|
| Subject | Title, description, visibility | Must exist before any topic or note can be created |
| Topic | Title | Belongs to one subject |
| Note | Title (**required**), body (optional, Markdown), tags (optional) | Belongs to one topic. The body can be left empty and filled in later. |

## 2. Tags

- **Tags belong to a subject.** A tag `doss` in *Azure* is unrelated to a tag `doss` in *AWS*.
- A note can only use tags from **its own subject**.
- **Autocomplete:** while typing a tag, existing tags from the same subject are suggested.
- **Allowed characters:** letters, digits and `.` only. No spaces.
  - Not allowed: a dot at the start or end, or `..`
  - Maximum length: 30 characters
- **Case-insensitive:** `CostSaving` and `costsaving` are the same tag. Tags are stored in lowercase.
- **Untagged notes** appear under a built-in **`general`** filter. `general` is not stored as a real tag.
- **Unused tags** (no notes left) stay visible with a count of 0.
- Tags can be **renamed** (every note using the tag updates) and **deleted**.

## 3. Study mode

- **By tag:** every note with the selected tag in the subject, grouped by topic. `general` lists untagged notes.
- **By topic:** every note in the topic.
- Deleted notes (including those in Trash) never appear.

## 4. Home page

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

## 5. Search

| Mode | Searches |
|---|---|
| **Quick search** | Subject title and description |
| **Deep search** | Everything: subjects, topics, note titles, note bodies, tags |

Search covers the user's own subjects and other users' public subjects. Ignored subjects are excluded.

## 6. Sharing (hosted version)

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

## 7. Moving notes

- One note, many notes, or **all** notes can be moved to another topic **in the same subject**.
- The target list includes **"+ New topic…"**, so a topic can be split in one step.
- Moving across subjects is **not allowed**, because tags belong to a subject.
- Tags are unchanged by a move.
- A topic left empty after a move is left as it is. The user can delete it separately.

## 8. Deleting and Trash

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
