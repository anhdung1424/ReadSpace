import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'

import { cn } from '@/lib/format'

type Variant = 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'inverse'
type Size = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-medium whitespace-nowrap select-none ' +
  'transition-[background-color,color,border-color,transform,box-shadow] duration-200 ease-[var(--ease-out-soft)] ' +
  'active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50'

const variants: Record<Variant, string> = {
  primary: 'bg-clay text-white hover:bg-clay-dark hover:-translate-y-px hover:shadow-[0_10px_18px_-10px_rgb(41_47_39/0.55)]',
  secondary: 'border border-line-strong/60 bg-surface text-ink hover:border-ink hover:bg-white hover:-translate-y-px hover:shadow-[0_10px_18px_-10px_rgb(41_47_39/0.55)]',
  tertiary: 'text-ink hover:bg-surface-muted',
  destructive: 'bg-danger text-white hover:bg-[#8a3f37] hover:-translate-y-px hover:shadow-[0_10px_18px_-10px_rgb(41_47_39/0.55)]',
  inverse: 'bg-paper text-ink hover:bg-white hover:-translate-y-px hover:shadow-[0_10px_18px_-10px_rgb(41_47_39/0.55)]',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-13 px-7 text-base',
}

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', className?: string) {
  return cn(base, variants[variant], sizes[size], className)
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

interface ButtonLinkProps extends LinkProps {
  variant?: Variant
  size?: Size
  icon?: ReactNode
}

export function ButtonLink({ variant = 'primary', size = 'md', icon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClass(variant, size, typeof className === 'string' ? className : undefined)} {...rest}>
      {icon}
      {children}
    </Link>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  children: ReactNode
  tone?: 'default' | 'danger'
}

export function IconButton({ label, children, className, tone = 'default', type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-full transition-colors disabled:opacity-40',
        tone === 'danger' ? 'text-danger hover:bg-danger/10' : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
