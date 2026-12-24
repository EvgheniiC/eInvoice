import { useEffect, useRef, useState, type JSX, type RefObject } from 'react'
import { checkHealth, createInvoiceBatch, downloadBatchAccountantPackage, downloadBatchViewPdfs, fetchBatchEmbeddedDocument, fetchBatchJob, fetchCapabilities, fetchViewPdf, parseInvoice, recordFunnel } from '../api/client'
import { BatchSummary } from '../components/BatchSummary'
import {
  CheckPageFaq,
  CheckPageInfoCards,
  CheckPageTrustSection,
} from '../components/CheckPageLayout'
import { FileUpload } from '../components/FileUpload'
import { InvoiceView } from '../components/InvoiceView'
import { PageNav } from '../components/PageNav'
import { PdfPreview } from '../components/PdfPreview'
import { SiteFooter } from '../components/SiteFooter'
import { DEFAULT_CAPABILITIES, formatUploadLimitsLine } from '../content/capabilities'
import {
  publicPageByPath,
  publicPageFaqJsonLd,
  type PublicPage,
  type PublicPageLink,
} from '../content/publicPages'
import { AppLink } from '../navigation'
import type { AppRoute } from '../routing'
import { SITE_ORIGIN } from '../seo'
import type {
  BatchItemResponse,
  BatchJobResponse,
  CapabilitiesResponse,
  HealthResponse,
  InvoiceParseResponse,
  MeResponse,
  ValidationIssue,
} from '../types/invoice'

const NETWORK_ERROR_MESSAGE: string =
  'Der Dienst ist momentan nicht erreichbar. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.'

const PAGE_PATH: string = '/upload'

const UPLOAD_PAGE_ITEM_PREFIXES: readonly string[] = [
  'Zwei Schritte:',
  'Dateien:',
  'Ergebnis:',
  'Kontingent:',
]

const UPLOAD_TRUST_ITEM_PREFIXES: readonly string[] = [
  'Server in Deutschland:',
  'Nach der Anfrage gelöscht:',
  'Lesbare Ansicht:',
]

type UploadPageProps = {
  onNavigate: (route: AppRoute) => void
  session: MeResponse | null
  onLogout: () => void
}

