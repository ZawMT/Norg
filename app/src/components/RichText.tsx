import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { getImageUrl } from '../lib/imageStore'
import { renderNoteHtml } from '../lib/richText'
import { ImageLightbox } from './ImageLightbox'

export const PROSE_CLASSES = 'prose prose-slate max-w-none prose-p:my-2 prose-ul:my-2 prose-ol:my-2 prose-headings:mt-4 prose-headings:mb-2'

/** Displays a note body. The HTML is re-parsed through the editor schema first (see lib/richText.ts). */
export function RichText({ html }: { html: string }) {
  const safe = useMemo(() => renderNoteHtml(html), [html])
  const container = useRef<HTMLDivElement>(null)
  const [enlarged, setEnlarged] = useState<string | null>(null)

  // Images are stored outside the HTML: fill in their pictures after rendering.
  useEffect(() => {
    const imgs = container.current?.querySelectorAll<HTMLImageElement>('img[data-image-id]') ?? []
    for (const img of imgs) {
      void getImageUrl(img.dataset.imageId!).then((url) => {
        if (url) img.src = url
        else {
          img.classList.add('missing')
          img.alt = 'Image not found'
        }
      })
    }
  }, [safe])

  const handleClick = useCallback((e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    if (target instanceof HTMLImageElement && target.dataset.imageId && target.src) setEnlarged(target.src)
  }, [])

  return (
    <>
      {/* Safe: `safe` only contains what the editor schema allows. */}
      <div ref={container} className={`note-view ${PROSE_CLASSES}`} onClick={handleClick} dangerouslySetInnerHTML={{ __html: safe }} />
      {enlarged && <ImageLightbox src={enlarged} onClose={() => setEnlarged(null)} />}
    </>
  )
}
