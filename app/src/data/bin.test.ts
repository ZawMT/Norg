/** The Bin: listing, restoring and deleting permanently (design 02, section 10). */
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db'
import { images, notes, noteTags, subjects, tags, topics, type Subject, type Topic, type User } from '../db/schema'
import { getImageBlob } from '../lib/imageStore'
import { imageTag, makeImage, makeNote, makeSubject, makeTopic, makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { listBin, purgeNote, purgeSubject, purgeTopic, restoreNote, restoreStamp, restoreSubject, restoreTopic } from './bin'
import { createNote, deleteNote, getNote, listNotesByTag } from './notes'
import { createSubject, deleteSubject, getSubject } from './subjects'
import { createTopic, deleteTopic, getTopic } from './topics'

let db: Db
let user: User
let aws: Subject
let s3: Topic
let ec2: Topic
let imageId: string
let lifecycleId: string
let versioningId: string
let spotId: string

const when = new Date(2026, 11, 17, 14, 5, 9)

beforeEach(async () => {
  ;({ db } = await createTestDb())
  user = await makeUser(db)
  aws = await makeSubject(db, user, 'AWS')
  s3 = await makeTopic(db, aws, 'S3')
  ec2 = await makeTopic(db, aws, 'EC2')
  imageId = await makeImage(db, aws)
  lifecycleId = (await makeNote(db, user, s3, { title: 'Lifecycle', body: `<p>a</p>${imageTag(imageId)}`, tags: ['cost'] })).id
  versioningId = (await makeNote(db, user, s3, { title: 'Versioning' })).id
  spotId = (await makeNote(db, user, ec2, { title: 'Spot', tags: ['cost'] })).id
})

describe('listing the Bin', () => {
  it('is empty when nothing is deleted', async () => {
    expect(await listBin(db, user.id)).toEqual({ subjects: [], topics: [], notes: [] })
  })

  it('lists only the deleted item, not what went with it', async () => {
    await deleteTopic(db, user.id, s3.id)
    const bin = await listBin(db, user.id)
    expect(bin.topics.map((t) => [t.title, t.subjectTitle, t.noteCount, t.subjectDeleted])).toEqual([['S3', 'AWS', 2, false]])
    expect(bin.notes).toEqual([])
  })

  it('lists a subject once, with what went with it, and keeps earlier deletes separate', async () => {
    await deleteNote(db, user.id, spotId)
    await deleteTopic(db, user.id, s3.id)
    await deleteSubject(db, user.id, aws.id)
    const bin = await listBin(db, user.id)
    expect(bin.subjects.map((s) => [s.title, s.topicCount, s.noteCount])).toEqual([['AWS', 1, 0]])
    expect(bin.topics.map((t) => [t.title, t.subjectDeleted])).toEqual([['S3', true]])
    expect(bin.notes.map((n) => [n.title, n.topicTitle, n.parentDeleted])).toEqual([['Spot', 'EC2', true]])
  })

  it('shows only the profile’s own items', async () => {
    await deleteSubject(db, user.id, aws.id)
    const other = await makeUser(db, 'other@example.com')
    expect(await listBin(db, other.id)).toEqual({ subjects: [], topics: [], notes: [] })
  })
})

describe('restoring', () => {
  it('brings back a note with its images and tags', async () => {
    await deleteNote(db, user.id, lifecycleId)
    expect(await restoreNote(db, user.id, lifecycleId, when)).toBe('Lifecycle')
    expect((await getNote(db, user.id, lifecycleId))?.note.tags).toEqual(['cost'])
    expect((await db.select().from(images).where(eq(images.id, imageId)).get())?.deletedAt).toBeNull()
    expect((await listNotesByTag(db, aws.id, 'cost')).flatMap((g) => g.notes.map((n) => n.title))).toEqual(['Spot', 'Lifecycle'])
    expect((await listBin(db, user.id)).notes).toEqual([])
  })

  it('brings back a topic with its notes, but not a note deleted before it', async () => {
    await deleteNote(db, user.id, versioningId)
    await deleteTopic(db, user.id, s3.id)
    await restoreTopic(db, user.id, s3.id, when)
    expect(await getTopic(db, user.id, s3.id)).toBeDefined()
    expect(await getNote(db, user.id, lifecycleId)).toBeDefined()
    expect(await getNote(db, user.id, versioningId)).toBeUndefined()
    expect((await listBin(db, user.id)).notes.map((n) => [n.title, n.parentDeleted])).toEqual([['Versioning', false]])
  })

  it('brings back a subject with its topics, notes and tags', async () => {
    await deleteSubject(db, user.id, aws.id)
    await restoreSubject(db, user.id, aws.id, when)
    expect(await getSubject(db, user.id, aws.id)).toBeDefined()
    expect(await getNote(db, user.id, spotId)).toBeDefined()
    expect((await listNotesByTag(db, aws.id, 'cost')).length).toBe(2)
  })

  it('refuses a topic or note whose parent is still deleted', async () => {
    await deleteNote(db, user.id, spotId)
    await deleteTopic(db, user.id, s3.id)
    await deleteSubject(db, user.id, aws.id)
    await expect(restoreTopic(db, user.id, s3.id)).rejects.toThrow('Restore the subject first')
    await expect(restoreNote(db, user.id, spotId)).rejects.toThrow('Restore the subject first')
    await restoreSubject(db, user.id, aws.id)
    await restoreNote(db, user.id, spotId)
    expect(await getNote(db, user.id, spotId)).toBeDefined()
  })

  it('refuses a note whose topic is deleted', async () => {
    await deleteNote(db, user.id, versioningId)
    await deleteTopic(db, user.id, s3.id)
    await expect(restoreNote(db, user.id, versioningId)).rejects.toThrow('Restore the topic first')
  })

  it('adds "Restored <time stamp>" to a title that is now taken', async () => {
    expect(restoreStamp(when)).toBe('20261217140509')

    await deleteNote(db, user.id, versioningId)
    await createNote(db, s3, { title: 'versioning', body: '', tags: [] })
    expect(await restoreNote(db, user.id, versioningId, when)).toBe('Versioning Restored 20261217140509')
    expect((await getNote(db, user.id, versioningId))?.note.title).toBe('Versioning Restored 20261217140509')

    await deleteTopic(db, user.id, ec2.id)
    await createTopic(db, aws.id, 'EC2')
    expect(await restoreTopic(db, user.id, ec2.id, when)).toBe('EC2 Restored 20261217140509')

    await deleteSubject(db, user.id, aws.id)
    await createSubject(db, user.id, { title: 'AWS' })
    expect(await restoreSubject(db, user.id, aws.id, when)).toBe('AWS Restored 20261217140509')
  })

  it('refuses items that are not deleted or not the user’s', async () => {
    await expect(restoreNote(db, user.id, spotId)).rejects.toThrow('isn’t in your Bin')
    await deleteNote(db, user.id, spotId)
    const other = await makeUser(db, 'other@example.com')
    await expect(restoreNote(db, other.id, spotId)).rejects.toThrow('isn’t in your Bin')
    await expect(purgeNote(db, other.id, spotId)).rejects.toThrow('isn’t in your Bin')
  })
})

describe('deleting permanently', () => {
  it('removes a note with its images, tag links and image files', async () => {
    await deleteNote(db, user.id, lifecycleId)
    await purgeNote(db, user.id, lifecycleId)
    expect(await db.select().from(notes).where(eq(notes.id, lifecycleId)).get()).toBeUndefined()
    expect(await db.select().from(images).where(eq(images.id, imageId)).get()).toBeUndefined()
    expect(await db.select().from(noteTags).where(eq(noteTags.noteId, lifecycleId)).all()).toEqual([])
    expect(await getImageBlob(imageId)).toBeUndefined()
    expect(await listBin(db, user.id)).toEqual({ subjects: [], topics: [], notes: [] })
  })

  it('removes a topic with all its notes, including one in the Bin on its own', async () => {
    await deleteNote(db, user.id, versioningId)
    await deleteTopic(db, user.id, s3.id)
    await purgeTopic(db, user.id, s3.id)
    expect(await db.select().from(topics).where(eq(topics.id, s3.id)).get()).toBeUndefined()
    expect(await db.select().from(notes).where(eq(notes.topicId, s3.id)).all()).toEqual([])
    expect(await listBin(db, user.id)).toEqual({ subjects: [], topics: [], notes: [] })
    expect(await getNote(db, user.id, spotId)).toBeDefined()
  })

  it('removes a subject with everything in it, and nothing else', async () => {
    const azure = await makeSubject(db, user, 'Azure')
    await makeNote(db, user, await makeTopic(db, azure, 'Blob'), { title: 'Tiers', tags: ['cost'] })
    await deleteNote(db, user.id, spotId)
    await deleteSubject(db, user.id, aws.id)
    await purgeSubject(db, user.id, aws.id)
    expect(await db.select().from(subjects).where(eq(subjects.id, aws.id)).get()).toBeUndefined()
    expect(await db.select().from(topics).where(eq(topics.subjectId, aws.id)).all()).toEqual([])
    expect(await db.select().from(tags).where(eq(tags.subjectId, aws.id)).all()).toEqual([])
    expect(await db.select().from(images).where(eq(images.subjectId, aws.id)).all()).toEqual([])
    expect(await db.select().from(notes).where(eq(notes.id, spotId)).get()).toBeUndefined()
    expect(await listBin(db, user.id)).toEqual({ subjects: [], topics: [], notes: [] })
    expect((await listNotesByTag(db, azure.id, 'cost')).length).toBe(1)
  })

  it('refuses a live item', async () => {
    await expect(purgeSubject(db, user.id, aws.id)).rejects.toThrow('isn’t in your Bin')
    await expect(purgeTopic(db, user.id, s3.id)).rejects.toThrow('isn’t in your Bin')
  })
})
