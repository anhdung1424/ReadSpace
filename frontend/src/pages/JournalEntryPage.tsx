import { Lock, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { BackButton } from '@/components/shared/BackButton'
import { BookCover } from '@/components/shared/BookCover'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { useUserTimeZone } from '@/features/auth/api'
import { useDeleteEntry, useJournalEntry } from '@/features/journal/api'
import { entryPreview } from '@/features/journal/components'
import { vi } from '@/i18n/vi'
import { authorNames, formatDate, formatDateTime } from '@/lib/format'
import { useDocumentTitle } from '@/lib/hooks'
import { ApiError } from '@/services/api-client'
import { toast } from '@/stores/toast-store'

import { NotFoundPage } from './SystemPages'

export default function JournalEntryPage() {
  const id = Number(useParams().entryId)
  const navigate = useNavigate()
  const tz = useUserTimeZone()
  const { data: entry, isPending, isError, error, refetch } = useJournalEntry(id)
  const del = useDeleteEntry()
  const [confirm, setConfirm] = useState(false)
  useDocumentTitle(entry ? entryPreview(entry).title : vi.journal.title)

  if (isError && error instanceof ApiError && error.status === 404) return <NotFoundPage />

  return (
    <div className="workspace-page max-w-[820px]">
      <BackButton fallback="/app/journal" />
      {isPending ? (
        <div className="mt-10" aria-hidden>
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="mt-6 h-48 w-full" />
        </div>
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : (
        <article className="mt-10">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
            <time dateTime={entry.created_at} className="first-letter:uppercase">
              {formatDate(entry.created_at, tz, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </time>
            {entry.updated_at !== entry.created_at && new Date(entry.updated_at).getTime() - new Date(entry.created_at).getTime() > 60_000 && (
              <span>· {vi.journal.edited} {formatDateTime(entry.updated_at, tz)}</span>
            )}
            <span className="inline-flex items-center gap-1">
              · <Lock className="size-3.5" aria-hidden /> {vi.journal.private}
            </span>
          </p>
          <h1 className="mt-4 text-[2.25rem] leading-[1.1] tracking-[-0.02em] sm:text-title">{entry.title || vi.journal.untitled}</h1>

          {entry.user_book && (
            <Link to={`/app/library/${entry.user_book.id}`} className="mt-6 inline-flex items-center gap-3 rounded-[var(--radius-control)] py-1 pr-3 hover:bg-surface">
              <BookCover title={entry.user_book.book.title} url={entry.user_book.book.cover_url} size="xs" className="w-9" decorative />
              <span>
                <span className="block text-[15px] font-medium">{entry.user_book.book.title}</span>
                <span className="block text-[13px] text-ink-muted">{authorNames(entry.user_book.book.authors)}</span>
              </span>
            </Link>
          )}

          {/* Plain text rendering: never inject HTML from user content. */}
          <div className="mt-10 max-w-[64ch] border-t border-line pt-10 font-display text-[1.1875rem] leading-[1.85] whitespace-pre-wrap text-ink/90">
            {entry.content}
          </div>

          <div className="mt-14 flex flex-wrap gap-3 border-t border-line pt-6">
            <ButtonLink to={`/app/journal/${entry.id}/edit`} variant="secondary" icon={<Pencil className="size-4" aria-hidden />}>
              {vi.common.edit}
            </ButtonLink>
            <Button variant="tertiary" className="text-danger hover:bg-danger/10" icon={<Trash2 className="size-4" aria-hidden />} onClick={() => setConfirm(true)}>
              {vi.common.delete}
            </Button>
          </div>
          <ConfirmDialog
            open={confirm}
            onClose={() => setConfirm(false)}
            title={vi.journal.deleteTitle}
            description={vi.journal.deleteBody}
            confirmLabel={vi.common.delete}
            destructive
            loading={del.isPending}
            onConfirm={() =>
              del.mutate(entry.id, {
                onSuccess: () => {
                  toast.success(vi.journal.deleted)
                  navigate('/app/journal', { replace: true })
                },
              })
            }
          />
        </article>
      )}
    </div>
  )
}
