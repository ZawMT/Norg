/**
 * Restore: merges a backup into the current profile.
 *
 * Two steps, so the user can decide about conflicts before anything changes:
 * 1. planImport (read only): matches the backup against what is on this device.
 * 2. applyImport: writes everything in one transaction, using the user's decisions.
 *
 * Matching ("the same"), at each level only among live (not deleted) records:
 * - Subject: the same id, or else the same title (ignoring case), among the profile's subjects.
 * - Topic: inside a matched subject, the same id or else the same title.
 * - Note: inside a matched topic, the same id or else the same title.
 * A matched subject or topic keeps its local details; only what is inside is merged.
 * A matched note with the same title, body and tags is left alone quietly.
 * A matched note that differs is a conflict: the user chooses to overwrite it or skip it.
 *
 * New records keep their ids from the backup, unless that id is already used on this
 * device (for example by another profile, or by something in Trash): then they get a new one.
 */
import { and, desc, eq, isNull } from 'drizzle-orm'
import type { Db, Queryable } from '../db'
import { images, notes, subjects, tags, topics } from '../db/schema'
import { syncNoteImages } from '../data/images'
import { setNoteTags, tagNamesForNotes } from '../data/tags'
import { deleteImageBlobs, putImageBlob } from '../lib/imageStore'
import { imageIdsInHtml } from '../lib/images'
import { base64ToBlob, type BackupFile, type BackupImage, type BackupNote, type BackupSubject, type BackupTopic } from './format'

export type Decision = 'overwrite' | 'skip'

export interface NoteVersion {
  title: string
  body: string | null
  tags: string[]
  updatedAt: Date
}

export interface Conflict {
  /** Key for the user's decision. */
  key: string
  subjectTitle: string
  topicTitle: string
  local: NoteVersion
  incoming: NoteVersion
}

type NotePlan =
  | { kind: 'new'; src: BackupNote; id: string }
  | { kind: 'same'; src: BackupNote }
  | { kind: 'conflict'; src: BackupNote; localId: string; key: string }

interface TopicPlan {
  src: BackupTopic
  /** Local topic id: the matched one, or the id the new topic will get. */
  id: string
  isNew: boolean
  notes: NotePlan[]
}

interface SubjectPlan {
  src: BackupSubject
  id: string
  isNew: boolean
  topics: TopicPlan[]
}

export interface ImportPlan {
  backup: BackupFile
  subjects: SubjectPlan[]
  conflicts: Conflict[]
  counts: { newSubjects: number; newTopics: number; newNotes: number; sameNotes: number }
}

export interface ImportResult {
  subjectsAdded: number
  topicsAdded: number
  notesAdded: number
  notesOverwritten: number
  notesSkipped: number
  notesUnchanged: number
}

const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

const sameTags = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join(' ') === [...b].sort().join(' ')

/** Finds a match by id first, then by title. */
function findMatch<T extends { id: string; title: string }>(rows: T[], src: { id: string; title: string }): T | undefined {
  return rows.find((r) => r.id === src.id) ?? rows.find((r) => sameTitle(r.title, src.title))
}

/** Every id in a table, deleted rows and other profiles included: new records must not reuse them. */
async function allIds(db: Db, table: typeof subjects | typeof topics | typeof notes): Promise<Set<string>> {
  const rows = await db.select({ id: table.id }).from(table)
  return new Set(rows.map((r) => r.id))
}

/** Keeps the backup's id when it is free, otherwise makes a new one. Marks it as taken. */
function claimId(wanted: string, taken: Set<string>): string {
  const id = taken.has(wanted) ? crypto.randomUUID() : wanted
  taken.add(id)
  return id
}

