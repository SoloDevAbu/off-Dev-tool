import { useLayoutEffect, useRef } from 'react'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'

const colors = HighlightStyle.define([
  { tag: tags.heading, color: 'var(--accent)', fontWeight: '600' },
  { tag: tags.strong, color: 'var(--orange)', fontWeight: '600' },
  { tag: [tags.monospace, tags.quote], color: 'var(--mint)' },
  { tag: tags.link, color: 'var(--blue)' },
  { tag: [tags.processingInstruction, tags.contentSeparator], color: 'var(--accent)' },
])
const options = new Compartment()
function extensions(wrap: boolean, numbers: boolean, plain: boolean) {
  return [
    wrap ? EditorView.lineWrapping : [],
    numbers ? lineNumbers() : [],
    plain ? [] : [markdown(), syntaxHighlighting(colors)],
  ]
}

interface Props {
  value: string
  onChange?: (text: string) => void
  wrap: boolean
  numbers: boolean
  plain: boolean
}

export function Editor({ value, onChange, wrap, numbers, plain }: Props) {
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
        options.of([]), EditorState.readOnly.of(!editable), EditorView.editable.of(editable),
        EditorView.contentAttributes.of({ 'aria-label': editable ? 'Input editor' : 'Output editor', spellcheck: 'false', tabindex: '0' }),
        editable ? [history(), keymap.of([...defaultKeymap, ...historyKeymap]), placeholder('Type or paste text here…')] : [],
        EditorView.updateListener.of(update => {
          if (update.docChanged) change.current?.(update.state.doc.toString())
        }),
      ],
    })
    editor.current = view
    return () => view.destroy()
  }, [editable])
  useLayoutEffect(() => {
    const view = editor.current!
    if (view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
    }
  }, [value])
  useLayoutEffect(() => {
    editor.current!.dispatch({ effects: options.reconfigure(extensions(wrap, numbers, plain)) })
  }, [wrap, numbers, plain])
  return <div className="editor" ref={host} />
}
