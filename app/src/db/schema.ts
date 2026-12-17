/**
 * Local (on-device) database schema. See notes/design/03_db_design.md.
 *
 * - Primary keys are UUIDs, so records created offline on different devices never clash when synced.
 * - Soft delete: `deleted_at` + `delete_batch_id`. Rows deleted together share a batch id,
 *   so the Bin can restore exactly what was deleted together.
 * - Topics, notes and tags are owned through their subject.
 * - Follow/Ignore of other users' public subjects lives on the server only, not in this schema.
 */
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())

// Timestamps are set by the app, not by SQL defaults. This avoids depending on newer SQLite
// functions, and keeps `updated_at` under explicit control (moves must not change it).
const createdAt = () =>
  integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date())

const updatedAt = () =>
  integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date())

const softDelete = {
  deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
  deleteBatchId: text('delete_batch_id'),
}

export const users = sqliteTable(
  'users',
  {
    id: id(),
    /** Lowercase. Identifies the user on this device; verified by one-time code in the hosted version. */
    email: text('email'),
    displayName: text('display_name').notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('users_email_uq').on(t.email)],
)

export const subjects = sqliteTable(
  'subjects',
  {
    id: id(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id),
    title: text('title').notNull(),
    description: text('description'),
    visibility: text('visibility', { enum: ['private', 'public'] })
      .notNull()
      .default('private'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ...softDelete,
  },
  (t) => [index('subjects_owner_idx').on(t.ownerId)],
)

export const topics = sqliteTable(
  'topics',
  {
    id: id(),
    subjectId: text('subject_id')
      .notNull()
      .references(() => subjects.id),
    title: text('title').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ...softDelete,
  },
  (t) => [index('topics_subject_idx').on(t.subjectId)],
)

export const notes = sqliteTable(
  'notes',
  {
    id: id(),
    topicId: text('topic_id')
      .notNull()
      .references(() => topics.id),
    title: text('title').notNull(),
    /** Rich text as HTML (see src/lib/richText.ts). Optional: can be filled in later. */
    body: text('body'),
    createdAt: createdAt(),
    /** Changed by edits only, not by moves. Drives the activity feeds. */
    updatedAt: updatedAt(),
    ...softDelete,
  },
  (t) => [index('notes_topic_idx').on(t.topicId), index('notes_updated_idx').on(t.updatedAt)],
)

export const tags = sqliteTable(
  'tags',
  {
    id: id(),
    subjectId: text('subject_id')
      .notNull()
      .references(() => subjects.id),
    /** Lowercase, [a-z0-9.], no leading/trailing dot, no "..", at most 30 characters. See src/lib/tags.ts. */
    name: text('name').notNull(),
    createdAt: createdAt(),
    // Soft-deleted only when the whole subject is deleted. Deleting a single tag removes it for good.
    ...softDelete,
  },
  (t) => [uniqueIndex('tags_subject_name_uq').on(t.subjectId, t.name)],
)

export const noteTags = sqliteTable(
  'note_tags',
  {
    noteId: text('note_id')
      .notNull()
      .references(() => notes.id),
    tagId: text('tag_id')
      .notNull()
      .references(() => tags.id),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.tagId] }), index('note_tags_tag_idx').on(t.tagId)],
)

/**
 * Images in note bodies. Only details live here; the image bytes are kept outside the
 * database (see src/lib/imageStore.ts), so big files don't slow down every save.
 * `note_id` is empty between adding an image in the editor and saving the note.
 */
export const images = sqliteTable(
  'images',
  {
    id: id(),
    subjectId: text('subject_id')
      .notNull()
      .references(() => subjects.id),
    noteId: text('note_id').references(() => notes.id),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    createdAt: createdAt(),
    ...softDelete,
  },
  (t) => [index('images_note_idx').on(t.noteId)],
)

export type User = typeof users.$inferSelect
export type Subject = typeof subjects.$inferSelect
export type NewSubject = typeof subjects.$inferInsert
export type Topic = typeof topics.$inferSelect
export type Note = typeof notes.$inferSelect
export type Tag = typeof tags.$inferSelect
export type Image = typeof images.$inferSelect
