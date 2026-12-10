import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db'
import { images, notes, type Subject, type Topic, type User } from '../db/schema'
import { getImageBlob } from '../lib/imageStore'
import { GENERAL_FILTER } from '../lib/tags'
import { imageTag, makeImage, makeNote, makeSubject, makeTopic, makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { createNote, getNote, listNotesByTag, listNotesInTopic, updateNote } from './notes'
import { getSubject, listSubjects } from './subjects'
import { countUntaggedNotes, listTags } from './tags'
import { getTopic, listTopics } from './topics'
import { signInWithEmail } from './users'

let db: Db
let user: User
let subject: Subject
let topic: Topic

beforeEach(async () => {
  ;({ db } = await createTestDb())
  user = await makeUser(db)
  subject = await makeSubject(db, user)
  topic = await makeTopic(db, subject)
})

describe('users (local sign-in)', () => {
  it('creates a user for a new email, and signs in the same user again, ignoring case', async () => {
    const first = await signInWithEmail(db, 'New@Example.com')
    const again = await signInWithEmail(db, '  new@example.com ')
    expect(first.created).toBe(true)
    expect(again.created).toBe(false)
    expect(again.user.id).toBe(first.user.id)
  })
})

describe('notes', () => {
  it('needs a title; the body is optional', async () => {
    await expect(createNote(db, topic, { title: '  ', body: 'x', tags: [] })).rejects.toThrow('title is required')
    const note = await makeNote(db, user, topic, { title: 'Only a title' })
    expect(note.body).toBeNull()
  })

  it('saves tags normalised, and replaces them on edit', async () => {
    const note = await makeNote(db, user, topic, { title: 'Lifecycle', tags: ['Cost', '#storage', 'cost'] })
    expect(note.tags).toEqual(['cost', 'storage'])

    await updateNote(db, note, subject.id, { title: 'Lifecycle', body: '', tags: ['archive'] })
    expect((await getNote(db, user.id, note.id))!.note.tags).toEqual(['archive'])
  })

  it('refuses invalid tags and saves nothing', async () => {
    await expect(createNote(db, topic, { title: 'Bad', body: '', tags: ['no spaces'] })).rejects.toThrow()
    expect(await listNotesInTopic(db, topic.id)).toEqual([])
  })

  it('only shows notes, topics and subjects to their owner', async () => {
    const note = await makeNote(db, user, topic, { title: 'Mine' })
    const other = await makeUser(db, 'other@example.com')
    expect(await getNote(db, other.id, note.id)).toBeUndefined()
    expect(await getTopic(db, other.id, topic.id)).toBeUndefined()
    expect(await getSubject(db, other.id, subject.id)).toBeUndefined()
    expect(await listSubjects(db, other.id)).toEqual([])
  })

  it('removes images taken out of a note, with their files', async () => {
    const imageId = await makeImage(db, subject)
    const note = await makeNote(db, user, topic, { title: 'Pic', body: `<p>a</p>${imageTag(imageId)}` })
    const row = await db.select().from(images).where(eq(images.id, imageId)).get()
    expect(row?.noteId).toBe(note.id)

    await updateNote(db, note, subject.id, { title: 'Pic', body: '<p>no picture</p>', tags: [] })
    expect(await db.select().from(images).where(eq(images.id, imageId)).get()).toBeUndefined()
    expect(await getImageBlob(imageId)).toBeUndefined()
  })
})

describe('tags (scoped per subject)', () => {
  it('keeps the same tag name separate in different subjects', async () => {
    const azure = await makeSubject(db, user, 'Azure')
    const azureTopic = await makeTopic(db, azure, 'Blob')
    await makeNote(db, user, topic, { title: 'S3 cost', tags: ['cost'] })
    await makeNote(db, user, azureTopic, { title: 'Blob cost', tags: ['cost'] })

    const awsTags = await listTags(db, subject.id)
    const azureTags = await listTags(db, azure.id)
    expect(awsTags.map((t) => [t.name, t.noteCount])).toEqual([['cost', 1]])
    expect(azureTags[0].id).not.toBe(awsTags[0].id)
  })

  it('keeps tags with no notes left, with a count of 0', async () => {
    const note = await makeNote(db, user, topic, { title: 'n', tags: ['old'] })
    await updateNote(db, note, subject.id, { title: 'n', body: '', tags: [] })
    expect((await listTags(db, subject.id)).map((t) => [t.name, t.noteCount])).toEqual([['old', 0]])
  })
})

describe('study by tag', () => {
  it('groups tagged notes by topic, and "general" lists untagged notes', async () => {
    const ec2 = await makeTopic(db, subject, 'EC2')
    await makeNote(db, user, topic, { title: 'S3 cost', tags: ['cost'] })
    await makeNote(db, user, ec2, { title: 'Spot', tags: ['cost'] })
    await makeNote(db, user, ec2, { title: 'Plain' })

    const byCost = await listNotesByTag(db, subject.id, 'cost')
    expect(byCost.map((g) => [g.topicTitle, g.notes.map((n) => n.title)])).toEqual([
      ['EC2', ['Spot']],
      ['S3', ['S3 cost']],
    ])
    const general = await listNotesByTag(db, subject.id, GENERAL_FILTER)
    expect(general.flatMap((g) => g.notes.map((n) => n.title))).toEqual(['Plain'])
    expect(await countUntaggedNotes(db, subject.id)).toBe(1)
  })

  it('never shows deleted notes in tag views, lists or counts', async () => {
    const note = await makeNote(db, user, topic, { title: 'Gone', tags: ['cost'] })
    await makeNote(db, user, topic, { title: 'Untagged gone' })
    await db.update(notes).set({ deletedAt: new Date() })

    expect(await listNotesByTag(db, subject.id, 'cost')).toEqual([])
    expect(await listNotesByTag(db, subject.id, GENERAL_FILTER)).toEqual([])
    expect(await countUntaggedNotes(db, subject.id)).toBe(0)
    expect(await listNotesInTopic(db, topic.id)).toEqual([])
    expect(await getNote(db, user.id, note.id)).toBeUndefined()
    expect((await listTags(db, subject.id))[0].noteCount).toBe(0)
    expect((await listTopics(db, subject.id))[0].noteCount).toBe(0)
  })
})
