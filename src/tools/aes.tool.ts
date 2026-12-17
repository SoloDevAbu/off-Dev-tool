import { LockKeyhole } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 38,
  id: "aes",
  title: "AES Encryption",
  category: "Security",
  keywords: ["aes", "decrypt", "jwe", "gcm"],
  description: "Encrypt or decrypt text and files with AES-256-GCM.",
  modes: ["Encrypt"],
  action: "Encrypt",
  engine: "crypto",
  icon: LockKeyhole,
} satisfies Tool
