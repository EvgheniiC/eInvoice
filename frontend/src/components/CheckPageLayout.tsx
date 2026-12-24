import { useState, type JSX } from 'react'
import type { PublicPage, PublicPageFaq } from '../content/publicPages'
import { AppLink } from '../navigation'

type CheckCopy = {
  title: string
  detail: string
}

function checkCopy(item: string): CheckCopy {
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

function paragraphStartsWith(item: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix: string): boolean => item.startsWith(prefix))
}

type CheckPageTrustSectionProps = {
  page: PublicPage
  trustItemPrefixes: readonly string[]
  headingId: string
}

export function CheckPageTrustSection({
  page,
  trustItemPrefixes,
  headingId,
}: CheckPageTrustSectionProps): JSX.Element | null {
  const items: readonly string[] = page.paragraphs.filter((item: string): boolean =>
    paragraphStartsWith(item, trustItemPrefixes),
  )
  const notes: readonly string[] = page.paragraphs.filter(
    (item: string): boolean => !item.includes(': '),
  )
  if (items.length === 0) {
    return null
  }

  return (
    <section className="check-trust" aria-labelledby={headingId}>
      <h2 id={headingId}>Was mit Ihrer Datei passiert</h2>
      <div className="check-trust__grid">
        {items.map((item: string) => {
          const copy: CheckCopy = checkCopy(item)
          return (
            <article key={item} className="check-trust-card">
              <h3>{copy.title}</h3>
              <p>{copy.detail}</p>
            </article>
          )
        })}
      </div>
      {notes.map((note: string) => (
        <p key={note} className="check-trust__note">
          {note} <AppLink href="/datenschutz">Zur Datenschutzerklärung</AppLink>
        </p>
      ))}
    </section>
  )
}

type CheckPageInfoCardsProps = {
  page: PublicPage
  pageItemPrefixes: readonly string[]
  pageHeading: string
  pageHeadingId: string
  checksHeading: string
  checksHeadingId: string
}

export function CheckPageInfoCards({
  page,
  pageItemPrefixes,
  pageHeading,
  pageHeadingId,
  checksHeading,
  checksHeadingId,
}: CheckPageInfoCardsProps): JSX.Element | null {
  const pageItems: readonly string[] = page.paragraphs.filter((item: string): boolean =>
    paragraphStartsWith(item, pageItemPrefixes),
  )
  const checkItems: readonly string[] = page.listItems ?? []
  if (pageItems.length === 0 && checkItems.length === 0) {
    return null
  }

  return (
    <div className="check-info">
      <div className="check-info__grid">
        {pageItems.length > 0 ? (
          <CheckPageInfoCard heading={pageHeading} headingId={pageHeadingId} items={pageItems} />
        ) : null}
        {checkItems.length > 0 ? (
          <CheckPageInfoCard
            heading={checksHeading}
            headingId={checksHeadingId}
            items={checkItems}
          />
        ) : null}
      </div>
    </div>
  )
}

type CheckPageInfoCardProps = {
  heading: string
  headingId: string
  items: readonly string[]
}

function CheckPageInfoCard({ heading, headingId, items }: CheckPageInfoCardProps): JSX.Element {
  return (
    <section className="check-info-card" aria-labelledby={headingId}>
      <h2 id={headingId}>{heading}</h2>
      <ul>
        {items.map((item: string) => {
          const copy: CheckCopy = checkCopy(item)
          return (
            <li key={item}>
              <span className="check-info-card__mark" aria-hidden="true">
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

type CheckPageFaqProps = {
  items: readonly PublicPageFaq[]
  heading: string
  headingId: string
  idPrefix: string
}

export function CheckPageFaq({
  items,
  heading,
  headingId,
  idPrefix,
}: CheckPageFaqProps): JSX.Element {
  return (
    <section className="legal-section check-faq" aria-labelledby={headingId}>
      <h2 id={headingId}>{heading}</h2>
      {items.map((item: PublicPageFaq, index: number) => (
        <CheckPageFaqItem key={item.question} item={item} index={index} idPrefix={idPrefix} />
      ))}
    </section>
  )
}

type CheckPageFaqItemProps = {
  item: PublicPageFaq
  index: number
  idPrefix: string
}

function CheckPageFaqItem({ item, index, idPrefix }: CheckPageFaqItemProps): JSX.Element {
  const [open, setOpen] = useState<boolean>(false)
  const buttonId: string = `${idPrefix}-question-${index}`
  const panelId: string = `${idPrefix}-answer-${index}`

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
          <span className="faq-item__icon" aria-hidden="true" />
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
