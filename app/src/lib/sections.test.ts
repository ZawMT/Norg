import { describe, expect, it } from 'vitest'
import about from '../../texts/about.md?raw'
import { splitSections } from './sections'

describe('splitting a text into sections', () => {
  it('splits at ## headings, with the text before them as the intro', () => {
    const { introHtml, sections } = splitSections('Hello **you**\n\n## One\n\nFirst\n\n### Detail\n\nMore\n\n## Two\n\n- item')
    expect(introHtml).toContain('<strong>you</strong>')
    expect(sections.map((s) => s.title)).toEqual(['One', 'Two'])
    expect(sections[0].html).toContain('<h2>One</h2>')
    expect(sections[0].html).toContain('<h3>Detail</h3>')
    expect(sections[0].html).not.toContain('item')
    expect(sections[1].html).toContain('<li>item</li>')
  })

  it('gives titles as plain text', () => {
    expect(splitSections('## Using *tags* & `code`').sections[0].title).toBe('Using tags & code')
  })

  it('has no sections without ## headings', () => {
    expect(splitSections('Only text').sections).toEqual([])
  })

  it('finds every section of the About text', () => {
    expect(splitSections(about).sections).toHaveLength(about.match(/^## /gm)!.length)
  })
})
