import type { ComponentProps } from 'react'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-4 disabled:opacity-50',
)

export function Button({ className, ...props }: ComponentProps<'button'>) {
  return <button data-slot="button" className={cn(buttonVariants(), className)} {...props} />
}
