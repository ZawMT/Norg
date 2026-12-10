import { describe, expect, it } from 'vitest'
import { dedent, looksLikeMarkdown, pastedMarkdownHtml } from './markdownPaste'
import { renderNoteHtml } from './richText'

/** What ends up in the note: the converted HTML, cleaned by the editor schema like any paste. */
const pasted = (text: string, html?: string) => {
  const converted = pastedMarkdownHtml(text, html)
  return converted === null ? null : renderNoteHtml(converted)
}

describe('looksLikeMarkdown', () => {
  it('spots block Markdown', () => {
    for (const text of ['## S3', 'Intro\n- one\n- two', '1. first\n2. second', '> quoted', '```\ncode\n```', 'a\n---\nb', '| a | b |\n|---|---|']) {
      expect(looksLikeMarkdown(text), text).toBe(true)
    }
  })

  it('spots inline Markdown', () => {
    for (const text of ['use **lifecycle** rules', 'run `aws s3 ls`', 'see [docs](https://example.com)', '~~old~~ new']) {
      expect(looksLikeMarkdown(text), text).toBe(true)
    }
  })

  it('leaves ordinary text alone', () => {
    for (const text of ['Just a sentence.', '5 * 3 * 2 = 30', 'Price: $5 - $10', 'C# is a language', 'email me at a_b@example.com']) {
      expect(looksLikeMarkdown(text), text).toBe(false)
    }
  })
})

describe('pasting Markdown', () => {
  it('turns headings, lists, bold, code and links into formatting', () => {
    const html = pasted('## Storage classes\n\n- **Standard**: frequent access\n- *IA*: infrequent\n\n1. one\n2. two\n\nRun `aws s3 ls`, see [docs](https://example.com).')!
    expect(html).toContain('<h2>Storage classes</h2>')
    expect(html).toContain('<ul>')
    expect(html).toContain('<strong>Standard</strong>')
    expect(html).toContain('<em>IA</em>')
    expect(html).toContain('<ol>')
    expect(html).toContain('<code>aws s3 ls</code>')
    expect(html).toMatch(/<a [^>]*href="https:\/\/example.com"/)
  })

  it('turns quotes, code blocks and dividers into formatting', () => {
    const html = pasted('> Remember this\n\n```\naws s3 cp a b\n```\n\n---\n\nAfter')!
    expect(html).toContain('<blockquote>')
    expect(html).toContain('<pre><code>aws s3 cp a b')
    expect(html).toContain('<hr>')
  })

  it('keeps one line inline, so it joins the current paragraph', () => {
    expect(pastedMarkdownHtml('use **lifecycle** rules')).toBe('use <strong>lifecycle</strong> rules')
  })

  it('pastes ordinary text as usual', () => {
    expect(pastedMarkdownHtml('Just a sentence.')).toBeNull()
    expect(pastedMarkdownHtml('   ')).toBeNull()
  })

  it('leaves formatted pastes (web pages, Word) to the editor', () => {
    expect(pastedMarkdownHtml('## Title', '<h2>Title</h2>')).toBeNull()
    expect(pastedMarkdownHtml('**bold**', '<p><b>bold</b></p>')).toBeNull()
  })

  it('converts text from code editors, whose clipboard HTML is only coloured text', () => {
    const editorHtml = '<div style="color:#333"><div><span style="color:#00f">## Title</span></div></div>'
    expect(pasted('## Title', editorHtml)).toContain('<h2>Title</h2>')
  })

  it('drops what the editor does not support: scripts and web images', () => {
    const html = pasted('## Hi\n\n<script>alert(1)</script>\n\n![logo](https://example.com/logo.png)')!
    expect(html).toContain('<h2>Hi</h2>')
    expect(html).not.toContain('script')
    expect(html).not.toContain('example.com/logo.png')
  })
})

describe('indented pastes', () => {
  it('removes the indentation every line shares, keeping the rest', () => {
    expect(dedent('    # Title\n\n    - one\n      - nested')).toBe('# Title\n\n- one\n  - nested')
    expect(dedent('\t## Tab\n\ttext')).toBe('## Tab\ntext')
    expect(dedent('# Not indented\n    code')).toBe('# Not indented\n    code')
  })

  it('pastes text indented as a whole as formatting, not as one code block', () => {
    const html = pasted('    # Kana (仮名)\n\n    Japanese uses **three scripts**:\n\n    - hiragana\n    - katakana')!
    expect(html).toContain('<h1>Kana (仮名)</h1>')
    expect(html).toContain('<strong>three scripts</strong>')
    expect(html).toContain('<li>')
    expect(html).not.toContain('<pre>')
  })

  it('still keeps a fenced code block as code', () => {
    expect(pasted('    Run:\n\n    ```\n    aws s3 ls\n    ```')).toContain('<pre><code>aws s3 ls')
  })
})

describe('tables', () => {
  const kana = `# Kana: Hiragana and Katakana (仮名)

Japanese is written with **three scripts at once**:

| Script | Used for | Example |
|---|---|---|
| **ひらがな (hiragana)** | grammar endings, particles | た**べる**、わたし**は** |
| **カタカナ (katakana)** | foreign loanwords | **コーヒー**、**アメリカ** |
| **漢字 (kanji)** | the meaning-carrying part of most words | **食**べる、**学生** |`

  it('pastes a Markdown table as a real table, keeping rows, columns and bold', () => {
    const doc = new DOMParser().parseFromString(pasted(kana)!, 'text/html')
    expect(doc.querySelector('h1')?.textContent).toBe('Kana: Hiragana and Katakana (仮名)')
    const rows = [...doc.querySelectorAll('tr')].map((tr) => [...tr.querySelectorAll('th, td')].map((c) => c.textContent))
    expect(rows).toEqual([
      ['Script', 'Used for', 'Example'],
      ['ひらがな (hiragana)', 'grammar endings, particles', 'たべる、わたしは'],
      ['カタカナ (katakana)', 'foreign loanwords', 'コーヒー、アメリカ'],
      ['漢字 (kanji)', 'the meaning-carrying part of most words', '食べる、学生'],
    ])
    expect(doc.querySelectorAll('th')).toHaveLength(3)
    expect(doc.querySelector('td strong')?.textContent).toBe('ひらがな (hiragana)')
  })

  it('keeps tables in saved notes when they are shown', () => {
    const html = renderNoteHtml('<table><tbody><tr><th><p>A</p></th></tr><tr><td><p>1</p></td></tr></tbody></table>')
    expect(html).toContain('<table')
    expect(html).toContain('<th')
    expect(html).toContain('<td')
  })
})
