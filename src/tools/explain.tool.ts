import { CalendarDays } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 33,
  id: "explain",
  title: "Cron Expression Explainer",
  category: "Date & time",
  keywords: ["schedule", "jobs", "describe"],
  description: "Read a schedule and explore each field.",
  modes: ["Explain"],
  action: "Explain",
  sample: "0 */15 8-17 * * MON-FRI",
  engine: "cron",
  icon: CalendarDays,
} satisfies Tool
