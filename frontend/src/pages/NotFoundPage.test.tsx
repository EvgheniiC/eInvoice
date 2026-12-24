import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { NotFoundPage } from './NotFoundPage'

describe('NotFoundPage', (): void => {
  it('tells the visitor that the address does not exist', (): void => {
    render(<NotFoundPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Startseite' })).toHaveAttribute('href', '/')
  })
})
