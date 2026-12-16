import { Table2 } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  "id": "mock",
  "order": 13,
  "title": "Mock Data Generator",
  "category": "Generators",
  "description": "Build reproducible test records by locale.",
  "keywords": [
    "faker",
    "csv",
    "names"
  ],
  "modes": [
    "Generate"
  ],
  "action": "Generate",
  "sample": "",
  icon: Table2,
} satisfies Tool
