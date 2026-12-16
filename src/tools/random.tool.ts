import { Dices } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  "id": "random",
  "order": 12,
  "title": "Random String Generator",
  "category": "Generators",
  "description": "Generate secure tokens from a character set.",
  "keywords": [
    "hexadecimal",
    "token"
  ],
  "modes": [
    "Generate"
  ],
  "action": "Generate",
  "sample": "",
  icon: Dices,
} satisfies Tool
