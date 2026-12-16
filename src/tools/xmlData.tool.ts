import { FileSymlink } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 21,
  id: "xmlData",
  title: "JSON ↔ XML",
  category: "Converters",
  keywords: ["converter", "attributes"],
  description: "Map elements, attributes and namespaces.",
  modes: ["JSON → XML", "XML → JSON"],
  action: "JSON → XML",
  sample: "{\"catalog\":{\"item\":[{\"@_id\":\"101\",\"name\":\"Atlas\"},{\"@_id\":\"102\",\"name\":\"Orbit\"}]}}",
  engine: "data",
  icon: FileSymlink,
} satisfies Tool
