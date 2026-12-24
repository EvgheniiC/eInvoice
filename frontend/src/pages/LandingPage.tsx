import { useEffect, useState, type JSX } from 'react'
import { fetchCapabilities, recordFunnel } from '../api/client'
import { InvoiceHeroVisual } from '../components/InvoiceHeroVisual'
import { PageNav } from '../components/PageNav'
import { SiteFooter } from '../components/SiteFooter'
import { REGISTRATION_BENEFITS } from '../content/accountBenefits'
import { DEFAULT_CAPABILITIES } from '../content/capabilities'
import { PUBLIC_PLANS, type PublicPlan, type PublicPlanCode } from '../content/plans'
import { pagesByKind, type PublicPage } from '../content/publicPages'
import { AppLink } from '../navigation'
import type { AppRoute } from '../routing'
import { LANDING_HEADLINE } from '../seo'
import type { CapabilitiesResponse, MeResponse, SupportedFormat } from '../types/invoice'

const LANDING_LEAD: string =
  'Lesbare Rechnung in Sekunden, Prüfung und Export für die Buchhaltung.'

type LandingStep = {
  num: string
  title: string
  text: string
}

const LANDING_STEPS: readonly LandingStep[] = [
  {
    num: '1',
    title: 'Hochladen',
    text: 'XRechnung-XML oder ZUGFeRD-PDF per Drag & Drop.',
  },
  {
    num: '2',
    title: 'Verstehen & prüfen',
    text: 'Lesbare Ansicht, Validierung und Warnung bei PDF/XML-Abweichungen.',
  },
  {
    num: '3',
    title: 'Exportieren',
    text: 'Excel, DATEV-CSV oder fertiges Paket für den Steuerberater.',
  },
]

const ELSTER_POINTS: readonly string[] = [
  'XML als verständliche Rechnung anzeigen',
  'Standard prüfen und PDF mit eingebettetem XML abgleichen',
  'CSV, Excel, DATEV-CSV oder Steuerberater-Paket exportieren',
]

const PRIVACY_POINTS: readonly string[] = [
  'Verarbeitung nur während der Anfrage, im Arbeitsspeicher und in temporären Dateien',
  'XML/PDF und Validator-Ergebnisse werden danach gelöscht',
  'Protokolle enthalten keinen Rechnungsinhalt (kein IBAN, kein XML)',
]

type LandingPageProps = {
  onNavigate: (route: AppRoute) => void
  session: MeResponse | null
  onLogout: () => void
}

function landingPlanHref(planCode: PublicPlanCode, session: MeResponse | null): string {
  if (planCode === 'free') {
    return '/upload'
  }
  if (session === null) {
    return '/registrieren'
  }
  return '/tarife'
}

function landingPlanLabel(planCode: PublicPlanCode, session: MeResponse | null): string {
  if (planCode === 'free') {
    return 'Kostenlos prüfen'
  }
  if (session === null) {
    return 'Konto erstellen'
  }
  return 'Tarife vergleichen'
}

