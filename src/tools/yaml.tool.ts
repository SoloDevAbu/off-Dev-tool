import { FileJson } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 19,
  id: "yaml",
  title: "JSON ↔ YAML",
  category: "Converters",
  keywords: ["converter", "yml"],
  description: "Convert structured data and multiline text.",
  modes: ["JSON → YAML", "YAML → JSON"],
  action: "JSON → YAML",
  sample: "{\"project\":\"Atlas\",\"regions\":[\"Tokyo\",\"Paris\"],\"build\":{\"version\":12,\"offline\":true},\"notes\":\"First line\\nSecond line\"}",
  engine: "data",
  icon: FileJson,
} satisfies Tool
