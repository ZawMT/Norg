import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { Db } from '../db'
import { images, notes, noteTags, tags, topics, type Note, type Subject, type Topic } from '../db/schema'
import { GENERAL_FILTER } from '../lib/tags'
import { assertTitleFree, sameTitle } from '../lib/text'
import { deleteImageBlobs, syncNoteImages } from './images'
import { isUntagged, setNoteTags, tagNamesForNotes } from './tags'
import { getTopic } from './topics'

export interface NoteWithTags extends Note {
  tags: string[]
}

async function withTags(db: Db, rows: Note[]): Promise<NoteWithTags[]> {
  const tagMap = await tagNamesForNotes(
    db,
    rows.map((n) => n.id),
  )
  return rows.map((n) => ({ ...n, tags: tagMap.get(n.id) ?? [] }))
}

export async function listNotesInTopic(db: Db, topicId: string): Promise<NoteWithTags[]> {
  const rows = await db
    .select()
    .from(notes)
    .where(and(eq(notes.topicId, topicId), isNull(notes.deletedAt)))
    .orderBy(desc(notes.updatedAt))
  return withTags(db, rows)
}

export interface TopicGroup {
  topicId: string
  topicTitle: string
  notes: NoteWithTags[]
}

/**
 * Study mode: every live note in the subject with the given tag, grouped by topic.
 * The tag "general" means notes without any tags.
 */
export async function listNotesByTag(db: Db, subjectId: string, tagName: string): Promise<TopicGroup[]> {
  const topicRows = await db
    .select({ id: topics.id, title: topics.title })
    .from(topics)
    .where(and(eq(topics.subjectId, subjectId), isNull(topics.deletedAt)))
    .orderBy(asc(topics.title))

  let noteRows: Note[]
  if (tagName === GENERAL_FILTER) {
    noteRows = await db
      .select()
      .from(notes)
      .where(and(inArray(notes.topicId, topicRows.map((t) => t.id)), isNull(notes.deletedAt), isUntagged(db)))
      .orderBy(asc(notes.title))
  } else {
    const tag = await db
      .select({ id: tags.id })
      .from(tags)
      .where(and(eq(tags.subjectId, subjectId), eq(tags.name, tagName), isNull(tags.deletedAt)))
      .get()
    if (!tag) return []
    // Only note columns are selected, so no column names clash (see src/db/client.ts).
    noteRows = await db
      .select({
        id: notes.id,
        topicId: notes.topicId,
        title: notes.title,
        body: notes.body,
        createdAt: notes.createdAt,
        updatedAt: notes.updatedAt,
        deletedAt: notes.deletedAt,
        deleteBatchId: notes.deleteBatchId,
      })
      .from(notes)
      .innerJoin(noteTags, eq(noteTags.noteId, notes.id))
      .where(and(eq(noteTags.tagId, tag.id), isNull(notes.deletedAt)))
      .orderBy(asc(notes.title))
  }

  const withTagNames = await withTags(db, noteRows)
  return topicRows
    .map((t) => ({ topicId: t.id, topicTitle: t.title, notes: withTagNames.filter((n) => n.topicId === t.id) }))
    .filter((g) => g.notes.length > 0)
}

/** A note with its tags, topic and subject, only if the user owns the subject. */
export async function getNote(
  db: Db,
  ownerId: string,
  noteId: string,
): Promise<{ note: NoteWithTags; topic: Topic; subject: Subject } | undefined> {
  const note = await db
    .select()
    .from(notes)
    .where(and(eq(notes.id, noteId), isNull(notes.deletedAt)))
    .get()
  if (!note) return undefined
  const found = await getTopic(db, ownerId, note.topicId)
  if (!found) return undefined
  const [withTagNames] = await withTags(db, [note])
  return { note: withTagNames, ...found }
}

export interface NoteInput {
  title: string
  body: string
  tags: string[]
}

/** The topic's live notes, for the duplicate-title check. */
function noteTitles(db: Db, topicId: string) {
  return db
    .select({ id: notes.id, title: notes.title })
    .from(notes)
    .where(and(eq(notes.topicId, topicId), isNull(notes.deletedAt)))
}

function cleanInput(input: NoteInput) {
  const title = input.title.trim()
  if (!title) throw new Error('Note title is required.')
  return { title, body: input.body.trim() || null }
}

