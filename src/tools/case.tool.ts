import { CaseSensitive } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 25,
  id: "case",
  title: "Case Converter",
  category: "Text",
  keywords: ["camel", "snake", "pascal", "title", "uppercase"],
  description: "Convert and copy ten naming styles.",
  modes: ["Convert"],
  action: "Convert",
  sample: "Offline developer toolbox",
  engine: "text",
  icon: CaseSensitive,
} satisfies Tool