export function UploadPage({
  onNavigate,
  session,
  onLogout,
}: UploadPageProps): JSX.Element {
  const page: PublicPage | null = publicPageByPath(PAGE_PATH)
  const faqJsonLd: string | null =
    page === null ? null : publicPageFaqJsonLd(page, `${SITE_ORIGIN}${PAGE_PATH}`)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedFilename, setSelectedFilename] = useState<string | null>(null)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [result, setResult] = useState<InvoiceParseResponse | null>(null)
  const [batchJob, setBatchJob] = useState<BatchJobResponse | null>(null)
  const [selectedBatchItemId, setSelectedBatchItemId] = useState<string | null>(null)
  const [showPdf, setShowPdf] = useState<boolean>(true)
  const [announcement, setAnnouncement] = useState<string>('')
  const [capabilities, setCapabilities] = useState<CapabilitiesResponse>(DEFAULT_CAPABILITIES)
  const [kositDegraded, setKositDegraded] = useState<boolean>(false)
  const [packageDownloading, setPackageDownloading] = useState<boolean>(false)
  const [viewPdfDownloading, setViewPdfDownloading] = useState<boolean>(false)
  const [generatedViewPdf, setGeneratedViewPdf] = useState<File | null>(null)
  const [generatedViewPdfLoading, setGeneratedViewPdfLoading] = useState<boolean>(false)
  const [generatedViewPdfError, setGeneratedViewPdfError] = useState<string | null>(null)
  const [showGeneratedViewPdf, setShowGeneratedViewPdf] = useState<boolean>(true)
  const inFlightRef: RefObject<boolean> = useRef<boolean>(false)
  const feedbackRef: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null)
  const viewPdfCacheRef: RefObject<Map<string, File>> = useRef<Map<string, File>>(new Map())
  const activeBatchJobId: string | null = batchJob?.id ?? null

  function bindFeedback(node: HTMLElement | null): void {
    feedbackRef.current = node
  }

  useEffect(() => {
    recordFunnel('upload')
    void fetchCapabilities().then((value: CapabilitiesResponse) => {
      setCapabilities(value)
    })
    void checkHealth()
      .then((health: HealthResponse) => {
        setKositDegraded(health.kosit_required && !health.kosit_ready)
      })
      .catch(() => {
        setKositDegraded(false)
      })
  }, [])

  useEffect(() => {
    if (loading || (!error && !result) || batchJob !== null) {
      return
    }
    feedbackRef.current?.focus()
  }, [loading, error, result, batchJob])

  useEffect(() => {
    if (batchJob === null || batchJob.status === 'completed') {
      return
    }
    const jobId: string = batchJob.id
    let cancelled: boolean = false
    const timer: number = window.setInterval((): void => {
      void fetchBatchJob(jobId)
        .then((next: BatchJobResponse) => {
          if (!cancelled) {
            setBatchJob(next)
          }
        })
        .catch(() => {
          return
        })
    }, 2000)
    return (): void => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [batchJob])

  useEffect(() => {
    if (batchJob === null || selectedBatchItemId !== null) {
      return
    }
    const firstReady: BatchItemResponse | undefined = batchJob.items.find(
      (item: BatchItemResponse): boolean => item.invoice !== null && item.invoice !== undefined,
    )
    if (firstReady === undefined || firstReady.invoice === undefined || firstReady.invoice === null) {
      return
    }
    const readyInvoice: InvoiceParseResponse = firstReady.invoice
    setSelectedBatchItemId(firstReady.id)
    setResult(readyInvoice)
    setUploadedFile(null)
    setShowPdf(false)
    setAnnouncement(`Rechnung ${firstReady.filename} geöffnet.`)
  }, [batchJob, selectedBatchItemId])

  useEffect(() => {
    if (
      activeBatchJobId === null ||
      selectedBatchItemId === null ||
      result === null ||
      result.status === 'error'
    ) {
      setGeneratedViewPdf(null)
      setGeneratedViewPdfLoading(false)
      setGeneratedViewPdfError(null)
      return
    }

    const cachedPdf: File | undefined = viewPdfCacheRef.current.get(selectedBatchItemId)
    setShowGeneratedViewPdf(true)
    setGeneratedViewPdfError(null)
    if (cachedPdf !== undefined) {
      setGeneratedViewPdf(cachedPdf)
      setGeneratedViewPdfLoading(false)
      return
    }

    let cancelled: boolean = false
    setGeneratedViewPdf(null)
    setGeneratedViewPdfLoading(true)
    void fetchViewPdf(result)
      .then((file: File): void => {
        if (cancelled) {
          return
        }
        viewPdfCacheRef.current.set(selectedBatchItemId, file)
        setGeneratedViewPdf(file)
      })
      .catch((err: unknown): void => {
        if (cancelled) {
          return
        }
        const message: string =
          err instanceof Error ? err.message : 'Lesbare PDF konnte nicht angezeigt werden.'
        setGeneratedViewPdfError(message)
      })
      .finally((): void => {
        if (!cancelled) {
          setGeneratedViewPdfLoading(false)
        }
      })

    return (): void => {
      cancelled = true
    }
  }, [activeBatchJobId, selectedBatchItemId, result])

  async function handleFile(file: File): Promise<void> {
    if (inFlightRef.current) {
      return
    }
    inFlightRef.current = true
    setLoading(true)
    setError(null)
    setResult(null)
    setBatchJob(null)
    setSelectedBatchItemId(null)
    setPackageDownloading(false)
    setViewPdfDownloading(false)
    setGeneratedViewPdf(null)
    setGeneratedViewPdfError(null)
    setUploadedFile(file)
    setSelectedFilename(file.name)
    setShowPdf(true)
    setAnnouncement(`Datei ${file.name} wird gelesen und geprüft. Bitte warten.`)
    try {
      const response: InvoiceParseResponse = await parseInvoice(file)
      setResult(response)
      if (response.status === 'error') {
        setAnnouncement(response.message)
      } else if (response.duplicate !== null && response.duplicate !== undefined) {
        setAnnouncement(response.duplicate.message)
      } else {
        setAnnouncement(`Rechnung ${file.name} wurde gelesen.`)
      }
    } catch (err: unknown) {
      const message: string =
        err instanceof TypeError
          ? NETWORK_ERROR_MESSAGE
          : err instanceof Error
            ? err.message
            : 'Die Datei konnte nicht verarbeitet werden. Bitte versuchen Sie es erneut.'
      setError(message)
      setAnnouncement(message)
    } finally {
      inFlightRef.current = false
      setLoading(false)
    }
  }

  async function handleFiles(files: File[]): Promise<void> {
    if (files.length === 1 && !isZipFile(files[0])) {
      await handleFile(files[0])
      return
    }
    await handleBatch(files)
  }

  async function handleBatch(files: File[]): Promise<void> {
    if (inFlightRef.current) {
      return
    }
    inFlightRef.current = true
    setLoading(true)
    setError(null)
    setResult(null)
    setUploadedFile(null)
    setSelectedFilename(`${String(files.length)} Dateien`)
    setSelectedBatchItemId(null)
    setPackageDownloading(false)
    setViewPdfDownloading(false)
    setGeneratedViewPdf(null)
    setGeneratedViewPdfError(null)
    viewPdfCacheRef.current.clear()
    setAnnouncement(`${String(files.length)} Dateien werden in die Prüfungswarteschlange gelegt.`)
    try {
      const created: BatchJobResponse = await createInvoiceBatch(files)
      setBatchJob(created)
      setAnnouncement(`${String(created.item_count)} Dateien in der Warteschlange.`)
    } catch (err: unknown) {
      const message: string =
        err instanceof TypeError
          ? NETWORK_ERROR_MESSAGE
          : err instanceof Error
            ? err.message
            : 'Die Dateien konnten nicht verarbeitet werden. Bitte versuchen Sie es erneut.'
      setError(message)
      setAnnouncement(message)
    } finally {
      inFlightRef.current = false
      setLoading(false)
    }
  }

  function openBatchItem(item: BatchItemResponse): void {
    if (!item.invoice) {
      return
    }
    setSelectedBatchItemId(item.id)
    setResult(item.invoice)
    setUploadedFile(null)
    setShowPdf(false)
    setAnnouncement(`Rechnung ${item.filename} geöffnet.`)
  }

  async function handleDownloadPackage(): Promise<void> {
    if (batchJob === null || packageDownloading || viewPdfDownloading) {
      return
    }
    setPackageDownloading(true)
    setError(null)
    setAnnouncement('Buchhaltungspaket wird erstellt.')
    try {
      await downloadBatchAccountantPackage(batchJob.id)
      setAnnouncement('Buchhaltungspaket wurde heruntergeladen.')
    } catch (err: unknown) {
      const message: string =
        err instanceof TypeError
          ? NETWORK_ERROR_MESSAGE
          : err instanceof Error
            ? err.message
            : 'Das Paket konnte nicht erstellt werden. Bitte versuchen Sie es erneut.'
      setError(message)
      setAnnouncement(message)
    } finally {
      setPackageDownloading(false)
    }
  }

  async function handleDownloadViewPdfs(): Promise<void> {
    if (batchJob === null || viewPdfDownloading || packageDownloading) {
      return
    }
    setViewPdfDownloading(true)
    setError(null)
    setAnnouncement('Lesbare PDFs werden erstellt.')
    try {
      await downloadBatchViewPdfs(batchJob.id)
      setAnnouncement('Lesbare PDFs wurden heruntergeladen.')
    } catch (err: unknown) {
      const message: string =
        err instanceof TypeError
          ? NETWORK_ERROR_MESSAGE
          : err instanceof Error
            ? err.message
            : 'Die PDFs konnten nicht erstellt werden. Bitte versuchen Sie es erneut.'
      setError(message)
      setAnnouncement(message)
    } finally {
      setViewPdfDownloading(false)
    }
  }

  const allowsBatch: boolean = Boolean(session?.plan.allows_batch)
  const hasBatchWorkspace: boolean = batchJob !== null
  const canUpgradePlan: boolean = session?.plan.code === 'free' || session?.plan.code === 'plus'
  const showUpgradeAction: boolean =
    canUpgradePlan &&
    error !== null &&
    /(Kontingent|Tarif|Plus|Batch|Limit)/i.test(error)

  const canShowPdfSideBySide: boolean =
    result !== null &&
    result.status !== 'error' &&
    result.file_type === 'zugferd_pdf' &&
    uploadedFile !== null

  const pageClassName: string =
    canShowPdfSideBySide && showPdf
      ? 'page page--check page--split'
      : hasBatchWorkspace
        ? 'page page--check page--workspace'
        : 'page page--check'

  function loadEmbeddedDocument(index: number): Promise<Blob> {
    if (batchJob === null || selectedBatchItemId === null) {
      return Promise.reject(new Error('Angehängte Datei nicht verfügbar.'))
    }
    return fetchBatchEmbeddedDocument(batchJob.id, selectedBatchItemId, index)
  }

  const embeddedDocumentLoader: ((index: number) => Promise<Blob>) | undefined =
    batchJob !== null && selectedBatchItemId !== null ? loadEmbeddedDocument : undefined

  function renderInvoicePanel(): JSX.Element | null {
    if (result === null) {
      return null
    }
    if (result.status === 'error') {
      return (
        <section
          className="status status--error"
          role="alert"
          tabIndex={-1}
          ref={bindFeedback}
        >
          {result.filename && <p className="status__file">Datei: {result.filename}</p>}
          <p>
            <strong>{result.message}</strong>
          </p>
          {result.validation_issues.map((issue: ValidationIssue, index: number) => (
            <p key={`${issue.code ?? 'err'}-${index}`}>{issue.message}</p>
          ))}
          {result.next_steps.length > 0 && (
            <div>
              <strong>Was tun als Nächstes?</strong>
              <ol>
                {result.next_steps.map((step: string, index: number) => (
                  <li key={`error-step-${index}`}>{step}</li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )
    }
    if (canShowPdfSideBySide && showPdf && uploadedFile !== null) {
      return (
        <div className="invoice-split" ref={bindFeedback} tabIndex={-1}>
          <div className="invoice-split__pdf">
            <PdfPreview file={uploadedFile} title="Visuelle PDF" />
          </div>
          <div className="invoice-split__data">
            <InvoiceView
              invoice={result}
              sourceFile={uploadedFile}
              loadEmbeddedDocument={embeddedDocumentLoader}
              onUpgrade={canUpgradePlan ? () => onNavigate('pricing') : undefined}
            />
          </div>
        </div>
      )
    }
    return (
      <div ref={bindFeedback} tabIndex={-1}>
        <InvoiceView
          invoice={result}
          sourceFile={uploadedFile}
          loadEmbeddedDocument={embeddedDocumentLoader}
          onUpgrade={canUpgradePlan ? () => onNavigate('pricing') : undefined}
        />
      </div>
    )
  }

  return (
    <main id="main-content" className={pageClassName} tabIndex={-1} aria-busy={loading}>
      {faqJsonLd !== null ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd }} />
      ) : null}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      <header className="page__header">
        <div className="page__header-row">
          <AppLink href="/" className="page__home">
            Startseite
          </AppLink>
          <PageNav onNavigate={onNavigate} session={session} onLogout={onLogout} />
        </div>
        <h1 tabIndex={-1}>{page?.h1 ?? 'XRechnung oder ZUGFeRD hochladen'}</h1>
        <p className="page__lead">
          {page?.description ??
            'XRechnung-XML oder ZUGFeRD-PDF hochladen und als lesbare Rechnung öffnen.'}
        </p>
      </header>

      {page !== null ? (
        <CheckPageInfoCards
          page={page}
          pageItemPrefixes={UPLOAD_PAGE_ITEM_PREFIXES}
          pageHeading="Diese Seite"
          pageHeadingId="upload-page-heading"
          checksHeading="Was das Öffnen umfasst"
          checksHeadingId="upload-checks-heading"
        />
      ) : null}

      {page !== null ? (
        <CheckPageTrustSection
          page={page}
          trustItemPrefixes={UPLOAD_TRUST_ITEM_PREFIXES}
          headingId="upload-trust-heading"
        />
      ) : null}

      {kositDegraded ? (
        <section className="banner banner--warn" role="status">
          <p>
            <strong>Vollprüfung gerade nicht verfügbar.</strong> Der offizielle KoSIT-Validator
            ist nicht erreichbar. Die Datei wird trotzdem gelesen; sie wird nicht als gültig
            gekennzeichnet. Bitte später erneut prüfen oder den Lieferanten um eine korrekte
            XRechnung bitten.
          </p>
        </section>
      ) : null}

      <FileUpload
        onFileSelected={allowsBatch ? undefined : handleFile}
        onFilesSelected={allowsBatch ? handleFiles : undefined}
        multiple={allowsBatch}
        disabled={loading}
        describedBy="upload-limits"
        title={
          allowsBatch
            ? 'Mehrere XRechnung-XML, ZUGFeRD-PDF oder ein ZIP hier ablegen'
            : 'XRechnung XML oder ZUGFeRD PDF hier ablegen'
        }
        hint={
          allowsBatch
            ? 'oder Dateien auswählen (.xml / .pdf / .zip)'
            : 'oder Datei auswählen (.xml / .pdf) — genau eine Datei'
        }
      />
      <p id="upload-limits" className="page__limits">
        {formatUploadLimitsLine(capabilities, session?.plan ?? null)}
      </p>

      {session !== null && !allowsBatch ? (
        <div className="paywall-hint">
          <p className="page__limits">
            Mehrere Dateien auf einmal sind in Plus enthalten. Dieser Tarif prüft eine Datei pro
            Vorgang.
          </p>
          <button type="button" className="btn btn--secondary" onClick={() => onNavigate('pricing')}>
            Plus ansehen
          </button>
        </div>
      ) : null}

      {loading && (
        <div className="progress" role="status" aria-live="polite" aria-busy="true">
          <div className="progress__track" aria-hidden="true">
            <div className="progress__bar" />
          </div>
          <p className="progress__label">Datei wird gelesen und geprüft… Bitte warten.</p>
        </div>
      )}
      {error && (
        <section
          className="status status--error"
          role="alert"
          tabIndex={-1}
          ref={bindFeedback}
        >
          {selectedFilename && <p className="status__file">Datei: {selectedFilename}</p>}
          <p>{error}</p>
          <p>
            <strong>Nächster Schritt:</strong> Datei prüfen oder erneut hochladen. Bleibt das
            Problem bestehen, versuchen Sie es später erneut.
          </p>
          {showUpgradeAction ? (
            <button type="button" className="btn btn--secondary" onClick={() => onNavigate('pricing')}>
              Höhere Kontingente ansehen
            </button>
          ) : null}
        </section>
      )}

      {hasBatchWorkspace && batchJob !== null ? (
        <div className="workspace-split">
          <aside className="workspace-split__files" aria-label="Geprüfte Dateien">
            <BatchSummary
              job={batchJob}
              selectedItemId={selectedBatchItemId}
              onSelectItem={openBatchItem}
              onDownloadPackage={() => {
                void handleDownloadPackage()
              }}
              packageDownloading={packageDownloading}
              onDownloadViewPdfs={() => {
                void handleDownloadViewPdfs()
              }}
              viewPdfDownloading={viewPdfDownloading}
            />
          </aside>
          <section className="workspace-split__detail" aria-label="Rechnungsdaten">
            {result === null ? (
              <p className="workspace-split__placeholder">
                Datei in der Liste wählen, um die Rechnungsdaten zu sehen.
              </p>
            ) : (
              <>
                {result.status !== 'error' ? (
                  <div className="pdf-toggle pdf-toggle--batch">
                    <button
                      type="button"
                      aria-pressed={showGeneratedViewPdf}
                      onClick={() => setShowGeneratedViewPdf((visible: boolean) => !visible)}
                    >
                      {showGeneratedViewPdf
                        ? 'Lesbare PDF ausblenden'
                        : 'Lesbare PDF anzeigen'}
                    </button>
                    <p className="pdf-toggle__hint">
                      Arbeitskopie aus den gelesenen Rechnungsdaten, kein Originalbeleg.
                    </p>
                  </div>
                ) : null}
                {showGeneratedViewPdf && generatedViewPdfLoading ? (
                  <p className="workspace-split__placeholder" role="status">
                    Lesbare PDF wird erstellt…
                  </p>
                ) : null}
                {showGeneratedViewPdf && generatedViewPdfError !== null ? (
                  <section className="status status--error" role="alert">
                    <p>{generatedViewPdfError}</p>
                  </section>
                ) : null}
                {showGeneratedViewPdf && generatedViewPdf !== null ? (
                  <div className="workspace-split__preview">
                    <PdfPreview file={generatedViewPdf} title="Lesbare PDF" />
                  </div>
                ) : null}
                {renderInvoicePanel()}
              </>
            )}
          </section>
        </div>
      ) : (
        <>
          {canShowPdfSideBySide && (
            <div className="pdf-toggle">
              <button
                type="button"
                aria-pressed={showPdf}
                onClick={() => setShowPdf((prev: boolean) => !prev)}
              >
                {showPdf ? 'PDF ausblenden' : 'PDF neben Daten anzeigen'}
              </button>
              <p className="pdf-toggle__hint">
                ZUGFeRD: visuelle PDF neben den aus dem XML gelesenen Daten — hilfreich bei
                Abweichungen.
              </p>
            </div>
          )}
          {renderInvoicePanel()}
        </>
      )}

      {page?.faq && page.faq.length > 0 ? (
        <CheckPageFaq
          items={page.faq}
          heading="Häufige Fragen zum Rechnungseingang"
          headingId="upload-faq-heading"
          idPrefix="upload-faq"
        />
      ) : null}

      {page?.links && page.links.length > 0 ? (
        <ul>
          {page.links.map((link: PublicPageLink) => (
            <li key={link.href}>
              <AppLink href={link.href}>{link.label}</AppLink>
            </li>
          ))}
        </ul>
      ) : null}

      <SiteFooter />
    </main>
  )
}

function isZipFile(file: File): boolean {
  if (file.type === 'application/zip' || file.type === 'application/x-zip-compressed') {
    return true
  }
  return file.name.toLowerCase().endsWith('.zip')
}
