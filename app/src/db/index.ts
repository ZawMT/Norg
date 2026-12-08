import { removeAbandonedImages } from '../data/images'
import { createDb, type Db } from './client'
import { openConnection } from './connection'
import { runDataMigrations } from './dataMigrations'
import { runMigrations } from './migrate'

export type { Db } from './client'

/** A transaction handle, as passed to `db.transaction(async (tx) => …)`. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
/** Anything queries can run on: the database or an open transaction. */
export type Queryable = Db | Tx

let opening: Promise<Db> | undefined

/** Opens the database once and applies any pending migrations. */
export function initDatabase(): Promise<Db> {
  opening ??= (async () => {
    const conn = await openConnection()
    await runMigrations(conn)
    await runDataMigrations(conn)
    const db = createDb(conn)
    // Housekeeping: images added in the editor but never saved with a note.
    removeAbandonedImages(db).catch((err) => console.error('Cleaning up images failed', err))
    return db
  })()
  return opening
}
