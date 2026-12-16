import { FileCode } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 18,
  id: "xml",
  title: "XML Formatter",
  category: "Formatters",
  keywords: ["markup", "validator"],
  description: "Format, minify and validate XML.",
  modes: ["Format", "Minify", "Validate"],
  action: "Format",
  sample: "<catalog xmlns:p=\"urn:projects\"><!-- Current --><p:item id=\"42\"><name>Atlas</name><status>Active</status></p:item></catalog>",
  engine: "data",
  icon: FileCode,
} satisfies Tool
