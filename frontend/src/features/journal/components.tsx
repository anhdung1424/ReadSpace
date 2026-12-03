import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'

import { BookCover } from '@/components/shared/BookCover'
import { Button, IconButton } from '@/components/ui/Button'
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog'
import { InlineAlert } from '@/components/ui/Feedback'
import { SelectField, TextArea, TextField } from '@/components/ui/Field'
import { useLibrary } from '@/features/library/api'
import { vi } from '@/i18n/vi'
import { authorNames, cn, formatDate } from '@/lib/format'
import { ApiError } from '@/services/api-client'
import { toast } from '@/stores/toast-store'
import type { JournalEntry, Quote } from '@/types/api'

import { useDeleteQuote, useSaveQuote } from './api'

/** The reader's library, for linking notes/quotes to a book. */
export function useLibraryOptions() {
  const { data, isPending } = useLibrary({ ordering: 'title', page_size: 60 })
  return { options: data?.results ?? [], isPending }
}

const quoteSchema = z.object({
  user_book_id: z.string().min(1, vi.journal.quoteBookRequired),
  content: z.string().trim().min(1, vi.journal.quoteRequired).max(2000),
  page_number: z
    .string()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) > 0), 'Số trang phải là số nguyên dương.'),
  personal_note: z.string().max(2000),
})
type QuoteValues = z.infer<typeof quoteSchema>

interface QuoteFormDialogProps {
  open: boolean
  onClose: () => void
  quote?: Quote
  defaultUserBookId?: number
}

/** Mounted only while open, so every opening starts from fresh form state. */
export function QuoteFormDialog(props: QuoteFormDialogProps) {
  return props.open ? <QuoteFormDialogBody {...props} /> : null
}

function QuoteFormDialogBody({ open, onClose, quote, defaultUserBookId }: QuoteFormDialogProps) {
  const save = useSaveQuote(quote?.id)
  const { options, isPending } = useLibraryOptions()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<QuoteValues>({
    resolver: zodResolver(quoteSchema),
    defaultValues: {
      user_book_id: String(quote?.user_book_id ?? defaultUserBookId ?? ''),
      content: quote?.content ?? '',
      page_number: quote?.page_number ? String(quote.page_number) : '',
      personal_note: quote?.personal_note ?? '',
    },
  })

  const onSubmit = handleSubmit((v) =>
    save.mutate(
      {
        user_book_id: Number(v.user_book_id),
        content: v.content.trim(),
        page_number: v.page_number ? Number(v.page_number) : null,
        personal_note: v.personal_note.trim(),
      },
      {
        onSuccess: () => {
          toast.success(vi.journal.quoteSaved)
          onClose()
        },
        onError: (err) => {
          if (err instanceof ApiError) {
            for (const f of ['page_number', 'content', 'user_book_id'] as const) {
              const msg = err.fieldError(f)
              if (msg) setError(f, { message: msg })
            }
          }
        },
      },
    ),
  )

  const lockedBook = Boolean(defaultUserBookId && !quote)
  const noLibrary = !isPending && options.length === 0

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={quote ? vi.common.edit : vi.journal.newQuote}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {vi.common.cancel}
          </Button>
          <Button type="submit" form="quote-form" loading={save.isPending} disabled={noLibrary}>
            {vi.common.save}
          </Button>
        </>
      }
    >
      {noLibrary ? (
        <InlineAlert>{vi.journal.needLibrary}</InlineAlert>
      ) : (
        <form id="quote-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <SelectField label={vi.journal.bookLabel} error={errors.user_book_id?.message} disabled={lockedBook} {...register('user_book_id')}>
            <option value="">—</option>
            {options.map((ub) => (
              <option key={ub.id} value={ub.id}>
                {ub.book.title}
              </option>
            ))}
          </SelectField>
          <TextArea
            label={vi.journal.quoteLabel}
            placeholder={vi.journal.quotePlaceholder}
            error={errors.content?.message}
            className="font-display text-[17px]"
            rows={4}
            {...register('content')}
          />
          <TextField
            label={vi.journal.pageLabel}
            optional
            type="number"
            inputMode="numeric"
            min={1}
            error={errors.page_number?.message}
            containerClassName="w-32"
            {...register('page_number')}
          />
          <TextArea label={vi.journal.noteLabel} optional placeholder={vi.journal.notePlaceholder} rows={3} {...register('personal_note')} />
        </form>
      )}
    </Dialog>
  )
}

