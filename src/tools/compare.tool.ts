import { GitCompareArrows } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 2,
  id: "compare",
  title: "JSON Compare",
  category: "JSON",
  keywords: ["diff", "changes"],
  description: "Compare values and explore nested changes.",
  modes: ["Compare"],
  action: "Compare",
  sample: "{\n  \"project\": \"Atlas\",\n  \"release\": {\n    \"version\": 1,\n    \"draft\": true,\n    \"theme\": \"dark\"\n  },\n  \"platforms\": [\"Mac\", \"PC\"]\n}",
  second: "{\n  \"project\": \"Atlas\",\n  \"release\": {\n    \"version\": 2,\n    \"stable\": true,\n    \"theme\": \"light\"\n  },\n  \"platforms\": [\"Mac\", \"PC\"]\n}",
  icon: GitCompareArrows,
} satisfies Tool
