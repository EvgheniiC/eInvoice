import { describe, expect, it } from 'vitest'
import indexHtml from '../index.html?raw'
import robotsTxt from '../public/robots.txt?raw'
import sitemapXml from '../public/sitemap.xml?raw'
import { PUBLIC_PAGES } from './content/publicPages'
import { applySeo, LANDING_DESCRIPTION, LANDING_HEADLINE, seoForPath, SITE_ORIGIN, type SeoPage } from './seo'

describe('seoForPath', (): void => {
  it('keeps unknown paths out of the index', (): void => {
    const page: SeoPage = seoForPath('/unknown')
    expect(page.canonicalPath).toBe('/unknown')
    expect(page.robots).toBe('noindex,nofollow')
    expect(page.title).toBe('Seite nicht gefunden | eInvoice')
    expect(indexHtml).toContain(LANDING_HEADLINE)
    expect(indexHtml).toContain(LANDING_DESCRIPTION)
  })

  it('indexes public product and legal pages', (): void => {
    expect(seoForPath('/upload').canonicalPath).toBe('/upload')
    expect(seoForPath('/tarife').canonicalPath).toBe('/tarife')
    expect(seoForPath('/impressum').title).toContain('Impressum')
    expect(seoForPath('/datenschutz').canonicalPath).toBe('/datenschutz')
    expect(seoForPath('/faq').canonicalPath).toBe('/hilfe')
    expect(seoForPath('/hilfe').robots).toBe('index,follow')
    expect(seoForPath('/faq').canonicalPath).toBe('/hilfe')
  })

  it('gives each topic and FAQ page a stable title and canonical', (): void => {
    expect(seoForPath('/xrechnung-oeffnen')).toEqual({
      title: 'XRechnung öffnen | eInvoice',
      description:
        'XRechnung-XML hochladen und als lesbare Rechnung öffnen: Nummer, Betrag, Fälligkeit und IBAN.',
      canonicalPath: '/xrechnung-oeffnen',
      robots: 'index,follow',
    })
    expect(seoForPath('/hilfe/was-ist-xml').title).toBe('Was ist eine XML-Rechnung? | eInvoice')
    expect(seoForPath('/hilfe/was-ist-xml').canonicalPath).toBe('/hilfe/was-ist-xml')
    expect(seoForPath('/steuerberater-export').canonicalPath).toBe('/steuerberater-export')
    expect(seoForPath('/erechnung-validation')).toEqual({
      title: 'E-Rechnung validieren – XRechnung und ZUGFeRD prüfen | eInvoice',
      description:
        'Prüfen, ob eine Datei eine E-Rechnung ist und ob KoSIT sie akzeptiert.',
      canonicalPath: '/erechnung-validation',
      robots: 'index,follow',
    })
    expect(seoForPath('/e-rechnung-lesen')).toEqual({
      title: 'E-Rechnung lesen – XRechnung und ZUGFeRD anzeigen | eInvoice',
      description: 'XRechnung und ZUGFeRD lesen und als verständliche Rechnung anzeigen.',
      canonicalPath: '/e-rechnung-lesen',
      robots: 'index,follow',
    })
    expect(seoForPath('/hilfe/lesbare-pdf')).toEqual({
      title: 'Lesbare PDF herunterladen – XRechnung und ZUGFeRD | eInvoice',
      description: 'XRechnung und ZUGFeRD lesen und als lesbare PDF herunterladen.',
      canonicalPath: '/hilfe/lesbare-pdf',
      robots: 'index,follow',
    })
    expect(seoForPath('/xrechnung-zugferd-pruefen')).toEqual({
      title: 'XRechnung und ZUGFeRD prüfen | eInvoice',
      description:
        'XRechnung und ZUGFeRD prüfen: Format, KoSIT und Warnung, wenn PDF und XML voneinander abweichen.',
      canonicalPath: '/xrechnung-zugferd-pruefen',
      robots: 'index,follow',
    })
    expect(seoForPath('/kosit-validierung')).toEqual({
      title: 'KoSIT Validator online – XRechnung und ZUGFeRD prüfen | eInvoice',
      description:
        'XRechnung und ZUGFeRD online mit dem offiziellen KoSIT Validator prüfen, ohne Java zu installieren.',
      canonicalPath: '/kosit-validierung',
      robots: 'index,follow',
    })
    expect(seoForPath('/erstellen')).toEqual({
      title: 'E-Rechnung erstellen – XRechnung und ZUGFeRD aus PDF | eInvoice',
      description: 'Aus einer normalen PDF einen Entwurf für XRechnung oder ZUGFeRD erzeugen.',
      canonicalPath: '/erstellen',
      robots: 'index,follow',
    })
  })

  it('keeps account pages out of the index', (): void => {
    expect(seoForPath('/anmelden').robots).toBe('noindex,nofollow')
    expect(seoForPath('/registrieren').robots).toBe('noindex,nofollow')
    expect(seoForPath('/konto').robots).toBe('noindex,nofollow')
    expect(seoForPath('/organisation').robots).toBe('noindex,nofollow')
    expect(seoForPath('/verlauf').robots).toBe('noindex,nofollow')
    expect(seoForPath('/statistik').robots).toBe('noindex,nofollow')
  })
})

describe('applySeo', (): void => {
  it('writes title, robots and canonical into the document head', (): void => {
    applySeo('/upload')

    expect(document.title).toBe('XRechnung oder ZUGFeRD hochladen | eInvoice')
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'index,follow',
    )
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${SITE_ORIGIN}/upload`,
    )
  })
})

describe('public crawl files', (): void => {
  it('publishes robots.txt with sitemap and API disallow', (): void => {
    expect(robotsTxt).toContain('User-agent: *')
    expect(robotsTxt).toContain('Disallow: /api/')
    expect(robotsTxt).toContain('Disallow: /statistik')
    expect(robotsTxt).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)
  })

  it('publishes sitemap.xml for the public pages', (): void => {
    expect(sitemapXml).toContain(`${SITE_ORIGIN}/</loc>`)
    expect(sitemapXml).toContain(`${SITE_ORIGIN}/upload</loc>`)
    expect(sitemapXml).toContain(`${SITE_ORIGIN}/tarife</loc>`)
    expect(sitemapXml).toContain(`${SITE_ORIGIN}/hilfe</loc>`)
    expect(sitemapXml).toContain(`${SITE_ORIGIN}/impressum</loc>`)
    expect(sitemapXml).toContain(`${SITE_ORIGIN}/datenschutz</loc>`)
    expect(sitemapXml).not.toContain('/anmelden')
    for (const page of PUBLIC_PAGES) {
      expect(sitemapXml).toContain(`${SITE_ORIGIN}${page.path}</loc>`)
    }
  })
})
