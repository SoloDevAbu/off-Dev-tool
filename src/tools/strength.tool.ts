import { ShieldCheck } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  "id": "strength",
  "order": 9,
  "title": "Password Strength Checker",
  "category": "Security",
  "description": "Estimate guessability and spot patterns.",
  "keywords": [
    "entropy",
    "zxcvbn"
  ],
  "modes": [
    "Analyze"
  ],
  "action": "Analyze",
  "sample": "password123",
  icon: ShieldCheck,
} satisfies Tool
