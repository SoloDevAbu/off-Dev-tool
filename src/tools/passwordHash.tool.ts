import { Fingerprint } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 37,
  id: "passwordHash",
  title: "Password Hashing",
  category: "Security",
  keywords: ["argon2id", "bcrypt", "salt", "verify"],
  description: "Create and verify Argon2id or legacy bcrypt hashes.",
  modes: ["Hash"],
  action: "Hash",
  engine: "crypto",
  icon: Fingerprint,
} satisfies Tool
