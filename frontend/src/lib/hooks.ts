import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(id)
  }, [value, delay])
  return debounced
}

/** Catalog pages exist publicly and inside the workspace; links follow the current context. */
export function useBookBasePath(): string {
  const { pathname } = useLocation()
  return pathname.startsWith('/app') ? '/app/books' : '/books'
}

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · ReadSpace` : 'ReadSpace'
  }, [title])
}
