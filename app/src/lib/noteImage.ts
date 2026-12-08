/**
 * The image node for note bodies. Always a block: an image sits on its own line, never inside text.
 * Stored as <img data-image-id="…"> with no src; the picture is loaded from the image store.
 * Only ids that look like ours are accepted, so pasted web images (<img src=…>) are dropped.
 */
import { Node } from '@tiptap/core'
import { NodeSelection } from '@tiptap/pm/state'
import { isImageId } from './images'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    noteImage: {
      insertNoteImage: (imageId: string) => ReturnType
    }
  }
}

export const NoteImage = Node.create({
  name: 'noteImage',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      imageId: {
        default: null,
        parseHTML: (el) => {
          const id = el.getAttribute('data-image-id')
          return isImageId(id) ? id : null
        },
        renderHTML: (attrs) => ({ 'data-image-id': attrs.imageId }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'img[data-image-id]', getAttrs: (el) => (isImageId(el.getAttribute('data-image-id')) ? null : false) }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', { ...HTMLAttributes, alt: '', class: 'note-image' }]
  },

  addCommands() {
    return {
      // Inserts the image, then puts the cursor on the line after it (adding an empty line if
      // needed). Otherwise the image stays selected and the next keystroke or paste replaces it.
      insertNoteImage:
        (imageId) =>
        ({ chain, editor }) => {
          if (!chain().insertContent({ type: this.name, attrs: { imageId } }).run()) return false
          const { selection, doc } = editor.state
          if (!(selection instanceof NodeSelection) || selection.node.type.name !== this.name) return true
          const after = selection.to
          if (doc.resolve(after).nodeAfter?.isTextblock) return chain().setTextSelection(after + 1).run()
          return chain().insertContentAt(after, { type: 'paragraph' }).setTextSelection(after + 1).run()
        },
    }
  },
})
