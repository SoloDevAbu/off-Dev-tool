import { Binary } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 3,
  id: "base64",
  title: "Base64",
  category: "Encoding",
  keywords: ["encode", "decode", "binary"],
  description: "Convert UTF-8 text or files to and from Base64.",
  modes: ["Encode", "Decode"],
  action: "Encode",
  sample: "Hello, world! 🌍",
  icon: Binary,
} satisfies Tool
