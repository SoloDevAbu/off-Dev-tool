import { Regex } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 23,
  id: "regex",
  title: "Regex Playground",
  category: "Text",
  keywords: ["regexp", "regular", "expression", "find", "replace"],
  description: "Test patterns, inspect groups and preview replacements.",
  modes: ["Matches", "Replace"],
  action: "Matches",
  sample: "Open tickets\nDEV-104  Update docs\nAPI-208  Add tests\nDEV-312  Review build",
  engine: "text",
  icon: Regex,
} satisfies Tool
