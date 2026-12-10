import { describe, expect, it } from 'vitest'
import { base64ToBlob, blobToBase64, BACKUP_FORMAT, BACKUP_VERSION, parseBackup } from './format'

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

function backupText(subjects: unknown[], extra: Record<string, unknown> = {}) {
  return JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: '2026-12-10T10:00:00.000Z', profile: 'zaw', subjects, images: [], ...extra })
}

const subject = (fields: Record<string, unknown> = {}) => ({
  id: ID(1),
  title: 'AWS',
  tags: [],
  topics: [{ id: ID(2), title: 'S3', notes: [{ id: ID(3), title: 'Lifecycle', body: '<p>x</p>', tags: ['Cost'] }] }],
  ...fields,
})

describe('parseBackup', () => {
  it('reads a valid file and normalises tags', () => {
    const backup = parseBackup(backupText([subject({ tags: ['Cost', 'cost', 'Unused'] })]))
    expect(backup.subjects[0].tags).toEqual(['cost', 'unused'])
    expect(backup.subjects[0].topics[0].notes[0].tags).toEqual(['cost'])
  })

  it('fills in missing dates instead of failing', () => {
    const backup = parseBackup(backupText([subject()]))
    expect(Number.isNaN(Date.parse(backup.subjects[0].createdAt))).toBe(false)
  })

  it('refuses files that are not Norg backups', () => {
    expect(() => parseBackup('not json')).toThrow('not a Norg backup')
    expect(() => parseBackup('{"format":"something-else"}')).toThrow('not a Norg backup')
  })

  it('refuses a backup from a newer version of the app', () => {
    expect(() => parseBackup(backupText([], { version: BACKUP_VERSION + 1 }))).toThrow('newer version')
  })

  it('refuses damaged content, saying where', () => {
    expect(() => parseBackup(backupText([subject({ id: 'bad' })]))).toThrow('id is not valid')
    expect(() => parseBackup(backupText([subject({ title: '  ' })]))).toThrow('title is empty')
    expect(() => parseBackup(backupText([subject({ tags: ['no spaces'] })]))).toThrow('tag "no spaces"')
    expect(() => parseBackup(backupText([subject({ topics: 'x' })]))).toThrow('not a list')
  })
})

describe('base64 image data', () => {
  it('round-trips bytes and type exactly', async () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 256)
    const data = await blobToBase64(new Blob([bytes], { type: 'image/png' }))
    const back = base64ToBlob(data, 'image/png')
    expect(back.type).toBe('image/png')
    expect(new Uint8Array(await back.arrayBuffer())).toEqual(bytes)
  })
})
