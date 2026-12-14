/** The filter box on the lists (design 02, section 6). */
import { beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db'
import type { Subject, Topic, User } from '../db/schema'
import { noteContains } from '../lib/filter'
import { makeNote, makeSubject, makeTopic, makeUser } from '../test/fixtures'
import { createTestDb } from '../test/testDb'
import { filterSubjects, filterTopics } from './filter'
import { deleteNote } from './notes'
import { createSubject } from './subjects'
import { deleteTopic } from './topics'

let db: Db
let user: User
let aws: Subject
let japanese: Subject
let s3: Topic
let glacier: Topic
let verbs: Topic

beforeEach(async () => {
  ;({ db } = await createTestDb())
  user = await makeUser(db)
  aws = await createSubject(db, user.id, { title: 'AWS', description: 'Cloud exam' })
  japanese = await makeSubject(db, user, 'Japanese')
  s3 = await makeTopic(db, aws, 'S3')
  glacier = await makeTopic(db, aws, 'Glacier')
  verbs = await makeTopic(db, japanese, 'Verbs')
})

describe('filtering subjects', () => {
  const find = async (text: string) => [...(await filterSubjects(db, user.id, text))]

  it('matches title and description, ignoring case', async () => {
    expect(await find('aws')).toEqual([aws.id])
    expect(await find('CLOUD')).toEqual([aws.id])
    expect(await find('nothing like this')).toEqual([])
  })

  it('matches a topic title, note title or note body inside', async () => {
    await makeNote(db, user, verbs, { title: 'Te-form', body: '<p>食べて</p>' })
    expect(await find('glac')).toEqual([aws.id])
    expect(await find('te-form')).toEqual([japanese.id])
    expect(await find('食べ')).toEqual([japanese.id])
  })

  it('ignores deleted topics and notes', async () => {
    const note = await makeNote(db, user, s3, { title: 'Lifecycle' })
    await deleteNote(db, user.id, note.id)
    await deleteTopic(db, user.id, glacier.id)
    expect(await find('lifecycle')).toEqual([])
    expect(await find('glacier')).toEqual([])
  })

  it('leaves out other profiles', async () => {
    const other = await makeUser(db, 'other@example.com')
    await makeSubject(db, other, 'AWS')
    expect(await find('aws')).toEqual([aws.id])
  })
})

describe('filtering topics', () => {
  it('matches the topic title or any note in it, within the subject only', async () => {
    await makeNote(db, user, s3, { title: 'Storage classes', body: '<p>Move to Glacier</p>' })
    await makeNote(db, user, verbs, { title: 'Glacier in Japanese' })
    expect(await filterTopics(db, aws.id, 'glacier')).toEqual(new Set([glacier.id, s3.id]))
    expect(await filterTopics(db, aws.id, 'storage')).toEqual(new Set([s3.id]))
  })
})

describe('filtering notes', () => {
  const note = { title: 'Lifecycle', body: '<p>Saves <strong>mon</strong>ey &amp;&nbsp;time</p><p>Next</p>' }

  it('matches the title or the body', () => {
    expect(noteContains(note, 'life')).toBe(true)
    expect(noteContains(note, ' next ')).toBe(true)
    expect(noteContains({ title: 'Empty', body: null }, 'next')).toBe(false)
  })

  it('matches the body as read, not its HTML', () => {
    expect(noteContains(note, 'money & time')).toBe(true)
    expect(noteContains(note, 'strong')).toBe(false)
    expect(noteContains(note, 'nbsp')).toBe(false)
  })
})
