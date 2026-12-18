import { useLayoutEffect, useRef } from 'react'
import { Compartment, EditorState } from '@codemirror/state'
import { Decoration, EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { json } from '@codemirror/lang-json'
import type { Mark } from '../engine/json'
import { foldGutter, foldKeymap, HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'

async function language(name: string) {
  switch (name) {
    case 'JSON': return json()
    case 'Markdown': return (await import('@codemirror/lang-markdown')).markdown()
    case 'HTML': return (await import('@codemirror/lang-html')).html()
    case 'CSS': return (await import('@codemirror/lang-css')).css()
    case 'SCSS': return (await import('@codemirror/lang-sass')).sass()
    case 'XML': return (await import('@codemirror/lang-xml')).xml()
    case 'YAML': return (await import('@codemirror/lang-yaml')).yaml()
    case 'JavaScript': case 'TypeScript': case 'JSX': case 'TSX':
      return (await import('@codemirror/lang-javascript')).javascript({
        typescript: name === 'TypeScript' || name === 'TSX', jsx: name.endsWith('X'),
      })
    case 'PostgreSQL': case 'MySQL': case 'SQLite': case 'MariaDB': case 'SQL Server': {
      const lib = await import('@codemirror/lang-sql')
      const dialect = name === 'MariaDB' ? lib.MariaSQL : name === 'SQL Server' ? lib.MSSQL : lib[name]
      return lib.sql({ dialect })
    }
  }
}

// Cache only language extensions, never documents, views or selections.
const supports = new Map<string, ReturnType<typeof language>>()
function supportFor(name: string) {
  const cached = supports.get(name)
  if (cached) return cached
  const pending = language(name).catch(error => { supports.delete(name); throw error })
  supports.set(name, pending)
  return pending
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
const grammar = new Compartment()
interface Props {
  syntax?: string
  marks?: Mark[]
  label?: string
  value: string
  onChange?: (text: string) => void
  onLimit: () => void
  wrap: boolean
  numbers: boolean
  plain: boolean
}

export function Editor({ syntax = '', marks, label, value, onChange, onLimit, wrap, numbers, plain }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const currentValue = useRef(value)
  currentValue.current = value
  const editor = useRef<EditorView | null>(null)
  const change = useRef(onChange)
  change.current = onChange
  const limit = useRef(onLimit)
  limit.current = onLimit
  const editable = !!onChange
  useLayoutEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: currentValue.current,
      extensions: [
        options.of([]), grammar.of([]), highlights.of([]), EditorState.readOnly.of(!editable), EditorView.editable.of(editable),
        EditorView.contentAttributes.of({ 'aria-label': label ?? (editable ? 'Input editor' : 'Output editor'), spellcheck: 'false', tabindex: '0' }),
        editable ? [
          EditorState.changeFilter.of(transaction => {
            if (transaction.newDoc.length <= 2097152) return true
            queueMicrotask(() => limit.current())
            return false
          }),
          EditorView.domEventHandlers({
            paste(event, view) {
              // Reject before CodeMirror builds a huge document or undo entry.
              const text = event.clipboardData?.getData('text/plain')
              const { from, to } = view.state.selection.main
              if (text && text.length + view.state.doc.length - (to - from) > 2097152) {
                event.preventDefault()
                limit.current()
                return true
              }
              return false
            },
          }),
          history(), keymap.of([...defaultKeymap, ...historyKeymap]), placeholder('Type or paste text here…')] : [],
        EditorView.updateListener.of(update => {
          if (update.docChanged) change.current?.(update.state.doc.toString())
        }),
      ],
    })
    editor.current = view
    return () => { editor.current = null; view.destroy() }
  }, [editable, label])
  useLayoutEffect(() => {
    const view = editor.current!
    if (!editable && view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
    }
  }, [value, editable])
  useLayoutEffect(() => {
    editor.current!.dispatch({ effects: options.reconfigure([
      wrap ? EditorView.lineWrapping : [], numbers ? lineNumbers() : [],
    ]) })
  }, [wrap, numbers, editable, label])
  useLayoutEffect(() => {
    const view = editor.current!
    let active = true
    const name = syntax || (plain ? '' : 'Markdown')
    void supportFor(name).then(support => {
      if (active) view.dispatch({ effects: grammar.reconfigure(support ?
        [support, foldGutter(), keymap.of(foldKeymap), syntaxHighlighting(colors)] : []) })
    }).catch(() => {
      if (active) view.dispatch({ effects: grammar.reconfigure([]) })
    })
    return () => { active = false }
  }, [plain, syntax, editable, label])
  useLayoutEffect(() => {
    const view = editor.current!
    const ranges = (marks ?? []).filter(mark => mark.to <= view.state.doc.length).map(mark =>
      Decoration.mark({ class: 'change-' + mark.kind }).range(mark.from, mark.to))
    view.dispatch({ effects: highlights.reconfigure(EditorView.decorations.of(Decoration.set(ranges, true))) })
  }, [marks, editable, label])
  return <div className="editor" ref={host} />
}
