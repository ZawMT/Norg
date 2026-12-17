/** Deleting subjects, topics and notes (design 02, section 10; design 03, "Soft delete"). */
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db'
import { images, notes, subjects, tags, topics, type Subject, type Topic, type User } from '../db/schema'
import { getImageBlob } from '../lib/imageStore'
import { imageTag, makeImage, makeNote, makeSubject, makeTopic, makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { countNoteContents, deleteNote, getNote, listNotesByTag, listNotesInTopic } from './notes'
import { countSubjectContents, deleteSubject, getSubject, listSubjects } from './subjects'
import { listTags } from './tags'
import { countTopicContents, deleteTopic, getTopic, listTopics } from './topics'

let db: Db
let user: User
let aws: Subject
let s3: Topic
let ec2: Topic
let imageId: string
let lifecycleId: string
let versioningId: string
let spotId: string

const batchOf = async (table: typeof notes | typeof topics | typeof subjects | typeof images, id: string) =>
  (await db.select({ batch: table.deleteBatchId, at: table.deletedAt }).from(table).where(eq(table.id, id)).get())!

beforeEach(async () => {
  ;({ db } = await createTestDb())
  user = await makeUser(db)
  aws = await makeSubject(db, user, 'AWS')
  s3 = await makeTopic(db, aws, 'S3')
  ec2 = await makeTopic(db, aws, 'EC2')
  imageId = await makeImage(db, aws)
  lifecycleId = (await makeNote(db, user, s3, { title: 'Lifecycle', body: `<p>a</p>${imageTag(imageId)}`, tags: ['cost'] })).id
  versioningId = (await makeNote(db, user, s3, { title: 'Versioning', tags: ['storage'] })).id
  spotId = (await makeNote(db, user, ec2, { title: 'Spot', tags: ['cost'] })).id
})

describe('counts shown in the confirmation', () => {
  it('counts what is under a subject, a topic and a note', async () => {
    expect(await countSubjectContents(db, aws.id)).toEqual({ topics: 2, notes: 3, images: 1 })
    expect(await countTopicContents(db, s3.id)).toEqual({ notes: 2, images: 1 })
    expect(await countNoteContents(db, lifecycleId)).toEqual({ images: 1 })
  })

  it('does not count items already deleted', async () => {
    await deleteNote(db, user.id, lifecycleId)
    expect(await countSubjectContents(db, aws.id)).toEqual({ topics: 2, notes: 2, images: 0 })
    expect(await countTopicContents(db, s3.id)).toEqual({ notes: 1, images: 0 })
  })
})

describe('deleting a note', () => {
  it('hides the note everywhere, together with its images', async () => {
    await deleteNote(db, user.id, lifecycleId)
    expect(await getNote(db, user.id, lifecycleId)).toBeUndefined()
    expect((await listNotesInTopic(db, s3.id)).map((n) => n.title)).toEqual(['Versioning'])
    expect((await listNotesByTag(db, aws.id, 'cost')).flatMap((g) => g.notes.map((n) => n.title))).toEqual(['Spot'])
    expect((await listTopics(db, aws.id)).find((t) => t.id === s3.id)?.noteCount).toBe(1)

    const note = await batchOf(notes, lifecycleId)
    const image = await batchOf(images, imageId)
    expect(note.batch).toBeTruthy()
    expect(image.batch).toBe(note.batch)
  })

  it('keeps the rows and image files, so the Bin can restore them', async () => {
    await deleteNote(db, user.id, lifecycleId)
    expect(await db.select().from(notes).where(eq(notes.id, lifecycleId)).get()).toBeDefined()
    expect(await getImageBlob(imageId)).toBeDefined()
  })

  it('does not change "last edited", so a delete never shows as an edit', async () => {
    const before = (await db.select().from(notes).where(eq(notes.id, lifecycleId)).get())!.updatedAt
    await deleteNote(db, user.id, lifecycleId)
    expect((await db.select().from(notes).where(eq(notes.id, lifecycleId)).get())!.updatedAt).toEqual(before)
  })
})

describe('deleting a topic', () => {
  it('deletes the topic and every note in it in one batch, leaving other topics alone', async () => {
    await deleteTopic(db, user.id, s3.id)
    expect(await getTopic(db, user.id, s3.id)).toBeUndefined()
    expect(await getNote(db, user.id, versioningId)).toBeUndefined()
    expect((await listTopics(db, aws.id)).map((t) => t.title)).toEqual(['EC2'])
    expect(await getNote(db, user.id, spotId)).toBeDefined()

    const topic = await batchOf(topics, s3.id)
    expect((await batchOf(notes, lifecycleId)).batch).toBe(topic.batch)
    expect((await batchOf(notes, versioningId)).batch).toBe(topic.batch)
    expect((await batchOf(images, imageId)).batch).toBe(topic.batch)
  })

  it('leaves a note deleted earlier in its own batch (restoring the topic must not bring it back)', async () => {
    await deleteNote(db, user.id, versioningId)
    const earlier = await batchOf(notes, versioningId)
    await deleteTopic(db, user.id, s3.id)
    expect(await batchOf(notes, versioningId)).toEqual(earlier)
    expect((await batchOf(notes, lifecycleId)).batch).not.toBe(earlier.batch)
  })

  it('keeps tags, now with lower counts', async () => {
    await deleteTopic(db, user.id, s3.id)
    expect((await listTags(db, aws.id)).map((t) => `${t.name}:${t.noteCount}`)).toEqual(['cost:1', 'storage:0'])
  })
})

describe('deleting a subject', () => {
  it('deletes the subject with all its topics, notes, tags and images in one batch', async () => {
    await deleteSubject(db, user.id, aws.id)
    expect(await getSubject(db, user.id, aws.id)).toBeUndefined()
    expect(await listSubjects(db, user.id)).toEqual([])

    const batch = (await batchOf(subjects, aws.id)).batch
    for (const t of [s3.id, ec2.id]) expect((await batchOf(topics, t)).batch).toBe(batch)
    for (const n of [lifecycleId, versioningId, spotId]) expect((await batchOf(notes, n)).batch).toBe(batch)
    expect((await batchOf(images, imageId)).batch).toBe(batch)
    const tagRows = await db.select().from(tags).where(eq(tags.subjectId, aws.id)).all()
    expect(tagRows.every((t) => t.deleteBatchId === batch)).toBe(true)
  })

  it('leaves other subjects alone', async () => {
    const azure = await makeSubject(db, user, 'Azure')
    await makeNote(db, user, await makeTopic(db, azure, 'Blob'), { title: 'Tiers', tags: ['cost'] })
    await deleteSubject(db, user.id, aws.id)
    expect((await listSubjects(db, user.id)).map((s) => s.title)).toEqual(['Azure'])
    expect((await listTags(db, azure.id)).map((t) => t.name)).toEqual(['cost'])
  })

  it('keeps earlier deletes in their own batches', async () => {
    await deleteNote(db, user.id, spotId)
    await deleteTopic(db, user.id, s3.id)
    const note = await batchOf(notes, spotId)
    const topic = await batchOf(topics, s3.id)
    await deleteSubject(db, user.id, aws.id)
    expect(await batchOf(notes, spotId)).toEqual(note)
    expect(await batchOf(topics, s3.id)).toEqual(topic)
    expect((await batchOf(topics, ec2.id)).batch).toBe((await batchOf(subjects, aws.id)).batch)
  })
})

describe('ownership', () => {
  it('refuses to delete another profile’s subject, topic or note', async () => {
    const other = await makeUser(db, 'other@example.com')
    await expect(deleteSubject(db, other.id, aws.id)).rejects.toThrow('isn’t yours')
    await expect(deleteTopic(db, other.id, s3.id)).rejects.toThrow('isn’t yours')
    await expect(deleteNote(db, other.id, lifecycleId)).rejects.toThrow('isn’t yours')
    expect(await countSubjectContents(db, aws.id)).toEqual({ topics: 2, notes: 3, images: 1 })
  })
})
