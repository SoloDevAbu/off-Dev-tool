import { FileKey } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  "id": "hmac",
  "order": 11,
  "title": "HMAC Generator",
  "category": "Security",
  "description": "Sign messages and verify signatures locally.",
  "keywords": [
    "signature",
    "authentication"
  ],
  "modes": [
    "Sign"
  ],
  "action": "Sign",
  "sample": "The quick brown fox jumps over the lazy dog",
  icon: FileKey,
} satisfies Tool
