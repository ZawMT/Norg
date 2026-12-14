/**
 * The "Filter" box on the subject and topic lists (design 02, section 6).
 * An item matches if it, or anything live inside it, includes the text.
 * Note bodies are HTML, so they are compared here as plain text rather than with SQL LIKE.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { Db } from '../db'
import { notes, subjects, topics } from '../db/schema'
import { containsText, noteContains } from '../lib/filter'

/** Which of these topics match, by their own title or by a note in them. */
async function matchingTopics(db: Db, candidates: { id: string; title: string }[], filter: string): Promise<Set<string>> {
  const found = new Set(candidates.filter((t) => containsText(t.title, filter)).map((t) => t.id))
  const rest = candidates.filter((t) => !found.has(t.id)).map((t) => t.id)
  if (rest.length === 0) return found

  const rows = await db
    .select({ topicId: notes.topicId, title: notes.title, body: notes.body })
    .from(notes)
    .where(and(inArray(notes.topicId, rest), isNull(notes.deletedAt)))
  for (const note of rows) {
    // One matching note is enough.
    if (!found.has(note.topicId) && noteContains(note, filter)) found.add(note.topicId)
  }
  return found
}

/** Ids of the subject's topics that match by title, or by the title or body of a note in them. */
export async function filterTopics(db: Db, subjectId: string, filter: string): Promise<Set<string>> {
  const rows = await db
    .select({ id: topics.id, title: topics.title })
    .from(topics)
    .where(and(eq(topics.subjectId, subjectId), isNull(topics.deletedAt)))
  return matchingTopics(db, rows, filter)
}

/** Ids of the user's subjects that match by title or description, or by a topic or note in them. */
export async function filterSubjects(db: Db, ownerId: string, filter: string): Promise<Set<string>> {
  const subjectRows = await db
    .select({ id: subjects.id, title: subjects.title, description: subjects.description })
    .from(subjects)
    .where(and(eq(subjects.ownerId, ownerId), isNull(subjects.deletedAt)))
  const found = new Set(
    subjectRows.filter((s) => containsText(s.title, filter) || containsText(s.description, filter)).map((s) => s.id),
  )
  const rest = subjectRows.filter((s) => !found.has(s.id)).map((s) => s.id)
  if (rest.length === 0) return found

  const topicRows = await db
    .select({ id: topics.id, subjectId: topics.subjectId, title: topics.title })
    .from(topics)
    .where(and(inArray(topics.subjectId, rest), isNull(topics.deletedAt)))
  const matched = await matchingTopics(db, topicRows, filter)
  for (const topic of topicRows) if (matched.has(topic.id)) found.add(topic.subjectId)
  return found
}
