import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import type { Db } from '../db'
import { notes, topics, type Subject, type Topic } from '../db/schema'
import { getSubject } from './subjects'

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
