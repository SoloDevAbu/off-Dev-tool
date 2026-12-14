import { Binary, Braces, CaseSensitive, Fingerprint, ShieldCheck, type LucideIcon } from 'lucide-react'
import Fuse from 'fuse.js'

export interface Entry {
  id: string
  title: string
  icon: LucideIcon
  keywords: string[]
}
export interface Tool extends Entry {
  category: string
  sample?: string
  action: string
  run: (text: string) => string
}

const modules = import.meta.glob<Tool>('./tools/*.tool.ts', { import: 'default', eager: true })
export const tools = Object.values(modules)
export const categories = [...new Set(tools.map(tool => tool.category))]
export const upcoming: Entry[] = [
  { id: 'json', title: 'JSON Tools', icon: Braces, keywords: ['format'] },
  { id: 'text', title: 'Text Tools', icon: CaseSensitive, keywords: ['strings'] },
  { id: 'encoding', title: 'Encoding', icon: Binary, keywords: ['decoding', 'base64'] },
  { id: 'generators', title: 'Generators', icon: Fingerprint, keywords: ['uuid'] },
  { id: 'crypto', title: 'Cryptography', icon: ShieldCheck, keywords: ['hash'] },
]
const catalog = [...tools, ...upcoming]
const index = new Fuse(catalog, { keys: ['title', 'keywords', 'category'], threshold: 0.36 })
export const search = (query: string) => query.trim()
  ? index.search(query.trim()).map(result => result.item)
  : catalog
export const findTool = (id: string) => tools.find(tool => tool.id === id)
