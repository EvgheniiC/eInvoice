import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkHealth, createInvoiceBatch, downloadBatchAccountantPackage, downloadBatchViewPdfs, fetchCapabilities, fetchViewPdf, parseInvoice } from '../api/client'
import { DEFAULT_CAPABILITIES } from '../content/capabilities'
import { buildInvoice, buildSession } from '../test/fixtures'
import type { BatchJobResponse, HealthResponse, InvoiceParseResponse, MeResponse } from '../types/invoice'
import { UploadPage } from './UploadPage'

vi.mock('../api/client', (): {
  parseInvoice: ReturnType<typeof vi.fn>
  createInvoiceBatch: ReturnType<typeof vi.fn>
  fetchBatchJob: ReturnType<typeof vi.fn>
  exportInvoice: ReturnType<typeof vi.fn>
  downloadAccountantPackage: ReturnType<typeof vi.fn>
  downloadBatchAccountantPackage: ReturnType<typeof vi.fn>
  downloadBatchViewPdfs: ReturnType<typeof vi.fn>
  fetchViewPdf: ReturnType<typeof vi.fn>
  downloadValidationReport: ReturnType<typeof vi.fn>
  fetchCapabilities: ReturnType<typeof vi.fn>
  checkHealth: ReturnType<typeof vi.fn>
  recordFunnel: ReturnType<typeof vi.fn>
} => ({
  parseInvoice: vi.fn(),
  createInvoiceBatch: vi.fn(),
  fetchBatchJob: vi.fn(),
  exportInvoice: vi.fn(),
  downloadAccountantPackage: vi.fn(),
  downloadBatchAccountantPackage: vi.fn(),
  downloadBatchViewPdfs: vi.fn(),
  fetchViewPdf: vi.fn(),
  downloadValidationReport: vi.fn(),
  fetchCapabilities: vi.fn(),
  checkHealth: vi.fn(),
  recordFunnel: vi.fn(),
}))