export function QuoteBlock({ quote, showBook = true, className }: { quote: Quote; showBook?: boolean; className?: string }) {
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const del = useDeleteQuote()
  return (
    <figure className={cn('group relative border-l-2 border-clay py-1 pl-6', className)}>
      <blockquote className="font-display text-[1.25rem] leading-[1.5] text-ink italic sm:text-[1.375rem]">{quote.content}</blockquote>
      <figcaption className="mt-4 text-small text-ink-muted">
        {showBook && (
          <Link to={`/app/library/${quote.user_book.id}`} className="font-medium text-ink hover:text-clay-dark">
            {quote.user_book.book.title}
          </Link>
        )}
        {quote.page_number && <span>{showBook ? ' · ' : ''}tr. {quote.page_number}</span>}
      </figcaption>
      {quote.personal_note && (
        <p className="mt-3 max-w-prose border-t border-line pt-3 text-[15px] whitespace-pre-line text-ink/85">{quote.personal_note}</p>
      )}
      <div className="mt-2 flex gap-1 sm:absolute sm:top-0 sm:right-0 sm:mt-0 sm:opacity-0 sm:transition-opacity sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        <IconButton label={`${vi.common.edit} trích dẫn`} onClick={() => setEditing(true)}>
          <Pencil className="size-4" aria-hidden />
        </IconButton>
        <IconButton label={`${vi.common.delete} trích dẫn`} tone="danger" onClick={() => setDeleting(true)}>
          <Trash2 className="size-4" aria-hidden />
        </IconButton>
      </div>
      <QuoteFormDialog open={editing} onClose={() => setEditing(false)} quote={quote} />
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={vi.journal.deleteQuoteTitle}
        description={vi.journal.deleteBody}
        confirmLabel={vi.common.delete}
        destructive
        loading={del.isPending}
        onConfirm={() =>
          del.mutate(quote.id, {
            onSuccess: () => {
              toast.success(vi.journal.quoteDeleted)
              setDeleting(false)
            },
          })
        }
      />
    </figure>
  )
}

export function entryPreview(entry: JournalEntry): { title: string; excerpt: string } {
  const lines = entry.content.trim().split(/\n+/)
  if (entry.title) return { title: entry.title, excerpt: entry.content.trim() }
  return { title: lines[0].slice(0, 90) || vi.journal.untitled, excerpt: lines.slice(1).join(' ') }
}

/** One entry in the journal index: date column, title + excerpt, and the linked book's cover. */
export function JournalEntryPreview({ entry, timeZone }: { entry: JournalEntry; timeZone: string }) {
  const { title, excerpt } = entryPreview(entry)
  const book = entry.user_book?.book
  const author = book ? authorNames(book.authors) : ''
  return (
    <article className="group float-row -mx-4 grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-5 border-b border-line/80 px-4 py-7 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:gap-x-8">
      <time dateTime={entry.created_at} className="flex flex-col pt-1">
        <span className="tabular font-display text-[2rem] leading-none tracking-[-0.02em]">
          {formatDate(entry.created_at, timeZone, { day: '2-digit', month: undefined, year: undefined })}
        </span>
        <span className="mt-1.5 text-[11px] font-medium tracking-[0.12em] text-ink-muted uppercase">
          {formatDate(entry.created_at, timeZone, { weekday: 'short', day: undefined, month: undefined, year: undefined })}
        </span>
      </time>
      <div className="min-w-0">
        <h3 className="font-display text-[1.3125rem] leading-snug tracking-[-0.01em]">
          <Link to={`/app/journal/${entry.id}`} className="after:absolute after:inset-0 group-hover:text-clay-dark">
            {title}
          </Link>
        </h3>
        {excerpt && <p className="mt-2 line-clamp-3 max-w-[62ch] text-[15px] leading-relaxed text-ink/80">{excerpt}</p>}
        {book && (
          <p className="mt-3 truncate text-caption text-ink-muted">
            <span className="font-medium text-ink/85">{book.title}</span>
            {author && <span> · {author}</span>}
          </p>
        )}
      </div>
      {book && (
        <div className="hidden w-16 self-start sm:block" aria-hidden>
          <BookCover title={book.title} url={book.cover_url} size="sm" decorative />
        </div>
      )}
    </article>
  )
}
