import { describe, expect, it } from 'vitest'
import { checkImageFile, imageIdsInHtml, isImageId, MAX_IMAGE_BYTES } from './images'

const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type })
const ID = '0b6c3f6e-2d1a-4f7e-9c55-1a2b3c4d5e6f'

describe('checkImageFile (design 02, "Images")', () => {
  it('accepts PNG, JPEG, GIF and WebP up to 5 MB', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/gif', 'image/webp']) {
      expect(checkImageFile(file('a', type))).toBeNull()
    }
    expect(checkImageFile(file('a.png', 'image/png', MAX_IMAGE_BYTES))).toBeNull()
  })

  it('refuses files over 5 MB, with the size in the message (no auto-shrink)', () => {
    const message = checkImageFile(file('big.png', 'image/png', MAX_IMAGE_BYTES + 1))
    expect(message).toContain('big.png')
    expect(message).toContain('5.0 MB')
  })

  it('refuses other types, naming HEIC photos specifically', () => {
    expect(checkImageFile(file('doc.pdf', 'application/pdf'))).toContain('doc.pdf')
    expect(checkImageFile(file('IMG_1.HEIC', ''))).toContain('HEIC')
  })
})

describe('image ids in note bodies', () => {
  it('finds our images and ignores pasted web images', () => {
    const html = `<p>x</p><img data-image-id="${ID}"><img src="https://example.com/a.png"><img data-image-id="not-an-id">`
    expect(imageIdsInHtml(html)).toEqual([ID])
  })

  it('only treats UUIDs as image ids', () => {
    expect(isImageId(ID)).toBe(true)
    expect(isImageId('../../etc')).toBe(false)
    expect(isImageId(null)).toBe(false)
  })
})
