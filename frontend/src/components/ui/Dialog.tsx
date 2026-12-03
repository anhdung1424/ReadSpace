import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

import { vi } from '@/i18n/vi'
import { cn } from '@/lib/format'

import { Button } from './Button'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** 'sheet' slides in from the right edge (detail panels). */
  variant?: 'modal' | 'sheet'
}

/**
 * Native <dialog> with showModal(): the browser provides focus trapping,
 * Escape-to-close, inert background and focus restoration.
 */
export function Dialog({ open, onClose, title, description, children, footer, size = 'md', variant = 'modal' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  // Restore focus to the opener even when the dialog unmounts instead of closing.
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    return () => opener?.focus?.()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className={cn(
        'border border-line bg-surface p-0 text-ink shadow-[0_24px_60px_-20px_rgba(38,35,31,0.35)]',
        variant === 'modal' && 'm-auto w-[calc(100%-2rem)] rounded-[var(--radius-panel)] open:animate-[dialog-in_200ms_var(--ease-out-soft)]',
        variant === 'modal' && size === 'sm' && 'max-w-md',
        variant === 'modal' && size === 'md' && 'max-w-lg',
        variant === 'modal' && size === 'lg' && 'max-w-2xl',
        variant === 'sheet' &&
          'my-0 mr-0 ml-auto h-dvh max-h-dvh w-[min(460px,100%)] rounded-none border-y-0 border-r-0 open:animate-[sheet-in_240ms_var(--ease-out-soft)]',
      )}
    >
      {open && (
        <div className={cn('flex flex-col', variant === 'sheet' ? 'h-full' : 'max-h-[85vh]')}>
          <header className="flex items-start justify-between gap-4 px-6 pt-6">
            <div>
              <h2 id={titleId} className="text-2xl leading-tight">
                {title}
              </h2>
              {description && (
                <p id={descId} className="mt-2 text-[15px] text-ink-muted">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={vi.common.close}
              className="-mt-1 -mr-2 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
            >
              <X className="size-5" aria-hidden />
            </button>
          </header>
          {children && <div className={cn('overflow-y-auto px-6 pt-5 pb-2', variant === 'sheet' && 'flex-1')}>{children}</div>}
          {footer && <footer className="flex flex-wrap justify-end gap-3 px-6 pt-4 pb-6">{footer}</footer>}
          {!footer && <div className="pb-4" />}
        </div>
      )}
    </dialog>
  )
}

interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: ReactNode
  description: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  loading?: boolean
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = vi.common.confirm,
  cancelLabel = vi.common.cancel,
  destructive,
  loading,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} autoFocus>
            {cancelLabel}
          </Button>
          <Button variant={destructive ? 'destructive' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  )
}
