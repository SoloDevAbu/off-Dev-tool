import { KeyRound } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  "id": "password",
  "order": 8,
  "title": "Password Generator",
  "category": "Security",
  "description": "Create secure passwords with custom rules.",
  "keywords": [
    "random",
    "entropy"
  ],
  "modes": [
    "Generate"
  ],
  "action": "Generate",
  "sample": "",
  icon: KeyRound,
} satisfies Tool
