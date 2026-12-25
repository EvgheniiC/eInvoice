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
  eInvoiceFormatLabel,
  type EInvoiceCheckResult,
  type KositCheckResult,
} from '../einvoiceCheck'
import { AppLink } from '../navigation'
import type { AppRoute } from '../routing'
import { SITE_ORIGIN } from '../seo'
import type {
  InvoiceParseResponse,
  MeResponse,
  MismatchField,
  ValidationIssue,
} from '../types/invoice'

const NETWORK_ERROR_MESSAGE: string =
  'Der Dienst ist momentan nicht erreichbar. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.'

const PAGE_PATH: string = '/xrechnung-zugferd-pruefen'
const KOSIT_ACCEPT_CODE: string = 'KOSIT_OK'
const PDF_XML_MATCH_CODE: string = 'PDF_XML_MATCH'
const PDF_TEXT_EMPTY_CODE: string = 'PDF_TEXT_EMPTY'

const CHECK_PAGE_ITEM_PREFIXES: readonly string[] = [
  'Drei Prüfungen:',
  'Dateien:',
  'Ergebnis:',
  'Stand:',
]

const CHECK_TRUST_ITEM_PREFIXES: readonly string[] = [
  'Server in Deutschland:',
  'Nach der Anfrage gelöscht:',
  'Format, KoSIT und Abgleich:',
]

type XrechnungZugferdCheckPageProps = {
  onNavigate: (route: AppRoute) => void
  session: MeResponse | null
  onLogout: () => void
}

type CheckTone = 'ok' | 'warn' | 'error'

type AbgleichResult = 'match' | 'mismatch' | 'xml_only' | 'unreadable' | 'not_checked'

