import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { parseInvoice } from '../api/client'
import { buildInvoice } from '../test/fixtures'
import type { InvoiceParseResponse, ValidationIssue } from '../types/invoice'
import { XrechnungOpenPage } from './XrechnungOpenPage'

vi.mock('../api/client', (): Record<string, ReturnType<typeof vi.fn>> => ({
  parseInvoice: vi.fn(),
  exportInvoice: vi.fn(),
  downloadAccountantPackage: vi.fn(),
  downloadValidationReport: vi.fn(),
  downloadViewPdf: vi.fn(),
}))

describe('XrechnungOpenPage', (): void => {
  it('shows the same check layout as the validation page', (): void => {
    render(<XrechnungOpenPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'XRechnung öffnen' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'XRechnung-XML hochladen und als lesbare Rechnung öffnen: Nummer, Betrag, Fälligkeit und IBAN.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Diese Seite' })).toBeInTheDocument()
    expect(screen.getByText(/Zwei Schritte/)).toBeInTheDocument()
    expect(
      screen.getByText(/Zuerst die XRechnung lesen, danach Nummer, Parteien, Positionen, Steuer und IBAN/),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was das Öffnen umfasst' })).toBeInTheDocument()
    expect(screen.getByText(/Nummer, Beträge, Parteien, Positionen und IBAN/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was mit Ihrer Datei passiert' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Server in Deutschland' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nach der Anfrage gelöscht' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Datenschutzerklärung' })).toHaveAttribute(
      'href',
      '/datenschutz',
    )
    expect(
      screen.queryByText(
        'Eine XRechnung ist eine XML-Datei (UBL Invoice, UBL CreditNote oder UN/CEFACT CII), kein normales PDF. Viele Programme zeigen die Datei nur als Text.',
      ),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Häufige Fragen zum Öffnen einer XRechnung' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Was macht die Seite XRechnung öffnen?' }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows the readable invoice after a successful upload', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({ filename: 'sample.xml' })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<XrechnungOpenPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['<Invoice/>'], 'sample.xml', { type: 'text/xml' }))

    expect(await screen.findByText('Kann verarbeitet werden')).toBeInTheDocument()
    expect(screen.getByText('2025/10294')).toBeInTheDocument()
    expect(screen.getAllByText('KMLZ Rechtsanwaltsges. mbH').length).toBeGreaterThan(0)
    expect(parseInvoice).toHaveBeenCalledTimes(1)
  })

  it('shows an error when the file cannot be read as an e-invoice', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const issue: ValidationIssue = {
      level: 'error',
      category: 'schema',
      code: 'NOT_ZUGFERD',
      message: 'Die XML-Datei enthält keine erkennbare XRechnung.',
      explanation: null,
      bt_code: null,
      field: null,
    }
    const invoice: InvoiceParseResponse = buildInvoice({
      status: 'error',
      message: 'Die Datei ist keine lesbare XRechnung.',
      filename: 'notes.xml',
      file_type: 'xml_unknown',
      validation_status: 'invalid',
      validation_issues: [issue],
    })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<XrechnungOpenPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['<root/>'], 'notes.xml', { type: 'text/xml' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(invoice.message)
    expect(screen.getByText(issue.message)).toBeInTheDocument()
    expect(screen.queryByText('Kann verarbeitet werden')).not.toBeInTheDocument()
  })

  it('keeps FAQ answers closed until the question is opened', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    render(<XrechnungOpenPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    const firstQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Was macht die Seite XRechnung öffnen?',
    })
    const secondQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Welche Dateien kann ich öffnen?',
    })

    expect(firstQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')

    await user.click(firstQuestion)
    expect(firstQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByText(
        'Die Seite liest eine XRechnung als XML und zeigt Nummer, Parteien, Positionen, Steuer und IBAN als verständliche Rechnung. Viele Programme zeigen dieselbe Datei nur als XML-Text.',
      ),
    ).toBeVisible()

    await user.click(secondQuestion)
    expect(firstQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.getByText(
        'XRechnung als XML in UBL Invoice, UBL CreditNote oder UN/CEFACT CII. Ein Scan, ein Foto oder ein PDF ohne eingebettetes XML ist keine XRechnung und wird hier nicht geöffnet.',
      ),
    ).toBeVisible()
  })
})
