import { ListOrdered } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  "id": "ulid",
  "order": 7,
  "title": "ULID Generator",
  "category": "Tokens & IDs",
  "description": "Generate sortable IDs and read timestamps.",
  "keywords": [
    "monotonic",
    "timestamp"
  ],
  "modes": [
    "Generate",
    "Validate"
  ],
  "action": "Generate",
  "sample": "01ARZ3NDEKTSV4RRFFQ69G5FAV",
  icon: ListOrdered,
} satisfies Tool
