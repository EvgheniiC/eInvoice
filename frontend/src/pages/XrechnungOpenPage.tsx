import { useEffect, useRef, useState, type JSX, type RefObject } from 'react'
import { parseInvoice } from '../api/client'
import {
  CheckPageFaq,
  CheckPageInfoCards,
  CheckPageTrustSection,
} from '../components/CheckPageLayout'
import { FileUpload } from '../components/FileUpload'
import { InvoiceView } from '../components/InvoiceView'
import { PageNav } from '../components/PageNav'
import { SiteFooter } from '../components/SiteFooter'
import {
  publicPageByPath,
  publicPageFaqJsonLd,
  type PublicPage,
  type PublicPageLink,
} from '../content/publicPages'
import { AppLink } from '../navigation'
import type { AppRoute } from '../routing'
import { SITE_ORIGIN } from '../seo'
import type { InvoiceParseResponse, MeResponse, ValidationIssue } from '../types/invoice'

const NETWORK_ERROR_MESSAGE: string =
  'Der Dienst ist momentan nicht erreichbar. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.'

const PAGE_PATH: string = '/xrechnung-oeffnen'
const XML_ACCEPT: string = '.xml,application/xml,text/xml'

const XRECHNUNG_PAGE_ITEM_PREFIXES: readonly string[] = [
  'Zwei Schritte:',
  'Dateien:',
  'Ergebnis:',
  'Ansicht:',
]

const XRECHNUNG_TRUST_ITEM_PREFIXES: readonly string[] = [
  'Server in Deutschland:',
  'Nach der Anfrage gelöscht:',
  'Lesbare Ansicht:',
]

type XrechnungOpenPageProps = {
  onNavigate: (route: AppRoute) => void
  session: MeResponse | null
  onLogout: () => void
}

export function XrechnungOpenPage({
  onNavigate,
  session,
  onLogout,
}: XrechnungOpenPageProps): JSX.Element {
  const page: PublicPage | null = publicPageByPath(PAGE_PATH)
  const faqJsonLd: string | null =
    page === null ? null : publicPageFaqJsonLd(page, `${SITE_ORIGIN}${PAGE_PATH}`)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [result, setResult] = useState<InvoiceParseResponse | null>(null)
  const inFlightRef: RefObject<boolean> = useRef<boolean>(false)
  const feedbackRef: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (loading || (error === null && result === null)) {
      return
    }
    feedbackRef.current?.focus()
  }, [loading, error, result])

  async function handleFile(file: File): Promise<void> {
    if (inFlightRef.current) {
      return
    }
    inFlightRef.current = true
    setLoading(true)
    setError(null)
    setResult(null)
    setUploadedFile(file)
    try {
      const response: InvoiceParseResponse = await parseInvoice(file)
      setResult(response)
    } catch (err: unknown) {
      const message: string = err instanceof Error ? err.message : NETWORK_ERROR_MESSAGE
      setError(message === 'Failed to fetch' ? NETWORK_ERROR_MESSAGE : message)
    } finally {
      inFlightRef.current = false
      setLoading(false)
    }
  }

  return (
    <main id="main-content" className="page page--check" tabIndex={-1} aria-busy={loading}>
      {faqJsonLd !== null ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd }} />
      ) : null}
      <header className="page__header">
        <div className="page__header-row">
          <AppLink href="/" className="page__home">
            Startseite
          </AppLink>
          <PageNav onNavigate={onNavigate} session={session} onLogout={onLogout} />
        </div>
        <h1 tabIndex={-1}>{page?.h1 ?? 'XRechnung öffnen'}</h1>
        <p className="page__lead">
          {page?.description ??
            'XRechnung-XML hochladen und als lesbare Rechnung öffnen: Nummer, Betrag, Fälligkeit und IBAN.'}
        </p>
      </header>

      {page !== null ? (
        <CheckPageInfoCards
          page={page}
          pageItemPrefixes={XRECHNUNG_PAGE_ITEM_PREFIXES}
          pageHeading="Diese Seite"
          pageHeadingId="xrechnung-page-heading"
          checksHeading="Was das Öffnen umfasst"
          checksHeadingId="xrechnung-checks-heading"
        />
      ) : null}

      {page !== null ? (
        <CheckPageTrustSection
          page={page}
          trustItemPrefixes={XRECHNUNG_TRUST_ITEM_PREFIXES}
          headingId="xrechnung-trust-heading"
        />
      ) : null}

      <FileUpload
        onFileSelected={(file: File) => {
          void handleFile(file)
        }}
        disabled={loading}
        accept={XML_ACCEPT}
        title="XRechnung zum Öffnen hier ablegen"
        hint="oder Datei auswählen (.xml) — genau eine Datei"
      />

      {loading ? (
        <div className="progress" role="status" aria-live="polite" aria-busy="true">
          <div className="progress__track" aria-hidden="true">
            <div className="progress__bar" />
          </div>
          <p className="progress__label">Datei wird gelesen… Bitte warten.</p>
        </div>
      ) : null}

      {error !== null ? (
        <section
          className="status status--error"
          role="alert"
          tabIndex={-1}
          ref={(node: HTMLElement | null) => {
            feedbackRef.current = node
          }}
        >
          <p>{error}</p>
        </section>
      ) : null}

      {result !== null && result.status === 'error' ? (
        <section
          className="status status--error"
          role="alert"
          tabIndex={-1}
          ref={(node: HTMLElement | null) => {
            feedbackRef.current = node
          }}
        >
          {result.filename ? <p className="status__file">Datei: {result.filename}</p> : null}
          <p>
            <strong>{result.message}</strong>
          </p>
          {result.validation_issues.map((issue: ValidationIssue, index: number) => (
            <p key={`${issue.code ?? 'err'}-${index}`}>{issue.message}</p>
          ))}
          {result.next_steps.length > 0 ? (
            <div>
              <strong>Was tun als Nächstes?</strong>
              <ol>
                {result.next_steps.map((step: string, index: number) => (
                  <li key={`error-step-${index}`}>{step}</li>
                ))}
              </ol>
            </div>
          ) : null}
        </section>
      ) : null}

      {result !== null && result.status !== 'error' ? (
        <div
          tabIndex={-1}
          ref={(node: HTMLElement | null) => {
            feedbackRef.current = node
          }}
        >
          <InvoiceView invoice={result} sourceFile={uploadedFile} />
        </div>
      ) : null}

      {page?.faq && page.faq.length > 0 ? (
        <CheckPageFaq
          items={page.faq}
          heading="Häufige Fragen zum Öffnen einer XRechnung"
          headingId="xrechnung-faq-heading"
          idPrefix="xrechnung-faq"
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
