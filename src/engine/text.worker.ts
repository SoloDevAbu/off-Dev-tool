import { handle } from './handler'
import { textTool } from './text'
import { pathQuery } from './query'

handle(job => job.id === 'path' ? pathQuery(job) : textTool(job))
