/** Back up and restore (design 02, section 11), end to end on a real SQLite database. */
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db'
import { images, notes, subjects, tags, topics, type Subject, type Topic, type User } from '../db/schema'
import { getNote, listNotesInTopic, updateNote } from '../data/notes'
import { listSubjects } from '../data/subjects'
import { listTags } from '../data/tags'
import { listTopics } from '../data/topics'
import { getImageBlob } from '../lib/imageStore'
import { imageTag, makeImage, makeNote, makeSubject, makeTopic, makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { backupFileName, buildBackup } from './export'
import { parseBackup, type BackupFile } from './format'
import { applyImport, planImport, type Decision } from './import'

let db: Db
let user: User
let aws: Subject
let s3: Topic
let ec2: Topic
let imageId: string
let lifecycleId: string
let versioningId: string

/** A backup as it would be saved and read back from the file. */
async function backUp(of: User = user): Promise<BackupFile> {
  return parseBackup(JSON.stringify(await buildBackup(db, of)))
}

async function restore(into: User, backup: BackupFile, decision: Decision = 'skip') {
  const plan = await planImport(db, into.id, backup)
  const result = await applyImport(db, into.id, plan, () => decision)
  return { plan, result }
}

async function body(noteId: string) {
  return (await getNote(db, user.id, noteId))!.note.body
}

beforeEach(async () => {
  ;({ db } = await createTestDb())
  user = await makeUser(db, 'zaw@example.com')
  aws = await makeSubject(db, user, 'AWS')
  s3 = await makeTopic(db, aws, 'S3')
  ec2 = await makeTopic(db, aws, 'EC2')
  imageId = await makeImage(db, aws)
  lifecycleId = (await makeNote(db, user, s3, { title: 'Lifecycle', body: `<p>Move to IA</p>${imageTag(imageId)}`, tags: ['cost', 'storage'] })).id
  versioningId = (await makeNote(db, user, s3, { title: 'Versioning', body: '<p>keep versions</p>' })).id
  await makeNote(db, user, ec2, { title: 'Spot', body: '<p>cheap</p>', tags: ['cost'] })
  await db.insert(tags).values({ id: crypto.randomUUID(), subjectId: aws.id, name: 'unused', createdAt: new Date() })
})

describe('back up', () => {
  it('includes subjects, topics, notes, tags (also unused ones) and images', async () => {
    const backup = await backUp()
    expect(backup.subjects).toHaveLength(1)
    expect(backup.subjects[0].tags).toEqual(['cost', 'storage', 'unused'])
    expect(backup.subjects[0].topics.map((t) => `${t.title}:${t.notes.length}`)).toEqual(['EC2:1', 'S3:2'])
    expect(backup.images.map((i) => i.id)).toEqual([imageId])
  })

  it('leaves out deleted items and other profiles', async () => {
    await db.update(notes).set({ deletedAt: new Date() }).where(eq(notes.id, versioningId))
    await db.update(topics).set({ deletedAt: new Date() }).where(eq(topics.id, ec2.id))
    const other = await makeUser(db, 'other@example.com')
    await makeSubject(db, other, 'Not mine')

    const backup = await backUp()
    expect(backup.subjects.map((s) => s.title)).toEqual(['AWS'])
    expect(backup.subjects[0].topics.map((t) => t.notes.map((n) => n.title))).toEqual([['Lifecycle']])
  })

  it('names the file after the profile and the date', () => {
    expect(backupFileName(user, new Date(2026, 11, 10))).toBe('norg-backup-zaw-2026-12-10.json')
  })
})

describe('restore into the same profile', () => {
  it('changes nothing when nothing changed', async () => {
    const { plan, result } = await restore(user, await backUp())
    expect(plan.conflicts).toEqual([])
    expect(plan.counts).toEqual({ newSubjects: 0, newTopics: 0, newNotes: 0, sameNotes: 3 })
    expect(result.notesUnchanged).toBe(3)
  })

  it('brings back notes that are no longer here', async () => {
    const backup = await backUp()
    await db.update(notes).set({ deletedAt: new Date() }).where(eq(notes.id, versioningId))
    const { result } = await restore(user, backup)
    expect(result.notesAdded).toBe(1)
    expect((await listNotesInTopic(db, s3.id)).map((n) => n.title).sort()).toEqual(['Lifecycle', 'Versioning'])
  })

  it('overwrite: the backup version replaces a changed note, tags included', async () => {
    const backup = await backUp()
    const note = (await getNote(db, user.id, versioningId))!.note
    await updateNote(db, note, aws.id, { title: 'Versioning', body: '<p>changed here</p>', tags: ['x'] })

    const { plan, result } = await restore(user, backup, 'overwrite')
    expect(plan.conflicts.map((c) => [c.local.body, c.incoming.body])).toEqual([['<p>changed here</p>', '<p>keep versions</p>']])
    expect(result.notesOverwritten).toBe(1)
    const after = (await getNote(db, user.id, versioningId))!.note
    expect([after.body, after.tags]).toEqual(['<p>keep versions</p>', []])
  })

  it('skip: a changed note keeps the version on this device', async () => {
    const backup = await backUp()
    const note = (await getNote(db, user.id, versioningId))!.note
    await updateNote(db, note, aws.id, { title: 'Versioning', body: '<p>mine</p>', tags: [] })

    const { result } = await restore(user, backup, 'skip')
    expect(result.notesSkipped).toBe(1)
    expect(await body(versioningId)).toBe('<p>mine</p>')
  })

  it('one by one: each conflict gets its own decision', async () => {
    const backup = await backUp()
    for (const id of [lifecycleId, versioningId]) {
      const note = (await getNote(db, user.id, id))!.note
      await updateNote(db, note, aws.id, { title: note.title, body: '<p>edited</p>', tags: note.tags })
    }
    const plan = await planImport(db, user.id, backup)
    const decisions = new Map(plan.conflicts.map((c) => [c.key, c.local.title === 'Lifecycle' ? 'overwrite' : 'skip'] as const))
    const result = await applyImport(db, user.id, plan, (c) => decisions.get(c.key)!)

    expect([result.notesOverwritten, result.notesSkipped]).toEqual([1, 1])
    expect(await body(lifecycleId)).toContain('Move to IA')
    expect(await body(versioningId)).toBe('<p>edited</p>')
  })

  it('overwriting brings back an image that was removed, with its file', async () => {
    const backup = await backUp()
    const note = (await getNote(db, user.id, lifecycleId))!.note
    await updateNote(db, note, aws.id, { title: 'Lifecycle', body: '<p>no image</p>', tags: note.tags })
    expect(await getImageBlob(imageId)).toBeUndefined()

    await restore(user, backup, 'overwrite')
    expect(await body(lifecycleId)).toContain(imageId)
    expect(await getImageBlob(imageId)).toBeDefined()
    const row = await db.select().from(images).where(eq(images.id, imageId)).get()
    expect(row?.noteId).toBe(lifecycleId)
  })

  it('never deletes anything that is only on this device', async () => {
    const backup = await backUp()
    await makeNote(db, user, s3, { title: 'Written after the backup' })
    await restore(user, backup, 'overwrite')
    expect((await listNotesInTopic(db, s3.id)).map((n) => n.title)).toContain('Written after the backup')
  })
})

describe('restore into another profile or device', () => {
  it('adds everything with new ids when the ids are already taken on this device', async () => {
    const backup = await backUp()
    const other = await makeUser(db, 'other@example.com')
    const { result } = await restore(other, backup)
    expect([result.subjectsAdded, result.topicsAdded, result.notesAdded]).toEqual([1, 2, 3])

    const [copy] = await listSubjects(db, other.id)
    expect(copy.id).not.toBe(aws.id)
    expect(copy.ownerId).toBe(other.id)
    expect(copy.visibility).toBe('private')
    expect((await listTopics(db, copy.id)).map((t) => `${t.title}:${t.noteCount}`)).toEqual(['EC2:1', 'S3:2'])
    expect((await listTags(db, copy.id)).map((t) => `${t.name}:${t.noteCount}`)).toEqual(['cost:2', 'storage:1', 'unused:0'])
    expect(await listSubjects(db, user.id)).toHaveLength(1) // the original is untouched
  })

  it('gives a copied image a new id, updates the note body, and stores the file', async () => {
    const other = await makeUser(db, 'other@example.com')
    await restore(other, await backUp())
    const [copy] = await listSubjects(db, other.id)
    const s3Copy = (await listTopics(db, copy.id)).find((t) => t.title === 'S3')!
    const lifecycle = (await listNotesInTopic(db, s3Copy.id)).find((n) => n.title === 'Lifecycle')!
    const newImageId = lifecycle.body!.match(/data-image-id="([^"]+)"/)![1]

    expect(newImageId).not.toBe(imageId)
    expect(await getImageBlob(newImageId)).toBeDefined()
    const row = await db.select().from(images).where(eq(images.id, newImageId)).get()
    expect([row?.noteId, row?.subjectId]).toEqual([lifecycle.id, copy.id])
  })

  it('keeps the ids from the backup on a fresh device', async () => {
    const backup = await backUp()
    ;({ db } = await createTestDb())
    const fresh = await makeUser(db, 'zaw@example.com')
    await restore(fresh, backup)
    const [copy] = await listSubjects(db, fresh.id)
    expect(copy.id).toBe(aws.id)
    expect((await getNote(db, fresh.id, lifecycleId))?.note.body).toContain(imageId)
  })

  it('matches subjects, topics and notes by title when the ids differ', async () => {
    const other = await makeUser(db, 'other@example.com')
    const mine = await makeSubject(db, other, 'aws') // different case on purpose
    const mineS3 = await makeTopic(db, mine, 's3')
    await makeNote(db, other, mineS3, { title: 'Versioning', body: '<p>keep versions</p>' })
    await makeNote(db, other, mineS3, { title: 'lifecycle', body: '<p>my own words</p>' })

    const { plan } = await restore(other, await backUp())
    expect(plan.counts).toEqual({ newSubjects: 0, newTopics: 1, newNotes: 1, sameNotes: 1 })
    expect(plan.conflicts.map((c) => c.local.title)).toEqual(['lifecycle'])
    expect(await listSubjects(db, other.id)).toHaveLength(1)
    expect((await listTopics(db, mine.id)).map((t) => t.title)).toEqual(['EC2', 's3'])
  })
})

describe('restore safety', () => {
  it('changes nothing if the restore fails part way', async () => {
    const backup = await backUp()
    const other = await makeUser(db, 'other@example.com')
    const plan = await planImport(db, other.id, backup)
    // Make the very first insert fail: something takes the id the new subject will get.
    await db.insert(subjects).values({ id: plan.subjects[0].id, ownerId: user.id, title: 'In the way' })
    const before = await db.select().from(notes).all()

    await expect(applyImport(db, other.id, plan, () => 'skip')).rejects.toThrow()
    expect(await db.select().from(notes).all()).toEqual(before)
    expect(await listSubjects(db, other.id)).toEqual([])
  })
})