describe('UploadPage', (): void => {
  const healthy: HealthResponse = {
    status: 'ok',
    ready: true,
    app_name: 'eInvoice API',
    version: '0.1.0',
    environment: 'test',
    kosit_required: false,
    kosit_ready: false,
    checks: [],
  }

  function plusSession(): MeResponse {
    return buildSession({
      plan: {
        code: 'plus',
        name: 'Plus',
        parse_per_day: 100,
        export_per_day: 100,
        max_upload_size_mb: 25,
        max_parallel: 2,
        allows_batch: true,
        allows_history: true,
        max_batch_files: 20,
        quotas_enforced: true,
        parse_used_today: 0,
        export_used_today: 0,
        issue_per_day: 100,
        issue_used_today: 0,
      },
    })
  }

  beforeEach((): void => {
    vi.mocked(fetchViewPdf).mockResolvedValue(
      new File(['pdf'], 'lesbare_invoice.pdf', { type: 'application/pdf' }),
    )
  })

  it('shows the same check layout as the validation page', (): void => {
    vi.mocked(fetchCapabilities).mockResolvedValue(DEFAULT_CAPABILITIES)
    vi.mocked(checkHealth).mockResolvedValue(healthy)

    render(<UploadPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    expect(
      screen.getByRole('heading', { name: 'XRechnung oder ZUGFeRD hochladen' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('XRechnung-XML oder ZUGFeRD-PDF hochladen und als lesbare Rechnung öffnen.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Diese Seite' })).toBeInTheDocument()
    expect(screen.getByText(/Zwei Schritte/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was das Öffnen umfasst' })).toBeInTheDocument()
    expect(screen.getByText(/Nummer, Beträge, Parteien und Positionen/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Was mit Ihrer Datei passiert' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Server in Deutschland' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nach der Anfrage gelöscht' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Datenschutzerklärung' })).toHaveAttribute(
      'href',
      '/datenschutz',
    )
    expect(
      screen.getByRole('heading', { name: 'Häufige Fragen zum Rechnungseingang' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Was macht die Seite Rechnung empfangen?' }),
    ).toHaveAttribute('aria-expanded', 'false')
    const validationLinks: HTMLElement[] = screen.getAllByRole('link', { name: 'Validierung' })
    expect(
      validationLinks.some(
        (link: HTMLElement): boolean => link.getAttribute('href') === '/erechnung-validation',
      ),
    ).toBe(true)
  })

  it('shows the parsed invoice after a successful upload', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice()
    vi.mocked(parseInvoice).mockResolvedValue(invoice)
    vi.mocked(fetchCapabilities).mockResolvedValue(DEFAULT_CAPABILITIES)
    vi.mocked(checkHealth).mockResolvedValue(healthy)

    render(<UploadPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    const file: File = new File(['<Invoice/>'], 'sample.xml', { type: 'text/xml' })
    await user.upload(input, file)

    expect(await screen.findByText('Kann verarbeitet werden')).toBeInTheDocument()
    expect(screen.getByText('2025/10294')).toBeInTheDocument()
    expect(parseInvoice).toHaveBeenCalledTimes(1)
  })

  it('shows a German network error when the API is unreachable', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    vi.mocked(parseInvoice).mockRejectedValue(new TypeError('Failed to fetch'))
    vi.mocked(fetchCapabilities).mockResolvedValue(DEFAULT_CAPABILITIES)
    vi.mocked(checkHealth).mockResolvedValue(healthy)

    render(<UploadPage onNavigate={vi.fn()} session={null} onLogout={vi.fn()} />)

    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    const file: File = new File(['<Invoice/>'], 'sample.xml', { type: 'text/xml' })
    await user.upload(input, file)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Der Dienst ist momentan nicht erreichbar. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.',
    )
  })

  it('queues several Plus files and shows the status table', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const invoice: InvoiceParseResponse = buildInvoice({ filename: 'one.xml' })
    const job: BatchJobResponse = {
      id: '00000000-0000-0000-0000-000000000099',
      status: 'queued',
      item_count: 2,
      done_count: 0,
      export_package_available: false,
      view_pdf_package_available: false,
      items: [
        {
          id: '00000000-0000-0000-0000-000000000011',
          filename: 'one.xml',
          status: 'queued',
          invoice_number: null,
          seller_name: null,
          gross_amount: null,
          currency: null,
          message: null,
          invoice: null,
        },
        {
          id: '00000000-0000-0000-0000-000000000012',
          filename: 'two.xml',
          status: 'queued',
          invoice_number: null,
          seller_name: null,
          gross_amount: null,
          currency: null,
          message: null,
          invoice: null,
        },
      ],
    }
    vi.mocked(createInvoiceBatch).mockResolvedValue(job)
    vi.mocked(fetchCapabilities).mockResolvedValue(DEFAULT_CAPABILITIES)
    vi.mocked(checkHealth).mockResolvedValue(healthy)

    render(
      <UploadPage
        onNavigate={vi.fn()}
        session={plusSession()}
        onLogout={vi.fn()}
      />,
    )

    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    const first: File = new File(['<Invoice/>'], 'one.xml', { type: 'text/xml' })
    const second: File = new File(['<Invoice/>'], 'two.xml', { type: 'text/xml' })
    await user.upload(input, [first, second])

    expect(await screen.findByText('one.xml')).toBeInTheDocument()
    expect(screen.getByText('two.xml')).toBeInTheDocument()
    expect(screen.getByText('0 von 2 Dateien geprüft…')).toBeInTheDocument()
    expect(document.querySelector('.workspace-split')).not.toBeNull()
    expect(
      screen.getByText('Datei in der Liste wählen, um die Rechnungsdaten zu sehen.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ein ZIP für die Buchhaltung' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Alle als lesbare PDF' })).toBeDisabled()
    expect(createInvoiceBatch).toHaveBeenCalledTimes(1)
    expect(parseInvoice).not.toHaveBeenCalled()
    expect(invoice.filename).toBe('one.xml')
  })

  it('shows invoice details beside the file list after selecting a batch row', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const firstInvoice: InvoiceParseResponse = buildInvoice({
      filename: 'one.xml',
      invoice_number: 'RE-1001',
    })
    const secondInvoice: InvoiceParseResponse = buildInvoice({
      filename: 'two.xml',
      invoice_number: 'RE-1002',
    })
    const job: BatchJobResponse = {
      id: '00000000-0000-0000-0000-000000000099',
      status: 'completed',
      item_count: 2,
      done_count: 2,
      export_package_available: false,
      view_pdf_package_available: true,
      items: [
        {
          id: '00000000-0000-0000-0000-000000000011',
          filename: 'one.xml',
          status: 'gueltig',
          invoice_number: firstInvoice.invoice_number,
          seller_name: firstInvoice.seller?.name ?? null,
          gross_amount: firstInvoice.totals?.gross ?? null,
          currency: firstInvoice.totals?.currency ?? null,
          message: null,
          invoice: firstInvoice,
        },
        {
          id: '00000000-0000-0000-0000-000000000012',
          filename: 'two.xml',
          status: 'gueltig',
          invoice_number: secondInvoice.invoice_number,
          seller_name: secondInvoice.seller?.name ?? null,
          gross_amount: secondInvoice.totals?.gross ?? null,
          currency: secondInvoice.totals?.currency ?? null,
          message: null,
          invoice: secondInvoice,
        },
      ],
    }
    vi.mocked(createInvoiceBatch).mockResolvedValue(job)
    vi.mocked(fetchCapabilities).mockResolvedValue(DEFAULT_CAPABILITIES)
    vi.mocked(checkHealth).mockResolvedValue(healthy)

    render(
      <UploadPage
        onNavigate={vi.fn()}
        session={plusSession()}
        onLogout={vi.fn()}
      />,
    )

    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    const first: File = new File(['<Invoice/>'], 'one.xml', { type: 'text/xml' })
    const second: File = new File(['<Invoice/>'], 'two.xml', { type: 'text/xml' })
    await user.upload(input, [first, second])

    expect(await screen.findByText('RE-1001')).toBeInTheDocument()
    expect(document.querySelector('.workspace-split')).not.toBeNull()
    expect(screen.getByLabelText('Geprüfte Dateien')).toBeInTheDocument()
    expect(screen.getByLabelText('Rechnungsdaten')).toBeInTheDocument()

    const fileList: HTMLElement = screen.getByLabelText('Geprüfte Dateien')
    await user.click(within(fileList).getByText('two.xml'))

    expect(await screen.findByText('RE-1002')).toBeInTheDocument()
    expect(screen.queryByText('RE-1001')).not.toBeInTheDocument()
    expect(within(fileList).getByText('one.xml')).toBeInTheDocument()
    expect(within(fileList).getByText('two.xml')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Alle als lesbare PDF' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Ein ZIP für die Buchhaltung' })).toBeDisabled()
    expect(await screen.findByLabelText('Lesbare PDF')).toBeInTheDocument()

    const hidePdfButton: HTMLElement = screen.getByRole('button', {
      name: 'Lesbare PDF ausblenden',
    })
    await user.click(hidePdfButton)
    expect(screen.queryByLabelText('Lesbare PDF')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lesbare PDF anzeigen' })).toBeInTheDocument()
  })

  it('downloads one accountant ZIP for a completed Plus batch', async (): Promise<void> => {
    const user: UserEvent = userEvent.setup()
    const firstInvoice: InvoiceParseResponse = buildInvoice({
      filename: 'one.xml',
      invoice_number: 'RE-1001',
    })
    const job: BatchJobResponse = {
      id: '00000000-0000-0000-0000-000000000099',
      status: 'completed',
      item_count: 1,
      done_count: 1,
      export_package_available: true,
      view_pdf_package_available: true,
      items: [
        {
          id: '00000000-0000-0000-0000-000000000011',
          filename: 'one.xml',
          status: 'pruefen',
          invoice_number: firstInvoice.invoice_number,
          seller_name: firstInvoice.seller?.name ?? null,
          gross_amount: firstInvoice.totals?.gross ?? null,
          currency: firstInvoice.totals?.currency ?? null,
          message: null,
          invoice: firstInvoice,
        },
      ],
    }
    vi.mocked(createInvoiceBatch).mockResolvedValue(job)
    vi.mocked(downloadBatchAccountantPackage).mockResolvedValue()
    vi.mocked(downloadBatchViewPdfs).mockResolvedValue()
    vi.mocked(fetchCapabilities).mockResolvedValue(DEFAULT_CAPABILITIES)
    vi.mocked(checkHealth).mockResolvedValue(healthy)

    render(
      <UploadPage
        onNavigate={vi.fn()}
        session={plusSession()}
        onLogout={vi.fn()}
      />,
    )

    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    const first: File = new File(['<Invoice/>'], 'one.xml', { type: 'text/xml' })
    const second: File = new File(['<Invoice/>'], 'two.xml', { type: 'text/xml' })
    await user.upload(input, [first, second])

    const zipButton: HTMLElement = await screen.findByRole('button', {
      name: 'Ein ZIP für die Buchhaltung',
    })
    expect(zipButton).toBeEnabled()
    await user.click(zipButton)
    expect(downloadBatchAccountantPackage).toHaveBeenCalledWith(job.id)

    const pdfButton: HTMLElement = screen.getByRole('button', { name: 'Alle als lesbare PDF' })
    expect(pdfButton).toBeEnabled()
    await user.click(pdfButton)
    expect(downloadBatchViewPdfs).toHaveBeenCalledWith(job.id)
  })

  it('keeps a Free account on a single-file picker', async (): Promise<void> => {
    vi.mocked(fetchCapabilities).mockResolvedValue(DEFAULT_CAPABILITIES)
    vi.mocked(checkHealth).mockResolvedValue(healthy)

    render(
      <UploadPage
        onNavigate={vi.fn()}
        session={buildSession()}
        onLogout={vi.fn()}
      />,
    )

    const input: HTMLInputElement = document.querySelector('#invoice-file-input') as HTMLInputElement
    expect(input.multiple).toBe(false)
    expect(
      await screen.findByText(/Mehrere Dateien auf einmal sind in Plus enthalten/i),
    ).toBeInTheDocument()
  })
})
