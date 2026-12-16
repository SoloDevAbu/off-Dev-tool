import { Route } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 27,
  id: "path",
  title: "JSONPath Tester",
  category: "JSON",
  keywords: ["query", "filter", "json", "path"],
  description: "Query JSON using standard JSONPath expressions.",
  modes: ["Query"],
  action: "Query",
  sample: "{\n  \"books\": [\n    { \"title\": \"Atlas\", \"price\": 18 },\n    { \"title\": \"Orbit\", \"price\": 9 }\n  ]\n}",
  engine: "text",
  icon: Route,
} satisfies Tool
