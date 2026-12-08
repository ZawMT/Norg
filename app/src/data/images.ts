import { and, eq, inArray, isNull, lt, notInArray, or } from 'drizzle-orm'
import type { Db, Queryable } from '../db'
import { images } from '../db/schema'
import { deleteImageBlobs, putImageBlob } from '../lib/imageStore'
import { checkImageFile, imageIdsInHtml } from '../lib/images'

/** Checks the file, stores it, and records it. Returns the new image id. Throws a readable error. */
export async function addImage(db: Db, subjectId: string, file: File): Promise<string> {
  const problem = checkImageFile(file)
  if (problem) throw new Error(problem)

  let width: number
  let height: number
  try {
    const bitmap = await createImageBitmap(file)
    ;({ width, height } = bitmap)
    bitmap.close()
  } catch {
    throw new Error(`“${file.name}” couldn’t be read as an image.`)
  }

  const id = crypto.randomUUID()
  await putImageBlob(id, file)
  await db.insert(images).values({
    id,
    subjectId,
    noteId: null,
    mimeType: file.type,
    sizeBytes: file.size,
    width,
    height,
    createdAt: new Date(),
  })
  return id
}

/**
 * After a note is saved: attach the images its body uses, and remove the ones it no longer
 * uses. Call inside the save transaction. Returns ids whose files should be deleted after commit.
 */
export async function syncNoteImages(db: Queryable, noteId: string, subjectId: string, html: string): Promise<string[]> {
  const used = imageIdsInHtml(html)
  if (used.length > 0) {
    await db
      .update(images)
      .set({ noteId })
      .where(
        and(
          inArray(images.id, used),
          eq(images.subjectId, subjectId),
          isNull(images.deletedAt),
          // Never take over an image that already belongs to another note (e.g. copied across notes).
          or(isNull(images.noteId), eq(images.noteId, noteId)),
        ),
      )
  }
  const unused = await db
    .select({ id: images.id })
    .from(images)
    .where(and(eq(images.noteId, noteId), used.length > 0 ? notInArray(images.id, used) : undefined))
  const removed = unused.map((r) => r.id)
  if (removed.length > 0) await db.delete(images).where(inArray(images.id, removed))
  return removed
}

/** Images added in the editor but never saved with a note (e.g. the edit was cancelled). */
export async function removeAbandonedImages(db: Db, olderThanMs = 24 * 60 * 60 * 1000): Promise<void> {
  const cutoff = new Date(Date.now() - olderThanMs)
  const abandoned = await db
    .select({ id: images.id })
    .from(images)
    .where(and(isNull(images.noteId), lt(images.createdAt, cutoff)))
  const ids = abandoned.map((r) => r.id)
  if (ids.length === 0) return
  await db.delete(images).where(inArray(images.id, ids))
  await deleteImageBlobs(ids)
}

export { deleteImageBlobs }
