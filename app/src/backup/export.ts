/** Back up: builds a backup file of the current profile and saves it outside the app. */
import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import type { Db } from '../db'
import { images, notes, subjects, tags, topics, type User } from '../db/schema'
import { tagNamesForNotes } from '../data/tags'
import { getImageBlob } from '../lib/imageStore'
import { BACKUP_FORMAT, BACKUP_VERSION, blobToBase64, type BackupFile, type BackupImage, type BackupSubject } from './format'

const iso = (d: Date) => d.toISOString()

export async function buildBackup(db: Db, user: User): Promise<BackupFile> {
  // Subqueries instead of long id lists: older SQLite builds allow at most 999 parameters.
  const ownedSubjectIds = db
    .select({ id: subjects.id })
    .from(subjects)
    .where(and(eq(subjects.ownerId, user.id), isNull(subjects.deletedAt)))
  const liveTopicIds = db
    .select({ id: topics.id })
    .from(topics)
    .where(and(inArray(topics.subjectId, ownedSubjectIds), isNull(topics.deletedAt)))
  const liveNoteIds = db
    .select({ id: notes.id })
    .from(notes)
    .where(and(inArray(notes.topicId, liveTopicIds), isNull(notes.deletedAt)))

  const subjectRows = await db
    .select()
    .from(subjects)
    .where(and(eq(subjects.ownerId, user.id), isNull(subjects.deletedAt)))
    .orderBy(asc(subjects.title))
  const topicRows = await db
    .select()
    .from(topics)
    .where(and(inArray(topics.subjectId, ownedSubjectIds), isNull(topics.deletedAt)))
    .orderBy(asc(topics.title))
  const noteRows = await db
    .select()
    .from(notes)
    .where(and(inArray(notes.topicId, liveTopicIds), isNull(notes.deletedAt)))
    .orderBy(asc(notes.title))
  const tagRows = await db
    .select({ subjectId: tags.subjectId, name: tags.name })
    .from(tags)
    .where(and(inArray(tags.subjectId, ownedSubjectIds), isNull(tags.deletedAt)))
    .orderBy(asc(tags.name))
  const imageRows = await db
    .select()
    .from(images)
    .where(and(inArray(images.noteId, liveNoteIds), isNull(images.deletedAt)))

  const noteTagNames = new Map<string, string[]>()
  // Looked up in small batches to stay under the parameter limit.
  for (let i = 0; i < noteRows.length; i += 500) {
    const batch = await tagNamesForNotes(
      db,
      noteRows.slice(i, i + 500).map((n) => n.id),
    )
    for (const [noteId, names] of batch) noteTagNames.set(noteId, names)
  }

  const backupSubjects: BackupSubject[] = subjectRows.map((s) => ({
    id: s.id,
    title: s.title,
    description: s.description,
    createdAt: iso(s.createdAt),
    updatedAt: iso(s.updatedAt),
    tags: tagRows.filter((t) => t.subjectId === s.id).map((t) => t.name),
    topics: topicRows
      .filter((t) => t.subjectId === s.id)
      .map((t) => ({
        id: t.id,
        title: t.title,
        createdAt: iso(t.createdAt),
        updatedAt: iso(t.updatedAt),
        notes: noteRows
          .filter((n) => n.topicId === t.id)
          .map((n) => ({
            id: n.id,
            title: n.title,
            body: n.body,
            tags: noteTagNames.get(n.id) ?? [],
            createdAt: iso(n.createdAt),
            updatedAt: iso(n.updatedAt),
          })),
      })),
  }))

  const backupImages: BackupImage[] = []
  for (const img of imageRows) {
    const blob = await getImageBlob(img.id)
    if (!blob || !img.noteId) continue // File missing: the note shows "Image not found" anyway.
    backupImages.push({
      id: img.id,
      noteId: img.noteId,
      mimeType: img.mimeType,
      width: img.width,
      height: img.height,
      data: await blobToBase64(blob),
    })
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    profile: user.displayName,
    subjects: backupSubjects,
    images: backupImages,
  }
}

export function backupFileName(user: User, when = new Date()): string {
  const name = user.displayName.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'profile'
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`
  return `norg-backup-${name}-${day}.json`
}

/**
 * Saves the backup outside the app, with no questions asked where possible.
 * - Browser: a normal download, which goes straight to the Downloads folder.
 * - Android: written to Documents/Norg. Returns where it went, to tell the user.
 */
export async function saveBackup(backup: BackupFile, fileName: string): Promise<string> {
  const json = JSON.stringify(backup)

  if (Capacitor.isNativePlatform()) {
    await Filesystem.writeFile({
      path: `Norg/${fileName}`,
      data: json,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    })
    return `Documents/Norg/${fileName}`
  }

  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Give the browser a moment to start the download before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return `your Downloads folder as ${fileName}`
}

// --- "Last backup: 5 days ago" ---

const lastBackupKey = (userId: string) => `norg.lastBackup.${userId}`

export function getLastBackup(userId: string): Date | null {
  const v = localStorage.getItem(lastBackupKey(userId))
  return v ? new Date(Number(v)) : null
}

export function setLastBackup(userId: string, when = new Date()): void {
  localStorage.setItem(lastBackupKey(userId), String(when.getTime()))
}
