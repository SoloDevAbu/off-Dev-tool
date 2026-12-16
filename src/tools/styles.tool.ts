import { PanelsTopLeft } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 16,
  id: "styles",
  title: "HTML & CSS Formatter",
  category: "Formatters",
  keywords: ["scss", "prettier", "minify"],
  description: "Format and minify HTML, CSS and SCSS.",
  modes: ["Format", "Minify"],
  action: "Format",
  sample: "<section class=\"card\"><h2>Atlas</h2><p>Offline tools for developers.</p><button>Open</button></section>",
  engine: "code",
  icon: PanelsTopLeft,
} satisfies Tool
