import { beforeEach, describe, expect, it } from 'vitest'
import { applyImport, planImport } from '../backup/import'
import { getNote, updateNote } from '../data/notes'
import { listSubjects } from '../data/subjects'
import type { Db } from '../db'
import type { User } from '../db/schema'
import { makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { loadPresets, mergeBackups, presetFromText, type Preset } from './presets'

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const presetText = (title: string, n: number) =>
  JSON.stringify({
    format: 'norg-backup',
    version: 1,
    exportedAt: '2026-12-10T00:00:00.000Z',
    profile: 'someone',
    subjects: [{ id: ID(n), title, description: `Learn ${title}`, tags: [], topics: [{ id: ID(n + 1), title: 'Basics', notes: [{ id: ID(n + 2), title: 'First', body: '<p>hello</p>', tags: [] }] }] }],
    images: [],
  })

describe('the app’s own preset files', () => {
  it('all load as usable presets, with no profile name shown', async () => {
    const presets = await loadPresets()
    expect(presets.length).toBeGreaterThan(0)
    for (const p of presets) {
      expect(p.counts.subjects).toBeGreaterThan(0)
      expect(p.title).not.toBe('')
      expect(p.backup.profile).toBe('')
    }
  })
})

describe('loading presets', () => {
  it('describes a preset by its file name, subjects and counts', () => {
    const p = presetFromText('../../presets/spanish.json', presetText('Spanish', 10))
    expect([p.id, p.title, p.description]).toEqual(['spanish', 'Spanish', 'Learn Spanish'])
    expect(p.counts).toEqual({ subjects: 1, topics: 1, notes: 1 })
  })

  it('leaves out broken files instead of failing, and sorts by title', async () => {
    const presets = await loadPresets({
      'b.json': async () => presetText('Spanish', 10),
      'broken.json': async () => 'not json',
      'empty.json': async () => JSON.stringify({ format: 'norg-backup', version: 1, subjects: [], images: [] }),
      'a.json': async () => presetText('Azure', 20),
    })
    expect(presets.map((p) => p.title)).toEqual(['Azure', 'Spanish'])
  })
})

describe('adding presets', () => {
  let db: Db
  let user: User
  let presets: Preset[]

  beforeEach(async () => {
    ;({ db } = await createTestDb())
    user = await makeUser(db)
    presets = await loadPresets({ 'a.json': async () => presetText('Azure', 20), 'b.json': async () => presetText('Spanish', 10) })
  })

  const add = async (chosen: Preset[], decision: 'overwrite' | 'skip' = 'skip') => {
    const plan = await planImport(db, user.id, mergeBackups(chosen.map((p) => p.backup)))
    return { plan, result: await applyImport(db, user.id, plan, () => decision) }
  }

  it('adds several chosen presets in one step', async () => {
    const { result } = await add(presets)
    expect([result.subjectsAdded, result.notesAdded]).toEqual([2, 2])
    expect((await listSubjects(db, user.id)).map((s) => s.title).sort()).toEqual(['Azure', 'Spanish'])
  })

  it('adding a preset again changes nothing; a changed note is the user’s choice', async () => {
    await add([presets[1]])
    expect((await add([presets[1]])).plan.counts.sameNotes).toBe(1)

    const note = (await getNote(db, user.id, ID(12)))!.note
    const subjectId = (await listSubjects(db, user.id))[0].id
    await updateNote(db, note, subjectId, { title: 'First', body: '<p>my notes</p>', tags: [] })
    const { plan, result } = await add([presets[1]], 'skip')
    expect(plan.conflicts).toHaveLength(1)
    expect(result.notesSkipped).toBe(1)
    expect((await getNote(db, user.id, ID(12)))!.note.body).toBe('<p>my notes</p>')
  })
})
