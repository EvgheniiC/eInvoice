import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TopicPage } from './TopicPage'

describe('TopicPage', (): void => {
  it('links XRechnung und ZUGFeRD prüfen to the KoSIT validator', (): void => {
    render(
      <TopicPage
        pathname="/xrechnung-zugferd-pruefen"
        onNavigate={vi.fn()}
        session={null}
        onLogout={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'XRechnung und ZUGFeRD prüfen' }),
    ).toBeInTheDocument()
    const kositLinks: HTMLElement[] = screen.getAllByRole('link', {
      name: 'KoSIT Validator online',
    })
    expect(kositLinks.length).toBeGreaterThan(1)
    for (const link of kositLinks) {
      expect(link).toHaveAttribute('href', '/kosit-validierung')
    }
  })
})
