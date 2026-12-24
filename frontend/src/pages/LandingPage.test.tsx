import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { REGISTRATION_BENEFITS } from '../content/accountBenefits'
import { buildSession } from '../test/fixtures'
import { LandingPage } from './LandingPage'

vi.mock('../api/client', (): {
  fetchCapabilities: ReturnType<typeof vi.fn>
  recordFunnel: ReturnType<typeof vi.fn>
} => ({
  fetchCapabilities: vi.fn((): Promise<never> => new Promise((): void => undefined)),
  recordFunnel: vi.fn(),
}))

describe('LandingPage', (): void => {
  it('places E-Rechnung aus PDF next to the other hero buttons', (): void => {
    render(
      <LandingPage
        onNavigate={vi.fn()}
        session={buildSession({ is_admin: false })}
        onLogout={vi.fn()}
      />,
    )

    const heroButton = (name: string): HTMLElement =>
      screen
        .getAllByRole('link', { name })
        .find((link: HTMLElement): boolean => link.classList.contains('btn')) as HTMLElement

    const uploadButton: HTMLElement = heroButton('Rechnung hochladen')
    const validationButton: HTMLElement = heroButton('Validierung')
    const kositButton: HTMLElement = heroButton('KoSIT Validator online')
    const createButton: HTMLElement = heroButton('E-Rechnung aus PDF')
    const actions: HTMLElement | null = uploadButton.parentElement

    expect(createButton).toHaveClass('btn', 'btn--secondary')
    expect(createButton).toHaveAttribute('href', '/erstellen')
    expect(actions).toHaveClass('landing-hero__cta')
    expect(validationButton.parentElement).toBe(actions)
    expect(kositButton.parentElement).toBe(actions)
    expect(kositButton).toHaveAttribute('href', '/kosit-validierung')
    expect(createButton.parentElement).toBe(actions)
    expect(
      screen.queryByRole('heading', { name: 'Was die Registrierung bringt' }),
    ).not.toBeInTheDocument()
  })

  it('shows the create button for a guest', (): void => {
    render(<LandingPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    const createLinks: HTMLElement[] = screen.getAllByRole('link', {
      name: 'E-Rechnung aus PDF',
    })
    expect(createLinks.some((link: HTMLElement): boolean => link.classList.contains('btn'))).toBe(
      true,
    )
    const validationLinks: HTMLElement[] = screen.getAllByRole('link', { name: 'Validierung' })
    expect(screen.getByRole('heading', { name: 'Was die Registrierung bringt' })).toBeInTheDocument()
    for (const benefit of REGISTRATION_BENEFITS) {
      expect(screen.getByText(benefit)).toBeInTheDocument()
    }
    expect(validationLinks.length).toBeGreaterThan(0)
    for (const link of validationLinks) {
      expect(link).toHaveAttribute('href', '/erechnung-validation')
    }
    const kositLinks: HTMLElement[] = screen.getAllByRole('link', {
      name: 'KoSIT Validator online',
    })
    expect(kositLinks.length).toBeGreaterThan(0)
    for (const link of kositLinks) {
      expect(link).toHaveAttribute('href', '/kosit-validierung')
    }
    expect(
      kositLinks.some((link: HTMLElement): boolean => link.classList.contains('site-footer__link')),
    ).toBe(true)
  })

  it('shows plan cards and topic cards on the homepage', (): void => {
    render(<LandingPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Free' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Plus' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Team' })).toBeInTheDocument()
    expect(screen.getByText('4,99 €')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Kostenlos prüfen' })).toHaveAttribute('href', '/upload')

    const topicCard: HTMLElement = screen.getByRole('link', { name: /XRechnung öffnen/ })
    expect(topicCard).toHaveClass('landing-topic-card')
    expect(topicCard).toHaveAttribute('href', '/xrechnung-oeffnen')
    expect(screen.getByRole('link', { name: /ZUGFeRD öffnen/ })).toHaveAttribute(
      'href',
      '/zugferd-oeffnen',
    )
  })
})
