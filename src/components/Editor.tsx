import { useLayoutEffect, useRef } from 'react'
import { Compartment, EditorState } from '@codemirror/state'
import { Decoration, EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import { json } from '@codemirror/lang-json'
import type { Mark } from '../engine/json'
import { foldGutter, foldKeymap, HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'

import { javascript } from '@codemirror/lang-javascript'
import { css } from '@codemirror/lang-css'
import { sass } from '@codemirror/lang-sass'
import { html } from '@codemirror/lang-html'
import { sql, PostgreSQL, MySQL, SQLite, MariaSQL, MSSQL } from '@codemirror/lang-sql'
import { xml } from '@codemirror/lang-xml'
import { yaml } from '@codemirror/lang-yaml'

const languages: Record<string, () => ReturnType<typeof json>> = {
  Markdown: markdown, JSON: json, JavaScript: javascript, TypeScript: () => javascript({ typescript: true }),
  JSX: () => javascript({ jsx: true }), TSX: () => javascript({ jsx: true, typescript: true }),
  HTML: html, CSS: css, SCSS: sass, XML: xml, YAML: yaml,
  PostgreSQL: () => sql({ dialect: PostgreSQL }), MySQL: () => sql({ dialect: MySQL }),
  SQLite: () => sql({ dialect: SQLite }), MariaDB: () => sql({ dialect: MariaSQL }),
  'SQL Server': () => sql({ dialect: MSSQL }),
}

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.tagName, tags.typeName], color: 'var(--accent)' },
  { tag: [tags.comment, tags.meta], color: 'var(--muted)' },
  { tag: [tags.attributeName, tags.className], color: 'var(--blue)' },
  { tag: tags.propertyName, color: 'var(--blue)' },
  { tag: tags.string, color: 'var(--mint)' },
  { tag: tags.number, color: 'var(--orange)' },
  { tag: [tags.bool, tags.null], color: 'var(--accent)' },
  { tag: tags.heading, color: 'var(--accent)', fontWeight: '600' },
  { tag: tags.strong, color: 'var(--orange)', fontWeight: '600' },
  { tag: [tags.monospace, tags.quote], color: 'var(--mint)' },
  { tag: tags.link, color: 'var(--blue)' },
  { tag: [tags.processingInstruction, tags.contentSeparator], color: 'var(--accent)' },
])
const highlights = new Compartment()
const options = new Compartment()
function extensions(wrap: boolean, numbers: boolean, plain: boolean, syntax: string) {
  return [
    wrap ? EditorView.lineWrapping : [],
    numbers ? lineNumbers() : [],
    languages[syntax] ? [languages[syntax](), foldGutter(), keymap.of(foldKeymap), syntaxHighlighting(colors)] :
      plain ? [] : [markdown(), syntaxHighlighting(colors)],
  ]
}

interface Props {
  syntax?: string
  marks?: Mark[]
  label?: string
  value: string
  onChange?: (text: string) => void
  wrap: boolean
  numbers: boolean
  plain: boolean
}

export function Editor({ syntax = '', marks, label, value, onChange, wrap, numbers, plain }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const initialValue = useRef(value)
  const editor = useRef<EditorView | null>(null)
  const change = useRef(onChange)
  change.current = onChange
  const editable = !!onChange
  useLayoutEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: initialValue.current,
      extensions: [
        options.of([]), highlights.of([]), EditorState.readOnly.of(!editable), EditorView.editable.of(editable),
        EditorView.contentAttributes.of({ 'aria-label': label ?? (editable ? 'Input editor' : 'Output editor'), spellcheck: 'false', tabindex: '0' }),
        editable ? [history(), keymap.of([...defaultKeymap, ...historyKeymap]), placeholder('Type or paste text here…')] : [],
        EditorView.updateListener.of(update => {
          if (update.docChanged) change.current?.(update.state.doc.toString())
        }),
      ],
    })
    editor.current = view
    return () => view.destroy()
  }, [editable, label])
  useLayoutEffect(() => {
    const view = editor.current!
    if (!editable && view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
    }
  }, [value, editable])
  useLayoutEffect(() => {
    editor.current!.dispatch({ effects: options.reconfigure(extensions(wrap, numbers, plain, syntax)) })
  }, [wrap, numbers, plain, syntax])
  useLayoutEffect(() => {
    const view = editor.current!
    const ranges = (marks ?? []).filter(mark => mark.to <= view.state.doc.length).map(mark =>
      Decoration.mark({ class: 'change-' + mark.kind }).range(mark.from, mark.to))
    view.dispatch({ effects: highlights.reconfigure(EditorView.decorations.of(Decoration.set(ranges, true))) })
  }, [marks])
  return <div className="editor" ref={host} />
}
