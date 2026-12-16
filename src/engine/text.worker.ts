import { handle } from './handler'
import { textTool } from './text'
import { renderMarkdown } from './markdown'
import { pathQuery } from './query'

handle(job => job.id === 'markdown' ? renderMarkdown(job.input) :
  job.id === 'path' ? pathQuery(job) : textTool(job))
