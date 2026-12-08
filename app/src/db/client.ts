/**
 * Drizzle ORM on top of the Capacitor SQLite plugin, using Drizzle's `sqlite-proxy` driver.
 *
 * Caveats:
 * - The plugin returns rows as objects keyed by column name; Drizzle expects arrays.
 *   Rows are converted with Object.values, so **every selected column must have a unique name**.
 *   In joins, select explicit fields with distinct names (or use Drizzle's relational queries).
 * - The plugin wraps each `run` in its own transaction by default. That is turned off here,
 *   so Drizzle's `db.transaction()` (BEGIN / COMMIT) works.
 * - Browser only: the database lives in memory and is saved to IndexedDB after every write
 *   (or after COMMIT for a transaction), and the write only resolves once the save is done.
 *   So nothing is lost if the page is closed right after saving. Never saved mid-transaction:
 *   exporting the database would end the transaction.
 * - All calls share one connection. Avoid unrelated writes while a transaction is running.
 */
import type { SQLiteDBConnection } from '@capacitor-community/sqlite'
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import { saveWebStore } from './connection'
import * as schema from './schema'

export type Db = SqliteRemoteDatabase<typeof schema>

export function createDb(conn: SQLiteDBConnection): Db {
  let inTransaction = false

  return drizzle(
    async (sql, params, method) => {
      if (method === 'run') {
        const statement = sql.trim().toLowerCase()
        if (statement.startsWith('begin')) inTransaction = true
        await conn.run(sql, params, false)
        if (statement.startsWith('commit') || statement.startsWith('rollback')) inTransaction = false
        if (!inTransaction) await saveWebStore(conn)
        return { rows: [] }
      }

      const { values = [] } = await conn.query(sql, params)
      const rows = values.map((row) => Object.values(row))
      // For 'get', Drizzle expects one row, or undefined when nothing matched.
      return { rows: method === 'get' ? (rows[0] as unknown as unknown[]) : rows }
    },
    { schema },
  )
}
