import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { Db } from '../db'
import { images, notes, topics, type Subject, type Topic } from '../db/schema'
import { assertTitleFree, sameTitle } from '../lib/text'
import { getSubject } from './subjects'

/** The subject's live topics, for the duplicate-title check. */
function topicTitles(db: Db, subjectId: string) {
  return db
    .select({ id: topics.id, title: topics.title })
    .from(topics)
    .where(and(eq(topics.subjectId, subjectId), isNull(topics.deletedAt)))
}

export interface TopicSummary {
  id: string
  title: string
  updatedAt: Date
  noteCount: number
}

export function listTopics(db: Db, subjectId: string): Promise<TopicSummary[]> {
  return db
    .select({
      id: topics.id,
      title: topics.title,
      updatedAt: topics.updatedAt,
      noteCount: sql<number>`count(${notes.id})`.mapWith(Number).as('note_count'),
    })
    .from(topics)
    .leftJoin(notes, and(eq(notes.topicId, topics.id), isNull(notes.deletedAt)))
    .where(and(eq(topics.subjectId, subjectId), isNull(topics.deletedAt)))
    .groupBy(topics.id)
    .orderBy(asc(topics.title))
}

/** A topic together with its subject, only if the user owns the subject. */
export async function getTopic(
  db: Db,
  ownerId: string,
  topicId: string,
): Promise<{ topic: Topic; subject: Subject } | undefined> {
  const topic = await db
    .select()
    .from(topics)
    .where(and(eq(topics.id, topicId), isNull(topics.deletedAt)))
    .get()
  if (!topic) return undefined
  const subject = await getSubject(db, ownerId, topic.subjectId)
  return subject ? { topic, subject } : undefined
}

export async function createTopic(db: Db, subjectId: string, title: string): Promise<Topic> {
  const trimmed = title.trim()
  if (!trimmed) throw new Error('Topic title is required.')
  assertTitleFree(await topicTitles(db, subjectId), trimmed, 'topic')

  const now = new Date()
  const topic: Topic = {
    id: crypto.randomUUID(),
    subjectId,
    title: trimmed,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    deleteBatchId: null,
  }
  await db.insert(topics).values(topic)
  return topic
}

/** Renames a topic. Counts as an update, so the topic moves up when sorted by last updated. */
export async function updateTopic(db: Db, ownerId: string, topicId: string, title: string): Promise<Topic> {
  const trimmed = title.trim()
  if (!trimmed) throw new Error('Topic title is required.')
  const found = await getTopic(db, ownerId, topicId)
  if (!found) throw new Error('This topic doesn’t exist, or isn’t yours.')
  // Only a new title is checked, so a duplicate made before this rule can still be edited.
  if (!sameTitle(found.topic.title, trimmed)) assertTitleFree(await topicTitles(db, found.topic.subjectId), trimmed, 'topic', topicId)

  const changes = { title: trimmed, updatedAt: new Date() }
  await db.update(topics).set(changes).where(eq(topics.id, topicId))
  return { ...found.topic, ...changes }
}

/** What deleting a topic takes with it, for the confirmation. */
export async function countTopicContents(db: Db, topicId: string): Promise<{ notes: number; images: number }> {
  const liveNotes = db
    .select({ id: notes.id })
    .from(notes)
    .where(and(eq(notes.topicId, topicId), isNull(notes.deletedAt)))
  const noteRow = await db
    .select({ noteCount: sql<number>`count(*)`.mapWith(Number).as('note_count') })
    .from(notes)
    .where(and(eq(notes.topicId, topicId), isNull(notes.deletedAt)))
    .get()
  const imageRow = await db
    .select({ imageCount: sql<number>`count(*)`.mapWith(Number).as('image_count') })
    .from(images)
    .where(and(inArray(images.noteId, liveNotes), isNull(images.deletedAt)))
    .get()
  return { notes: noteRow?.noteCount ?? 0, images: imageRow?.imageCount ?? 0 }
}

/**
 * Deletes a topic with every note in it and their images (soft delete, so the Bin can restore them).
 * All share one batch id. Notes deleted earlier keep their own batch, so restoring the topic
 * won't bring them back (design 02, section 10).
 */
export async function deleteTopic(db: Db, ownerId: string, topicId: string): Promise<void> {
  if (!(await getTopic(db, ownerId, topicId))) throw new Error('This topic doesn’t exist, or isn’t yours.')
  const deleted = { deletedAt: new Date(), deleteBatchId: crypto.randomUUID() }
  await db.transaction(async (tx) => {
    // Images first: they are found through the notes that are still live.
    const liveNotes = tx
      .select({ id: notes.id })
      .from(notes)
      .where(and(eq(notes.topicId, topicId), isNull(notes.deletedAt)))
    await tx.update(images).set(deleted).where(and(inArray(images.noteId, liveNotes), isNull(images.deletedAt)))
    await tx.update(notes).set(deleted).where(and(eq(notes.topicId, topicId), isNull(notes.deletedAt)))
    await tx.update(topics).set(deleted).where(eq(topics.id, topicId))
  })
}
