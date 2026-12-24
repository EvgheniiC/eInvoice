import type { JSX } from 'react'
import { PageNav } from '../components/PageNav'
import { SiteFooter } from '../components/SiteFooter'
import { legalDocumentByPath, type LegalDocument, type LegalSection } from '../content/legal'
import { publicPageByPath, type PublicPage } from '../content/publicPages'
import { AppLink } from '../navigation'
import type { AppRoute } from '../routing'
import type { MeResponse } from '../types/invoice'

type LegalPageProps = {
  pathname: string
  onNavigate: (route: AppRoute) => void
  session: MeResponse | null
  onLogout: () => void
}

export function LegalPage({
  pathname,
  onNavigate,
  session,
  onLogout,
}: LegalPageProps): JSX.Element {
  const page: PublicPage | null = publicPageByPath(pathname)
  const document: LegalDocument | null = legalDocumentByPath(pathname)
  const otherPath: string = pathname.includes('datenschutz') ? '/impressum' : '/datenschutz'
  const otherLabel: string = otherPath === '/impressum' ? 'Impressum' : 'Datenschutzerklärung'

  if (page === null || document === null) {
    return (
      <main id="main-content" className="page" tabIndex={-1}>
        <h1 tabIndex={-1}>Seite nicht gefunden</h1>
        <AppLink href="/">Zur Startseite</AppLink>
      </main>
    )
  }

  return (
    <main id="main-content" className="page page--legal" tabIndex={-1}>
      <header className="page__header">
        <div className="page__header-row">
          <AppLink href="/" className="page__home">
            Startseite
          </AppLink>
          <PageNav onNavigate={onNavigate} session={session} onLogout={onLogout} />
        </div>
        <h1 tabIndex={-1}>{page.h1}</h1>
        <p className="page__lead">{page.description}</p>
      </header>

      <article id={document.id} className="legal-document">
        <p className="page__lead">{document.intro}</p>
        <p className="page__limits">{document.updatedLabel}</p>
        {document.sections.map((section: LegalSection) => (
          <section key={`${document.id}-${section.heading}`} className="legal-section">
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph: string, index: number) => (
              <p key={`${section.heading}-p-${index}`}>{paragraph}</p>
            ))}
            {section.listItems ? (
              <ul>
                {section.listItems.map((item: string, index: number) => (
                  <li key={`${section.heading}-li-${index}`}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </article>

      <p>
        <AppLink href={otherPath}>{otherLabel}</AppLink>
      </p>

      <SiteFooter />
    </main>
  )
}
