import { FileCheck2 } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 28,
  id: "schema",
  title: "JSON Schema Validator",
  category: "JSON",
  keywords: ["ajv", "json", "validation"],
  description: "Check local schemas and inspect field errors.",
  modes: ["Validate"],
  action: "Validate",
  sample: "{\n  \"name\": \"Alex\",\n  \"email\": \"alex@example.org\",\n  \"age\": 28\n}",
  engine: "text",
  second: "{\n  \"type\": \"object\",\n  \"properties\": {\n    \"name\": {\n      \"type\": \"string\"\n    },\n    \"email\": {\n      \"type\": \"string\",\n      \"format\": \"email\"\n    },\n    \"age\": {\n      \"type\": \"integer\",\n      \"minimum\": 18\n    }\n  },\n  \"required\": [\n    \"name\",\n    \"email\"\n  ]\n}",
  icon: FileCheck2,
} satisfies Tool
