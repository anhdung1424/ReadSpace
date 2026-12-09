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

  it('asks Open Library for the size it shows', () => {
    const url = 'https://covers.openlibrary.org/b/id/1-L.jpg'
    const { rerender } = render(<BookCover title="Dune" url={url} size="xs" />)
    const img = () => screen.getByRole('img', { name: 'Bìa sách Dune' })
    expect(img()).toHaveAttribute('src', expect.stringContaining('/1-M.jpg'))
    expect(img()).not.toHaveAttribute('srcset')
    rerender(<BookCover title="Dune" url={url} size="md" />)
    expect(img()).toHaveAttribute('srcset', expect.stringMatching(/1-M\.jpg\S* 1x, \S*1-L\.jpg\S* 2x/))
    rerender(<BookCover title="Dune" url="https://example.com/a.jpg" size="md" />)
    expect(img()).toHaveAttribute('src', 'https://example.com/a.jpg')
    expect(img()).not.toHaveAttribute('srcset')
  })

  it('is hidden from assistive tech when decorative', () => {
    render(<BookCover title="Dune" decorative />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
