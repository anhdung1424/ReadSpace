import { BookmarkPlus, Timer } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { StatusBadge } from '@/components/shared/Brand'
import { Button, ButtonLink, buttonClass } from '@/components/ui/Button'
import { SelectField } from '@/components/ui/Field'
import { useAddToLibrary } from '@/features/library/api'
import { vi } from '@/i18n/vi'
import { ApiError } from '@/services/api-client'
import { useAuthStore } from '@/stores/auth-store'
import { toast } from '@/stores/toast-store'
import type { BookSummary, ReadingStatus } from '@/types/api'

const INITIAL_STATUSES: ReadingStatus[] = ['WANT_TO_READ', 'READING', 'COMPLETED']

export function AddToLibrary({ book }: { book: BookSummary }) {
  const authed = useAuthStore((s) => s.status === 'authenticated')
  const location = useLocation()
  const navigate = useNavigate()
  const add = useAddToLibrary()
  const [status, setStatus] = useState<ReadingStatus>('WANT_TO_READ')
  const [justAdded, setJustAdded] = useState(false)

  if (!authed) {
    const next = encodeURIComponent(`/books/${book.id}`)
    return (
      <Button size="lg" icon={<BookmarkPlus className="size-4.5" aria-hidden />} onClick={() => navigate(`/login?next=${next}&intent=save`)}>
        {vi.book.addToLibrary}
      </Button>
    )
  }

  if (book.library_entry) {
    const entry = book.library_entry
    const canRead = entry.status === 'READING' || entry.status === 'WANT_TO_READ' || entry.status === 'PAUSED'
    return (
      <div className="flex flex-col gap-4">
        <p className="inline-flex items-center gap-2.5 text-small text-ink-muted" aria-live="polite">
          {justAdded ? vi.book.added : vi.book.inLibrary}
          <StatusBadge status={entry.status} />
        </p>
        <div className="flex flex-wrap gap-3">
          {canRead && (
            <ButtonLink to={`/app/reading?book=${entry.id}`} icon={<Timer className="size-4" aria-hidden />}>
              {entry.status === 'READING' ? vi.library.continueReading : vi.library.startReading}
            </ButtonLink>
          )}
          <Link to={`/app/library/${entry.id}`} className={buttonClass(canRead ? 'secondary' : 'primary')}>
            {vi.book.openRecord}
          </Link>
        </div>
      </div>
    )
  }

  const onAdd = () =>
    add.mutate(
      { book_id: book.id, status },
      {
        onSuccess: (entry) => {
          setJustAdded(true)
          toast.success(vi.book.added)
          if (!location.pathname.startsWith('/app')) navigate(`/app/library/${entry.id}`)
        },
        onError: (err) => {
          if (err instanceof ApiError && err.code === 'already_in_library') toast.info(vi.book.alreadyAdded)
        },
      },
    )

  return (
    <div className="flex flex-wrap items-end gap-3">
      <SelectField
        label={vi.book.initialStatus}
        value={status}
        onChange={(e) => setStatus(e.target.value as ReadingStatus)}
        containerClassName="w-48"
      >
        {INITIAL_STATUSES.map((s) => (
          <option key={s} value={s}>
            {vi.status[s]}
          </option>
        ))}
      </SelectField>
      <Button icon={<BookmarkPlus className="size-4.5" aria-hidden />} onClick={onAdd} loading={add.isPending}>
        {add.isPending ? vi.book.adding : vi.book.addToLibrary}
      </Button>
    </div>
  )
}
