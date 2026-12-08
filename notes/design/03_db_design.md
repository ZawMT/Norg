# Database design

The data model behind [02_app_design.md](02_app_design.md). It is the same on every platform: SQLite on the device, and Postgres for the hosted version later.

## Why relational (SQL), not NoSQL

The data is strongly relational:

- **Hierarchy:** a subject has many topics, and a topic has many notes.
- **Many-to-many:** a note has many tags, and a tag belongs to many notes. This is the core of the app.

With SQL:

- "All notes tagged `costsaving` in this subject, grouped by topic" is a single join.
- Renaming a tag changes one row, because notes point to the tag rather than copying its text.
- Tag counts, filters across several tags, and deleting a whole branch of data are handled by the database instead of app code.

A document database could store tags as an array of text in each note. Renaming and merging tags would then mean updating many documents, and typos would create near-duplicates. NoSQL is a better fit for very large scale, data with no fixed shape, or very heavy write loads, and none of those apply here.

If flexible extra fields are needed later (a source link, a difficulty level), both SQLite and Postgres support **JSON columns**.

## Cross-cutting decisions

### UUID primary keys

Every record uses a **UUID** (for example `3f2a9c1e-7b4d-4e8a-9f12-6c0d5e8b1a47`) instead of a counter (1, 2, 3…).

Each device has its own local database and creates records while offline. With counters, two devices could each create "note #5", and they would clash when syncing to a server. UUIDs can be created separately on any device without clashing, which makes them **sync-safe**. Changing from counters to UUIDs later is painful, so UUIDs are used from the start.

### Soft delete

Records are not erased when deleted. They get a `deleted_at` timestamp instead. This is needed for:

- **Trash:** restoring within 30 days.
- **Sync:** a deletion on one device must reach the server and the other devices, which is impossible if the row has simply vanished.

Records are permanently removed after 30 days in Trash, or when the user chooses "Delete forever".

### Deleting a whole branch

When a topic is deleted, the topic **and every note in it** get the same `deleted_at` value and the same `delete_batch_id`. So:

- Every query just checks `note.deleted_at IS NULL`, with no need to also check whether the note's topic was deleted. That makes it hard for a deleted note to slip into a tag view, search or feed by mistake.
- Restoring the topic restores only the rows with **its** `delete_batch_id`. Notes deleted separately earlier have a different batch ID and stay in Trash.

### Ownership from day one

Every subject has an `owner_id`, even while the app runs locally for a single user. The local app creates one user on first run. Topics, notes and tags are owned through their subject, so adding real accounts later doesn't require changing the structure.

## Tables

```mermaid
erDiagram
    USER ||--o{ SUBJECT : owns
    SUBJECT ||--o{ TOPIC : contains
    TOPIC ||--o{ NOTE : contains
    SUBJECT ||--o{ TAG : defines
    NOTE ||--o{ NOTE_TAG : has
    TAG ||--o{ NOTE_TAG : labels
    USER ||--o{ SUBJECT_FOLLOW : sets
    SUBJECT ||--o{ SUBJECT_FOLLOW : receives
```

### user

| Column | Type | Notes |
|---|---|---|
| id | uuid | Primary key |
| display_name | text | Shown to viewers of public subjects |
| created_at | timestamp | |

### subject

| Column | Type | Notes |
|---|---|---|
| id | uuid | Primary key |
| owner_id | uuid | → user.id |
| title | text | Required |
| description | text | Optional. Searched by Quick search. |
| visibility | text | `private` (default) or `public` |
| created_at, updated_at | timestamp | |
| deleted_at | timestamp, null | Soft delete |
| delete_batch_id | uuid, null | Groups rows deleted together |

### topic

| Column | Type | Notes |
|---|---|---|
| id | uuid | Primary key |
| subject_id | uuid | → subject.id |
| title | text | Required |
| created_at, updated_at | timestamp | |
| deleted_at, delete_batch_id | | As above |

### note

| Column | Type | Notes |
|---|---|---|
| id | uuid | Primary key |
| topic_id | uuid | → topic.id. Changed by a move, within the same subject only. |
| title | text | Required |
| body | text, null | Optional, Markdown |
| created_at | timestamp | |
| updated_at | timestamp | Changed by **edits only**, not by moves. Used by the feeds. |
| deleted_at, delete_batch_id | | As above |

### tag

| Column | Type | Notes |
|---|---|---|
| id | uuid | Primary key |
| subject_id | uuid | → subject.id. Tags belong to a subject. |
| name | text | Lowercase, `[a-z0-9.]`, no leading/trailing dot, no `..`, at most 30 characters |
| created_at | timestamp | |

Unique: `(subject_id, name)`.

### note_tag

| Column | Type | Notes |
|---|---|---|
| note_id | uuid | → note.id |
| tag_id | uuid | → tag.id |

Primary key: `(note_id, tag_id)`.

### subject_follow

| Column | Type | Notes |
|---|---|---|
| user_id | uuid | → user.id (the viewer) |
| subject_id | uuid | → subject.id (someone else's public subject) |
| state | text | `follow` or `ignore` |
| created_at | timestamp | |

Primary key: `(user_id, subject_id)`. Because there is one row per user and subject, a subject can't be both followed and ignored. The row is kept while the subject is private, so the follow comes back if it becomes public again.

## Rules enforced by the app

- A note's tags must belong to the **same subject** as the note's topic.
- A note can only move to a topic in the **same subject**.
- Tag names are normalised (trimmed, lowercased) and validated before saving.
- `general` is a reserved filter name meaning "no tags". It isn't stored.
- Deleting a subject also soft-deletes its topics, notes and tags in one batch.

## Key queries

**Notes for a tag in a subject (study mode)**

```sql
SELECT t.title AS topic, n.*
FROM note n
JOIN topic t     ON t.id = n.topic_id
JOIN note_tag nt ON nt.note_id = n.id
WHERE nt.tag_id = :tag_id
  AND n.deleted_at IS NULL
ORDER BY t.title, n.title;
```

**`general` (untagged notes in a subject)**: notes in the subject with no `note_tag` rows.

**Recent updates (home page)**

1. Take non-deleted notes in **public** subjects not owned by the current user, excluding subjects the user ignores.
2. Sort with **followed subjects first**, then by `updated_at` newest first.
3. Take the first 3.

**Search**: Quick search matches `subject.title` and `subject.description`. Deep search also matches topic titles, note titles, note bodies and tag names. Full-text search is likely to use SQLite FTS5 locally and Postgres full-text search when hosted (to be confirmed).

## Possible extensions

- **Studying a tag across subjects:** tag names are stored in lowercase, so tags with the same name in different subjects can be matched by name. This needs a new query and screen, not a change to the structure. Explicit links between tags would be one extra table.
- **Sync:** the UUIDs, `updated_at` and soft-delete columns are the groundwork for syncing devices with the hosted version.
