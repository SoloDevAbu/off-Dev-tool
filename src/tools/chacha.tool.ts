import { ShieldCheck } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 39,
  id: "chacha",
  title: "ChaCha20 Encryption",
  category: "Security",
  keywords: ["xchacha20", "poly1305", "decrypt", "jwe"],
  description: "Protect text and files with ChaCha20 or XChaCha20-Poly1305.",
  modes: ["Encrypt"],
  action: "Encrypt",
  engine: "crypto",
  icon: ShieldCheck,
} satisfies Tool
