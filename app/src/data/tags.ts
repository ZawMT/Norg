import { and, asc, eq, inArray, isNull, notExists, sql } from 'drizzle-orm'
import type { Db, Queryable } from '../db'
import { notes, noteTags, tags, topics } from '../db/schema'
import { normalizeTag } from '../lib/tags'

export interface TagSummary {
  id: string
  name: string
  /** Live (not deleted) notes using the tag. Unused tags stay listed with 0. */
  noteCount: number
}

export function listTags(db: Db, subjectId: string): Promise<TagSummary[]> {
  return db
    .select({
      id: tags.id,
      name: tags.name,
      noteCount: sql<number>`count(${notes.id})`.mapWith(Number).as('note_count'),
    })
    .from(tags)
    .leftJoin(noteTags, eq(noteTags.tagId, tags.id))
    .leftJoin(notes, and(eq(notes.id, noteTags.noteId), isNull(notes.deletedAt)))
    .where(and(eq(tags.subjectId, subjectId), isNull(tags.deletedAt)))
    .groupBy(tags.id)
    .orderBy(asc(tags.name))
}

/** Condition: the note has no tags (shown under the built-in "general" filter). */
export function isUntagged(db: Queryable) {
  return notExists(db.select({ one: sql`1` }).from(noteTags).where(eq(noteTags.noteId, notes.id)))
}

export async function countUntaggedNotes(db: Db, subjectId: string): Promise<number> {
  const row = await db
    .select({ untaggedCount: sql<number>`count(*)`.mapWith(Number).as('untagged_count') })
    .from(notes)
    .innerJoin(topics, eq(topics.id, notes.topicId))
    .where(and(eq(topics.subjectId, subjectId), isNull(topics.deletedAt), isNull(notes.deletedAt), isUntagged(db)))
    .get()
  return row?.untaggedCount ?? 0
}

/** Tag names per note, for a set of notes. */
export async function tagNamesForNotes(db: Db, noteIds: string[]): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>()
  if (noteIds.length === 0) return result
  const rows = await db
    .select({ noteId: noteTags.noteId, tagName: tags.name })
    .from(noteTags)
    .innerJoin(tags, eq(tags.id, noteTags.tagId))
    .where(inArray(noteTags.noteId, noteIds))
    .orderBy(asc(tags.name))
  for (const { noteId, tagName } of rows) {
    result.set(noteId, [...(result.get(noteId) ?? []), tagName])
  }
  return result
}

/**
 * Replaces a note's tags. Tags are looked up (or created) in the note's own subject,
 * so a note can never get a tag from another subject. Call inside a transaction.
 */
export async function setNoteTags(db: Queryable, noteId: string, subjectId: string, names: string[]): Promise<void> {
  const normalized = new Set<string>()
  for (const name of names) {
    const check = normalizeTag(name)
    if (!check.ok) throw new Error(`Tag "${name}": ${check.error}`)
    normalized.add(check.name)
  }

  await db.delete(noteTags).where(eq(noteTags.noteId, noteId))

  for (const name of normalized) {
    let tag = await db
      .select({ id: tags.id })
      .from(tags)
      .where(and(eq(tags.subjectId, subjectId), eq(tags.name, name)))
      .get()
    if (!tag) {
      tag = { id: crypto.randomUUID() }
      await db.insert(tags).values({ id: tag.id, subjectId, name, createdAt: new Date() })
    }
    await db.insert(noteTags).values({ noteId, tagId: tag.id })
  }
}
