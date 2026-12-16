import { Database } from 'lucide-react'
import type { Tool } from '../registry'

export default {
  order: 17,
  id: "sql",
  title: "SQL Formatter",
  category: "Formatters",
  keywords: ["postgresql", "mysql", "sqlite", "mariadb", "sql", "server"],
  description: "Format queries for five SQL dialects.",
  modes: ["Format"],
  action: "Format",
  sample: "select p.name, count(*) as tasks from projects p join tasks t on p.id=t.project_id where t.id in (select id from tasks where status='open') group by p.name order by tasks desc",
  engine: "code",
  icon: Database,
} satisfies Tool
