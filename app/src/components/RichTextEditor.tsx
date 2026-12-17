import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type Editor, type ReactNodeViewProps } from '@tiptap/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { getImageUrl } from '../lib/imageStore'
import { MAX_IMAGE_BYTES, formatBytes } from '../lib/images'
import { pastedMarkdownHtml } from '../lib/markdownPaste'
import { NoteImage } from '../lib/noteImage'
import {
  BACKGROUND_COLORS,
  extensions,
  findChoice,
  FONT_FAMILIES,
  FONT_SIZES,
  stripPastedStyles,
  TEXT_COLORS,
  toRgb,
  type FontChoice,
} from '../lib/richText'
import { currentTable } from '../lib/tables'
import { PROSE_CLASSES } from './RichText'
import { InsertTableButton, TableToolbar } from './TableTools'
import { ToolButton, type ToolButtonProps } from './ToolButton'

interface Props {
  /** HTML. An empty string means no content. */
  value: string
  onChange: (html: string) => void
  /** Stores an image file and returns its id. Throws a readable error if the file can't be used. */
  onAddImage?: (file: File) => Promise<string>
}

/** In the editor, images show their picture (loaded from the image store). */
function ImageNodeView({ node, selected }: ReactNodeViewProps) {
  const imageId = node.attrs.imageId as string
  const [src, setSrc] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let cancelled = false
    void getImageUrl(imageId).then((url) => {
      if (!cancelled) setSrc(url ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [imageId])
  return (
    <NodeViewWrapper data-drag-handle="">
      <img
        src={src ?? undefined}
        alt={src === null ? 'Image not found' : ''}
        data-image-id={imageId}
        className={`note-image ${src === null ? 'missing' : ''}`}
        style={selected ? { outline: '3px solid #0f172a' } : undefined}
      />
    </NodeViewWrapper>
  )
}

const editorExtensions = extensions.map((ext) =>
  ext.name === NoteImage.name ? NoteImage.extend({ addNodeView: () => ReactNodeViewRenderer(ImageNodeView) }) : ext,
)

function imageFiles(list: FileList | null | undefined): File[] {
  return [...(list ?? [])].filter((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name))
}

export function RichTextEditor({ value, onChange, onAddImage }: Props) {
  const [imageError, setImageError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Paste/drop handlers are created once with the editor, so they read the latest values from refs.
  const addImageRef = useRef(onAddImage)
  const editorRef = useRef<Editor | null>(null)
  useEffect(() => {
    addImageRef.current = onAddImage
  }, [onAddImage])

  /** Adds images at the cursor (or at `pos`), each on its own line. */
  async function insertImages(files: File[], pos?: number) {
    const editor = editorRef.current
    const add = addImageRef.current
    if (!editor || !add || files.length === 0) return
    setImageError(null)
    setBusy(true)
    const errors: string[] = []
    if (pos !== undefined) editor.commands.setTextSelection(pos)
    for (const file of files) {
      try {
        const id = await add(file)
        editor.chain().focus().insertNoteImage(id).run()
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err))
      }
    }
    setBusy(false)
    if (errors.length) setImageError(errors.join(' '))
  }
  // Ctrl/Cmd+Shift+V means "paste as plain text": then Markdown is not converted either.
  const plainPasteRef = useRef(false)
  const insertRef = useRef(insertImages)
  useEffect(() => {
    insertRef.current = insertImages
  })

  const editor = useEditor({
    extensions: editorExtensions,
    content: value,
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
    editorProps: {
      attributes: {
        class: `${PROSE_CLASSES} min-h-48 px-3 py-2 focus:outline-none`,
        'aria-label': 'Note',
      },
      transformPastedHTML: stripPastedStyles,
      handleKeyDown: (_view, event) => {
        plainPasteRef.current = event.shiftKey && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'v'
        return false
      },
      handlePaste: (view, event) => {
        const files = imageFiles(event.clipboardData?.files)
        if (files.length > 0 && addImageRef.current) {
          event.preventDefault()
          void insertRef.current(files)
          return true
        }

        // Markdown text becomes formatting, except in a code block or with "paste as plain text".
        const plain = plainPasteRef.current
        plainPasteRef.current = false
        if (plain || view.state.selection.$from.parent.type.spec.code) return false
        const text = event.clipboardData?.getData('text/plain') ?? ''
        const markdown = pastedMarkdownHtml(text, event.clipboardData?.getData('text/html') || undefined)
        if (markdown === null) return false
        event.preventDefault()
        editorRef.current?.chain().focus().insertContent(stripPastedStyles(markdown)).run()
        return true
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false // moving an image within the note: let the editor handle it
        const files = imageFiles(event.dataTransfer?.files)
        if (files.length === 0 || !addImageRef.current) return false
        event.preventDefault()
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
        void insertRef.current(files, pos)
        return true
      },
    },
  })
  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  return (
    <div className="space-y-1">
      <div className="rounded border border-slate-300 bg-white focus-within:border-slate-500">
        <Toolbar editor={editor} onPickImages={onAddImage ? (files) => void insertImages(files) : undefined} busy={busy} />
        <EditorContent editor={editor} />
      </div>
      {imageError && <p className="text-sm text-red-700">{imageError}</p>}
      <p className="text-xs text-slate-500">
        Pasted Markdown (## headings, - lists, **bold**, `code`…) becomes formatting. To keep the symbols, paste with Ctrl+Shift+V
        (⌘⇧V on a Mac).
      </p>
      {onAddImage && (
        <p className="text-xs text-slate-500">
          Images: PNG, JPEG, GIF or WebP, up to {formatBytes(MAX_IMAGE_BYTES)} each. Each image goes on its own line. You can also paste
          or drag images in.
        </p>
      )}
    </div>
  )
}

function Toolbar({ editor, onPickImages, busy }: { editor: Editor; onPickImages?: (files: File[]) => void; busy: boolean }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      heading: e.isActive('heading', { level: 3 }),
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      table: currentTable(e),
      color: (e.getAttributes('textStyle').color as string | undefined) ?? null,
      backgroundColor: (e.getAttributes('textStyle').backgroundColor as string | undefined) ?? null,
      fontFamily: findChoice(FONT_FAMILIES, e.getAttributes('textStyle').fontFamily as string | undefined).name,
      fontSize: findChoice(FONT_SIZES, e.getAttributes('textStyle').fontSize as string | undefined).name,
    }),
  })
  const chain = () => editor.chain().focus()
  const sameColor = (a: string | null, b: string) => a !== null && toRgb(a) === toRgb(b)

  return (
    // Sticky: stays at the top of the screen while a long note is scrolled.
    <div className="sticky top-0 z-10 rounded-t">
      <div className="flex flex-wrap items-center gap-1 rounded-t border-b border-slate-200 bg-slate-50 px-2 py-1.5">
        <ToolButton label="Bold" active={state.bold} onClick={() => chain().toggleBold().run()}>
          <span className="font-bold">B</span>
        </ToolButton>
        <ToolButton label="Italic" active={state.italic} onClick={() => chain().toggleItalic().run()}>
          <span className="italic">I</span>
        </ToolButton>
        <ToolButton label="Underline" active={state.underline} onClick={() => chain().toggleUnderline().run()}>
          <span className="underline">U</span>
        </ToolButton>
        <Divider />
        <ChoiceSelect
          label="Font"
          choices={FONT_FAMILIES}
          current={state.fontFamily}
          preview={(fontFamily) => ({ fontFamily })}
          onPick={(value) => (value ? chain().setFontFamily(value).run() : chain().unsetFontFamily().run())}
        />
        <ChoiceSelect
          label="Size"
          choices={FONT_SIZES}
          current={state.fontSize}
          preview={(fontSize) => ({ fontSize })}
          onPick={(value) => (value ? chain().setFontSize(value).run() : chain().unsetFontSize().run())}
        />
        <Divider />
        <ToolButton label="Heading" active={state.heading} onClick={() => chain().toggleHeading({ level: 3 }).run()}>
          H
        </ToolButton>
        <ToolButton label="Bullet list" active={state.bulletList} onClick={() => chain().toggleBulletList().run()}>
          •≡
        </ToolButton>
        <ToolButton label="Numbered list" active={state.orderedList} onClick={() => chain().toggleOrderedList().run()}>
          1≡
        </ToolButton>
        <Divider />
        <span className="px-1 text-xs text-slate-500">Text</span>
        {TEXT_COLORS.map((c) => (
          <Swatch
            key={c.value}
            label={`Text colour: ${c.name}`}
            active={sameColor(state.color, c.value)}
            onClick={() => chain().setColor(c.value).run()}
          >
            <span className="text-sm font-bold" style={{ color: c.value }}>
              A
            </span>
          </Swatch>
        ))}
        <Swatch label="Default text colour" active={false} onClick={() => chain().unsetColor().run()}>
          <span className="text-xs text-slate-400">✕</span>
        </Swatch>
        <Divider />
        <span className="px-1 text-xs text-slate-500">Highlight</span>
        {BACKGROUND_COLORS.map((c) => (
          <Swatch
            key={c.value}
            label={`Highlight: ${c.name}`}
            active={sameColor(state.backgroundColor, c.value)}
            onClick={() => chain().setBackgroundColor(c.value).run()}
          >
            <span className="block h-4 w-4 rounded-sm" style={{ backgroundColor: c.value }} />
          </Swatch>
        ))}
        <Swatch label="No highlight" active={false} onClick={() => chain().unsetBackgroundColor().run()}>
          <span className="text-xs text-slate-400">✕</span>
        </Swatch>
        <Divider />
        <ToolButton label="Clear formatting" active={false} onClick={() => chain().unsetAllMarks().clearNodes().run()}>
          <span className="text-xs">Clear</span>
        </ToolButton>
        <Divider />
        <InsertTableButton editor={editor} disabled={state.table !== null} />
        {onPickImages && (
          <>
            <Divider />
            <ToolButton label="Insert image" active={false} onClick={() => fileInput.current?.click()}>
              <span className="text-xs">{busy ? 'Adding…' : 'Image'}</span>
            </ToolButton>
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              multiple
              hidden
              aria-label="Choose images"
              onChange={(e) => {
                onPickImages(imageFiles(e.target.files))
                e.target.value = ''
              }}
            />
          </>
        )}
      </div>
      {state.table && <TableToolbar editor={editor} table={state.table} />}
    </div>
  )
}

function Swatch({ label, active, onClick, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-7 w-7 items-center justify-center rounded ${active ? 'ring-2 ring-slate-900' : 'hover:bg-slate-200'}`}
    >
      {children}
    </button>
  )
}

/** A dropdown for fonts or sizes. Each option is shown in its own font or size. */
function ChoiceSelect({
  label,
  choices,
  current,
  preview,
  onPick,
}: {
  label: string
  choices: FontChoice[]
  current: string
  preview: (value: string) => CSSProperties
  onPick: (value: string | null) => void
}) {
  return (
    <select
      title={label}
      aria-label={label}
      value={current}
      onChange={(e) => onPick(choices.find((c) => c.name === e.target.value)?.value ?? null)}
      className="h-7 rounded border border-slate-300 bg-white px-1 text-sm hover:border-slate-500"
    >
      {choices.map((c) => (
        <option key={c.name} value={c.name} style={c.value ? preview(c.value) : undefined}>
          {c.name}
        </option>
      ))}
    </select>
  )
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-slate-300" aria-hidden />
}
