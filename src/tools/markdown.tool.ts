import { BookOpen } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 29,
  id: "markdown",
  title: "Markdown Editor",
  category: "Text",
  keywords: ["md", "preview", "html"],
  description: "Write Markdown and preview sanitized HTML.",
  modes: ["Preview"],
  action: "Preview",
  sample: "# Sprint notes\n\nBuild **locally** and work offline.\n\n- [x] Review changes\n- [ ] Ship installer\n\n| Platform | Status |\n| --- | --- |\n| Windows | Ready |\n| macOS | Ready |\n\n```js\nconst ready = true;\n```",
  engine: "text",
  icon: BookOpen,
} satisfies Tool