export async function planImport(db: Db, ownerId: string, backup: BackupFile): Promise<ImportPlan> {
  const takenSubjectIds = await allIds(db, subjects)
  const takenTopicIds = await allIds(db, topics)
  const takenNoteIds = await allIds(db, notes)

  const localSubjects = await db
    .select({ id: subjects.id, title: subjects.title })
    .from(subjects)
    .where(and(eq(subjects.ownerId, ownerId), isNull(subjects.deletedAt)))
    .orderBy(desc(subjects.updatedAt))

  const conflicts: Conflict[] = []
  const counts = { newSubjects: 0, newTopics: 0, newNotes: 0, sameNotes: 0 }
  const subjectPlans: SubjectPlan[] = []

  for (const s of backup.subjects) {
    const subjectMatch = findMatch(localSubjects, s)
    const localTopics = subjectMatch
      ? await db
          .select({ id: topics.id, title: topics.title })
          .from(topics)
          .where(and(eq(topics.subjectId, subjectMatch.id), isNull(topics.deletedAt)))
          .orderBy(desc(topics.updatedAt))
      : []
    if (!subjectMatch) counts.newSubjects++

    const topicPlans: TopicPlan[] = []
    for (const t of s.topics) {
      const topicMatch = findMatch(localTopics, t)
      const localNotes = topicMatch
        ? await db
            .select()
            .from(notes)
            .where(and(eq(notes.topicId, topicMatch.id), isNull(notes.deletedAt)))
            .orderBy(desc(notes.updatedAt))
        : []
      const localTags = await tagNamesForNotes(
        db,
        localNotes.map((n) => n.id),
      )
      if (!topicMatch) counts.newTopics++

      const notePlans: NotePlan[] = t.notes.map((n): NotePlan => {
        const local = findMatch(localNotes, n)
        if (!local) {
          counts.newNotes++
          return { kind: 'new', src: n, id: claimId(n.id, takenNoteIds) }
        }
        const tagsHere = localTags.get(local.id) ?? []
        if (local.title === n.title && (local.body ?? null) === n.body && sameTags(tagsHere, n.tags)) {
          counts.sameNotes++
          return { kind: 'same', src: n }
        }
        const key = `${local.id}:${conflicts.length}`
        conflicts.push({
          key,
          subjectTitle: s.title,
          topicTitle: t.title,
          local: { title: local.title, body: local.body, tags: tagsHere, updatedAt: local.updatedAt },
          incoming: { title: n.title, body: n.body, tags: n.tags, updatedAt: new Date(n.updatedAt) },
        })
        return { kind: 'conflict', src: n, localId: local.id, key }
      })

      topicPlans.push({
        src: t,
        id: topicMatch ? topicMatch.id : claimId(t.id, takenTopicIds),
        isNew: !topicMatch,
        notes: notePlans,
      })
    }

    subjectPlans.push({
      src: s,
      id: subjectMatch ? subjectMatch.id : claimId(s.id, takenSubjectIds),
      isNew: !subjectMatch,
      topics: topicPlans,
    })
  }

  return { backup, subjects: subjectPlans, conflicts, counts }
}

/** A note to write, with its images. */
interface NoteWrite {
  noteId: string
  subjectId: string
  body: string | null
  images: { id: string; src: BackupImage }[]
}

/**
 * Works out the images a written note needs. An image keeps its id unless that id is already
 * used on this device by a different note; then it gets a new id and the body is updated to match.
 */
async function prepareImages(
  db: Db,
  noteId: string,
  subjectId: string,
  src: BackupNote,
  imagesById: Map<string, BackupImage>,
  claimedImageIds: Set<string>,
): Promise<NoteWrite> {
  let body = src.body
  const result: NoteWrite = { noteId, subjectId, body, images: [] }
  if (!body) return result

  for (const imageId of new Set(imageIdsInHtml(body))) {
    const img = imagesById.get(imageId)
    if (!img) continue // Not in the backup: the note shows "Image not found", as it did before.
    const existing = await db.select({ noteId: images.noteId }).from(images).where(eq(images.id, imageId)).get()
    const ownedHere = existing?.noteId === noteId
    let id = imageId
    if ((existing && !ownedHere) || claimedImageIds.has(imageId)) {
      id = crypto.randomUUID()
      body = body.replaceAll(imageId, id)
    }
    claimedImageIds.add(id)
    result.images.push({ id, src: img })
  }
  result.body = body
  return result
}

async function ensureTag(tx: Queryable, subjectId: string, name: string): Promise<void> {
  const found = await tx
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.subjectId, subjectId), eq(tags.name, name)))
    .get()
  if (!found) await tx.insert(tags).values({ id: crypto.randomUUID(), subjectId, name, createdAt: new Date() })
}

