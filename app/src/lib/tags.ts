/**
 * Tag rules (notes/design/02_app_design.md, section 2):
 * letters, digits and "." only; no leading/trailing dot; no ".."; at most 30 characters;
 * case-insensitive (stored lowercase). "general" is a reserved filter meaning "no tags".
 * Tags are displayed with a "#", so a leading "#" typed by the user is accepted and dropped.
 */
export const TAG_MAX_LENGTH = 30
export const GENERAL_FILTER = 'general'

export type TagCheck = { ok: true; name: string } | { ok: false; error: string }

export function normalizeTag(input: string): TagCheck {
  const name = input.trim().replace(/^#+/, '').toLowerCase()

  if (name === '') return { ok: false, error: 'Tag is empty.' }
  if (name.length > TAG_MAX_LENGTH) return { ok: false, error: `Tag is longer than ${TAG_MAX_LENGTH} characters.` }
  if (!/^[a-z0-9.]+$/.test(name)) return { ok: false, error: 'Use letters, digits and "." only.' }
  if (name.startsWith('.') || name.endsWith('.')) return { ok: false, error: 'Tag can’t start or end with ".".' }
  if (name.includes('..')) return { ok: false, error: 'Tag can’t contain "..".' }
  if (name === GENERAL_FILTER) return { ok: false, error: '"general" is reserved for untagged notes.' }

  return { ok: true, name }
}
