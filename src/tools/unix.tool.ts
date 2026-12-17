import { Clock4 } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 30,
  id: "unix",
  title: "Unix Timestamp Converter",
  category: "Date & time",
  keywords: ["epoch", "nano", "micro", "seconds", "milliseconds", "date"],
  description: "Convert an epoch integer or ISO date with nanosecond precision.",
  modes: ["Convert"],
  action: "Convert",
  sample: "1709210096123456789",
  engine: "time",
  icon: Clock4,
} satisfies Tool
