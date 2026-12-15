import { Link2 } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 4,
  id: "url",
  title: "URL Encoder",
  category: "Encoding",
  keywords: ["decode", "parse", "query"],
  description: "Encode components, decode links and inspect parameters.",
  modes: ["Encode component", "Decode component", "Encode URL", "Decode URL", "Parse URL"],
  action: "Encode component",
  sample: "https://example.com/docs?q=hello%20world&lang=en&lang=fr#intro",
  icon: Link2,
} satisfies Tool
