import { useEffect, useRef, useState, type JSX, type RefObject } from 'react'
import { parseInvoice } from '../api/client'
import { FileUpload } from '../components/FileUpload'
import { PageNav } from '../components/PageNav'
import { SiteFooter } from '../components/SiteFooter'
import {
  publicPageByPath,
  publicPageFaqJsonLd,
  type PublicPage,
  type PublicPageFaq,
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
    <main id="main-content" className="page page--kosit" tabIndex={-1} aria-busy={loading}>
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
          {page?.description ?? 'Diese Seite prüft die Datei nur mit dem offiziellen KoSIT Validator.'}
        </p>
      </header>

      {page !== null ? <KositInfoCards page={page} /> : null}

      {page !== null ? <KositTrustSection page={page} /> : null}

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
        <section className="legal-section kosit-faq" aria-labelledby="kosit-faq-heading">
          <h2 id="kosit-faq-heading">Häufige Fragen zum KoSIT Validator</h2>
          {page.faq.map((item: PublicPageFaq, index: number) => (
            <KositFaqItem key={item.question} item={item} index={index} />
          ))}
        </section>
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

function paragraphStartsWith(item: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix: string): boolean => item.startsWith(prefix))
}

type KositTrustSectionProps = {
  page: PublicPage
}

function KositTrustSection({ page }: KositTrustSectionProps): JSX.Element | null {
  const items: readonly string[] = page.paragraphs.filter((item: string): boolean =>
    paragraphStartsWith(item, KOSIT_TRUST_ITEM_PREFIXES),
  )
  const notes: readonly string[] = page.paragraphs.filter(
    (item: string): boolean => !item.includes(': '),
  )
  if (items.length === 0) {
    return null
  }

  return (
    <section className="kosit-trust" aria-labelledby="kosit-trust-heading">
      <h2 id="kosit-trust-heading">Was mit Ihrer Datei passiert</h2>
      <div className="kosit-trust__grid">
        {items.map((item: string) => {
          const copy: KositCheckCopy = kositCheckCopy(item)
          return (
            <article key={item} className="kosit-trust-card">
              <h3>{copy.title}</h3>
              <p>{copy.detail}</p>
            </article>
          )
        })}
      </div>
      {notes.map((note: string) => (
        <p key={note} className="kosit-trust__note">
          {note} <AppLink href="/datenschutz">Zur Datenschutzerklärung</AppLink>
        </p>
      ))}
    </section>
  )
}

type KositCheckCopy = {
  title: string
  detail: string
}

type KositInfoCardsProps = {
  page: PublicPage
}

function KositInfoCards({ page }: KositInfoCardsProps): JSX.Element | null {
  const pageItems: readonly string[] = page.paragraphs.filter((item: string): boolean =>
    paragraphStartsWith(item, KOSIT_PAGE_ITEM_PREFIXES),
  )
  const checkItems: readonly string[] = page.listItems ?? []
  if (pageItems.length === 0 && checkItems.length === 0) {
    return null
  }

  return (
    <div className="kosit-info">
      <div className="kosit-info__grid">
        {pageItems.length > 0 ? (
          <KositInfoCard heading="Diese Seite" headingId="kosit-page-heading" items={pageItems} />
        ) : null}
        {checkItems.length > 0 ? (
          <KositInfoCard
            heading="Was der KoSIT Validator prüft"
            headingId="kosit-checks-heading"
            items={checkItems}
          />
        ) : null}
      </div>
    </div>
  )
}

type KositInfoCardProps = {
  heading: string
  headingId: string
  items: readonly string[]
}

function KositInfoCard({ heading, headingId, items }: KositInfoCardProps): JSX.Element {
  return (
    <section className="kosit-info-card" aria-labelledby={headingId}>
      <h2 id={headingId}>{heading}</h2>
      <ul>
        {items.map((item: string) => {
          const copy: KositCheckCopy = kositCheckCopy(item)
          return (
            <li key={item}>
              <span className="kosit-info-card__mark" aria-hidden="true">
                ✓
              </span>
              <span>
                <strong>{copy.title}</strong>
                {copy.detail !== '' ? `: ${copy.detail}` : null}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function kositCheckCopy(item: string): KositCheckCopy {
  const separator: string = ': '
  const separatorIndex: number = item.indexOf(separator)
  if (separatorIndex === -1) {
    return { title: item, detail: '' }
  }
  return {
    title: item.slice(0, separatorIndex),
    detail: item.slice(separatorIndex + separator.length),
  }
}

type KositFaqItemProps = {
  item: PublicPageFaq
  index: number
}

function KositFaqItem({ item, index }: KositFaqItemProps): JSX.Element {
  const [open, setOpen] = useState<boolean>(false)
  const buttonId: string = `kosit-faq-question-${index}`
  const panelId: string = `kosit-faq-answer-${index}`

  return (
    <div className={open ? 'faq-item faq-item--open' : 'faq-item'}>
      <h3 className="faq-item__heading">
        <button
          type="button"
          id={buttonId}
          className="faq-item__question"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            setOpen((current: boolean): boolean => !current)
          }}
        >
          <span>{item.question}</span>
          <span className="faq-item__chevron" aria-hidden="true" />
        </button>
      </h3>
      <div
        id={panelId}
        className="faq-item__panel"
        role="region"
        aria-labelledby={buttonId}
        aria-hidden={!open}
      >
        <div className="faq-item__panel-inner">
          <p>{item.answer}</p>
        </div>
      </div>
    </div>
  )
}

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
