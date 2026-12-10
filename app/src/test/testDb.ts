/**
 * A real SQLite database for tests, running in Node through sql.js.
 *
 * The app talks to SQLite through the Capacitor plugin, which only runs in a browser or on
 * Android. This adapter offers the few plugin methods the app uses (execute, run, query and
 * the transaction calls) on top of sql.js. So the tests run the app's own code unchanged:
 * the same migrations, the same Drizzle setup (createDb) and the same data functions.
 */
import type { SQLiteDBConnection } from '@capacitor-community/sqlite'
import initSqlJs, { type Database, type SqlValue } from 'sql.js'
import { createDb, type Db } from '../db/client'
import { runDataMigrations } from '../db/dataMigrations'
import { runMigrations } from '../db/migrate'

let sqlJs: ReturnType<typeof initSqlJs> | undefined

function toParams(values: unknown[] = []): SqlValue[] {
  return values.map((v) => {
    if (v === undefined || v === null) return null
    if (typeof v === 'boolean') return v ? 1 : 0
    if (v instanceof Date) return v.getTime()
    return v as SqlValue
  })
}

/** The subset of the plugin's connection that the app uses, backed by sql.js. */
export function sqlJsConnection(database: Database): SQLiteDBConnection {
  const conn = {
    async execute(statements: string) {
      database.exec(statements)
      return { changes: { changes: database.getRowsModified() } }
    },
    async run(statement: string, values?: unknown[]) {
      database.run(statement, toParams(values))
      return { changes: { changes: database.getRowsModified() } }
    },
    async query(statement: string, values?: unknown[]) {
      const stmt = database.prepare(statement)
      try {
        stmt.bind(toParams(values))
        const rows: Record<string, unknown>[] = []
        while (stmt.step()) rows.push(stmt.getAsObject())
        return { values: rows }
      } finally {
        stmt.free()
      }
    },
    async beginTransaction() {
      database.exec('BEGIN;')
      return { changes: { changes: 0 } }
    },
    async commitTransaction() {
      database.exec('COMMIT;')
      return { changes: { changes: 0 } }
    },
    async rollbackTransaction() {
      database.exec('ROLLBACK;')
      return { changes: { changes: 0 } }
    },
  }
  return conn as unknown as SQLiteDBConnection
}

export interface TestDb {
  db: Db
  /** The raw sql.js database, for checks that go around the app's code. */
  raw: Database
  /** The plugin-style connection, for running migrations again. */
  conn: SQLiteDBConnection
}

/** A fresh, empty database with every migration applied, as the app opens it. */
export async function createTestDb(): Promise<TestDb> {
  sqlJs ??= initSqlJs()
  const raw = new (await sqlJs).Database()
  raw.exec('PRAGMA foreign_keys = ON;')
  const conn = sqlJsConnection(raw)
  await runMigrations(conn)
  await runDataMigrations(conn)
  return { db: createDb(conn), raw, conn }
}
