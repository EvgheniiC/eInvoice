import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { parseInvoice } from '../api/client'
import { buildInvoice } from '../test/fixtures'
import type { InvoiceParseResponse, ValidationIssue } from '../types/invoice'
import { KositValidationPage } from './KositValidationPage'

const KOSIT_OK: ValidationIssue = {
  level: 'info',
  category: 'schema',
  code: 'KOSIT_OK',
  message: 'KoSIT-Validator: Rechnung akzeptiert (Schematron/Schema).',
  explanation: null,
  bt_code: null,
  field: null,
}

vi.mock('../api/client', (): { parseInvoice: ReturnType<typeof vi.fn> } => ({
  parseInvoice: vi.fn(),
}))

describe('KositValidationPage', (): void => {
  it('reports a file that KoSIT accepts', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({
      filename: 'sample.xml',
      validation_issues: [KOSIT_OK],
    })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<KositValidationPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'KoSIT Validator online' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'XRechnung und ZUGFeRD online mit dem offiziellen KoSIT Validator prüfen, ohne Java zu installieren.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Diese Seite' })).toBeInTheDocument()
    expect(screen.getByText(/Nur KoSIT/)).toBeInTheDocument()
    expect(
      screen.getByText(/Hier läuft ausschließlich das offizielle Prüfprogramm der KoSIT/),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was der KoSIT Validator prüft' })).toBeInTheDocument()
    expect(screen.getByText(/XML-Schema/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was mit Ihrer Datei passiert' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Server in Deutschland' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nach der Anfrage gelöscht' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Datenschutzerklärung' })).toHaveAttribute(
      'href',
      '/datenschutz',
    )
    expect(
      screen.queryByText(
        'Mit dem KoSIT Validator online prüfen Sie eine XRechnung oder ZUGFeRD-PDF im Browser. eInvoice startet das offizielle Prüfprogramm der KoSIT gegen Schema und Schematron. Eine Rechnung gilt hier nur als gültig, wenn diese Prüfung abgeschlossen ist und KoSIT sie akzeptiert.',
      ),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Häufige Fragen zum KoSIT Validator' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Was ist der KoSIT Validator?' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    const file: File = new File(['<Invoice/>'], 'sample.xml', { type: 'text/xml' })
    await user.upload(input, file)

    expect(await screen.findByText('KoSIT: Die Rechnung entspricht.')).toBeInTheDocument()
    expect(screen.getByText('Offizielle Prüfung abgeschlossen')).toBeInTheDocument()
    expect(screen.getByText('Entspricht')).toBeInTheDocument()
    expect(screen.getByText('Validator 1.5.0 · XRechnung 3.0')).toBeInTheDocument()
    expect(
      screen.queryByText('KoSIT-Validator: Rechnung akzeptiert (Schematron/Schema).'),
    ).not.toBeInTheDocument()
    expect(parseInvoice).toHaveBeenCalledTimes(1)
  })

  it('reports an e-invoice that fails KoSIT', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({
      status: 'partial',
      message: 'Rechnung gelesen, aber Validierung meldet Fehler.',
      validation_status: 'invalid',
      validation_issues: [
        {
          level: 'error',
          category: 'schema',
          code: 'KOSIT_FAILED',
          message: 'KoSIT-Validator: Rechnung entspricht nicht den Prüfregeln.',
          explanation: null,
          bt_code: null,
          field: null,
        },
      ],
    })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<KositValidationPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['<Invoice/>'], 'bad.xml', { type: 'text/xml' }))

    expect(await screen.findByText('KoSIT: Die Rechnung entspricht nicht.')).toBeInTheDocument()
    expect(screen.getByText('Entspricht nicht')).toBeInTheDocument()
    expect(
      screen.getByText('KoSIT-Validator: Rechnung entspricht nicht den Prüfregeln.'),
    ).toBeInTheDocument()
  })

  it('does not run KoSIT on a plain PDF', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({
      status: 'error',
      message: 'PDF ohne eingebettetes ZUGFeRD/Factur-X XML.',
      filename: 'scan.pdf',
      file_type: 'pdf_unknown',
      validation_status: 'invalid',
      validation_meta: {
        standard_version: null,
        profile: null,
        profile_id: null,
        engine: 'business_rules',
        engine_version: null,
        scenarios_version: null,
        full_check_completed: false,
      },
      validation_issues: [
        {
          level: 'error',
          category: 'schema',
          code: 'NOT_ZUGFERD',
          message: 'Die PDF enthält kein erkennbares eingebettetes Rechnungs-XML.',
          explanation: null,
          bt_code: null,
          field: null,
        },
      ],
    })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<KositValidationPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['%PDF'], 'scan.pdf', { type: 'application/pdf' }))

    expect(await screen.findByText('KoSIT prüft nur E-Rechnungen.')).toBeInTheDocument()
    expect(screen.getByText('Nicht geprüft')).toBeInTheDocument()
    expect(screen.getByText(invoice.message)).toBeInTheDocument()
  })

  it('keeps FAQ answers closed until the question is opened', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    render(<KositValidationPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    const firstQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Was ist der KoSIT Validator?',
    })
    const secondQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Kann ich den KoSIT Validator online nutzen?',
    })

    expect(firstQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')

    await user.click(firstQuestion)
    expect(firstQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByText(
        'Der KoSIT Validator ist das Prüfprogramm der Koordinierungsstelle für IT-Standards. Er prüft XML-Rechnungen gegen Schema und Schematron. Die fachlichen Regeln für XRechnung kommen aus der zugehörigen Prüfkonfiguration.',
      ),
    ).toBeVisible()

    await user.click(secondQuestion)
    expect(firstQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.getByText(
        'Ja. Auf dieser Seite laden Sie die Datei im Browser hoch. Sie müssen Java und den Validator nicht selbst installieren. eInvoice führt die Prüfung auf dem Server aus und zeigt das Ergebnis an.',
      ),
    ).toBeVisible()
  })
})
