/**
 * Presets: ready-made subjects a user can add, from the JSON files in app/presets/.
 * See notes/design/02_app_design.md, "Presets".
 *
 * - A preset file is a backup file (made with Back up), so adding one is a normal restore:
 *   new items are added, matching ones merged, and differing notes are the user's choice.
 * - The files are loaded only when the presets list opens, so more presets don't slow app start.
 * - The "profile" field (whose backup it was) is cleared: it is never shown for presets.
 */
import { BACKUP_FORMAT, BACKUP_VERSION, parseBackup, type BackupFile } from '../backup/format'

export interface Preset {
  /** The file name without ".json", for example "japanese". */
  id: string
  /** The subject titles, for example "Japanese". */
  title: string
  description: string | null
  counts: { subjects: number; topics: number; notes: number }
  backup: BackupFile
}

const files = import.meta.glob<string>('../../presets/*.json', { query: '?raw', import: 'default' })

/** Reads one preset file's text. Throws a readable error if it isn't a usable backup. */
export function presetFromText(path: string, text: string): Preset {
  const backup = { ...parseBackup(text), profile: '' }
  if (backup.subjects.length === 0) throw new Error('it has no subjects')
  return {
    id: /([^/]+)\.json$/.exec(path)?.[1] ?? path,
    title: backup.subjects.map((s) => s.title).join(', '),
    description: backup.subjects.map((s) => s.description).filter(Boolean).join(' · ') || null,
    counts: {
      subjects: backup.subjects.length,
      topics: backup.subjects.reduce((n, s) => n + s.topics.length, 0),
      notes: backup.subjects.reduce((n, s) => n + s.topics.reduce((m, t) => m + t.notes.length, 0), 0),
    },
    backup,
  }
}

/** Every usable preset, sorted by title. A broken file is left out (with a console warning), not fatal. */
export async function loadPresets(sources: Record<string, () => Promise<string>> = files): Promise<Preset[]> {
  const presets: Preset[] = []
  for (const [path, read] of Object.entries(sources)) {
    try {
      presets.push(presetFromText(path, await read()))
    } catch (err) {
      console.warn(`Preset ${path} left out: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  return presets.sort((a, b) => a.title.localeCompare(b.title))
}

/** Several presets as one backup, so they are added together in one step. */
export function mergeBackups(backups: BackupFile[]): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    profile: '',
    subjects: backups.flatMap((b) => b.subjects),
    images: backups.flatMap((b) => b.images),
  }
}
