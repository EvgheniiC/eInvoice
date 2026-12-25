import { publicPageByPath } from './content/publicPages'

export type AppRoute =
  | 'landing'
  | 'upload'
  | 'validate'
  | 'kosit'
  | 'xrechnungZugferdCheck'
  | 'read'
  | 'xrechnungOpen'
  | 'readablePdf'
  | 'legal'
  | 'help'
  | 'topic'
  | 'login'
  | 'register'
  | 'forgot'
  | 'reset'
  | 'verify'
  | 'account'
  | 'org'
  | 'history'
  | 'pricing'
  | 'stats'
  | 'issue'
  | 'notfound'

function normalizePath(pathname: string): string {
  const trimmed: string = pathname.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

export function pathToRoute(pathname: string): AppRoute {
  const path: string = normalizePath(pathname)
  if (path === '/') {
    return 'landing'
  }
  if (path === '/erechnung-validation') {
    return 'validate'
  }
  if (path === '/kosit-validierung') {
    return 'kosit'
  }
  if (path === '/xrechnung-zugferd-pruefen') {
    return 'xrechnungZugferdCheck'
  }
  if (path === '/e-rechnung-lesen') {
    return 'read'
  }
  if (path === '/xrechnung-oeffnen') {
    return 'xrechnungOpen'
  }
  if (path === '/hilfe/lesbare-pdf') {
    return 'readablePdf'
  }
  if (publicPageByPath(path)?.kind === 'topic') {
    return 'topic'
  }
  if (path === '/upload') {
    return 'upload'
  }
  if (path === '/impressum' || path === '/datenschutz') {
    return 'legal'
  }
  if (path === '/hilfe' || path === '/faq' || publicPageByPath(path)?.kind === 'faq') {
    return 'help'
  }
  if (path === '/anmelden') {
    return 'login'
  }
  if (path === '/registrieren') {
    return 'register'
  }
  if (path === '/passwort-vergessen') {
    return 'forgot'
  }
  if (path === '/passwort-zuruecksetzen') {
    return 'reset'
  }
  if (path === '/bestaetigen') {
    return 'verify'
  }
  if (path === '/konto') {
    return 'account'
  }
  if (path === '/organisation') {
    return 'org'
  }
  if (path === '/verlauf') {
    return 'history'
  }
  if (path === '/tarife') {
    return 'pricing'
  }
  if (path === '/statistik') {
    return 'stats'
  }
  if (path === '/erstellen') {
    return 'issue'
  }
  return 'notfound'
}

export function routeToPath(route: AppRoute): string {
  if (route === 'upload') {
    return '/upload'
  }
  if (route === 'validate') {
    return '/erechnung-validation'
  }
  if (route === 'kosit') {
    return '/kosit-validierung'
  }
  if (route === 'xrechnungZugferdCheck') {
    return '/xrechnung-zugferd-pruefen'
  }
  if (route === 'read') {
    return '/e-rechnung-lesen'
  }
  if (route === 'xrechnungOpen') {
    return '/xrechnung-oeffnen'
  }
  if (route === 'readablePdf') {
    return '/hilfe/lesbare-pdf'
  }
  if (route === 'legal') {
    return '/impressum'
  }
  if (route === 'help') {
    return '/hilfe'
  }
  if (route === 'login') {
    return '/anmelden'
  }
  if (route === 'register') {
    return '/registrieren'
  }
  if (route === 'forgot') {
    return '/passwort-vergessen'
  }
  if (route === 'reset') {
    return '/passwort-zuruecksetzen'
  }
  if (route === 'verify') {
    return '/bestaetigen'
  }
  if (route === 'account') {
    return '/konto'
  }
  if (route === 'org') {
    return '/organisation'
  }
  if (route === 'history') {
    return '/verlauf'
  }
  if (route === 'pricing') {
    return '/tarife'
  }
  if (route === 'stats') {
    return '/statistik'
  }
  if (route === 'issue') {
    return '/erstellen'
  }
  return '/'
}
