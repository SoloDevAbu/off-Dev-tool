import { Columns2 } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 24,
  id: "textDiff",
  title: "Text Comparison",
  category: "Text",
  keywords: ["diff", "unified", "compare"],
  description: "Compare characters, words or lines.",
  modes: ["Compare"],
  action: "Compare",
  sample: "# Release notes\nVersion 1.2\nFormat code\nLegacy notes\nShip offline\n",
  engine: "text",
  second: "# Release notes\nVersion 1.3\nFormat code\nShip offline\nPreview Markdown\n",
  icon: Columns2,
} satisfies Tool
