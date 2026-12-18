import { FileSignature } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 41,
  id: "signature",
  title: "Digital Signature",
  category: "Security",
  keywords: ["ed25519", "verify", "sign", "keys"],
  description: "Create and strictly verify detached Ed25519 signatures.",
  modes: ["Sign"],
  action: "Sign",
  engine: "crypto",
  icon: FileSignature,
} satisfies Tool