export function XrechnungZugferdCheckPage({
  onNavigate,
  session,
  onLogout,
}: XrechnungZugferdCheckPageProps): JSX.Element {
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
        <h1 tabIndex={-1}>{page?.h1 ?? 'XRechnung und ZUGFeRD prüfen'}</h1>
        <p className="page__lead">
          {page?.description ??
            'XRechnung und ZUGFeRD prüfen: Format, KoSIT und Warnung, wenn PDF und XML voneinander abweichen.'}
        </p>
      </header>

      {page !== null ? (
        <CheckPageInfoCards
          page={page}
          pageItemPrefixes={CHECK_PAGE_ITEM_PREFIXES}
          pageHeading="Diese Seite"
          pageHeadingId="pruefen-page-heading"
          checksHeading="Was die Prüfung umfasst"
          checksHeadingId="pruefen-checks-heading"
        />
      ) : null}

      {page !== null ? (
        <CheckPageTrustSection
          page={page}
          trustItemPrefixes={CHECK_TRUST_ITEM_PREFIXES}
          headingId="pruefen-trust-heading"
        />
      ) : null}

      <FileUpload
        onFileSelected={(file: File) => {
          void handleFile(file)
        }}
        disabled={loading}
        title="XRechnung oder ZUGFeRD hier ablegen"
        hint="oder Datei auswählen (.xml / .pdf) — genau eine Datei"
      />

      {loading ? (
        <div className="progress" role="status" aria-live="polite" aria-busy="true">
          <div className="progress__track" aria-hidden="true">
            <div className="progress__bar" />
          </div>
          <p className="progress__label">Datei wird geprüft… Bitte warten.</p>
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

      {result !== null ? <CheckResult invoice={result} feedbackRef={feedbackRef} /> : null}

      {page?.faq && page.faq.length > 0 ? (
        <CheckPageFaq
          items={page.faq}
          heading="Häufige Fragen zur Prüfung von XRechnung und ZUGFeRD"
          headingId="pruefen-faq-heading"
          idPrefix="pruefen-faq"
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

type CheckResultProps = {
  invoice: InvoiceParseResponse
  feedbackRef: RefObject<HTMLElement | null>
}

function CheckResult({ invoice, feedbackRef }: CheckResultProps): JSX.Element {
  const verdict: EInvoiceCheckResult = classifyEInvoice(invoice)
  const kosit: KositCheckResult = classifyKosit(invoice)
  const abgleich: AbgleichResult = classifyAbgleich(invoice)
  const tone: CheckTone = resultTone(verdict, kosit, abgleich)
  const finding: ValidationIssue | null = kosit === 'not_conform' ? primaryKositIssue(invoice) : null
  const issues: ValidationIssue[] = invoice.validation_issues.filter(
    (issue: ValidationIssue): boolean =>
      issue.code !== KOSIT_ACCEPT_CODE && issue.code !== PDF_XML_MATCH_CODE && issue !== finding,
  )
  const showMessage: boolean =
    finding === null && (verdict !== 'einvoice' || kosit !== 'conform' || abgleich === 'mismatch')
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
      <h2 className="check-result__title">{verdictHeadline(verdict, abgleich)}</h2>
      <ul className="check-result__checks">
        <li>
          <span className="check-result__label">Format</span>
          <span className="check-result__value">{formatValue(verdict, invoice.file_type)}</span>
          <span className={`badge ${badgeClass(verdictTone(verdict))}`}>{formatBadge(verdict)}</span>
        </li>
        <li>
          <span className="check-result__label">KoSIT</span>
          <span className="check-result__value">{kositValue(kosit, verdict, invoice, finding)}</span>
          <span className={`badge ${badgeClass(kositTone(kosit))}`}>{kositBadge(kosit)}</span>
        </li>
        <li>
          <span className="check-result__label">Abgleich</span>
          <span className="check-result__value">{abgleichValue(abgleich, invoice)}</span>
          <span className={`badge ${badgeClass(abgleichTone(abgleich))}`}>
            {abgleichBadge(abgleich)}
          </span>
        </li>
      </ul>
      {showMessage ? <p className="check-result__note">{invoice.message}</p> : null}
      {issues.length > 0 ? (
        <ul className="check-result__issues">
          {issues.map((issue: ValidationIssue, index: number) => (
            <li key={`${issue.code ?? 'issue'}-${index}`}>{issue.message}</li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function classifyAbgleich(invoice: InvoiceParseResponse): AbgleichResult {
  const verdict: EInvoiceCheckResult = classifyEInvoice(invoice)
  if (verdict !== 'einvoice') {
    return 'not_checked'
  }
  if (invoice.file_type !== 'zugferd_pdf') {
    return 'xml_only'
  }
  if (hasPdfXmlMismatch(invoice)) {
    return 'mismatch'
  }
  if (invoice.mismatch_fields.length > 0) {
    return 'match'
  }
  const emptyPdfText: boolean = invoice.validation_issues.some(
    (issue: ValidationIssue): boolean => issue.code === PDF_TEXT_EMPTY_CODE,
  )
  if (emptyPdfText) {
    return 'unreadable'
  }
  return 'not_checked'
}

function hasPdfXmlMismatch(invoice: InvoiceParseResponse): boolean {
  return invoice.mismatch_fields.some(
    (item: MismatchField): boolean => Boolean(item.xml_value) && !item.matched,
  )
}

function resultTone(
  verdict: EInvoiceCheckResult,
  kosit: KositCheckResult,
  abgleich: AbgleichResult,
): CheckTone {
  if (verdict !== 'einvoice' || kosit === 'not_conform' || abgleich === 'mismatch') {
    return 'error'
  }
  if (kosit === 'not_checked' || abgleich === 'unreadable' || abgleich === 'not_checked') {
    return 'warn'
  }
  return 'ok'
}

function verdictTone(verdict: EInvoiceCheckResult): CheckTone {
  if (verdict === 'einvoice') {
    return 'ok'
  }
  if (verdict === 'not_einvoice') {
    return 'error'
  }
  return 'warn'
}

function formatBadge(verdict: EInvoiceCheckResult): string {
  if (verdict === 'einvoice') {
    return 'Ja'
  }
  if (verdict === 'not_einvoice') {
    return 'Nein'
  }
  return 'Unklar'
}

function formatValue(verdict: EInvoiceCheckResult, fileType: string | null): string {
  if (verdict === 'einvoice') {
    return eInvoiceFormatLabel(fileType)
  }
  return 'Kein E-Rechnungsformat'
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

function primaryKositIssue(invoice: InvoiceParseResponse): ValidationIssue | null {
  const errors: ValidationIssue[] = invoice.validation_issues.filter(
    (issue: ValidationIssue): boolean => issue.level === 'error' && issue.code !== KOSIT_ACCEPT_CODE,
  )
  const named: ValidationIssue | undefined = errors.find(
    (issue: ValidationIssue): boolean =>
      issue.code === 'KOSIT_NO_SCENARIO' || issue.code === 'KOSIT_FAILED',
  )
  return named ?? errors[0] ?? null
}

function kositValue(
  kosit: KositCheckResult,
  verdict: EInvoiceCheckResult,
  invoice: InvoiceParseResponse,
  finding: ValidationIssue | null,
): string {
  if (kosit === 'conform') {
    const parts: string[] = []
    const version: string | null = invoice.validation_meta.engine_version
    const scenarios: string | null = invoice.validation_meta.scenarios_version
    if (version) {
      parts.push(`Validator ${version}`)
    }
    if (scenarios) {
      parts.push(scenarios)
    }
    return parts.length > 0 ? parts.join(' · ') : 'Offizielle Prüfung abgeschlossen'
  }
  if (kosit === 'not_conform') {
    return finding?.message ?? 'Prüfregeln nicht erfüllt'
  }
  if (verdict === 'einvoice') {
    return 'Prüfung nicht ausgeführt'
  }
  return 'Nur für E-Rechnungen'
}

function abgleichTone(abgleich: AbgleichResult): CheckTone {
  if (abgleich === 'match' || abgleich === 'xml_only') {
    return 'ok'
  }
  if (abgleich === 'mismatch') {
    return 'error'
  }
  return 'warn'
}

function abgleichBadge(abgleich: AbgleichResult): string {
  if (abgleich === 'match') {
    return 'Stimmt überein'
  }
  if (abgleich === 'mismatch') {
    return 'Weicht ab'
  }
  if (abgleich === 'xml_only') {
    return 'Nicht nötig'
  }
  if (abgleich === 'unreadable') {
    return 'Unklar'
  }
  return 'Nicht geprüft'
}

function abgleichValue(abgleich: AbgleichResult, invoice: InvoiceParseResponse): string {
  if (abgleich === 'match') {
    return 'PDF und XML stimmen überein'
  }
  if (abgleich === 'mismatch') {
    const labels: string[] = invoice.mismatch_fields
      .filter((item: MismatchField): boolean => Boolean(item.xml_value) && !item.matched)
      .map((item: MismatchField): string => item.label)
    return labels.length > 0 ? labels.join(', ') : 'PDF und XML weichen ab'
  }
  if (abgleich === 'xml_only') {
    return 'Nur bei ZUGFeRD'
  }
  if (abgleich === 'unreadable') {
    return 'PDF-Text konnte nicht gelesen werden'
  }
  return 'Abgleich nicht ausgeführt'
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

function verdictHeadline(verdict: EInvoiceCheckResult, abgleich: AbgleichResult): string {
  if (verdict === 'einvoice' && abgleich === 'mismatch') {
    return 'Ja. Das ist eine E-Rechnung. PDF und XML weichen ab.'
  }
  if (verdict === 'einvoice') {
    return 'Ja. Das ist eine E-Rechnung.'
  }
  if (verdict === 'not_einvoice') {
    return 'Nein. Das ist keine E-Rechnung.'
  }
  return 'Die Datei konnte nicht als E-Rechnung gelesen werden.'
}
