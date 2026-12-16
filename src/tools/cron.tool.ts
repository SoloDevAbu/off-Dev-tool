import { CalendarClock } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 32,
  id: "cron",
  title: "Cron Expression Tester",
  category: "Date & time",
  keywords: ["jobs", "scheduler", "timer"],
  description: "Check a schedule and preview the next five runs.",
  modes: ["Test"],
  action: "Test",
  sample: "30 9 * * MON-FRI",
  engine: "cron",
  icon: CalendarClock,
} satisfies Tool
