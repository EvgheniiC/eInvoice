import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { parseInvoice } from '../api/client'
import { buildInvoice } from '../test/fixtures'
import type { InvoiceParseResponse, ValidationIssue } from '../types/invoice'
import { ReadInvoicePage } from './ReadInvoicePage'

vi.mock('../api/client', (): Record<string, ReturnType<typeof vi.fn>> => ({
  parseInvoice: vi.fn(),
  exportInvoice: vi.fn(),
  downloadAccountantPackage: vi.fn(),
  downloadValidationReport: vi.fn(),
  downloadViewPdf: vi.fn(),
}))

describe('ReadInvoicePage', (): void => {
  it('shows the same check layout as the validation page', (): void => {
    render(<ReadInvoicePage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'E-Rechnung lesen' })).toBeInTheDocument()
    expect(
      screen.getByText('XRechnung und ZUGFeRD lesen und als verständliche Rechnung anzeigen.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Diese Seite' })).toBeInTheDocument()
    expect(screen.getByText(/Zwei Schritte/)).toBeInTheDocument()
    expect(
      screen.getByText(/Zuerst die Datei lesen, danach Nummer, Parteien, Positionen, Steuer und IBAN/),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was das Lesen umfasst' })).toBeInTheDocument()
    expect(screen.getByText(/Lieferant, Empfänger, Positionen, Steuer und IBAN/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was mit Ihrer Datei passiert' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Server in Deutschland' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nach der Anfrage gelöscht' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Datenschutzerklärung' })).toHaveAttribute(
      'href',
      '/datenschutz',
    )
    expect(
      screen.queryByText(
        'Viele Programme zeigen eine E-Rechnung als unlesbaren XML-Text. Für die Prüfung im Alltag brauchen Sie Nummer, Parteien, Positionen, Steuer und IBAN in einer normalen Ansicht.',
      ),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Häufige Fragen zum Lesen einer E-Rechnung' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Was macht die Seite E-Rechnung lesen?' }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows the readable invoice after a successful upload', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({ filename: 'sample.xml' })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<ReadInvoicePage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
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
      message: 'Die PDF enthält kein erkennbares eingebettetes Rechnungs-XML.',
      explanation: null,
      bt_code: null,
      field: null,
    }
    const invoice: InvoiceParseResponse = buildInvoice({
      status: 'error',
      message: 'PDF ohne eingebettetes ZUGFeRD/Factur-X XML.',
      filename: 'scan.pdf',
      file_type: 'pdf_unknown',
      validation_status: 'invalid',
      validation_issues: [issue],
    })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<ReadInvoicePage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['%PDF'], 'scan.pdf', { type: 'application/pdf' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(invoice.message)
    expect(screen.getByText(issue.message)).toBeInTheDocument()
    expect(screen.queryByText('Kann verarbeitet werden')).not.toBeInTheDocument()
  })

  it('keeps FAQ answers closed until the question is opened', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    render(<ReadInvoicePage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    const firstQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Was macht die Seite E-Rechnung lesen?',
    })
    const secondQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Welche Dateien kann ich lesen?',
    })

    expect(firstQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')

    await user.click(firstQuestion)
    expect(firstQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByText(
        'Die Seite liest eine XRechnung oder ZUGFeRD-PDF und zeigt Nummer, Parteien, Positionen, Steuer und IBAN als verständliche Rechnung. Viele Programme zeigen dieselbe Datei nur als XML-Text.',
      ),
    ).toBeVisible()

    await user.click(secondQuestion)
    expect(firstQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.getByText(
        'XRechnung als XML in UBL oder CII sowie ZUGFeRD- und Factur-X-PDFs mit eingebettetem Rechnungs-XML. Ein Scan, ein Foto oder ein normales PDF ohne dieses XML wird nicht als E-Rechnung gelesen.',
      ),
    ).toBeVisible()
  })
})
