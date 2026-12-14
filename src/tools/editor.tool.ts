import { SquareTerminal } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  id: 'editor',
  title: 'Text Workspace',
  category: 'Workspace',
  icon: SquareTerminal,
  keywords: ['editor', 'scratchpad', 'markdown', 'plain text'],
  action: 'Send to output',
  sample: `# Project notes

Draft in **plain text**
or \`Markdown\`.

## Checklist

- Draft release notes
- Review the changes
- Share the final copy

## Reminder

> Saved only on export.`,
  run: (text: string) => text,
} satisfies Tool
