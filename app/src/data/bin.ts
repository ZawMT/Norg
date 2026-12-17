/**
 * The Bin: deleted subjects, topics and notes, to restore or delete permanently (design 02, section 10).
 *
 * Each delete gives its rows one batch id (design 03, "Soft delete"). The Bin lists only the item
 * that was deleted, not what went with it: a deleted subject is one entry, its topics and notes
 * are not listed. Topics and notes deleted on their own earlier keep their own batch, so they are
 * listed separately, and restoring the subject leaves them in the Bin.
 */
import { and, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import type { Db, Queryable } from '../db'
import { images, notes, noteTags, subjects, tags, topics } from '../db/schema'
import { deleteImageBlobs } from '../lib/imageStore'
import { sameTitle } from '../lib/text'

export interface BinSubject {
  id: string
  title: string
  deletedAt: Date
  /** Deleted together with the subject. */
  topicCount: number
  noteCount: number
}

export interface BinTopic {
  id: string
  title: string
  deletedAt: Date
  subjectTitle: string
  /** The subject is deleted too: restore it first. */
  subjectDeleted: boolean
  /** Deleted together with the topic. */
  noteCount: number
}

export interface BinNote {
  id: string
  title: string
  deletedAt: Date
  subjectTitle: string
  topicTitle: string
  /** The topic (or its subject) is deleted too: restore that first. */
  parentDeleted: boolean
}

export interface BinContents {
  subjects: BinSubject[]
  topics: BinTopic[]
  notes: BinNote[]
}

const sameBatch = (a: string | null, b: string | null) => a !== null && a === b

/** Everything in the profile's Bin, most recently deleted first in each group. */
export async function listBin(db: Db, ownerId: string): Promise<BinContents> {
  const subjectRows = await db.select().from(subjects).where(eq(subjects.ownerId, ownerId))
  const subjectById = new Map(subjectRows.map((s) => [s.id, s]))
  const topicRows = await db
    .select()
    .from(topics)
    .where(
      inArray(
        topics.subjectId,
        subjectRows.map((s) => s.id),
      ),
    )
  const topicById = new Map(topicRows.map((t) => [t.id, t]))
  const deletedNotes = await db
    .select({ id: notes.id, title: notes.title, topicId: notes.topicId, deletedAt: notes.deletedAt, deleteBatchId: notes.deleteBatchId })
    .from(notes)
    .where(
      and(
        inArray(
          notes.topicId,
          topicRows.map((t) => t.id),
        ),
        isNotNull(notes.deletedAt),
      ),
    )
    .orderBy(desc(notes.deletedAt))
  const deletedTopics = topicRows.filter((t) => t.deletedAt).sort((a, b) => b.deletedAt!.getTime() - a.deletedAt!.getTime())

  const binSubjects = subjectRows
    .filter((s) => s.deletedAt)
    .sort((a, b) => b.deletedAt!.getTime() - a.deletedAt!.getTime())
    .map((s) => ({
      id: s.id,
      title: s.title,
      deletedAt: s.deletedAt!,
      topicCount: deletedTopics.filter((t) => sameBatch(t.deleteBatchId, s.deleteBatchId)).length,
      noteCount: deletedNotes.filter((n) => sameBatch(n.deleteBatchId, s.deleteBatchId)).length,
    }))

  const binTopics = deletedTopics.flatMap((t) => {
    const subject = subjectById.get(t.subjectId)!
    if (sameBatch(t.deleteBatchId, subject.deleteBatchId)) return [] // went with its subject
    return [
      {
        id: t.id,
        title: t.title,
        deletedAt: t.deletedAt!,
        subjectTitle: subject.title,
        subjectDeleted: subject.deletedAt !== null,
        noteCount: deletedNotes.filter((n) => sameBatch(n.deleteBatchId, t.deleteBatchId)).length,
      },
    ]
  })

  const binNotes = deletedNotes.flatMap((n) => {
    const topic = topicById.get(n.topicId)!
    if (sameBatch(n.deleteBatchId, topic.deleteBatchId)) return [] // went with its topic or subject
    return [
      {
        id: n.id,
        title: n.title,
        deletedAt: n.deletedAt!,
        subjectTitle: subjectById.get(topic.subjectId)!.title,
        topicTitle: topic.title,
        // Deleting a subject deletes its live topics, so a deleted subject always means a deleted topic.
        parentDeleted: topic.deletedAt !== null,
      },
    ]
  })

  return { subjects: binSubjects, topics: binTopics, notes: binNotes }
}

/** "20261217140512": the restore time, local, to the second. */
export function restoreStamp(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`
}

/** The title to restore under: unchanged, or "Title Restored 20261217140512" if a live sibling has it. */
function freeTitle(title: string, siblings: { title: string }[], now: Date): string {
  return siblings.some((s) => sameTitle(s.title, title)) ? `${title} Restored ${restoreStamp(now)}` : title
}

const live = { deletedAt: null, deleteBatchId: null }

/** Brings back every row of one delete. Restoring doesn't change "last edited", as deleting doesn't. */
async function restoreBatch(tx: Queryable, batchId: string): Promise<void> {
  await tx.update(subjects).set(live).where(eq(subjects.deleteBatchId, batchId))
  await tx.update(topics).set(live).where(eq(topics.deleteBatchId, batchId))
  await tx.update(notes).set(live).where(eq(notes.deleteBatchId, batchId))
  await tx.update(tags).set(live).where(eq(tags.deleteBatchId, batchId))
  await tx.update(images).set(live).where(eq(images.deleteBatchId, batchId))
}

/** A deleted subject the user owns. */
async function deletedSubject(db: Db, ownerId: string, subjectId: string) {
  const subject = await db
    .select()
    .from(subjects)
    .where(and(eq(subjects.id, subjectId), eq(subjects.ownerId, ownerId), isNotNull(subjects.deletedAt)))
    .get()
  if (!subject) throw new Error('This subject isn’t in your Bin.')
  return subject
}

/** A deleted topic the user owns, with its subject (deleted or not). */
async function deletedTopic(db: Db, ownerId: string, topicId: string) {
  const topic = await db
    .select()
    .from(topics)
    .where(and(eq(topics.id, topicId), isNotNull(topics.deletedAt)))
    .get()
  const subject = topic && (await db.select().from(subjects).where(eq(subjects.id, topic.subjectId)).get())
  if (!topic || !subject || subject.ownerId !== ownerId) throw new Error('This topic isn’t in your Bin.')
  return { topic, subject }
}

/** A deleted note the user owns, with its topic and subject (deleted or not). */
async function deletedNote(db: Db, ownerId: string, noteId: string) {
  const note = await db
    .select()
    .from(notes)
    .where(and(eq(notes.id, noteId), isNotNull(notes.deletedAt)))
    .get()
  const topic = note && (await db.select().from(topics).where(eq(topics.id, note.topicId)).get())
  const subject = topic && (await db.select().from(subjects).where(eq(subjects.id, topic.subjectId)).get())
  if (!note || !topic || !subject || subject.ownerId !== ownerId) throw new Error('This note isn’t in your Bin.')
  return { note, topic, subject }
}

/**
 * Restores a subject with everything deleted together with it. Returns the title it now has:
 * if another live subject has the same title, " Restored <time stamp>" is added.
 */
export async function restoreSubject(db: Db, ownerId: string, subjectId: string, now = new Date()): Promise<string> {
  const subject = await deletedSubject(db, ownerId, subjectId)
  const siblings = await db
    .select({ title: subjects.title })
    .from(subjects)
    .where(and(eq(subjects.ownerId, ownerId), isNull(subjects.deletedAt)))
  const title = freeTitle(subject.title, siblings, now)
  await db.transaction(async (tx) => {
    await restoreBatch(tx, subject.deleteBatchId!)
    await tx.update(subjects).set({ title }).where(eq(subjects.id, subjectId))
  })
  return title
}

/** Restores a topic with the notes deleted together with it. Its subject must not be deleted. */
export async function restoreTopic(db: Db, ownerId: string, topicId: string, now = new Date()): Promise<string> {
  const { topic, subject } = await deletedTopic(db, ownerId, topicId)
  if (subject.deletedAt) throw new Error(`Its subject “${subject.title}” is deleted too. Restore the subject first.`)
  const siblings = await db
    .select({ title: topics.title })
    .from(topics)
    .where(and(eq(topics.subjectId, subject.id), isNull(topics.deletedAt)))
  const title = freeTitle(topic.title, siblings, now)
  await db.transaction(async (tx) => {
    await restoreBatch(tx, topic.deleteBatchId!)
    await tx.update(topics).set({ title }).where(eq(topics.id, topicId))
  })
  return title
}

/** Restores a note with its images. Its topic and subject must not be deleted. */
export async function restoreNote(db: Db, ownerId: string, noteId: string, now = new Date()): Promise<string> {
  const { note, topic, subject } = await deletedNote(db, ownerId, noteId)
  if (subject.deletedAt) throw new Error(`Its subject “${subject.title}” is deleted too. Restore the subject first.`)
  if (topic.deletedAt) throw new Error(`Its topic “${topic.title}” is deleted too. Restore the topic first.`)
  const siblings = await db
    .select({ title: notes.title })
    .from(notes)
    .where(and(eq(notes.topicId, topic.id), isNull(notes.deletedAt)))
  const title = freeTitle(note.title, siblings, now)
  await db.transaction(async (tx) => {
    await restoreBatch(tx, note.deleteBatchId!)
    await tx.update(notes).set({ title }).where(eq(notes.id, noteId))
  })
  return title
}

/** Removes notes for good, with their tag links and images. Returns the image ids, to delete their files. */
async function purgeNotes(tx: Queryable, noteIds: string[]): Promise<string[]> {
  if (noteIds.length === 0) return []
  const imageRows = await tx.select({ id: images.id }).from(images).where(inArray(images.noteId, noteIds))
  await tx.delete(noteTags).where(inArray(noteTags.noteId, noteIds))
  await tx.delete(images).where(inArray(images.noteId, noteIds))
  await tx.delete(notes).where(inArray(notes.id, noteIds))
  return imageRows.map((r) => r.id)
}

/** Deletes a note for good, with its images. */
export async function purgeNote(db: Db, ownerId: string, noteId: string): Promise<void> {
  await deletedNote(db, ownerId, noteId)
  let imageIds: string[] = []
  await db.transaction(async (tx) => {
    imageIds = await purgeNotes(tx, [noteId])
  })
  await deleteImageBlobs(imageIds)
}

/** Deletes a topic for good, with every note in it, including notes in the Bin on their own. */
export async function purgeTopic(db: Db, ownerId: string, topicId: string): Promise<void> {
  await deletedTopic(db, ownerId, topicId)
  let imageIds: string[] = []
  await db.transaction(async (tx) => {
    const noteRows = await tx.select({ id: notes.id }).from(notes).where(eq(notes.topicId, topicId))
    imageIds = await purgeNotes(
      tx,
      noteRows.map((n) => n.id),
    )
    await tx.delete(topics).where(eq(topics.id, topicId))
  })
  await deleteImageBlobs(imageIds)
}

/** Deletes a subject for good, with all its topics, notes, tags and images, including those in the Bin on their own. */
export async function purgeSubject(db: Db, ownerId: string, subjectId: string): Promise<void> {
  await deletedSubject(db, ownerId, subjectId)
  let imageIds: string[] = []
  await db.transaction(async (tx) => {
    const topicIds = (await tx.select({ id: topics.id }).from(topics).where(eq(topics.subjectId, subjectId))).map((t) => t.id)
    const noteRows = topicIds.length ? await tx.select({ id: notes.id }).from(notes).where(inArray(notes.topicId, topicIds)) : []
    imageIds = await purgeNotes(
      tx,
      noteRows.map((n) => n.id),
    )
    // Images added in the editor but never saved with a note belong to the subject only.
    const loose = await tx.select({ id: images.id }).from(images).where(eq(images.subjectId, subjectId))
    imageIds.push(...loose.map((r) => r.id))
    await tx.delete(images).where(eq(images.subjectId, subjectId))
    await tx.delete(topics).where(eq(topics.subjectId, subjectId))
    await tx.delete(tags).where(eq(tags.subjectId, subjectId))
    await tx.delete(subjects).where(eq(subjects.id, subjectId))
  })
  await deleteImageBlobs(imageIds)
}
