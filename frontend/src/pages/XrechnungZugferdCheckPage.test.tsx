import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { parseInvoice } from '../api/client'
import { buildInvoice } from '../test/fixtures'
import type { InvoiceParseResponse, MismatchField, ValidationIssue } from '../types/invoice'
import { XrechnungZugferdCheckPage } from './XrechnungZugferdCheckPage'

const KOSIT_OK: ValidationIssue = {
  level: 'info',
  category: 'schema',
  code: 'KOSIT_OK',
  message: 'KoSIT-Validator: Rechnung akzeptiert (Schematron/Schema).',
  explanation: null,
  bt_code: null,
  field: null,
}

const MATCHED_IBAN: MismatchField = {
  field: 'iban',
  label: 'IBAN',
  xml_value: 'DE95700400410228840500',
  pdf_value: 'DE95700400410228840500',
  matched: true,
}

const MISMATCHED_IBAN: MismatchField = {
  field: 'iban',
  label: 'IBAN',
  xml_value: 'DE95700400410228840500',
  pdf_value: 'DE00123456780000000000',
  matched: false,
}

vi.mock('../api/client', (): { parseInvoice: ReturnType<typeof vi.fn> } => ({
  parseInvoice: vi.fn(),
}))

describe('XrechnungZugferdCheckPage', (): void => {
  it('shows the same check layout as the validation page', (): void => {
    render(<XrechnungZugferdCheckPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    expect(
      screen.getByRole('heading', { name: 'XRechnung und ZUGFeRD prüfen' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'XRechnung und ZUGFeRD prüfen: Format, KoSIT und Warnung, wenn PDF und XML voneinander abweichen.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Diese Seite' })).toBeInTheDocument()
    expect(screen.getByText(/Drei Prüfungen/)).toBeInTheDocument()
    expect(
      screen.getByText(/Zuerst das Format, danach KoSIT, danach der Abgleich von PDF und XML/),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was die Prüfung umfasst' })).toBeInTheDocument()
    expect(screen.getByText(/Warnung bei abweichendem PDF und XML/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was mit Ihrer Datei passiert' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Server in Deutschland' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nach der Anfrage gelöscht' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Datenschutzerklärung' })).toHaveAttribute(
      'href',
      '/datenschutz',
    )
    expect(
      screen.queryByText(
        'eInvoice prüft die hochgeladene Datei und zeigt, ob sie als XRechnung oder ZUGFeRD gelesen wurde und welchen Status die Rechnung hat.',
      ),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Häufige Fragen zur Prüfung von XRechnung und ZUGFeRD',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Was prüft die Seite XRechnung und ZUGFeRD prüfen?',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('reports a parsed XML file as an e-invoice without PDF comparison', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({
      filename: 'sample.xml',
      validation_issues: [KOSIT_OK],
    })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<XrechnungZugferdCheckPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['<Invoice/>'], 'sample.xml', { type: 'text/xml' }))

    expect(await screen.findByText('Ja. Das ist eine E-Rechnung.')).toBeInTheDocument()
    expect(screen.getByText('XRechnung (XML)')).toBeInTheDocument()
    expect(screen.getByText('Ja')).toBeInTheDocument()
    expect(screen.getByText('Entspricht')).toBeInTheDocument()
    expect(screen.getByText('Validator 1.5.0 · XRechnung 3.0')).toBeInTheDocument()
    expect(screen.getByText('Nur bei ZUGFeRD')).toBeInTheDocument()
    expect(screen.getByText('Nicht nötig')).toBeInTheDocument()
    expect(parseInvoice).toHaveBeenCalledTimes(1)
  })

  it('reports matching ZUGFeRD PDF and XML', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({
      filename: 'rechnung.pdf',
      file_type: 'zugferd_pdf',
      mismatch_fields: [MATCHED_IBAN],
      validation_issues: [
        KOSIT_OK,
        {
          level: 'info',
          category: 'mismatch',
          code: 'PDF_XML_MATCH',
          message: 'ZUGFeRD-Abgleich: keine Abweichungen in Nummer, Datum, Beträgen, IBAN.',
          explanation: null,
          bt_code: null,
          field: null,
        },
      ],
    })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<XrechnungZugferdCheckPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['%PDF'], 'rechnung.pdf', { type: 'application/pdf' }))

    expect(await screen.findByText('Ja. Das ist eine E-Rechnung.')).toBeInTheDocument()
    expect(screen.getByText('ZUGFeRD / Factur-X (PDF mit XML)')).toBeInTheDocument()
    expect(screen.getByText('PDF und XML stimmen überein')).toBeInTheDocument()
    expect(screen.getByText('Stimmt überein')).toBeInTheDocument()
    expect(
      screen.queryByText('ZUGFeRD-Abgleich: keine Abweichungen in Nummer, Datum, Beträgen, IBAN.'),
    ).not.toBeInTheDocument()
  })

  it('warns when ZUGFeRD PDF and XML differ', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({
      filename: 'rechnung.pdf',
      file_type: 'zugferd_pdf',
      status: 'partial',
      message: 'Rechnung gelesen — PDF und XML weichen ab.',
      mismatch_fields: [MISMATCHED_IBAN],
      validation_issues: [
        KOSIT_OK,
        {
          level: 'warning',
          category: 'mismatch',
          code: 'MISMATCH_IBAN',
          message:
            'Abweichung IBAN: XML=DE95700400410228840500 / PDF=DE00123456780000000000. Bitte Lieferanten kontaktieren.',
          explanation: null,
          bt_code: null,
          field: 'iban',
        },
      ],
    })
    vi.mocked(parseInvoice).mockResolvedValue(invoice)

    render(<XrechnungZugferdCheckPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['%PDF'], 'rechnung.pdf', { type: 'application/pdf' }))

    expect(
      await screen.findByText('Ja. Das ist eine E-Rechnung. PDF und XML weichen ab.'),
    ).toBeInTheDocument()
    expect(screen.getByText('IBAN')).toBeInTheDocument()
    expect(screen.getByText('Weicht ab')).toBeInTheDocument()
    expect(screen.getByText('Rechnung gelesen — PDF und XML weichen ab.')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Abweichung IBAN: XML=DE95700400410228840500 / PDF=DE00123456780000000000. Bitte Lieferanten kontaktieren.',
      ),
    ).toBeInTheDocument()
  })

  it('reports a plain PDF as not an e-invoice', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({
      status: 'error',
      message: 'PDF ohne eingebettetes ZUGFeRD/Factur-X XML.',
      filename: 'scan.pdf',
      file_type: 'pdf_unknown',
      validation_status: 'invalid',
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

    render(<XrechnungZugferdCheckPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)
    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    await user.upload(input, new File(['%PDF'], 'scan.pdf', { type: 'application/pdf' }))

    expect(await screen.findByText('Nein. Das ist keine E-Rechnung.')).toBeInTheDocument()
    expect(screen.getByText('Nur für E-Rechnungen')).toBeInTheDocument()
    expect(screen.getAllByText('Nicht geprüft').length).toBeGreaterThan(0)
    expect(screen.getByText(invoice.message)).toBeInTheDocument()
  })

  it('keeps FAQ answers closed until the question is opened', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    render(<XrechnungZugferdCheckPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    const firstQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Was prüft die Seite XRechnung und ZUGFeRD prüfen?',
    })
    const secondQuestion: HTMLElement = screen.getByRole('button', {
      name: 'Welche Dateien kann ich prüfen?',
    })

    expect(firstQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')

    await user.click(firstQuestion)
    expect(firstQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByText(
        'Die Seite prüft drei Dinge: ob die Datei eine XRechnung oder ZUGFeRD ist, ob der KoSIT Validator sie akzeptiert und ob bei ZUGFeRD das sichtbare PDF zum eingebetteten XML passt.',
      ),
    ).toBeVisible()

    await user.click(secondQuestion)
    expect(firstQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.getByText(
        'XRechnung als XML in UBL oder CII sowie ZUGFeRD- und Factur-X-PDFs mit eingebettetem Rechnungs-XML. Ein Scan, ein Foto oder ein normales PDF ohne XML ist keine E-Rechnung.',
      ),
    ).toBeVisible()
  })
})
