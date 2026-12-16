import { handle } from './handler'
import { mock } from './mock'
handle(job => mock(job.options))
