/** Image rules: see notes/design/02_app_design.md, "Images". */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

const ALLOWED_TYPES: Record<string, string> = {
  'image/png': 'PNG',
  'image/jpeg': 'JPEG',
  'image/gif': 'GIF',
  'image/webp': 'WebP',
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Why a file can't be used as an image, or null if it can. */
export function checkImageFile(file: File): string | null {
  if (!ALLOWED_TYPES[file.type]) {
    const kind = file.type === 'image/heic' || file.type === 'image/heif' || /\.hei[cf]$/i.test(file.name) ? 'HEIC photos' : `“${file.name}”`
    return `${kind} can’t be shown in notes. Please use a PNG, JPEG, GIF or WebP image.`
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `“${file.name}” is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_IMAGE_BYTES)}. Please use a smaller image, for example a screenshot of just the part you need, or a resized copy.`
  }
  return null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isImageId(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

/** Image ids referenced by a note body. */
export function imageIdsInHtml(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return [...doc.querySelectorAll('img[data-image-id]')]
    .map((img) => img.getAttribute('data-image-id'))
    .filter(isImageId)
}