export function LandingPage({
  onNavigate,
  session,
  onLogout,
}: LandingPageProps): JSX.Element {
  const [capabilities, setCapabilities] = useState<CapabilitiesResponse>(DEFAULT_CAPABILITIES)

  useEffect(() => {
    recordFunnel('landing')
    void fetchCapabilities().then((value: CapabilitiesResponse) => {
      setCapabilities(value)
    })
  }, [])

  const sizeLabel: string = `${String(capabilities.max_upload_size_mb)} MB`
  const profileLabel: string = capabilities.profiles.join(', ')

  return (
    <main id="main-content" className="landing" tabIndex={-1}>
      <section className="landing-hero">
        <PageNav overlay onNavigate={onNavigate} session={session} onLogout={onLogout} />
        <div className="landing-hero__copy">
          <p className="landing-brand">eInvoice</p>
          <h1 className="landing-hero__title" tabIndex={-1}>
            {LANDING_HEADLINE}
          </h1>
          <p className="landing-hero__lead">
            {LANDING_LEAD}{' '}
            <AppLink href="/upload">prüfen</AppLink>
            {' · '}
            <AppLink href="/hilfe">exportieren</AppLink>
          </p>
          <p className="landing-hero__note">
            Ohne Registrierung. Die Datei wird nur für diese Anfrage verarbeitet und danach
            gelöscht.
          </p>
          <div className="landing-hero__cta">
            <AppLink href="/upload" className="btn btn--primary">
              Rechnung hochladen
            </AppLink>
            <AppLink href="/erechnung-validation" className="btn btn--secondary">
              Validierung
            </AppLink>
            <AppLink href="/kosit-validierung" className="btn btn--secondary">
              KoSIT Validator online
            </AppLink>
            <AppLink href="/erstellen" className="btn btn--secondary">
              E-Rechnung aus PDF
            </AppLink>
          </div>
        </div>
        <InvoiceHeroVisual />
      </section>

      <section className="landing-section" aria-labelledby="how-heading">
        <h2 id="how-heading" className="landing-section__title">
          Was eInvoice macht
        </h2>
        <p className="landing-section__lead">
          Ein Weg: Datei rein — lesbare Rechnung, Status und Export für den Steuerberater.
        </p>
        <ol className="landing-steps">
          {LANDING_STEPS.map((step: LandingStep) => (
            <li key={step.num}>
              <span className="landing-steps__num">{step.num}</span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="landing-section__cta">
          <AppLink href="/upload" className="btn btn--primary">
            Rechnung hochladen
          </AppLink>
        </div>
      </section>

      <section className="landing-section landing-section--band" aria-labelledby="pricing-heading">
        <h2 id="pricing-heading" className="landing-section__title">
          Kostenlos starten, bei Bedarf im Stapel arbeiten
        </h2>
        <p className="landing-section__lead">
          Einzelne Rechnungen bleiben ohne Registrierung kostenlos. Plus und Team bieten Batch,
          Verlauf, Duplikate und höhere Kontingente.
        </p>
        <div className="pricing-grid landing-pricing">
          {PUBLIC_PLANS.map((plan: PublicPlan) => (
            <section
              key={plan.code}
              className={`pricing-card${plan.highlighted ? ' pricing-card--highlighted' : ''}`}
              aria-labelledby={`landing-plan-${plan.code}`}
            >
              {plan.highlighted ? <p className="pricing-card__eyebrow">Empfohlen</p> : null}
              <h3 id={`landing-plan-${plan.code}`}>{plan.name}</h3>
              <p className="pricing-card__price">
                {plan.priceMonthly}
                {plan.code !== 'free' ? <span> / Monat</span> : null}
              </p>
              <p>{plan.summary}</p>
              <ul>
                {plan.features.map((feature: string) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <AppLink
                href={landingPlanHref(plan.code, session)}
                className={plan.highlighted ? 'btn btn--primary' : 'btn btn--secondary'}
              >
                {landingPlanLabel(plan.code, session)}
              </AppLink>
            </section>
          ))}
        </div>
        <div className="landing-section__cta">
          <AppLink href="/tarife" className="btn btn--secondary">
            Tarife vergleichen
          </AppLink>
        </div>
      </section>

      {session === null ? (
        <section className="landing-section" aria-labelledby="account-heading">
          <h2 id="account-heading" className="landing-section__title">
            Was die Registrierung bringt
          </h2>
          <p className="landing-section__lead">
            Einzelne Rechnungen bleiben ohne Konto möglich. Ein Konto merkt sich die Firma und zeigt,
            welcher Schritt als Nächstes kommt.
          </p>
          <ul className="landing-benefit-cards">
            {REGISTRATION_BENEFITS.map((benefit: string) => (
              <li key={benefit}>{benefit}</li>
            ))}
          </ul>
          <div className="landing-section__cta">
            <AppLink href="/registrieren" className="btn btn--secondary">
              Konto erstellen
            </AppLink>
          </div>
        </section>
      ) : null}

      <section className="landing-section" aria-labelledby="elster-heading">
        <h2 id="elster-heading" className="landing-section__title">
          Nicht ELSTER — sondern der lesbare Rechnungseingang
        </h2>
        <p className="landing-section__lead">
          ELSTER übermittelt Steuerdaten an die Finanzverwaltung. eInvoice hilft Ihnen davor
          im Arbeitsalltag: Eingangsrechnung lesen, prüfen und an die Buchhaltung übergeben.
        </p>
        <ul className="landing-benefit-cards landing-benefit-cards--three">
          {ELSTER_POINTS.map((point: string) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>

      <section className="landing-section landing-section--band" aria-labelledby="formats-heading">
        <div className="landing-info-grid">
          <div>
            <h2 id="formats-heading" className="landing-section__title">
              Unterstützte Rechnungen
            </h2>
            <p className="landing-section__lead">
              Einzeldateien bis {sizeLabel}: XRechnung als UBL Invoice, UBL CreditNote oder UN/CEFACT
              CII sowie ZUGFeRD/Factur-X als PDF mit eingebettetem Rechnungs-XML.
            </p>
            <p className="landing-section__lead">Geprüfte Profile: {profileLabel}.</p>
            <ul className="landing-benefits">
              {capabilities.formats.map((item: SupportedFormat) => (
                <li key={item.id}>
                  {item.label} ({item.extensions.join(', ')})
                </li>
              ))}
            </ul>
            <p className="landing-limitations">{capabilities.limitations.join(' ')}</p>
          </div>
          <div>
            <h2 id="privacy-heading" className="landing-section__title">
              Was mit Ihrer Datei passiert
            </h2>
            <p className="landing-section__lead">
              Die Rechnung wird auf dem Server gelesen und geprüft. Ohne Konto gibt es kein
              Rechnungsarchiv: die Datei wird nach der Anfrage gelöscht. Ein Konto speichert das
              Firmenprofil, keine Rechnungen — außer der Verlauf ist in Plus ausdrücklich
              eingeschaltet.
            </p>
            <ul className="landing-benefits">
              {PRIVACY_POINTS.map((point: string) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <p className="landing-limitations">
              Diensteanbieterin ist Svetlana Costina (Einzelunternehmen), Elbinger Straße 70,
              27755 Delmenhorst. Impressum, Datenschutz und Hilfe öffnen Sie oben rechts.
            </p>
          </div>
        </div>
      </section>

      <section className="landing-section" aria-labelledby="topics-heading">
        <h2 id="topics-heading" className="landing-section__title">
          Öffnen, lesen, prüfen, exportieren
        </h2>
        <p className="landing-section__lead">
          Kurze Seiten zu den häufigsten Aufgaben: Datei öffnen, Rechnung lesen, prüfen und für die
          Buchhaltung exportieren.
        </p>
        <ul className="landing-topic-grid">
          {pagesByKind('topic').map((topic: PublicPage) => (
            <li key={topic.path}>
              <AppLink href={topic.path} className="landing-topic-card">
                <strong>{topic.h1}</strong>
                <span>{topic.description}</span>
              </AppLink>
            </li>
          ))}
        </ul>
      </section>

      <SiteFooter />
    </main>
  )
}
