import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LegalPage } from './LegalPage'

describe('LegalPage', (): void => {
  it('shows only the Impressum on /impressum', (): void => {
    render(
      <LegalPage pathname="/impressum" onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />,
    )

    expect(screen.getByRole('heading', { name: 'Impressum' })).toBeInTheDocument()
    expect(screen.getByText(/Diensteanbieterin ist Svetlana Costina/)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '1. Verantwortlicher' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Datenschutzerklärung' })).toHaveAttribute(
      'href',
      '/datenschutz',
    )
  })

  it('shows only the Datenschutzerklärung on /datenschutz', (): void => {
    render(
      <LegalPage pathname="/datenschutz" onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />,
    )

    expect(screen.getByRole('heading', { name: 'Datenschutzerklärung' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '1. Verantwortlicher' })).toBeInTheDocument()
    expect(screen.queryByText(/Diensteanbieterin ist Svetlana Costina/)).not.toBeInTheDocument()
    const impressumLinks: HTMLElement[] = screen.getAllByRole('link', { name: 'Impressum' })
    expect(
      impressumLinks.some((link: HTMLElement): boolean => link.getAttribute('href') === '/impressum'),
    ).toBe(true)
  })
})
