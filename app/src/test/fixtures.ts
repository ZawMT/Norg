/** Small helpers to build test data with the app's own functions. */
import type { Db } from '../db'
import type { Subject, Topic, User } from '../db/schema'
import { addImage } from '../data/images'
import { createNote, getNote, type NoteInput } from '../data/notes'
import { createSubject } from '../data/subjects'
import { createTopic } from '../data/topics'
import { signInWithEmail } from '../data/users'

export async function makeUser(db: Db, email = 'learner@example.com'): Promise<User> {
  return (await signInWithEmail(db, email)).user
}

export async function makeSubject(db: Db, user: User, title = 'AWS'): Promise<Subject> {
  return createSubject(db, user.id, { title })
}

export async function makeTopic(db: Db, subject: Subject, title = 'S3'): Promise<Topic> {
  return createTopic(db, subject.id, title)
}

export async function makeNote(db: Db, user: User, topic: Topic, input: Partial<NoteInput> & { title: string }) {
  const id = await createNote(db, topic, { body: '', tags: [], ...input })
  return (await getNote(db, user.id, id))!.note
}

/** A tiny PNG file. createImageBitmap is stubbed in setup.ts, so the content isn't decoded. */
export function pngFile(name = 'picture.png', bytes = 64): File {
  return new File([new Uint8Array(bytes).fill(7)], name, { type: 'image/png' })
}

export async function makeImage(db: Db, subject: Subject, file = pngFile()): Promise<string> {
  return addImage(db, subject.id, file)
}

export const imageTag = (id: string) => `<img data-image-id="${id}">`
