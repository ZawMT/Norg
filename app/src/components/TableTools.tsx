import type { Editor } from '@tiptap/react'
import { useEffect, useRef, useState } from 'react'
import { insertTable, type TableInfo } from '../lib/tables'
import { ToolButton } from './ToolButton'

const MAX_ROWS = 6
const MAX_COLUMNS = 6
/** Roughly the picker's width in pixels, to keep it on the screen. */
const PICKER_WIDTH = 200

/** The "Table" button: opens a grid of squares to choose the size of a new table. */
export function InsertTableButton({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [alignRight, setAlignRight] = useState(false)
  const [size, setSize] = useState({ rows: 0, columns: 0 })

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function toggle() {
    const left = root.current?.getBoundingClientRect().left ?? 0
    setAlignRight(left + PICKER_WIDTH > window.innerWidth)
    setSize({ rows: 0, columns: 0 })
    setOpen((o) => !o)
  }

  return (
    <div ref={root} className="relative">
      <ToolButton label="Insert table" active={open} disabled={disabled} onClick={toggle}>
        <span className="text-xs">Table</span>
      </ToolButton>
      {open && (
        <div
          role="group"
          aria-label="Table size"
          className={`absolute top-full z-20 mt-1 rounded-lg border border-slate-200 bg-white p-2 shadow-lg ${alignRight ? 'right-0' : 'left-0'}`}
        >
          <div className="grid w-max" style={{ gridTemplateColumns: `repeat(${MAX_COLUMNS}, auto)` }}>
            {Array.from({ length: MAX_ROWS * MAX_COLUMNS }, (_, i) => {
              const rows = Math.floor(i / MAX_COLUMNS) + 1
              const columns = (i % MAX_COLUMNS) + 1
              const choose = () => setSize({ rows, columns })
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`${rows} × ${columns} table (rows × columns)`}
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerEnter={choose}
                  onFocus={choose}
                  onClick={() => {
                    setOpen(false)
                    insertTable(editor, rows, columns)
                  }}
                  className="p-0.5"
                >
                  <span
                    className={`block h-6 w-6 rounded-sm border ${
                      rows <= size.rows && columns <= size.columns ? 'border-slate-900 bg-slate-300' : 'border-slate-300 bg-white'
                    }`}
                  />
                </button>
              )
            })}
          </div>
          <p className="pt-1 text-center text-xs text-slate-500">
            {size.rows > 0 ? `${size.rows} × ${size.columns}` : 'Rows × columns'}
          </p>
        </div>
      )}
    </div>
  )
}

/** Shown under the toolbar while the cursor is in a table: change its rows and columns, or delete it. */
export function TableToolbar({ editor, table }: { editor: Editor; table: TableInfo }) {
  const chain = () => editor.chain().focus()
  const gap = <span className="mx-1 h-5 w-px bg-slate-300" aria-hidden />
  return (
    <div role="group" aria-label="Table" className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-2 py-1.5">
      <span className="px-1 text-xs text-slate-500">Row</span>
      {/* Nothing goes above a header row. */}
      <ToolButton label="Add row above" disabled={table.inHeaderRow} onClick={() => chain().addRowBefore().run()}>
        <span className="text-xs">+ Above</span>
      </ToolButton>
      <ToolButton label="Add row below" onClick={() => chain().addRowAfter().run()}>
        <span className="text-xs">+ Below</span>
      </ToolButton>
      <ToolButton label="Delete row" disabled={table.rows < 2} onClick={() => chain().deleteRow().run()}>
        <span className="text-xs">Delete</span>
      </ToolButton>
      {gap}
      <span className="px-1 text-xs text-slate-500">Column</span>
      <ToolButton label="Add column to the left" onClick={() => chain().addColumnBefore().run()}>
        <span className="text-xs">+ Left</span>
      </ToolButton>
      <ToolButton label="Add column to the right" onClick={() => chain().addColumnAfter().run()}>
        <span className="text-xs">+ Right</span>
      </ToolButton>
      <ToolButton label="Delete column" disabled={table.columns < 2} onClick={() => chain().deleteColumn().run()}>
        <span className="text-xs">Delete</span>
      </ToolButton>
      {gap}
      <ToolButton label="Header row" active={table.hasHeaderRow} onClick={() => chain().toggleHeaderRow().run()}>
        <span className="text-xs">Header row</span>
      </ToolButton>
      <ToolButton label="Delete table" onClick={() => chain().deleteTable().run()}>
        <span className="text-xs text-red-700">Delete table</span>
      </ToolButton>
    </div>
  )
}
