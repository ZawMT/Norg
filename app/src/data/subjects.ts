import { and, desc, eq, isNull } from 'drizzle-orm'
import type { Db } from '../db'
import { subjects, type Subject } from '../db/schema'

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
