import { Ampersand } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 22,
  id: "entities",
  title: "HTML Entities",
  category: "Converters",
  keywords: ["encoder", "decoder", "hexadecimal", "decimal", "named"],
  description: "Encode or decode Unicode and HTML entities.",
  modes: ["Encode", "Decode"],
  action: "Encode",
  sample: "<p title=\"Café\">Tom & Jerry © 2026 🌍</p>",
  engine: "data",
  icon: Ampersand,
} satisfies Tool
