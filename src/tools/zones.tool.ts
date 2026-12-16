import { Globe2 } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 31,
  id: "zones",
  title: "Timezone Converter",
  category: "Date & time",
  keywords: ["timezone", "city", "DST", "world", "clock", "offset"],
  description: "Compare local times and UTC offsets across cities.",
  modes: ["Convert"],
  action: "Convert",
  sample: "2026-07-15 15:30",
  engine: "time",
  icon: Globe2,
} satisfies Tool
