/**
 * App versions and their notes, from the Markdown files in app/versions/.
 *
 * - One file per version, named v<major>.<minor>.<patch>.md, for example v0.0.2.md.
 * - The highest version number is the current version. Numbers are compared part by part
 *   as numbers, so 10.0.0 is newer than 9.0.0, and 0.0.10 newer than 0.0.9.
 * - The files are bundled into the app at build time, so they work offline too.
 * See notes/tech/08_versions.md.
 */
import { marked } from 'marked'

export interface AppVersion {
  /** For example "0.0.2". */
  version: string
  parts: [number, number, number]
  /** The file's Markdown. */
  markdown: string
}

const FILE_NAME = /(?:^|\/)v(\d+)\.(\d+)\.(\d+)\.md$/

/** The version a file name stands for, or null if the name doesn't follow the pattern. */
export function versionFromFileName(path: string): [number, number, number] | null {
  const m = FILE_NAME.exec(path)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/** Negative if a is older than b, positive if newer, 0 if the same. */
export function compareVersions(a: [number, number, number], b: [number, number, number]): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

/** Versions from a map of file path → Markdown, newest first. Files with other names are ignored. */
export function parseVersions(files: Record<string, string>): AppVersion[] {
  const versions: AppVersion[] = []
  for (const [path, markdown] of Object.entries(files)) {
    const parts = versionFromFileName(path)
    if (!parts) {
      console.warn(`Ignored ${path}: version files must be named like v1.2.3.md`)
      continue
    }
    versions.push({ version: parts.join('.'), parts, markdown })
  }
  return versions.sort((a, b) => compareVersions(b.parts, a.parts))
}

/** The version notes as HTML. The files are part of the app's own source, so they are trusted. */
export function versionHtml(v: AppVersion): string {
  return marked.parse(v.markdown, { async: false, gfm: true })
}

const files = import.meta.glob<string>('../../versions/*.md', { query: '?raw', import: 'default', eager: true })

/** Every version, newest first. */
export const APP_VERSIONS: AppVersion[] = parseVersions(files)

/** The current (highest) version, or undefined if app/versions/ has no files. */
export const CURRENT_VERSION: AppVersion | undefined = APP_VERSIONS[0]
