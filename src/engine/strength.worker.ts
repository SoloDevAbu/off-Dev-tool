import { handle } from './handler'
import { strength } from './strength'
handle(job => strength(job.options.secret))
