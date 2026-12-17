import { Pipette } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 34,
  id: "color",
  title: "Color Converter",
  category: "Color",
  keywords: ["rgb", "hex", "alpha", "hsl", "hsv", "oklch", "cmyk"],
  description: "Convert CSS colors, HSV and approximate CMYK.",
  modes: ["Convert"],
  action: "Convert",
  sample: "#7455e8",
  engine: "color",
  icon: Pipette,
} satisfies Tool
