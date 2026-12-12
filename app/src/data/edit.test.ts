/** Editing subjects and topics (design 02, section 1). */
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db'
import type { Subject, Topic, User } from '../db/schema'
import { makeNote, makeTopic, makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { listNotesInTopic } from './notes'
import { createSubject, deleteSubject, getSubject, updateSubject } from './subjects'
import { deleteTopic, getTopic, listTopics, updateTopic } from './topics'

let db: Db
let user: User
let other: User
let aws: Subject
let s3: Topic

beforeEach(async () => {
  ;({ db } = await createTestDb())
  user = await makeUser(db)
  other = await makeUser(db, 'someone@example.com')
  aws = await createSubject(db, user.id, { title: 'AWS', description: 'Cloud Practitioner' })
  s3 = await makeTopic(db, aws, 'S3')
  await makeNote(db, user, s3, { title: 'Lifecycle' })
})

describe('editing a subject', () => {
  it('changes the title and description, trimmed', async () => {
    const updated = await updateSubject(db, user.id, aws.id, { title: '  Amazon Web Services ', description: ' Exam prep ' })
    expect(updated).toMatchObject({ title: 'Amazon Web Services', description: 'Exam prep' })
    expect(await getSubject(db, user.id, aws.id)).toMatchObject({ title: 'Amazon Web Services', description: 'Exam prep' })
  })

  it('stores an empty description as none', async () => {
    await updateSubject(db, user.id, aws.id, { title: 'AWS', description: '   ' })
    expect((await getSubject(db, user.id, aws.id))?.description).toBeNull()
  })

  it('counts as an update, and keeps what is inside', async () => {
    const before = (await getSubject(db, user.id, aws.id))!.updatedAt.getTime()
    await new Promise((r) => setTimeout(r, 5))
    await updateSubject(db, user.id, aws.id, { title: 'AWS 2' })
    const after = (await getSubject(db, user.id, aws.id))!
    expect(after.updatedAt.getTime()).toBeGreaterThan(before)
    expect(after.createdAt.getTime()).toBe(aws.createdAt.getTime())
    expect((await listTopics(db, aws.id)).map((t) => t.title)).toEqual(['S3'])
  })

  it('refuses an empty title', async () => {
    await expect(updateSubject(db, user.id, aws.id, { title: '  ' })).rejects.toThrow('Subject title is required.')
    expect((await getSubject(db, user.id, aws.id))?.title).toBe('AWS')
  })

  it('refuses someone else’s subject, or a deleted one', async () => {
    await expect(updateSubject(db, other.id, aws.id, { title: 'Mine now' })).rejects.toThrow('isn’t yours')
    expect((await getSubject(db, user.id, aws.id))?.title).toBe('AWS')

    await deleteSubject(db, user.id, aws.id)
    await expect(updateSubject(db, user.id, aws.id, { title: 'Back' })).rejects.toThrow('doesn’t exist')
  })
})

describe('editing a topic', () => {
  it('changes the title, trimmed, and keeps its notes', async () => {
    const updated = await updateTopic(db, user.id, s3.id, '  S3 storage ')
    expect(updated.title).toBe('S3 storage')
    expect((await getTopic(db, user.id, s3.id))?.topic.title).toBe('S3 storage')
    expect((await listNotesInTopic(db, s3.id)).map((n) => n.title)).toEqual(['Lifecycle'])
  })

  it('counts as an update of the topic only', async () => {
    const subjectBefore = (await getSubject(db, user.id, aws.id))!.updatedAt.getTime()
    const before = (await getTopic(db, user.id, s3.id))!.topic.updatedAt.getTime()
    await new Promise((r) => setTimeout(r, 5))
    await updateTopic(db, user.id, s3.id, 'S3 storage')
    expect((await getTopic(db, user.id, s3.id))!.topic.updatedAt.getTime()).toBeGreaterThan(before)
    expect((await getSubject(db, user.id, aws.id))!.updatedAt.getTime()).toBe(subjectBefore)
  })

  it('refuses an empty title', async () => {
    await expect(updateTopic(db, user.id, s3.id, '')).rejects.toThrow('Topic title is required.')
  })

  it('refuses someone else’s topic, or a deleted one', async () => {
    await expect(updateTopic(db, other.id, s3.id, 'Mine now')).rejects.toThrow('isn’t yours')
    await deleteTopic(db, user.id, s3.id)
    await expect(updateTopic(db, user.id, s3.id, 'Back')).rejects.toThrow('doesn’t exist')
  })
})
