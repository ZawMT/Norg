import { describe, expect, it } from 'vitest'
import { noteText, renderNoteHtml, stripPastedStyles } from './richText'

describe('renderNoteHtml (stored HTML is re-parsed before display)', () => {
  it('keeps what the editor supports', () => {
    const html = renderNoteHtml('<p><strong>Bold</strong> and <em>italic</em></p><ul><li><p>item</p></li></ul>')
    expect(html).toContain('<strong>Bold</strong>')
    expect(html).toContain('<em>italic</em>')
    expect(html).toContain('<li>')
  })

  it('drops scripts, event handlers and unknown tags', () => {
    const html = renderNoteHtml('<p onclick="alert(1)">hi</p><script>alert(2)</script><marquee>moving</marquee>')
    expect(html).toContain('hi')
    expect(html).not.toContain('script')
    expect(html).not.toContain('onclick')
    expect(html).not.toContain('marquee')
  })

  it('keeps palette colours and drops any other colour', () => {
    const kept = renderNoteHtml('<p><span style="color: #dc2626">red</span></p>')
    expect(kept).toMatch(/color: (#dc2626|rgb\(220, 38, 38\))/)
    const dropped = renderNoteHtml('<p><span style="color: #123456">odd</span></p>')
    expect(dropped).not.toMatch(/#123456|rgb\(18, 52, 86\)/)
    expect(dropped).toContain('odd')
  })
})

describe('noteText and pasting', () => {
  it('gives plain text with blocks separated by spaces', () => {
    expect(noteText('<h2>Title</h2><p>Body <strong>text</strong></p>')).toBe('Title Body text')
  })

  it('removes inline styles and <font> from pasted content, keeping the text', () => {
    const cleaned = stripPastedStyles('<p style="color:red">a <font color="blue">b</font></p>')
    expect(cleaned).toBe('<p>a b</p>')
  })
})
