import { KeyRound } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 40,
  id: "derive",
  title: "Key Derivation",
  category: "Security",
  keywords: ["pbkdf2", "kdf", "salt", "argon2id"],
  description: "Derive key material with Argon2id or PBKDF2.",
  modes: ["Derive"],
  action: "Derive",
  engine: "crypto",
  icon: KeyRound,
} satisfies Tool
