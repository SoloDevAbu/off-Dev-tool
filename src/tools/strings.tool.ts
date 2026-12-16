import { ListFilter } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 26,
  id: "strings",
  title: "String Manipulation",
  category: "Text",
  keywords: ["sort", "trim", "shuffle", "count", "find", "replace"],
  description: "Clean, sort and transform text lines.",
  modes: ["Remove duplicates", "Remove empty lines", "Sort A–Z", "Sort Z–A", "Reverse lines", "Trim lines", "Shuffle lines", "Find and replace", "Normalize spaces", "Add prefix and suffix", "Number lines"],
  action: "Remove duplicates",
  sample: "Tokyo\nParis\nTokyo\nBerlin\nParis\nOsaka",
  engine: "text",
  icon: ListFilter,
} satisfies Tool
