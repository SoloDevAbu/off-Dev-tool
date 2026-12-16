import { TableProperties } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 20,
  id: "csv",
  title: "JSON ↔ CSV",
  category: "Converters",
  keywords: ["converter", "tsv", "spreadsheet"],
  description: "Convert records and inspect a table preview.",
  modes: ["JSON → CSV", "CSV → JSON"],
  action: "JSON → CSV",
  sample: "[{\"name\":\"Alex\",\"city\":\"Tokyo\",\"role\":\"Developer\"},{\"name\":\"Zoë\",\"city\":\"Paris\",\"role\":\"Designer\"},{\"name\":\"Mika\",\"city\":\"Osaka\",\"role\":\"Writer\"}]",
  engine: "data",
  icon: TableProperties,
} satisfies Tool
