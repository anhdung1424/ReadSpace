import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ActionMenu } from './Menu'

describe('ActionMenu', () => {
  it('opens on the first item, moves with arrows, and closes back to its button on Escape', async () => {
    const user = userEvent.setup()
    render(
      <ActionMenu
        label="Thao tác"
        actions={[
          { label: 'Sửa', onSelect: () => {} },
          { label: 'Xoá', tone: 'danger', onSelect: () => {} },
        ]}
      />,
    )
    const button = screen.getByRole('button', { name: 'Thao tác' })
    expect(button).toHaveAttribute('aria-expanded', 'false')

    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menuitem', { name: 'Sửa' })).toHaveFocus()

    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Xoá' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Sửa' })).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
  })

  it('runs the chosen action and closes', async () => {
    const user = userEvent.setup()
    const remove = vi.fn()
    render(<ActionMenu label="Thao tác" actions={[{ label: 'Xoá', onSelect: remove }]} />)
    await user.click(screen.getByRole('button', { name: 'Thao tác' }))
    await user.click(screen.getByRole('menuitem', { name: 'Xoá' }))
    expect(remove).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})
