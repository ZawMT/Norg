/** Moving a note to another topic (design 02, section 9). */
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db'
import type { Note, Subject, Topic, User } from '../db/schema'
import { imageTag, makeImage, makeNote, makeSubject, makeTopic, makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { deleteNote, getNote, listNotesByTag, listNotesInTopic, moveNote } from './notes'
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

  it('refuses another subject’s topic', async () => {
    const azure = await makeSubject(db, user, 'Azure')
    const blob = await makeTopic(db, azure, 'Blob')
    await expect(moveNote(db, user.id, lifecycle.id, blob.id)).rejects.toThrow('same subject')
  })

  it('refuses the same topic, a deleted topic, and someone else’s note', async () => {
    await expect(moveNote(db, user.id, lifecycle.id, s3.id)).rejects.toThrow('already in this topic')
    await deleteTopic(db, user.id, glacier.id)
    await expect(moveNote(db, user.id, lifecycle.id, glacier.id)).rejects.toThrow('That topic doesn’t exist')
    const other = await makeUser(db, 'someone@example.com')
    await expect(moveNote(db, other.id, lifecycle.id, s3.id)).rejects.toThrow('This note doesn’t exist')
  })
})
