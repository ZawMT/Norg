/** Tables in the note editor: inserting one, and what the table buttons need to know. */
import { findParentNode, type Editor } from '@tiptap/core'

export interface TableInfo {
  rows: number
  columns: number
  /** The first row is a header row. */
  hasHeaderRow: boolean
  /** The cursor is in that header row. */
  inHeaderRow: boolean
}

/** The table the cursor is in, or null. */
export function currentTable(editor: Editor): TableInfo | null {
  const { selection } = editor.state
  const found = findParentNode((node) => node.type.name === 'table')(selection)
  const firstRow = found?.node.firstChild
  if (!found || !firstRow) return null

  let columns = 0
  let hasHeaderRow = true
  firstRow.forEach((cell) => {
    columns += (cell.attrs.colspan as number | undefined) ?? 1
    if (cell.type.name !== 'tableHeader') hasHeaderRow = false
  })
  return {
    rows: found.node.childCount,
    columns,
    hasHeaderRow,
    inHeaderRow: hasHeaderRow && selection.$from.index(found.depth) === 0,
  }
}

/**
 * Inserts an empty table at the cursor, with a header row (counted in `rows`), and puts the
 * cursor in its first cell. Selected text is kept: the table goes after it. Does nothing
 * inside a table, so tables are never nested.
 */
export function insertTable(editor: Editor, rows: number, columns: number): boolean {
  if (currentTable(editor)) return false
  return editor
    .chain()
    .focus()
    .setTextSelection(editor.state.selection.to)
    .insertTable({ rows, cols: columns, withHeaderRow: true })
    .run()
}
