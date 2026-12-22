import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { downloadViewPdf, exportInvoice } from '../api/client'
import { InvoiceView } from './InvoiceView'
import { buildInvoice, buildInvalidInvoice } from '../test/fixtures'
import type { InvoiceParseResponse } from '../types/invoice'

vi.mock('../api/client', (): Record<string, ReturnType<typeof vi.fn>> => ({
  exportInvoice: vi.fn(),
  downloadAccountantPackage: vi.fn(),
  downloadValidationReport: vi.fn(),
  downloadViewPdf: vi.fn(),
}))

describe('InvoiceView', (): void => {
  it('shows supplier, amount, due date, IBAN and a processable outcome first', (): void => {
    const invoice: InvoiceParseResponse = buildInvoice()
    render(<InvoiceView invoice={invoice} />)

    expect(screen.getByText('Kann verarbeitet werden')).toBeInTheDocument()
    expect(screen.getByText('Lieferant', { selector: 'dt' })).toBeInTheDocument()
    expect(screen.getAllByText('KMLZ Rechtsanwaltsges. mbH').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/270,73/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('14.02.2025').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/DE95 7004 0041 0228 8405 00/).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Paket für Steuerberater' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Lesbare PDF herunterladen' })).toBeEnabled()
  })

  it('shows licence plate and VIN when the parser found them', (): void => {
    const invoice: InvoiceParseResponse = buildInvoice({
      license_number: 'SI-WP1067',
      vin: 'WVWZZZCJ6VD002082',
    })
    render(<InvoiceView invoice={invoice} />)

    expect(screen.getByText('Kennzeichen', { selector: 'dt' })).toBeInTheDocument()
    expect(screen.getByText('SI-WP1067')).toBeInTheDocument()
    expect(screen.getByText('FIN', { selector: 'dt' })).toBeInTheDocument()
    expect(screen.getByText('WVWZZZCJ6VD002082')).toBeInTheDocument()
  })

  it('locks export until the user confirms errors on an invalid invoice', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvalidInvoice()
    render(<InvoiceView invoice={invoice} />)

    expect(screen.getByText('Korrektur anfordern')).toBeInTheDocument()
    const packageButton: HTMLButtonElement = screen.getByRole('button', {
      name: 'Paket für Steuerberater',
    })
    expect(packageButton).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Lesbare PDF herunterladen' })).toBeEnabled()

    await user.click(
      screen.getByLabelText(/Ich habe die Fehler gesehen und möchte trotzdem exportieren/i),
    )
    expect(packageButton).toBeEnabled()
  })

  it('shows a prior-processing banner when the same Beleg was already checked', (): void => {
    const invoice: InvoiceParseResponse = buildInvoice({
      duplicate: {
        processed_at: '2026-08-15T12:00:00+00:00',
        message: 'Diesen Beleg haben Sie bereits am 15.08.2026 verarbeitet.',
        match: 'file',
        history_id: '00000000-0000-0000-0000-000000000099',
      },
    })
    render(<InvoiceView invoice={invoice} />)

    expect(
      screen.getByText('Diesen Beleg haben Sie bereits am 15.08.2026 verarbeitet.'),
    ).toBeInTheDocument()
    expect(screen.getByText(/zweite Buchung oder Zahlung/)).toBeInTheDocument()
  })

  it('downloads a working-copy PDF without accounting confirmation', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    vi.mocked(downloadViewPdf).mockResolvedValue()
    const invoice: InvoiceParseResponse = buildInvoice()
    render(<InvoiceView invoice={invoice} />)

    await user.click(screen.getByRole('button', { name: 'Lesbare PDF herunterladen' }))
    expect(downloadViewPdf).toHaveBeenCalledWith(invoice)
  })

  it('offers an upgrade when the export quota is exhausted', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const onUpgrade: () => void = vi.fn()
    vi.mocked(exportInvoice).mockRejectedValue(
      new Error('Tageskontingent erreicht. Bitte Tarif wechseln.'),
    )
    render(<InvoiceView invoice={buildInvoice()} onUpgrade={onUpgrade} />)

    await user.click(screen.getByRole('button', { name: 'CSV' }))
    const upgradeButton: HTMLElement = await screen.findByRole('button', {
      name: 'Höhere Kontingente ansehen',
    })
    await user.click(upgradeButton)

    expect(onUpgrade).toHaveBeenCalledTimes(1)
  })

  it('hides discount columns when no line has an allowance', (): void => {
    render(<InvoiceView invoice={buildInvoice()} />)
    expect(screen.queryByRole('columnheader', { name: 'Rabatt %' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Rabatt' })).not.toBeInTheDocument()
  })

  it('offers every supplier attachment and keeps the working-copy PDF separate', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const openSpy: ReturnType<typeof vi.spyOn> = vi.spyOn(window, 'open').mockReturnValue({} as Window)
    const invoice: InvoiceParseResponse = buildInvoice({
      embedded_documents: [
        {
          filename: 'rechnung.pdf',
          media_type: 'application/pdf',
          size_bytes: 12,
          content_base64: 'JVBERi0xLjQKdGVzdA==',
        },
        {
          filename: 'foto.png',
          media_type: 'image/png',
          size_bytes: 8,
          content_base64: 'iVBORw0KGgo=',
        },
      ],
    })
    render(<InvoiceView invoice={invoice} />)

    expect(screen.getByText('Datei vom Aussteller')).toBeInTheDocument()
    expect(screen.getByText('rechnung.pdf')).toBeInTheDocument()
    expect(screen.getByText('foto.png')).toBeInTheDocument()
    expect(screen.getByText(/Vom Aussteller beigefügt/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lesbare PDF herunterladen' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'rechnung.pdf öffnen' }))
    expect(openSpy).toHaveBeenCalled()
    openSpy.mockRestore()
  })

  it('hides the supplier-file block when the invoice has no attachment', (): void => {
    render(<InvoiceView invoice={buildInvoice()} />)
    expect(screen.queryByText('Datei vom Aussteller')).not.toBeInTheDocument()
  })

  it('shows line discount next to the unit price', (): void => {
    const invoice: InvoiceParseResponse = buildInvoice({
      line_items: [
        {
          ...buildInvoice().line_items[0],
          description: 'TUER',
          quantity: '1',
          unit_price: '706.27',
          discount_percent: '18.50',
          discount_amount: '130.66',
          net_amount: '575.61',
        },
      ],
    })
    render(<InvoiceView invoice={invoice} />)
    expect(screen.getByRole('columnheader', { name: 'Rabatt %' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Rabatt' })).toBeInTheDocument()
    expect(screen.getByText('18,50 %')).toBeInTheDocument()
    expect(screen.getByText('130,66 EUR')).toBeInTheDocument()
    expect(screen.getByText('706,27 EUR')).toBeInTheDocument()
    expect(screen.getByText('575,61 EUR')).toBeInTheDocument()
  })
})
