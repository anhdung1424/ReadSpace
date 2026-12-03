import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { StatusBadge } from '@/components/shared/Brand'
import { BookCard } from '@/components/shared/BookCard'
import { renderElement } from '@/test/utils'
import type { BookSummary } from '@/types/api'

import { FilterChips, ProgressBar } from './Display'
import { EmptyState } from './Feedback'

const book: BookSummary = {
  id: 7,
  title: 'The Left Hand of Darkness',
  subtitle: '',
  authors: [{ id: 1, name: 'Ursula K. Le Guin' }],
  categories: [{ id: 1, name: 'Khoa học viễn tưởng', slug: 'science-fiction' }],
  cover_url: '',
  page_count: 304,
  language: 'en',
  library_entry: null,
}

describe('BookCard', () => {
  it('shows title, author and metadata, linking to the detail page', () => {
    renderElement(<BookCard book={book} to="/books/7" />)
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', '/books/7')
    expect(screen.getByRole('heading', { name: book.title })).toBeInTheDocument()
    expect(screen.getByText('Ursula K. Le Guin', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('Khoa học viễn tưởng · 304 trang')).toBeInTheDocument()
  })

  it('marks books already in the reader’s library with a text label', () => {
    renderElement(<BookCard book={{ ...book, library_entry: { id: 3, status: 'READING' } }} to="/books/7" />)
    expect(screen.getByText('Đang đọc')).toBeInTheDocument()
  })
})

describe('FilterChips', () => {
  function Harness() {
    const [value, setValue] = useState('ALL')
    return (
      <FilterChips
        label="Trạng thái"
        value={value}
        onChange={setValue}
        options={[
          { value: 'ALL', label: 'Tất cả', count: 3 },
          { value: 'READING', label: 'Đang đọc', count: 1 },
        ]}
      />
    )
  }

  it('exposes a radio group and updates the selection', async () => {
    render(<Harness />)
    const reading = screen.getByRole('radio', { name: /Đang đọc/ })
    expect(screen.getByRole('radio', { name: /Tất cả/ })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(reading)
    expect(reading).toHaveAttribute('aria-checked', 'true')
  })
})

describe('ProgressBar', () => {
  it('clamps and reports progress accessibly', () => {
    render(<ProgressBar value={140} label="Tiến độ" />)
    const bar = screen.getByRole('progressbar', { name: 'Tiến độ' })
    expect(bar).toHaveAttribute('aria-valuenow', '100')
  })
})

describe('StatusBadge', () => {
  it('conveys status in text, not only color', () => {
    render(<StatusBadge status="COMPLETED" />)
    expect(screen.getByText('Đã đọc xong')).toBeInTheDocument()
  })
})

describe('EmptyState', () => {
  it('renders title, body and action', () => {
    render(<EmptyState title="Trống" body="Hãy thêm sách" action={<button type="button">Khám phá</button>} />)
    expect(screen.getByRole('heading', { name: 'Trống' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Khám phá' })).toBeInTheDocument()
  })
})
