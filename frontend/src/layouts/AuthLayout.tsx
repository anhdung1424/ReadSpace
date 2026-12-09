import { Suspense } from 'react'
import { Outlet } from 'react-router'

import { BackButton } from '@/components/shared/BackButton'
import { BookCover } from '@/components/shared/BookCover'
import { Logo } from '@/components/shared/Brand'
import { useBookShelf } from '@/features/catalog/api'
import { vi } from '@/i18n/vi'
import { authorNames } from '@/lib/format'

import { PageFallback, SkipLink } from './shared'

function CoverWall() {
  const { data } = useBookShelf('auth-wall', { category: 'classics', page_size: 9 })
  const books = (data?.results ?? []).filter((b) => b.cover_url).slice(0, 9)
  return (
    <div className="grid grid-cols-3 gap-4 xl:gap-5" aria-hidden>
      {books.map((b, i) => (
        <div key={b.id} className={i % 3 === 1 ? 'translate-y-10' : i % 3 === 2 ? 'translate-y-4' : ''}>
          <BookCover title={b.title} author={authorNames(b.authors)} url={b.cover_url} decorative size="sm" />
        </div>
      ))}
    </div>
  )
}

export function AuthLayout() {
  return (
    <div className="grid grid-cols-1 min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <SkipLink />
      <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          <BackButton fallback="/" />
        </div>
        <main id="main" className="flex flex-1 items-center py-12">
          <div className="w-full max-w-[420px]">
            <Suspense fallback={<PageFallback />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
        <p className="text-sm text-ink-muted italic">{vi.brand.tagline}</p>
      </div>
      <aside className="relative hidden overflow-hidden bg-ink lg:block">
        <div className="absolute inset-0 grain opacity-60" aria-hidden />
        <div className="relative flex h-full flex-col justify-between p-14 xl:p-20">
          <p className="max-w-md font-display text-[40px] leading-[1.1] text-paper xl:text-[48px]">
            {vi.brand.taglineVi}
          </p>
          <div className="-mb-40 max-w-lg rotate-[-4deg]">
            <CoverWall />
          </div>
        </div>
      </aside>
    </div>
  )
}
