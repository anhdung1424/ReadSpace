import { useState } from 'react'

import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog'
import { SelectField, TextField } from '@/components/ui/Field'
import { vi } from '@/i18n/vi'
import { ApiError } from '@/services/api-client'
import { toast } from '@/stores/toast-store'
import type { ReadingStatus, UserBook } from '@/types/api'

import { useArchiveUserBook, useUpdateUserBook } from './api'

export const STATUSES: ReadingStatus[] = ['WANT_TO_READ', 'READING', 'COMPLETED', 'PAUSED', 'DROPPED']

/** In lists the label names the book; on the book's own page pass a short `label`. */
export function StatusSelect({ entry, label, hideLabel, className }: { entry: UserBook; label?: string; hideLabel?: boolean; className?: string }) {
  const update = useUpdateUserBook(entry.id)
  return (
    <SelectField
      label={label ?? `${vi.library.changeStatus}: ${entry.book.title}`}
      hideLabel={hideLabel}
      value={entry.status}
      disabled={update.isPending}
      onChange={(e) =>
        update.mutate({ status: e.target.value as ReadingStatus }, { onSuccess: () => toast.success(vi.library.statusUpdated) })
      }
      containerClassName={className}
      className="h-10 text-sm"
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {vi.status[s]}
        </option>
      ))}
    </SelectField>
  )
}

export function ProgressForm({ entry, onDone }: { entry: UserBook; onDone?: () => void }) {
  const update = useUpdateUserBook(entry.id)
  const [page, setPage] = useState(String(entry.current_page))
  const [error, setError] = useState<string>()
  const max = entry.book.page_count

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(page)
    if (!Number.isInteger(n) || n < 0) return setError('Số trang phải là số nguyên không âm.')
    if (max && n > max) return setError(`Số trang không được vượt quá ${max}.`)
    setError(undefined)
    update.mutate(
      { current_page: n },
      {
        onSuccess: () => {
          toast.success(vi.library.progressUpdated)
          onDone?.()
        },
        onError: (err) => setError(err instanceof ApiError ? (err.fieldError('current_page') ?? err.message) : vi.errors.generic),
      },
    )
  }

  return (
    <form onSubmit={submit} noValidate className="flex items-start gap-3">
      <TextField
        label={vi.library.currentPage}
        type="number"
        inputMode="numeric"
        min={0}
        max={max ?? undefined}
        value={page}
        onChange={(e) => setPage(e.target.value)}
        error={error}
        hint={max ? `/ ${max} ${vi.common.pages}` : vi.common.unknownPages}
        containerClassName="w-40"
      />
      <Button type="submit" variant="secondary" loading={update.isPending} className="mt-[27px]">
        {vi.library.updateProgress}
      </Button>
    </form>
  )
}

export function ProgressDialog({ entry, open, onClose }: { entry: UserBook; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={vi.library.progress} description={entry.book.title} size="sm">
      <ProgressForm key={entry.current_page} entry={entry} onDone={onClose} />
    </Dialog>
  )
}

export function ArchiveDialog({
  entry,
  open,
  onClose,
  onArchived,
}: {
  entry: UserBook
  open: boolean
  onClose: () => void
  onArchived?: () => void
}) {
  const archive = useArchiveUserBook()
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title={vi.library.removeTitle}
      description={vi.library.removeBody}
      confirmLabel={vi.library.remove}
      destructive
      loading={archive.isPending}
      onConfirm={() =>
        archive.mutate(entry.id, {
          onSuccess: () => {
            toast.success(vi.library.removed)
            onClose()
            onArchived?.()
          },
          onError: onClose,
        })
      }
    />
  )
}
