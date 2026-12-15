import { KeyRound } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 5,
  id: "jwt",
  title: "JWT Decoder",
  category: "Tokens & IDs",
  keywords: ["claims", "token"],
  description: "Inspect token headers, claims and expiry offline.",
  modes: ["Decode"],
  action: "Decode",
  sample: "eyJhbGciOiAiSFMyNTYiLCAidHlwIjogIkpXVCJ9.eyJzdWIiOiAiZGVtbyIsICJuYW1lIjogIkFsZXgiLCAiaWF0IjogMTcwMDAwMDAwMCwgIm5iZiI6IDE3MDAwMDAwMDAsICJleHAiOiAxNzEwMDAwMDAwfQ.ImV4YW1wbGUi",
  icon: KeyRound,
} satisfies Tool
