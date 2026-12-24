import { useEffect, useRef, useState, type JSX, type RefObject } from 'react'
import { parseInvoice } from '../api/client'
import {
  CheckPageFaq,
  CheckPageInfoCards,
  CheckPageTrustSection,
} from '../components/CheckPageLayout'
import { FileUpload } from '../components/FileUpload'
import { PageNav } from '../components/PageNav'
import { SiteFooter } from '../components/SiteFooter'
import {
  publicPageByPath,
  publicPageFaqJsonLd,
  type PublicPage,
  type PublicPageLink,
} from '../content/publicPages'
import {
  classifyEInvoice,
  classifyKosit,
  type EInvoiceCheckResult,
  type KositCheckResult,
} from '../einvoiceCheck'
import { AppLink } from '../navigation'
import type { AppRoute } from '../routing'
import { SITE_ORIGIN } from '../seo'
import type { InvoiceParseResponse, MeResponse, ValidationIssue } from '../types/invoice'

const NETWORK_ERROR_MESSAGE: string =
  'Der Dienst ist momentan nicht erreichbar. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.'

const PAGE_PATH: string = '/kosit-validierung'
const KOSIT_ACCEPT_CODE: string = 'KOSIT_OK'

type KositValidationPageProps = {
  onNavigate: (route: AppRoute) => void
  session: MeResponse | null
  onLogout: () => void
}

type CheckTone = 'ok' | 'warn' | 'error'

