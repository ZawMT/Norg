import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { extensions, renderNoteHtml } from './richText'
import { currentTable, insertTable } from './tables'

let editor: Editor
const open = (content: string) => (editor = new Editor({ extensions, content }))
const count = (tag: string) => new DOMParser().parseFromString(editor.getHTML(), 'text/html').querySelectorAll(tag).length
afterEach(() => editor.destroy())

describe('inserting a table', () => {
  it('has the chosen size, with the first row as header', () => {
    open('')
    expect(insertTable(editor, 3, 2)).toBe(true)
    expect([count('tr'), count('th'), count('td')]).toEqual([3, 2, 4])
    expect(currentTable(editor)).toEqual({ rows: 3, columns: 2, hasHeaderRow: true, inHeaderRow: true })
  })

  it('puts the cursor in the first cell, and the table is kept when shown', () => {
    open('')
    insertTable(editor, 2, 2)
    editor.commands.insertContent('Name')
    const doc = new DOMParser().parseFromString(renderNoteHtml(editor.getHTML()), 'text/html')
    expect(doc.querySelector('th')?.textContent).toBe('Name')
  })

  it('keeps selected text', () => {
    open('<p>Keep me</p>')
    editor.commands.selectAll()
    insertTable(editor, 2, 2)
    expect(editor.getText()).toContain('Keep me')
    expect(count('table')).toBe(1)
  })

  it('does not put a table inside a table', () => {
    open('')
    insertTable(editor, 2, 2)
    expect(insertTable(editor, 2, 2)).toBe(false)
    expect(count('table')).toBe(1)
  })
})

describe('the table the cursor is in', () => {
  it('is null outside a table', () => {
    open('<p>Text</p>')
    expect(currentTable(editor)).toBeNull()
  })

  it('follows added and removed rows and columns', () => {
    open('')
    insertTable(editor, 2, 2)
    editor.commands.addRowAfter()
    editor.commands.addColumnAfter()
    expect(currentTable(editor)).toMatchObject({ rows: 3, columns: 3, hasHeaderRow: true })
    editor.commands.deleteColumn()
    expect(currentTable(editor)).toMatchObject({ rows: 3, columns: 2 })
  })

  it('knows when the cursor is below the header row, or there is none', () => {
    open('')
    insertTable(editor, 2, 1)
    editor.commands.goToNextCell()
    expect(currentTable(editor)).toMatchObject({ hasHeaderRow: true, inHeaderRow: false })
    editor.commands.toggleHeaderRow()
    expect(currentTable(editor)).toMatchObject({ hasHeaderRow: false, inHeaderRow: false })
  })
})
