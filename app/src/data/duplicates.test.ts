/** No two subjects, topics or notes with the same title in the same place (design 02, section 1). */
import { beforeEach, describe, expect, it } from 'vitest'
import { notes } from '../db/schema'
import type { Db } from '../db'
import type { Note, Subject, Topic, User } from '../db/schema'
import { makeNote, makeSubject, makeTopic, makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { createNote, deleteNote, getNote, updateNote } from './notes'
import { createSubject, deleteSubject, getSubject, listSubjects, updateSubject } from './subjects'
import { createTopic, deleteTopic, getTopic, listTopics, updateTopic } from './topics'

let db: Db
let user: User
let aws: Subject
let s3: Topic
let lifecycle: Note

const noteInput = (title: string) => ({ title, body: '', tags: [] })

beforeEach(async () => {
  ;({ db } = await createTestDb())
  user = await makeUser(db)
  aws = await makeSubject(db, user, 'AWS')
  s3 = await makeTopic(db, aws, 'S3')
  lifecycle = await makeNote(db, user, s3, { title: 'Lifecycle' })
})

describe('subjects', () => {
  it('blocks creating a subject with an existing title, ignoring case and spaces', async () => {
    await expect(createSubject(db, user.id, { title: '  aws ' })).rejects.toThrow('You already have a subject named “AWS”.')
    expect(await listSubjects(db, user.id)).toHaveLength(1)
  })

  it('blocks renaming a subject to another subject’s title', async () => {
    const azure = await makeSubject(db, user, 'Azure')
    await expect(updateSubject(db, user.id, azure.id, { title: 'Aws' })).rejects.toThrow('already have a subject named “AWS”')
    expect((await getSubject(db, user.id, azure.id))?.title).toBe('Azure')
  })

  it('allows keeping or re-casing its own title', async () => {
    await updateSubject(db, user.id, aws.id, { title: 'AWS', description: 'new' })
    await updateSubject(db, user.id, aws.id, { title: 'aws' })
    expect((await getSubject(db, user.id, aws.id))?.title).toBe('aws')
  })

  it('ignores deleted subjects and other profiles', async () => {
    const other = await makeUser(db, 'someone@example.com')
    await expect(createSubject(db, other.id, { title: 'AWS' })).resolves.toBeTruthy()
    await deleteSubject(db, user.id, aws.id)
    await expect(createSubject(db, user.id, { title: 'AWS' })).resolves.toBeTruthy()
  })
})

describe('topics', () => {
  it('blocks a duplicate topic in the same subject, on create and rename', async () => {
    await expect(createTopic(db, aws.id, 's3')).rejects.toThrow('This subject already has a topic named “S3”.')
    const ec2 = await makeTopic(db, aws, 'EC2')
    await expect(updateTopic(db, user.id, ec2.id, ' S3 ')).rejects.toThrow('already has a topic named “S3”')
    expect((await getTopic(db, user.id, ec2.id))?.topic.title).toBe('EC2')
    expect((await listTopics(db, aws.id)).map((t) => t.title).sort()).toEqual(['EC2', 'S3'])
  })

  it('allows the same topic title in another subject, or after deleting it', async () => {
    const azure = await makeSubject(db, user, 'Azure')
    await expect(createTopic(db, azure.id, 'S3')).resolves.toBeTruthy()
    await deleteTopic(db, user.id, s3.id)
    await expect(createTopic(db, aws.id, 'S3')).resolves.toBeTruthy()
  })

  it('allows re-casing its own title', async () => {
    await updateTopic(db, user.id, s3.id, 's3')
    expect((await getTopic(db, user.id, s3.id))?.topic.title).toBe('s3')
  })
})

describe('notes', () => {
  it('blocks a duplicate note in the same topic, on create and edit', async () => {
    await expect(createNote(db, s3, noteInput('LIFECYCLE '))).rejects.toThrow('This topic already has a note named “Lifecycle”.')
    const versioning = await makeNote(db, user, s3, { title: 'Versioning' })
    await expect(updateNote(db, versioning, aws.id, noteInput('lifecycle'))).rejects.toThrow('already has a note named “Lifecycle”')
    expect((await getNote(db, user.id, versioning.id))?.note.title).toBe('Versioning')
  })

  it('allows the same note title in another topic, or after deleting it', async () => {
    const glacier = await makeTopic(db, aws, 'Glacier')
    await expect(createNote(db, glacier, noteInput('Lifecycle'))).resolves.toBeTruthy()
    await deleteNote(db, user.id, lifecycle.id)
    await expect(createNote(db, s3, noteInput('Lifecycle'))).resolves.toBeTruthy()
  })

  it('still lets a duplicate made before this rule be edited, as long as its title stays', async () => {
    const id = crypto.randomUUID()
    const now = new Date()
    await db.insert(notes).values({ id, topicId: s3.id, title: 'lifecycle', body: null, createdAt: now, updatedAt: now })
    const old = (await getNote(db, user.id, id))!.note
    await updateNote(db, old, aws.id, { title: 'Lifecycle', body: '<p>more</p>', tags: [] })
    expect((await getNote(db, user.id, id))?.note.body).toBe('<p>more</p>')
  })

  it('allows saving a note under its own title', async () => {
    await updateNote(db, lifecycle, aws.id, { title: 'lifecycle', body: '<p>changed</p>', tags: [] })
    expect((await getNote(db, user.id, lifecycle.id))?.note.title).toBe('lifecycle')
  })
})
