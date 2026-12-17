/** Moving a note to another topic (design 02, section 9). */
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db'
import { images, type Note, type Subject, type Topic, type User } from '../db/schema'
import { imageTag, makeImage, makeNote, makeSubject, makeTopic, makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { deleteNote, getNote, listNotesByTag, listNotesInTopic, moveNote } from './notes'
import { listTags } from './tags'
import { deleteTopic, listTopics } from './topics'

let db: Db
let user: User
let aws: Subject
let s3: Topic
let glacier: Topic
let lifecycle: Note

beforeEach(async () => {
  ;({ db } = await createTestDb())
  user = await makeUser(db)
  aws = await makeSubject(db, user, 'AWS')
  s3 = await makeTopic(db, aws, 'S3')
  glacier = await makeTopic(db, aws, 'Glacier')
  const imageId = await makeImage(db, aws)
  lifecycle = await makeNote(db, user, s3, { title: 'Lifecycle', body: `<p>a</p>${imageTag(imageId)}`, tags: ['cost'] })
})

describe('moving a note', () => {
  it('moves it to the other topic, with its tags and images', async () => {
    await moveNote(db, user.id, lifecycle.id, glacier.id)
    const moved = (await getNote(db, user.id, lifecycle.id))!
    expect(moved.topic.id).toBe(glacier.id)
    expect(moved.note.tags).toEqual(['cost'])
    expect(moved.note.body).toBe(lifecycle.body)
    expect(await listNotesInTopic(db, s3.id)).toEqual([])
    expect((await listNotesInTopic(db, glacier.id)).map((n) => n.title)).toEqual(['Lifecycle'])
    const byTag = await listNotesByTag(db, aws.id, 'cost')
    expect(byTag.map((g) => g.topicTitle)).toEqual(['Glacier'])
  })

  it('is not an edit: "last edited" stays', async () => {
    await new Promise((r) => setTimeout(r, 5))
    await moveNote(db, user.id, lifecycle.id, glacier.id)
    expect((await getNote(db, user.id, lifecycle.id))!.note.updatedAt.getTime()).toBe(lifecycle.updatedAt.getTime())
  })

  it('leaves the old topic in place, even when empty', async () => {
    await moveNote(db, user.id, lifecycle.id, glacier.id)
    expect((await listTopics(db, aws.id)).map((t) => [t.title, t.noteCount])).toEqual([
      ['Glacier', 1],
      ['S3', 0],
    ])
  })

  it('fails when the target topic has a note with the same title, and suggests renaming', async () => {
    await makeNote(db, user, glacier, { title: 'LIFECYCLE' })
    await expect(moveNote(db, user.id, lifecycle.id, glacier.id)).rejects.toThrow(
      'Topic “Glacier” already has a note named “LIFECYCLE”. Change this note’s title first, then move it.',
    )
    expect((await getNote(db, user.id, lifecycle.id))!.topic.id).toBe(s3.id)
  })

  it('ignores deleted notes in the target topic', async () => {
    const old = await makeNote(db, user, glacier, { title: 'Lifecycle' })
    await deleteNote(db, user.id, old.id)
    await moveNote(db, user.id, lifecycle.id, glacier.id)
    expect((await getNote(db, user.id, lifecycle.id))!.topic.id).toBe(glacier.id)
  })

  it('moves it into another subject, where its tags follow by name and its images go too', async () => {
    const azure = await makeSubject(db, user, 'Azure')
    const blob = await makeTopic(db, azure, 'Blob')
    const tiers = await makeNote(db, user, blob, { title: 'Tiers', tags: ['cost'] })
    const withTags = await makeNote(db, user, s3, { title: 'Classes', tags: ['cost', 'storage'] })

    await moveNote(db, user.id, withTags.id, blob.id)
    const moved = (await getNote(db, user.id, withTags.id))!
    expect(moved.subject.id).toBe(azure.id)
    expect(moved.note.tags).toEqual(['cost', 'storage'])
    expect(moved.note.updatedAt.getTime()).toBe(withTags.updatedAt.getTime())
    // The existing "cost" tag of Azure is used, and "storage" is created there.
    expect((await listTags(db, azure.id)).map((t) => `${t.name}:${t.noteCount}`)).toEqual(['cost:2', 'storage:1'])
    expect((await listNotesByTag(db, azure.id, 'cost')).flatMap((g) => g.notes.map((n) => n.id)).sort()).toEqual(
      [tiers.id, withTags.id].sort(),
    )
    // The old subject keeps its tags, with lower counts.
    expect((await listTags(db, aws.id)).map((t) => `${t.name}:${t.noteCount}`)).toEqual(['cost:1', 'storage:0'])

    await moveNote(db, user.id, lifecycle.id, blob.id)
    const imageRows = await db.select().from(images).where(eq(images.noteId, lifecycle.id)).all()
    expect(imageRows.map((i) => i.subjectId)).toEqual([azure.id])
  })

  it('checks titles in a topic of another subject too', async () => {
    const azure = await makeSubject(db, user, 'Azure')
    const blob = await makeTopic(db, azure, 'Blob')
    await makeNote(db, user, blob, { title: 'lifecycle' })
    await expect(moveNote(db, user.id, lifecycle.id, blob.id)).rejects.toThrow('already has a note named')
    expect((await getNote(db, user.id, lifecycle.id))!.subject.id).toBe(aws.id)
  })

  it('refuses another user’s topic', async () => {
    const other = await makeUser(db, 'someone@example.com')
    const theirs = await makeTopic(db, await makeSubject(db, other, 'Theirs'), 'T')
    await expect(moveNote(db, user.id, lifecycle.id, theirs.id)).rejects.toThrow('That topic doesn’t exist')
  })

  it('refuses the same topic, a deleted topic, and someone else’s note', async () => {
    await expect(moveNote(db, user.id, lifecycle.id, s3.id)).rejects.toThrow('already in this topic')
    await deleteTopic(db, user.id, glacier.id)
    await expect(moveNote(db, user.id, lifecycle.id, glacier.id)).rejects.toThrow('That topic doesn’t exist')
    const other = await makeUser(db, 'someone@example.com')
    await expect(moveNote(db, other.id, lifecycle.id, s3.id)).rejects.toThrow('This note doesn’t exist')
  })
})
