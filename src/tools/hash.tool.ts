import { Hash } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  "id": "hash",
  "order": 10,
  "title": "Hash Generator",
  "category": "Security",
  "description": "Calculate and verify text or file checksums.",
  "keywords": [
    "blake3",
    "sha256",
    "md5",
    "digest",
    "sha1"
  ],
  "modes": [
    "Hash"
  ],
  "action": "Hash",
  "sample": "abc",
  icon: Hash,
} satisfies Tool
