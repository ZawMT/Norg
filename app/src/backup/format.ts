/**
 * The backup file: one JSON file holding a profile's subjects, topics, notes, tags and images.
 * See notes/design/02_app_design.md, "Back up and restore".
 *
 * - Nested (subject → topic → note), so the file is easy to read.
 * - Image bytes are base64 text. That makes the file about a third bigger than the images,
 *   but keeps it a single plain file with no extra library.
 * - The Bin is not included. Only what the user currently sees is backed up.
 */
import { normalizeTag } from '../lib/tags'

export const BACKUP_FORMAT = 'norg-backup'
export const BACKUP_VERSION = 1

export interface BackupNote {
  id: string
  title: string
  body: string | null
  tags: string[]
  createdAt: string
  updatedAt: string
}

export interface BackupTopic {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  notes: BackupNote[]
}

export interface BackupSubject {
  id: string
  title: string
  description: string | null
  createdAt: string
  updatedAt: string
  /** Every tag in the subject, including ones no note uses (they stay listed with a count of 0). */
  tags: string[]
  topics: BackupTopic[]
}

export interface BackupImage {
  id: string
  noteId: string
  mimeType: string
  width: number
  height: number
  /** The image bytes, base64. */
  data: string
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  profile: string
  subjects: BackupSubject[]
  images: BackupImage[]
}

const DAMAGED = 'This backup file is damaged or incomplete.'

function fail(detail: string): never {
  throw new Error(`${DAMAGED} (${detail})`)
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function str(obj: Record<string, unknown>, key: string, where: string): string {
  const v = obj[key]
  if (typeof v !== 'string') fail(`${where}: "${key}" is missing`)
  return v
}

function title(obj: Record<string, unknown>, where: string): string {
  const v = str(obj, 'title', where).trim()
  if (!v) fail(`${where}: title is empty`)
  return v
}

function optionalStr(obj: Record<string, unknown>, key: string): string | null {
  const v = obj[key]
  return typeof v === 'string' && v.trim() ? v : null
}

/** A valid ISO date, or now if the date is missing or unreadable. */
function date(obj: Record<string, unknown>, key: string): string {
  const v = obj[key]
  if (typeof v === 'string' && !Number.isNaN(Date.parse(v))) return v
  return new Date().toISOString()
}

function list(obj: Record<string, unknown>, key: string, where: string): unknown[] {
  const v = obj[key] ?? []
  if (!Array.isArray(v)) fail(`${where}: "${key}" is not a list`)
  return v
}

function tagList(obj: Record<string, unknown>, where: string): string[] {
  const names = new Set<string>()
  for (const raw of list(obj, 'tags', where)) {
    if (typeof raw !== 'string') fail(`${where}: a tag is not text`)
    const check = normalizeTag(raw)
    if (!check.ok) fail(`${where}: tag "${raw}": ${check.error}`)
    names.add(check.name)
  }
  return [...names]
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function id(obj: Record<string, unknown>, where: string): string {
  const v = str(obj, 'id', where)
  if (!UUID.test(v)) fail(`${where}: id is not valid`)
  return v.toLowerCase()
}

/** Reads and checks a backup file's text. Throws a readable error if it can't be used. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('This file is not a Norg backup.')
  }
  if (!isObject(raw) || raw.format !== BACKUP_FORMAT) throw new Error('This file is not a Norg backup.')
  if (typeof raw.version !== 'number') fail('no version')
  if (raw.version > BACKUP_VERSION) {
    throw new Error('This backup was made by a newer version of Norg. Please update the app, then try again.')
  }

  const subjects = list(raw, 'subjects', 'file').map((s, si): BackupSubject => {
    if (!isObject(s)) fail(`subject ${si + 1}`)
    const where = `subject “${String(s.title ?? si + 1)}”`
    return {
      id: id(s, where),
      title: title(s, where),
      description: optionalStr(s, 'description'),
      createdAt: date(s, 'createdAt'),
      updatedAt: date(s, 'updatedAt'),
      tags: tagList(s, where),
      topics: list(s, 'topics', where).map((t, ti): BackupTopic => {
        if (!isObject(t)) fail(`${where}, topic ${ti + 1}`)
        const tWhere = `topic “${String(t.title ?? ti + 1)}”`
        return {
          id: id(t, tWhere),
          title: title(t, tWhere),
          createdAt: date(t, 'createdAt'),
          updatedAt: date(t, 'updatedAt'),
          notes: list(t, 'notes', tWhere).map((n, ni): BackupNote => {
            if (!isObject(n)) fail(`${tWhere}, note ${ni + 1}`)
            const nWhere = `note “${String(n.title ?? ni + 1)}”`
            return {
              id: id(n, nWhere),
              title: title(n, nWhere),
              body: optionalStr(n, 'body'),
              tags: tagList(n, nWhere),
              createdAt: date(n, 'createdAt'),
              updatedAt: date(n, 'updatedAt'),
            }
          }),
        }
      }),
    }
  })

  const images = list(raw, 'images', 'file').map((img, i): BackupImage => {
    if (!isObject(img)) fail(`image ${i + 1}`)
    const where = `image ${i + 1}`
    const width = Number(img.width)
    const height = Number(img.height)
    return {
      id: id(img, where),
      noteId: str(img, 'noteId', where).toLowerCase(),
      mimeType: str(img, 'mimeType', where),
      width: Number.isFinite(width) ? width : 0,
      height: Number.isFinite(height) ? height : 0,
      data: str(img, 'data', where),
    }
  })

  return {
    format: BACKUP_FORMAT,
    version: raw.version,
    exportedAt: date(raw, 'exportedAt'),
    profile: typeof raw.profile === 'string' ? raw.profile : '',
    subjects,
    images,
  }
}

// --- base64 for image bytes ---

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function base64ToBlob(data: string, mimeType: string): Blob {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mimeType })
}
