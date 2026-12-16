import { FileCode2 } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 15,
  id: "script",
  title: "JS & TS Formatter",
  category: "Formatters",
  keywords: ["javascript", "typescript", "jsx", "tsx", "prettier"],
  description: "Format JavaScript, TypeScript, JSX and TSX.",
  modes: ["Format"],
  action: "Format",
  sample: "const projects=[{id:1,name:\"Atlas\"},{id:2,name:\"Orbit\"}];function active(items){return items.filter(item=>item.id>1)}",
  engine: "code",
  icon: FileCode2,
} satisfies Tool
