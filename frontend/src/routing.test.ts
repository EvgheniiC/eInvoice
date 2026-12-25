import { describe, expect, it } from 'vitest'
import { pathToRoute, routeToPath, type AppRoute } from './routing'

describe('pathToRoute', (): void => {
  it('maps the upload path', (): void => {
    const route: AppRoute = pathToRoute('/upload')
    expect(route).toBe('upload')
  })

  it('maps impressum, datenschutz and hilfe', (): void => {
    expect(pathToRoute('/impressum')).toBe('legal')
    expect(pathToRoute('/datenschutz')).toBe('legal')
    expect(pathToRoute('/impressum/')).toBe('legal')
    expect(pathToRoute('/datenschutz')).toBe('legal')
    expect(pathToRoute('/hilfe/was-ist-xml')).toBe('help')
    expect(pathToRoute('/anmelden')).toBe('login')
    expect(pathToRoute('/registrieren')).toBe('register')
    expect(pathToRoute('/passwort-vergessen')).toBe('forgot')
    expect(pathToRoute('/passwort-zuruecksetzen')).toBe('reset')
    expect(pathToRoute('/bestaetigen')).toBe('verify')
    expect(pathToRoute('/konto')).toBe('account')
    expect(pathToRoute('/organisation')).toBe('org')
    expect(pathToRoute('/verlauf')).toBe('history')
    expect(pathToRoute('/tarife')).toBe('pricing')
    expect(pathToRoute('/statistik')).toBe('stats')
    expect(pathToRoute('/erstellen')).toBe('issue')
    expect(pathToRoute('/erechnung-validation')).toBe('validate')
    expect(pathToRoute('/kosit-validierung')).toBe('kosit')
    expect(pathToRoute('/e-rechnung-lesen')).toBe('read')
    expect(pathToRoute('/hilfe/lesbare-pdf')).toBe('readablePdf')
  })

  it('maps unknown paths to notfound', (): void => {
    expect(pathToRoute('/')).toBe('landing')
    expect(pathToRoute('/unknown')).toBe('notfound')
    expect(pathToRoute('/hilfe/unbekannt')).toBe('notfound')
    expect(pathToRoute('/upload/extra')).toBe('notfound')
  })
})

describe('routeToPath', (): void => {
  it('returns canonical paths', (): void => {
    expect(routeToPath('upload')).toBe('/upload')
    expect(routeToPath('validate')).toBe('/erechnung-validation')
    expect(routeToPath('kosit')).toBe('/kosit-validierung')
    expect(routeToPath('read')).toBe('/e-rechnung-lesen')
    expect(routeToPath('readablePdf')).toBe('/hilfe/lesbare-pdf')
    expect(routeToPath('legal')).toBe('/impressum')
    expect(routeToPath('help')).toBe('/hilfe')
    expect(routeToPath('login')).toBe('/anmelden')
    expect(routeToPath('register')).toBe('/registrieren')
    expect(routeToPath('forgot')).toBe('/passwort-vergessen')
    expect(routeToPath('reset')).toBe('/passwort-zuruecksetzen')
    expect(routeToPath('verify')).toBe('/bestaetigen')
    expect(routeToPath('account')).toBe('/konto')
    expect(routeToPath('org')).toBe('/organisation')
    expect(routeToPath('history')).toBe('/verlauf')
    expect(routeToPath('pricing')).toBe('/tarife')
    expect(routeToPath('stats')).toBe('/statistik')
    expect(routeToPath('issue')).toBe('/erstellen')
    expect(routeToPath('landing')).toBe('/')
  })
})
