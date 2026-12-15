import { Braces } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 1,
  id: "json",
  title: "JSON Formatter",
  category: "JSON",
  keywords: ["beautify", "validate", "minify"],
  description: "Format, minify and validate strict JSON.",
  modes: ["Format", "Minify"],
  action: "Format",
  sample: "{\"project\":\"Atlas\",\"version\":1,\"active\":true,\"tags\":[\"desktop\",\"offline\"],\"id\":9007199254740993}",
  icon: Braces,
} satisfies Tool
