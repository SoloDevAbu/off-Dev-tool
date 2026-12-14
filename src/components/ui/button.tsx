import type { ComponentProps } from 'react'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const variants = cva('btn inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium disabled:opacity-40', {
  variants: { variant: { primary: 'primary', ghost: 'ghost', outline: 'outline-btn' } },
  defaultVariants: { variant: 'ghost' },
})
type Props = ComponentProps<'button'> & { variant?: 'primary' | 'ghost' | 'outline' }
export function Button({ className, variant, ...props }: Props) {
  return <button type="button" data-slot="button" className={cn(variants({ variant }), className)} {...props} />
}
