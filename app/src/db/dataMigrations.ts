/**
 * One-off data changes that need app code, not just SQL. Run once each, after the SQL
 * migrations, and recorded in `__migrations` like them.
 */
import type { SQLiteDBConnection } from '@capacitor-community/sqlite'
import { marked } from 'marked'
import { saveWebStore } from './connection'

interface DataMigration {
  tag: string
  run: (conn: SQLiteDBConnection) => Promise<void>
}

const dataMigrations: DataMigration[] = [
  {
    // Note bodies moved from Markdown to rich text (HTML). Convert any Markdown bodies.
    tag: 'data_0001_markdown_to_html',
    async run(conn) {
      const { values = [] } = await conn.query(
        "SELECT id, body FROM notes WHERE body IS NOT NULL AND ltrim(body) NOT LIKE '<%';",
      )
      for (const row of values) {
        const html = marked.parse(row.body as string, { async: false, gfm: true })
        await conn.run('UPDATE notes SET body = ? WHERE id = ?;', [html, row.id], false)
      }
    },
  },
]

export async function runDataMigrations(conn: SQLiteDBConnection): Promise<void> {
  const { values = [] } = await conn.query('SELECT tag FROM __migrations;')
  const applied = new Set(values.map((row) => row.tag as string))

  for (const migration of dataMigrations) {
    if (applied.has(migration.tag)) continue
    await conn.beginTransaction()
    try {
      await migration.run(conn)
      await conn.run('INSERT INTO __migrations (tag, applied_at) VALUES (?, ?);', [migration.tag, Date.now()], false)
      await conn.commitTransaction()
    } catch (err) {
      await conn.rollbackTransaction()
      throw new Error(`Data migration ${migration.tag} failed: ${String(err)}`)
    }
    await saveWebStore(conn)
  }
}