export async function createNote(db: Db, topic: Topic, input: NoteInput): Promise<string> {
  const { title, body } = cleanInput(input)
  assertTitleFree(await noteTitles(db, topic.id), title, 'note')
  const now = new Date()
  const id = crypto.randomUUID()
  let removedImages: string[] = []
  await db.transaction(async (tx) => {
    await tx.insert(notes).values({ id, topicId: topic.id, title, body, createdAt: now, updatedAt: now })
    await setNoteTags(tx, id, topic.subjectId, input.tags)
    removedImages = await syncNoteImages(tx, id, topic.subjectId, body ?? '')
  })
  await deleteImageBlobs(removedImages)
  return id
}

export async function updateNote(db: Db, note: Note, subjectId: string, input: NoteInput): Promise<void> {
  const { title, body } = cleanInput(input)
  // Only a new title is checked, so a duplicate made before this rule can still be edited.
  if (!sameTitle(note.title, title)) assertTitleFree(await noteTitles(db, note.topicId), title, 'note', note.id)
  let removedImages: string[] = []
  await db.transaction(async (tx) => {
    await tx.update(notes).set({ title, body, updatedAt: new Date() }).where(eq(notes.id, note.id))
    await setNoteTags(tx, note.id, subjectId, input.tags)
    // Images removed from the body are deleted; their files go after the commit.
    removedImages = await syncNoteImages(tx, note.id, subjectId, body ?? '')
  })
  await deleteImageBlobs(removedImages)
}

/**
 * Moves a note to another topic, in the same subject or another one of the user's (design 02, section 9).
 * Not an edit: "last edited" stays, so a move never shows in the feeds. Images go with the note.
 * Into another subject, tags follow by name: the target subject's tags of the same names are used,
 * or created. The old subject keeps its tags.
 * Refused if the target topic already has a note with the same title: rename the note first.
 */
export async function moveNote(db: Db, ownerId: string, noteId: string, targetTopicId: string): Promise<void> {
  const found = await getNote(db, ownerId, noteId)
  if (!found) throw new Error('This note doesn’t exist, or isn’t yours.')
  if (found.topic.id === targetTopicId) throw new Error('The note is already in this topic.')
  const target = await getTopic(db, ownerId, targetTopicId)
  if (!target) throw new Error('That topic doesn’t exist, or isn’t yours.')

  const taken = (await noteTitles(db, targetTopicId)).find((n) => sameTitle(n.title, found.note.title))
  if (taken) {
    throw new Error(
      `Topic “${target.topic.title}” already has a note named “${taken.title}”. Change this note’s title first, then move it.`,
    )
  }
  if (target.subject.id === found.subject.id) {
    await db.update(notes).set({ topicId: targetTopicId }).where(eq(notes.id, noteId))
    return
  }
  await db.transaction(async (tx) => {
    await tx.update(notes).set({ topicId: targetTopicId }).where(eq(notes.id, noteId))
    await setNoteTags(tx, noteId, target.subject.id, found.note.tags)
    await tx.update(images).set({ subjectId: target.subject.id }).where(eq(images.noteId, noteId))
  })
}

/** What deleting a note takes with it, for the confirmation. */
export async function countNoteContents(db: Db, noteId: string): Promise<{ images: number }> {
  const row = await db
    .select({ imageCount: sql<number>`count(*)`.mapWith(Number).as('image_count') })
    .from(images)
    .where(and(eq(images.noteId, noteId), isNull(images.deletedAt)))
    .get()
  return { images: row?.imageCount ?? 0 }
}

/**
 * Deletes a note and its images (soft delete, so the Bin can restore them).
 * They share one batch id. Image files are kept until the item is removed for good.
 */
export async function deleteNote(db: Db, ownerId: string, noteId: string): Promise<void> {
  if (!(await getNote(db, ownerId, noteId))) throw new Error('This note doesn’t exist, or isn’t yours.')
  const deleted = { deletedAt: new Date(), deleteBatchId: crypto.randomUUID() }
  await db.transaction(async (tx) => {
    await tx.update(notes).set(deleted).where(eq(notes.id, noteId))
    await tx.update(images).set(deleted).where(and(eq(images.noteId, noteId), isNull(images.deletedAt)))
  })
}