export async function applyImport(
  db: Db,
  ownerId: string,
  plan: ImportPlan,
  decide: (conflict: { key: string }) => Decision,
): Promise<ImportResult> {
  const result: ImportResult = {
    subjectsAdded: 0,
    topicsAdded: 0,
    notesAdded: 0,
    notesOverwritten: 0,
    notesSkipped: 0,
    notesUnchanged: 0,
  }
  const imagesById = new Map(plan.backup.images.map((img) => [img.id, img]))
  const claimedImageIds = new Set<string>()

  // 1. Work out every note to write, and its images (read only).
  const writes = new Map<BackupNote, NoteWrite>()
  for (const s of plan.subjects) {
    for (const t of s.topics) {
      for (const n of t.notes) {
        if (n.kind === 'same') continue
        if (n.kind === 'conflict' && decide(n) === 'skip') continue
        const noteId = n.kind === 'new' ? n.id : n.localId
        writes.set(n.src, await prepareImages(db, noteId, s.id, n.src, imagesById, claimedImageIds))
      }
    }
  }

  // 2. Image files go into their own store first. If the database part fails, the new ones are removed.
  const newBlobIds: string[] = []
  for (const w of writes.values()) {
    for (const { id, src } of w.images) {
      const existing = await db.select({ id: images.id }).from(images).where(eq(images.id, id)).get()
      if (!existing) newBlobIds.push(id)
      await putImageBlob(id, base64ToBlob(src.data, src.mimeType))
    }
  }

  // 3. The database, all in one transaction.
  let removedImages: string[] = []
  try {
    await db.transaction(async (tx) => {
      for (const s of plan.subjects) {
        if (s.isNew) {
          await tx.insert(subjects).values({
            id: s.id,
            ownerId,
            title: s.src.title,
            description: s.src.description,
            visibility: 'private',
            createdAt: new Date(s.src.createdAt),
            updatedAt: new Date(s.src.updatedAt),
          })
          result.subjectsAdded++
        }
        // Tags no note uses are kept too.
        for (const name of s.src.tags) await ensureTag(tx, s.id, name)

        for (const t of s.topics) {
          if (t.isNew) {
            await tx.insert(topics).values({
              id: t.id,
              subjectId: s.id,
              title: t.src.title,
              createdAt: new Date(t.src.createdAt),
              updatedAt: new Date(t.src.updatedAt),
            })
            result.topicsAdded++
          }

          for (const n of t.notes) {
            const w = writes.get(n.src)
            if (!w) {
              if (n.kind === 'same') result.notesUnchanged++
              else result.notesSkipped++
              continue
            }
            if (n.kind === 'new') {
              await tx.insert(notes).values({
                id: w.noteId,
                topicId: t.id,
                title: n.src.title,
                body: w.body,
                createdAt: new Date(n.src.createdAt),
                updatedAt: new Date(n.src.updatedAt),
              })
              result.notesAdded++
            } else {
              // Overwrite: the backup's version replaces this one, keeping its own date of last edit.
              await tx
                .update(notes)
                .set({ title: n.src.title, body: w.body, updatedAt: new Date(n.src.updatedAt) })
                .where(eq(notes.id, w.noteId))
              result.notesOverwritten++
            }
            await setNoteTags(tx, w.noteId, s.id, n.src.tags)

            for (const { id, src } of w.images) {
              const existing = await tx.select({ id: images.id }).from(images).where(eq(images.id, id)).get()
              if (existing) continue
              await tx.insert(images).values({
                id,
                subjectId: s.id,
                noteId: w.noteId,
                mimeType: src.mimeType,
                sizeBytes: Math.floor((src.data.length * 3) / 4),
                width: src.width,
                height: src.height,
                createdAt: new Date(),
              })
            }
            // Images the overwritten version had, but the new one doesn't, are removed.
            removedImages.push(...(await syncNoteImages(tx, w.noteId, s.id, w.body ?? '')))
          }
        }
      }
    })
  } catch (err) {
    removedImages = []
    await deleteImageBlobs(newBlobIds).catch(() => {})
    throw err
  }
  await deleteImageBlobs(removedImages)
  return result
}

