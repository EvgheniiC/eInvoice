import { publicPageByPath } from './content/publicPages'

export type AppRoute =
  | 'landing'
  | 'upload'
  | 'validate'
  | 'kosit'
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

function normalizePath(pathname: string): string {
  const trimmed: string = pathname.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

export function pathToRoute(pathname: string): AppRoute {
  if (pathname === '/erechnung-validation' || pathname.startsWith('/erechnung-validation/')) {
    return 'validate'
  }
  if (pathname === '/kosit-validierung' || pathname.startsWith('/kosit-validierung/')) {
    return 'kosit'
  }
  if (publicPageByPath(normalizePath(pathname))?.kind === 'topic') {
    return 'topic'
  }
  if (pathname === '/upload' || pathname.startsWith('/upload/')) {
    return 'upload'
  }
  if (
    pathname === '/impressum' ||
    pathname.startsWith('/impressum/') ||
    pathname === '/datenschutz' ||
    pathname.startsWith('/datenschutz/')
  ) {
    return 'legal'
  }
  if (
    pathname === '/hilfe' ||
    pathname.startsWith('/hilfe/') ||
    pathname === '/faq' ||
    pathname.startsWith('/faq/')
  ) {
    return 'help'
  }
  if (pathname === '/anmelden' || pathname.startsWith('/anmelden/')) {
    return 'login'
  }
  if (pathname === '/registrieren' || pathname.startsWith('/registrieren/')) {
    return 'register'
  }
  if (pathname === '/passwort-vergessen' || pathname.startsWith('/passwort-vergessen/')) {
    return 'forgot'
  }
  if (pathname === '/passwort-zuruecksetzen' || pathname.startsWith('/passwort-zuruecksetzen/')) {
    return 'reset'
  }
  if (pathname === '/bestaetigen' || pathname.startsWith('/bestaetigen/')) {
    return 'verify'
  }
  if (pathname === '/konto' || pathname.startsWith('/konto/')) {
    return 'account'
  }
  if (pathname === '/organisation' || pathname.startsWith('/organisation/')) {
    return 'org'
  }
  if (pathname === '/verlauf' || pathname.startsWith('/verlauf/')) {
    return 'history'
  }
  if (pathname === '/tarife' || pathname.startsWith('/tarife/')) {
    return 'pricing'
  }
  if (pathname === '/statistik' || pathname.startsWith('/statistik/')) {
    return 'stats'
  }
  if (pathname === '/erstellen' || pathname.startsWith('/erstellen/')) {
    return 'issue'
  }
  return 'landing'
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
