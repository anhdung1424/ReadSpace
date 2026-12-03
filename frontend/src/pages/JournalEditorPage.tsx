import { zodResolver } from '@hookform/resolvers/zod'
import { Lock } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'

import { BackButton } from '@/components/shared/BackButton'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { ErrorState, InlineAlert, Skeleton } from '@/components/ui/Feedback'
import { SelectField } from '@/components/ui/Field'
import { useJournalEntry, useSaveEntry } from '@/features/journal/api'
import { useLibraryOptions } from '@/features/journal/components'
import { vi } from '@/i18n/vi'
import { useDocumentTitle } from '@/lib/hooks'
import { ApiError } from '@/services/api-client'
import { toast } from '@/stores/toast-store'
import type { JournalEntry } from '@/types/api'

const schema = z.object({
  title: z.string().max(200),
  content: z.string().refine((v) => v.trim().length > 0, vi.journal.contentRequired).refine((v) => v.length <= 20000, 'Nội dung quá dài.'),
  user_book_id: z.string(),
})
type Values = z.infer<typeof schema>

function Editor({ entry, defaultBook }: { entry?: JournalEntry; defaultBook?: string }) {
  const navigate = useNavigate()
  const save = useSaveEntry(entry?.id)
  const { options } = useLibraryOptions()
  const savedRef = useRef(false)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: entry?.title ?? '',
      content: entry?.content ?? '',
      user_book_id: entry?.user_book_id ? String(entry.user_book_id) : (defaultBook ?? ''),
    },
  })

  // Unsaved changes are never silently discarded: block in-app navigation…
  const blocker = useBlocker(({ currentLocation, nextLocation }) => isDirty && !savedRef.current && currentLocation.pathname !== nextLocation.pathname)
  // …and warn on tab close / reload.
  useEffect(() => {
    if (!isDirty) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty])

  const autoGrow = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto'
    el.style.height = `${Math.max(el.scrollHeight, 320)}px`
  }
  useEffect(() => {
    if (textareaRef.current) autoGrow(textareaRef.current)
  }, [])

  const onSubmit = handleSubmit((v) =>
    save.mutate(
      { title: v.title.trim(), content: v.content, user_book_id: v.user_book_id ? Number(v.user_book_id) : null },
      {
        onSuccess: (saved) => {
          savedRef.current = true
          toast.success(vi.journal.saved)
          navigate(`/app/journal/${saved.id}`, { replace: true })
        },
        onError: (err) => {
          if (err instanceof ApiError) {
            const msg = err.fieldError('content') ?? err.fieldError('title') ?? err.fieldError('user_book_id')
            if (msg) setError('root', { message: msg })
          }
        },
      },
    ),
  )

  const contentField = register('content')

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <p className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
          <Lock className="size-3.5" aria-hidden /> {vi.journal.private}
        </p>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => navigate(entry ? `/app/journal/${entry.id}` : '/app/journal')}>
            {vi.common.cancel}
          </Button>
          <Button type="submit" loading={save.isPending}>
            {save.isPending ? vi.common.saving : vi.common.save}
          </Button>
        </div>
      </div>

      {errors.root?.message && <InlineAlert tone="error" className="mt-6">{errors.root.message}</InlineAlert>}

      <SelectField label={vi.journal.bookLabel} containerClassName="mt-8 max-w-sm" {...register('user_book_id')}>
        <option value="">{vi.journal.noBook}</option>
        {options.map((ub) => (
          <option key={ub.id} value={ub.id}>
            {ub.book.title}
          </option>
        ))}
        {entry?.user_book && !options.some((o) => o.id === entry.user_book_id) && (
          <option value={entry.user_book.id}>{entry.user_book.book.title}</option>
        )}
      </SelectField>

      <label htmlFor="entry-title" className="sr-only">
        {vi.journal.titleLabel}
      </label>
      <input
        id="entry-title"
        placeholder={vi.journal.titlePlaceholder}
        className="mt-8 w-full border-0 bg-transparent p-0 font-display text-[2.125rem] leading-tight tracking-[-0.02em] placeholder:text-ink-muted/60 focus:ring-0 focus:outline-none sm:text-title"
        maxLength={200}
        {...register('title')}
      />

      <div className="paper mt-6 px-6 py-6 sm:px-10 sm:py-8">
      <label htmlFor="entry-content" className="sr-only">
        {vi.journal.contentLabel}
      </label>
      <textarea
        id="entry-content"
        placeholder={vi.journal.contentPlaceholder}
        aria-invalid={errors.content ? true : undefined}
        aria-describedby={errors.content ? 'content-error' : undefined}
        className="block min-h-80 w-full resize-none border-0 bg-transparent p-0 font-display text-[1.125rem] leading-[1.8] placeholder:text-ink-muted/60 focus:ring-0 focus:outline-none"
        {...contentField}
        ref={(el) => {
          contentField.ref(el)
          textareaRef.current = el
        }}
        onInput={(e) => autoGrow(e.currentTarget)}
      />
      </div>
      {errors.content && (
        <p id="content-error" role="alert" className="mt-2 text-sm text-danger">
          {errors.content.message}
        </p>
      )}

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
        title={vi.journal.unsavedTitle}
        description={vi.journal.unsavedBody}
        confirmLabel={vi.journal.leave}
        cancelLabel={vi.journal.stay}
        destructive
      />
    </form>
  )
}

export default function JournalEditorPage() {
  const { entryId } = useParams()
  const [params] = useSearchParams()
  const id = entryId ? Number(entryId) : undefined
  const existing = useJournalEntry(id ?? Number.NaN)
  useDocumentTitle(id ? vi.common.edit : vi.journal.newEntry)

  return (
    <div className="workspace-page max-w-[820px]">
      <BackButton fallback={id ? `/app/journal/${id}` : '/app/journal'} />
      <h1 className="sr-only">{id ? vi.common.edit : vi.journal.newEntry}</h1>
      <div className="mt-6">
        {id && existing.isPending ? (
          <Skeleton className="h-96 w-full" />
        ) : id && existing.isError ? (
          <ErrorState message={existing.error.message} onRetry={() => void existing.refetch()} />
        ) : (
          <Editor key={existing.data?.id ?? 'new'} entry={id ? existing.data : undefined} defaultBook={params.get('book') ?? undefined} />
        )}
      </div>
    </div>
  )
}
