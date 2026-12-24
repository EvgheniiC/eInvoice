import type { JSX } from 'react'
import { PageNav } from '../components/PageNav'
import { SiteFooter } from '../components/SiteFooter'
import { AppLink } from '../navigation'
import type { AppRoute } from '../routing'
import type { MeResponse } from '../types/invoice'

type NotFoundPageProps = {
  onNavigate: (route: AppRoute) => void
  session: MeResponse | null
  onLogout: () => void
}

export function NotFoundPage({
  onNavigate,
  session,
  onLogout,
}: NotFoundPageProps): JSX.Element {
  return (
    <main id="main-content" className="page" tabIndex={-1}>
      <header className="page__header">
        <div className="page__header-row">
          <AppLink href="/" className="page__home">
            Startseite
          </AppLink>
          <PageNav onNavigate={onNavigate} session={session} onLogout={onLogout} />
        </div>
        <h1 tabIndex={-1}>Seite nicht gefunden</h1>
        <p className="page__lead">
          Diese Adresse gibt es nicht. Öffnen Sie die Startseite oder laden Sie eine Rechnung hoch.
        </p>
      </header>
      <p>
        <AppLink href="/" className="btn btn--primary">
          Zur Startseite
        </AppLink>
      </p>
      <SiteFooter />
    </main>
  )
}
