import { describe, expect, it } from 'vitest'
import { createTestDb } from '../test/testDb'
import { runDataMigrations } from './dataMigrations'
import { runMigrations } from './migrate'

describe('migrations', () => {
  it('builds the full schema on an empty database', async () => {
    const { raw } = await createTestDb()
    const tables = raw.exec("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")[0].values.flat()
    expect(tables).toEqual(expect.arrayContaining(['users', 'subjects', 'topics', 'notes', 'tags', 'note_tags', 'images', '__migrations']))
  })

  it('records every migration once, so reopening applies nothing again', async () => {
    const { raw, conn } = await createTestDb()
    const applied = () => raw.exec('SELECT tag FROM __migrations ORDER BY tag')[0].values.flat()
    const first = applied()
    expect(first).toContain('0000_init')
    expect(first).toContain('data_0001_markdown_to_html')

    await runMigrations(conn)
    await runDataMigrations(conn)
    expect(applied()).toEqual(first)
  })
})
