import type { LucideIcon } from 'lucide-react'
import Fuse from 'fuse.js'

export interface Entry {
  id: string
  title: string
  icon: LucideIcon
  keywords: string[]
}
export interface Tool extends Entry {
  category: string
  engine?: 'code' | 'data' | 'text' | 'time' | 'cron' | 'color' | 'crypto'
  sample?: string
  action: string
  description?: string
  order?: number
  modes?: string[]
  second?: string
  run?: (text: string) => string
}

const modules = import.meta.glob<Tool>('./tools/*.tool.ts', { import: 'default', eager: true })
export const tools = Object.values(modules).sort((a, b) => (a.order ?? 100) - (b.order ?? 100))
export const categories = [...new Set(tools.map(tool => tool.category))]
export const grouped = categories.map(category => ({ category, items: tools.filter(tool => tool.category === category) }))
const byId = new Map(tools.map(tool => [tool.id, tool]))
let index: Fuse<Tool> | undefined
const searchIndex = () => index ??= new Fuse(tools, { keys: ['title', 'keywords', 'category'], threshold: 0.36 })
export const search = (query: string) => query.trim()
  ? searchIndex().search(query.trim()).map(result => result.item)
  : tools
export const findTool = (id: string) => byId.get(id)
