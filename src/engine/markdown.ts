import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import css from 'highlight.js/lib/languages/css'
import xml from 'highlight.js/lib/languages/xml'
import json from 'highlight.js/lib/languages/json'
import sql from 'highlight.js/lib/languages/sql'
import python from 'highlight.js/lib/languages/python'
import bash from 'highlight.js/lib/languages/bash'
import type { Result } from './tools'

for (const [name, language] of Object.entries({ javascript, typescript, css, xml, json, sql, python, bash }))
  hljs.registerLanguage(name, language)

const renderer = new MarkdownIt({
  html: false, linkify: false,
  highlight(code, lang) {
    if (!lang || !hljs.getLanguage(lang)) return ''
    return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
  },
})
// Resource-bearing elements never reach the browser's HTML parser.
renderer.renderer.rules.image = (tokens, i) => renderer.utils.escapeHtml(tokens[i].content)
renderer.renderer.rules.link_open = renderer.renderer.rules.link_close = () => ''
renderer.core.ruler.after('inline', 'tasks', state => {
  state.tokens.forEach((token, index) => {
    if (token.type !== 'inline' || state.tokens[index - 2]?.type !== 'list_item_open') return
    const first = token.children?.[0]
    if (first?.type === 'text') first.content = first.content.replace(/^\[([ xX])\]\s+/, (_, c) => c === ' ' ? '☐ ' : '☑ ')
  })
})

export function renderMarkdown(input: string): Result {
  if (input.length > 250000) throw new Error('Markdown preview supports up to 250,000 characters.')
  const output = renderer.render(input)
  if (output.length > 1000000 || (output.match(/</g)?.length ?? 0) > 16000)
    throw new Error('Preview too complex. Split the document into sections.')
  return { output, status: 'Live preview · External resources blocked', extension: 'html' }
}
