import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { BookCover } from './BookCover'

describe('BookCover', () => {
  it('renders the designed placeholder when there is no cover URL', () => {
    render(<BookCover title="Số đỏ" author="Vũ Trọng Phụng" />)
    expect(screen.getByRole('img', { name: 'Bìa sách Số đỏ' })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Bìa sách Số đỏ' })?.tagName).toBe('DIV')
  })

  it('falls back to the placeholder instead of a broken image', () => {
    render(<BookCover title="Dune" url="https://covers.openlibrary.org/b/id/1-L.jpg" />)
    const img = screen.getByRole('img', { name: 'Bìa sách Dune' })
    expect(img.tagName).toBe('IMG')
    // Asks Open Library for a 404 instead of a 1×1 placeholder
    expect(img).toHaveAttribute('src', expect.stringContaining('default=false'))
    fireEvent.error(img)
    const fallback = screen.getByRole('img', { name: 'Bìa sách Dune' })
    expect(fallback.tagName).toBe('DIV')
  })

  it('is hidden from assistive tech when decorative', () => {
    render(<BookCover title="Dune" decorative />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
