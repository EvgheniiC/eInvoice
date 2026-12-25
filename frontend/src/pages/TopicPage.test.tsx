import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TopicPage } from './TopicPage'

describe('TopicPage', (): void => {
  it('renders a remaining topic page with the upload action', (): void => {
    render(
      <TopicPage
        pathname="/zugferd-oeffnen"
        onNavigate={vi.fn()}
        session={null}
        onLogout={vi.fn()}
      />,
    )

    expect(screen.getByRole('heading', { name: 'ZUGFeRD öffnen' })).toBeInTheDocument()
    const uploadLinks: HTMLElement[] = screen.getAllByRole('link', {
      name: 'Rechnung hochladen',
    })
    expect(uploadLinks.length).toBeGreaterThan(1)
    for (const link of uploadLinks) {
      expect(link).toHaveAttribute('href', '/upload')
    }
    expect(screen.getByRole('link', { name: 'XRechnung und ZUGFeRD prüfen' })).toHaveAttribute(
      'href',
      '/xrechnung-zugferd-pruefen',
    )
  })
})
