import { marked, Parser, TextRenderer, type Token, type Tokens } from 'marked'

export interface Section {
  /** The heading as plain text. */
  title: string
  /** The whole section, heading included. */
  html: string
}

/**
 * Splits Markdown at its ## headings, so a page can list its topics. `introHtml` is whatever comes
 * before the first one. The HTML is not cleaned: use this only for the app's own text files.
 */
export function splitSections(markdown: string): { introHtml: string; sections: Section[] } {
  const intro: Token[] = []
  const groups: { title: string; tokens: Token[] }[] = []
  for (const token of marked.lexer(markdown, { gfm: true })) {
    if (token.type === 'heading' && token.depth === 2) {
      const title = new Parser().parseInline((token as Tokens.Heading).tokens, new TextRenderer())
      groups.push({ title, tokens: [token] })
    } else {
      (groups.at(-1)?.tokens ?? intro).push(token)
    }
  }
  return {
    introHtml: marked.parser(intro),
    sections: groups.map(({ title, tokens }) => ({ title, html: marked.parser(tokens) })),
  }
}
