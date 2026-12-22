import raw from './publicPages.json'

export type PublicPageKind = 'home' | 'shell' | 'topic' | 'faq'

export type PublicPageLink = {
  href: string
  label: string
}

export type PublicPageFaq = {
  question: string
  answer: string
}

export type PublicPage = {
  path: string
  kind: PublicPageKind
  h1: string
  title: string
  description: string
  paragraphs: readonly string[]
  listItems?: readonly string[]
  faq?: readonly PublicPageFaq[]
  links?: readonly PublicPageLink[]
}

function isKind(value: string): value is PublicPageKind {
  return value === 'home' || value === 'shell' || value === 'topic' || value === 'faq'
}

export const PUBLIC_PAGES: readonly PublicPage[] = raw.pages.map((page): PublicPage => {
  if (!isKind(page.kind)) {
    throw new Error(`Unknown public page kind: ${page.kind}`)
  }
  return {
    path: page.path,
    kind: page.kind,
    h1: page.h1,
    title: page.title,
    description: page.description,
    paragraphs: page.paragraphs,
    listItems: page.listItems,
    faq: page.faq,
    links: page.links,
  }
})

export function publicPageFaqJsonLd(page: PublicPage, pageUrl: string): string | null {
  if (page.faq === undefined || page.faq.length === 0) {
    return null
  }
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url: pageUrl,
    mainEntity: page.faq.map((item: PublicPageFaq) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  })
}

export function publicPageByPath(path: string): PublicPage | null {
  const normalized: string = path.replace(/\/+$/, '') || '/'
  return PUBLIC_PAGES.find((page: PublicPage): boolean => page.path === normalized) ?? null
}

export function pagesByKind(kind: PublicPageKind): readonly PublicPage[] {
  return PUBLIC_PAGES.filter((page: PublicPage): boolean => page.kind === kind)
}
