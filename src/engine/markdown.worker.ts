import { handle } from './handler'
import { renderMarkdown } from './markdown'
handle(job => renderMarkdown(job.input))