export function KositValidationPage({
  onNavigate,
  session,
  onLogout,
}: KositValidationPageProps): JSX.Element {
  const page: PublicPage | null = publicPageByPath(PAGE_PATH)
  const faqJsonLd: string | null =
    page === null ? null : publicPageFaqJsonLd(page, `${SITE_ORIGIN}${PAGE_PATH}`)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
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
        <h1 tabIndex={-1}>{page?.h1 ?? 'KoSIT Validator online'}</h1>
        <p className="page__lead">
          {page?.description ??
            'XRechnung und ZUGFeRD online mit dem offiziellen KoSIT Validator prüfen, ohne Java zu installieren.'}
        </p>
      </header>

      {page !== null ? (
        <CheckPageInfoCards
          page={page}
          pageItemPrefixes={KOSIT_PAGE_ITEM_PREFIXES}
          pageHeading="Diese Seite"
          pageHeadingId="kosit-page-heading"
          checksHeading="Was der KoSIT Validator prüft"
          checksHeadingId="kosit-checks-heading"
        />
      ) : null}

      {page !== null ? (
        <CheckPageTrustSection
          page={page}
          trustItemPrefixes={KOSIT_TRUST_ITEM_PREFIXES}
          headingId="kosit-trust-heading"
        />
      ) : null}

      <FileUpload
        onFileSelected={(file: File) => {
          void handleFile(file)
        }}
        disabled={loading}
        title="Rechnung für KoSIT hier ablegen"
        hint="oder Datei auswählen (.xml / .pdf) — genau eine Datei"
      />

      {loading ? (
        <div className="progress" role="status" aria-live="polite" aria-busy="true">
          <div className="progress__track" aria-hidden="true">
            <div className="progress__bar" />
          </div>
          <p className="progress__label">KoSIT prüft die Datei… Bitte warten.</p>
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

      {result !== null ? <KositResult invoice={result} feedbackRef={feedbackRef} /> : null}

      {page?.faq && page.faq.length > 0 ? (
        <CheckPageFaq
          items={page.faq}
          heading="Häufige Fragen zum KoSIT Validator"
          headingId="kosit-faq-heading"
          idPrefix="kosit-faq"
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

const KOSIT_PAGE_ITEM_PREFIXES: readonly string[] = [
  'Nur KoSIT:',
  'Dateien:',
  'Ergebnis:',
  'Stand:',
]

const KOSIT_TRUST_ITEM_PREFIXES: readonly string[] = [
  'Server in Deutschland:',
  'Nach der Anfrage gelöscht:',
  'Offizieller KoSIT Validator:',
]

type KositResultProps = {
  invoice: InvoiceParseResponse
  feedbackRef: RefObject<HTMLElement | null>
}

function KositResult({ invoice, feedbackRef }: KositResultProps): JSX.Element {
  const verdict: EInvoiceCheckResult = classifyEInvoice(invoice)
  const kosit: KositCheckResult = classifyKosit(invoice)
  const tone: CheckTone = resultTone(verdict, kosit)
  const findings: ValidationIssue[] = invoice.validation_issues.filter(
    (issue: ValidationIssue): boolean => issue.code !== KOSIT_ACCEPT_CODE,
  )
  const engine: string | null = engineDetail(invoice)
  return (
    <section
      className={`check-result check-result--${tone}`}
      role="status"
      tabIndex={-1}
      ref={(node: HTMLElement | null) => {
        feedbackRef.current = node
      }}
    >
      {invoice.filename ? <p className="check-result__file">{invoice.filename}</p> : null}
      <h2 className="check-result__title">{kositHeadline(verdict, kosit)}</h2>
      <ul className="check-result__checks">
        <li>
          <span className="check-result__label">KoSIT</span>
          <span className="check-result__value">{kositValue(verdict, kosit)}</span>
          <span className={`badge ${badgeClass(kositTone(kosit))}`}>{kositBadge(kosit)}</span>
        </li>
        {engine !== null ? (
          <li>
            <span className="check-result__label">Prüfengine</span>
            <span className="check-result__value">{engine}</span>
          </li>
        ) : null}
      </ul>
      {verdict !== 'einvoice' ? <p className="check-result__note">{invoice.message}</p> : null}
      {findings.length > 0 ? (
        <ul className="check-result__issues">
          {findings.map((issue: ValidationIssue, index: number) => (
            <li key={`${issue.code ?? 'issue'}-${index}`}>{issue.message}</li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function resultTone(verdict: EInvoiceCheckResult, kosit: KositCheckResult): CheckTone {
  if (verdict !== 'einvoice' || kosit === 'not_conform') {
    return 'error'
  }
  if (kosit === 'not_checked') {
    return 'warn'
  }
  return 'ok'
}

function kositTone(kosit: KositCheckResult): CheckTone {
  if (kosit === 'conform') {
    return 'ok'
  }
  if (kosit === 'not_conform') {
    return 'error'
  }
  return 'warn'
}

function kositBadge(kosit: KositCheckResult): string {
  if (kosit === 'conform') {
    return 'Entspricht'
  }
  if (kosit === 'not_conform') {
    return 'Entspricht nicht'
  }
  return 'Nicht geprüft'
}

function kositValue(verdict: EInvoiceCheckResult, kosit: KositCheckResult): string {
  if (verdict !== 'einvoice') {
    return 'Nur für E-Rechnungen'
  }
  if (kosit === 'conform') {
    return 'Offizielle Prüfung abgeschlossen'
  }
  if (kosit === 'not_conform') {
    return 'Prüfregeln nicht erfüllt'
  }
  return 'Prüfung nicht ausgeführt'
}

function kositHeadline(verdict: EInvoiceCheckResult, kosit: KositCheckResult): string {
  if (verdict !== 'einvoice') {
    return 'KoSIT prüft nur E-Rechnungen.'
  }
  if (kosit === 'conform') {
    return 'KoSIT: Die Rechnung entspricht.'
  }
  if (kosit === 'not_conform') {
    return 'KoSIT: Die Rechnung entspricht nicht.'
  }
  return 'KoSIT: Die Prüfung wurde nicht ausgeführt.'
}

function engineDetail(invoice: InvoiceParseResponse): string | null {
  const parts: string[] = []
  const version: string | null = invoice.validation_meta.engine_version
  const scenarios: string | null = invoice.validation_meta.scenarios_version
  if (version) {
    parts.push(`Validator ${version}`)
  }
  if (scenarios) {
    parts.push(scenarios)
  }
  if (parts.length === 0) {
    return null
  }
  return parts.join(' · ')
}

function badgeClass(tone: CheckTone): string {
  if (tone === 'ok') {
    return 'badge--ok'
  }
  if (tone === 'error') {
    return 'badge--error'
  }
  return 'badge--warn'
}
