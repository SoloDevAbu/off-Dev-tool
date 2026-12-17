import { Contrast } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 36,
  id: "contrast",
  title: "Color Contrast Checker",
  category: "Color",
  keywords: ["accessibility", "wcag", "ratio", "AA", "AAA"],
  description: "Check text and interface colors against WCAG 2.2.",
  modes: ["Check"],
  action: "Check",
  sample: "#7455e8",
  engine: "color",
  icon: Contrast,
} satisfies Tool
