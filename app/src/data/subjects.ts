import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { Db } from '../db'
import { images, notes, subjects, tags, topics, type Subject } from '../db/schema'
import { assertTitleFree, sameTitle } from '../lib/text'

/** The profile's live subjects, for the duplicate-title check. */
function subjectTitles(db: Db, ownerId: string) {
  return db
    .select({ id: subjects.id, title: subjects.title })
    .from(subjects)
    .where(and(eq(subjects.ownerId, ownerId), isNull(subjects.deletedAt)))
}

export function listSubjects(db: Db, ownerId: string): Promise<Subject[]> {
  return db
    .select()
    .from(subjects)
    .where(and(eq(subjects.ownerId, ownerId), isNull(subjects.deletedAt)))
    .orderBy(desc(subjects.updatedAt))
}

/** A subject the user owns, or undefined (not found, deleted, or someone else's). */
export function getSubject(db: Db, ownerId: string, subjectId: string): Promise<Subject | undefined> {
  return db
    .select()
    .from(subjects)
    .where(and(eq(subjects.id, subjectId), eq(subjects.ownerId, ownerId), isNull(subjects.deletedAt)))
    .get()
}

export async function createSubject(
  db: Db,
  ownerId: string,
  input: { title: string; description?: string },
): Promise<Subject> {
  const title = input.title.trim()
  if (!title) throw new Error('Subject title is required.')
  assertTitleFree(await subjectTitles(db, ownerId), title, 'subject')

  const now = new Date()
  const subject: Subject = {
    id: crypto.randomUUID(),
    ownerId,
    title,
    description: input.description?.trim() || null,
    visibility: 'private',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    deleteBatchId: null,
  }
  await db.insert(subjects).values(subject)
  return subject
}

/**
 * Renames a subject and/or changes its description. An empty description is stored as none.
 * Counts as an update, so the subject moves up when sorted by last updated.
 */
export async function updateSubject(
  db: Db,
  ownerId: string,
  subjectId: string,
  input: { title: string; description?: string | null },
): Promise<Subject> {
  const title = input.title.trim()
  if (!title) throw new Error('Subject title is required.')
  const subject = await getSubject(db, ownerId, subjectId)
  if (!subject) throw new Error('This subject doesn’t exist, or isn’t yours.')
  // Only a new title is checked, so a duplicate made before this rule can still be edited.
  if (!sameTitle(subject.title, title)) assertTitleFree(await subjectTitles(db, ownerId), title, 'subject', subjectId)

  const changes = { title, description: input.description?.trim() || null, updatedAt: new Date() }
  await db.update(subjects).set(changes).where(eq(subjects.id, subjectId))
  return { ...subject, ...changes }
}

/** What deleting a subject takes with it, for the confirmation. */
export async function countSubjectContents(db: Db, subjectId: string): Promise<{ topics: number; notes: number; images: number }> {
  const liveTopics = db
    .select({ id: topics.id })
    .from(topics)
    .where(and(eq(topics.subjectId, subjectId), isNull(topics.deletedAt)))
  const count = (name: string) => sql<number>`count(*)`.mapWith(Number).as(name)
  const topicRow = await db
    .select({ topicCount: count('topic_count') })
    .from(topics)
    .where(and(eq(topics.subjectId, subjectId), isNull(topics.deletedAt)))
    .get()
  const noteRow = await db
    .select({ noteCount: count('note_count') })
    .from(notes)
    .where(and(inArray(notes.topicId, liveTopics), isNull(notes.deletedAt)))
    .get()
  const liveNotes = db
    .select({ id: notes.id })
    .from(notes)
    .where(and(inArray(notes.topicId, liveTopics), isNull(notes.deletedAt)))
  const imageRow = await db
    .select({ imageCount: count('image_count') })
    .from(images)
    .where(and(inArray(images.noteId, liveNotes), isNull(images.deletedAt)))
    .get()
  return { topics: topicRow?.topicCount ?? 0, notes: noteRow?.noteCount ?? 0, images: imageRow?.imageCount ?? 0 }
}

/**
 * Deletes a subject with all its topics, notes, tags and images (soft delete, so the Bin can
 * restore them). Everything still live shares one batch id; items deleted earlier keep theirs.
 */
export async function deleteSubject(db: Db, ownerId: string, subjectId: string): Promise<void> {
  if (!(await getSubject(db, ownerId, subjectId))) throw new Error('This subject doesn’t exist, or isn’t yours.')
  const deleted = { deletedAt: new Date(), deleteBatchId: crypto.randomUUID() }
  await db.transaction(async (tx) => {
    // Bottom up: each step finds its rows through the level above, while that level is still live.
    const liveTopics = tx
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.subjectId, subjectId), isNull(topics.deletedAt)))
    const liveNotes = tx
      .select({ id: notes.id })
      .from(notes)
      .where(and(inArray(notes.topicId, liveTopics), isNull(notes.deletedAt)))
    await tx.update(images).set(deleted).where(and(inArray(images.noteId, liveNotes), isNull(images.deletedAt)))
    await tx.update(notes).set(deleted).where(and(inArray(notes.topicId, liveTopics), isNull(notes.deletedAt)))
    await tx.update(topics).set(deleted).where(and(eq(topics.subjectId, subjectId), isNull(topics.deletedAt)))
    await tx.update(tags).set(deleted).where(and(eq(tags.subjectId, subjectId), isNull(tags.deletedAt)))
    await tx.update(subjects).set(deleted).where(eq(subjects.id, subjectId))
  })
}
