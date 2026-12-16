import { Palette } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 35,
  id: "palette",
  title: "Color Palette Generator",
  category: "Color",
  keywords: ["gradient", "shades", "tints", "complementary", "triadic"],
  description: "Build a color scale and export design tokens.",
  modes: ["Create palette"],
  action: "Create palette",
  sample: "#7455e8",
  engine: "color",
  icon: Palette,
} satisfies Tool
