import { Fingerprint } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 6,
  id: "uuid",
  title: "UUID Generator",
  category: "Tokens & IDs",
  keywords: ["guid", "v1", "v4", "v7"],
  description: "Generate and validate UUIDs in batches.",
  modes: ["Generate", "Validate"],
  action: "Generate",
  sample: "550e8400-e29b-41d4-a716-446655440000",
  icon: Fingerprint,
} satisfies Tool
