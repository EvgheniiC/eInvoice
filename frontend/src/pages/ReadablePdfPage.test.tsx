import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { parseInvoice } from '../api/client'
import { buildInvoice } from '../test/fixtures'
import type { InvoiceParseResponse, ValidationIssue } from '../types/invoice'
import { ReadablePdfPage } from './ReadablePdfPage'

vi.mock('../api/client', (): Record<string, ReturnType<typeof vi.fn>> => ({
  parseInvoice: vi.fn(),
  exportInvoice: vi.fn(),
  downloadAccountantPackage: vi.fn(),
  downloadValidationReport: vi.fn(),
  downloadViewPdf: vi.fn(),
}))

describe('ReadablePdfPage', (): void => {
  it('shows the same check layout as the validation page', (): void => {
    render(<ReadablePdfPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Lesbare PDF herunterladen' })).toBeInTheDocument()
    expect(
      screen.getByText('XRechnung und ZUGFeRD lesen und als lesbare PDF herunterladen.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Diese Seite' })).toBeInTheDocument()
    expect(screen.getByText(/Zwei Schritte/)).toBeInTheDocument()
    expect(
      screen.getByText(/Zuerst die Datei lesen, danach die lesbare PDF erzeugen/),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was die lesbare PDF umfasst' })).toBeInTheDocument()
    expect(screen.getByText(/Arbeitskopie, kein Originalbeleg/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was mit Ihrer Datei passiert' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Server in Deutschland' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nach der Anfrage gelöscht' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Datenschutzerklärung' })).toHaveAttribute(
      'href',
      '/datenschutz',
    )
    expect(
      screen.queryByText(
        'Ja. Nach dem Lesen zeigt eInvoice die Rechnungsdaten und kann daraus eine lesbare PDF erzeugen — eine Arbeitskopie, keine Originalrechnung und kein steuerlicher Beleg.',
      ),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Häufige Fragen zur lesbaren PDF' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Was macht die Seite Lesbare PDF herunterladen?' }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows the readable invoice and PDF download after a successful upload', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({ filename: 'sample.xml' })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<ReadablePdfPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['<Invoice/>'], 'sample.xml', { type: 'text/xml' }))

    expect(await screen.findByText('Kann verarbeitet werden')).toBeInTheDocument()
    expect(screen.getByText('2025/10294')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lesbare PDF herunterladen' })).toBeEnabled()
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

    render(<ReadablePdfPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['%PDF'], 'scan.pdf', { type: 'application/pdf' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(invoice.message)
    expect(screen.getByText(issue.message)).toBeInTheDocument()
    expect(screen.queryByText('Kann verarbeitet werden')).not.toBeInTheDocument()
  })

  it('keeps FAQ answers closed until the question is opened', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    render(<ReadablePdfPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    const firstQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Was macht die Seite Lesbare PDF herunterladen?',
    })
    const secondQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Welche Dateien kann ich verwenden?',
    })

    expect(firstQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')

    await user.click(firstQuestion)
    expect(firstQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByText(
        'Die Seite liest eine XRechnung oder ZUGFeRD-PDF und erzeugt daraus eine lesbare PDF. Das ist eine Arbeitskopie aus den XML-Daten, keine Originalrechnung und kein steuerlicher Beleg.',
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
