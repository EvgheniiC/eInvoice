import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(root, 'dist')
const pagesPath = path.join(root, 'src', 'content', 'publicPages.json')
const legalPath = path.join(root, 'src', 'content', 'legal.json')
const origin = 'https://erechnung-smart.de'

/** @typedef {{ question: string, answer: string }} FaqItem */
/** @typedef {{ path: string, kind: string, h1: string, title: string, description: string, paragraphs: string[], listItems?: string[], faq?: FaqItem[], links?: { href: string, label: string }[] }} Page */

const pages = /** @type {Page[]} */ (JSON.parse(fs.readFileSync(pagesPath, 'utf8')).pages)
const legalDocuments = JSON.parse(fs.readFileSync(legalPath, 'utf8')).documents

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function replaceOnce(html, pattern, replacement, label) {
  if (!pattern.test(html)) {
    throw new Error(`Prerender could not find ${label}`)
  }
  return html.replace(pattern, replacement)
}

function navHtml() {
  const links = [
    ['/erstellen', 'E-Rechnung erstellen'],
    ['/erechnung-validation', 'Validierung'],
    ['/kosit-validierung', 'KoSIT Validator online'],
    ['/upload', 'Rechnung hochladen'],
    ['/tarife', 'Tarife'],
    ['/hilfe', 'Hilfe'],
    ['/impressum', 'Impressum'],
    ['/datenschutz', 'Datenschutz'],
  ]
  const anchors = links
    .map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`)
    .join('')
  return `<nav aria-label="Seiten">${anchors}</nav>`
}

function footerHtml() {
  const links = [
    ['/tarife', 'Tarife'],
    ['/kosit-validierung', 'KoSIT Validator online'],
    ['/hilfe', 'Hilfe & FAQ'],
    ['/impressum', 'Impressum'],
    ['/datenschutz', 'Datenschutz'],
  ]
  const anchors = links
    .map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`)
    .join('')
  return `<footer><nav aria-label="Fußzeile">${anchors}</nav></footer>`
}

function paragraphHtml(page) {
  const paragraphs = page.paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join('')
  const items = (page.listItems ?? [])
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join('')
  const listHeading =
    page.path === '/kosit-validierung' && items !== ''
      ? '<h2>Was der KoSIT Validator prüft</h2>'
      : page.path === '/erechnung-validation' && items !== ''
        ? '<h2>Was die Validierung prüft</h2>'
        : page.path === '/xrechnung-zugferd-pruefen' && items !== ''
          ? '<h2>Was die Prüfung umfasst</h2>'
          : page.path === '/e-rechnung-lesen' && items !== ''
            ? '<h2>Was das Lesen umfasst</h2>'
            : page.path === '/xrechnung-oeffnen' && items !== ''
              ? '<h2>Was das Öffnen umfasst</h2>'
              : page.path === '/hilfe/lesbare-pdf' && items !== ''
                ? '<h2>Was die lesbare PDF umfasst</h2>'
                : page.path === '/erstellen' && items !== ''
                  ? '<h2>Was das Erstellen umfasst</h2>'
                  : page.path === '/upload' && items !== ''
                    ? '<h2>Was das Öffnen umfasst</h2>'
                    : ''
  const list = items === '' ? '' : `${listHeading}<ul>${items}</ul>`
  const related = (page.links ?? [])
    .map((link) => `<li><a href="${link.href}">${escapeHtml(link.label)}</a></li>`)
    .join('')
  const relatedList = related === '' ? '' : `<ul>${related}</ul>`
  return `${paragraphs}${list}${relatedList}`
}

function legalDocumentByPath(pagePath) {
  const id = pagePath === '/datenschutz' ? 'datenschutz' : 'impressum'
  return legalDocuments.find((document) => document.id === id) ?? null
}

function legalHtml(page) {
  const document = legalDocumentByPath(page.path)
  if (document === null) {
    throw new Error(`Prerender missed legal document for ${page.path}`)
  }
  const sections = document.sections
    .map((section) => {
      const paragraphs = section.paragraphs
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join('')
      const items = (section.listItems ?? [])
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join('')
      const list = items === '' ? '' : `<ul>${items}</ul>`
      return `<section><h2>${escapeHtml(section.heading)}</h2>${paragraphs}${list}</section>`
    })
    .join('')
  const otherPath = page.path === '/datenschutz' ? '/impressum' : '/datenschutz'
  const otherLabel = otherPath === '/impressum' ? 'Impressum' : 'Datenschutzerklärung'
  return `<article><p>${escapeHtml(document.intro)}</p><p>${escapeHtml(document.updatedLabel)}</p>${sections}</article><p><a href="${otherPath}">${escapeHtml(otherLabel)}</a></p>`
}

function extraHtml(page) {
  if (page.path === '/' || page.path === '/hilfe') {
    const topics = pages
      .filter((item) => item.kind === 'topic')
      .map((item) => `<li><a href="${item.path}">${escapeHtml(item.h1)}</a></li>`)
      .join('')
    return `<ul>${topics}</ul>`
  }
  if (page.kind === 'topic' || page.kind === 'faq') {
    return '<p><a href="/upload">Rechnung hochladen</a></p>'
  }
  return ''
}

function faqHeading(page) {
  if (page.path === '/kosit-validierung') {
    return 'Häufige Fragen zum KoSIT Validator'
  }
  if (page.path === '/erechnung-validation') {
    return 'Häufige Fragen zur E-Rechnung Validierung'
  }
  if (page.path === '/xrechnung-zugferd-pruefen') {
    return 'Häufige Fragen zur Prüfung von XRechnung und ZUGFeRD'
  }
  if (page.path === '/e-rechnung-lesen') {
    return 'Häufige Fragen zum Lesen einer E-Rechnung'
  }
  if (page.path === '/xrechnung-oeffnen') {
    return 'Häufige Fragen zum Öffnen einer XRechnung'
  }
  if (page.path === '/hilfe/lesbare-pdf') {
    return 'Häufige Fragen zur lesbaren PDF'
  }
  if (page.path === '/erstellen') {
    return 'Häufige Fragen zur E-Rechnung Erstellung'
  }
  if (page.path === '/upload') {
    return 'Häufige Fragen zum Rechnungseingang'
  }
  return 'Häufige Fragen'
}

function pageFaqHtml(page) {
  const items = page.faq ?? []
  if (items.length === 0) {
    return ''
  }
  const sections = items
    .map(
      (item) =>
        `<details><summary>${escapeHtml(item.question)}</summary><p>${escapeHtml(item.answer)}</p></details>`,
    )
    .join('')
  return `<section><h2>${escapeHtml(faqHeading(page))}</h2>${sections}</section>`
}

function faqIndexHtml() {
  return pages
    .filter((item) => item.kind === 'faq')
    .map(
      (item) =>
        `<section><h2><a href="${item.path}">${escapeHtml(item.h1)}</a></h2>${paragraphHtml(item)}</section>`,
    )
    .join('')
}

function jsonLd(page) {
  if (page.faq && page.faq.length > 0) {
    return JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      url: `${origin}${page.path}`,
      mainEntity: page.faq.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    })
  }
  if (page.path === '/hilfe') {
    return JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      url: `${origin}/hilfe`,
      mainEntity: pages
        .filter((item) => item.kind === 'faq')
        .map((item) => ({
          '@type': 'Question',
          name: item.h1,
          acceptedAnswer: {
            '@type': 'Answer',
            text: [...item.paragraphs, ...(item.listItems ?? [])].join(' '),
          },
        })),
    })
  }
  if (page.path === '/') {
    return JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'eInvoice',
      url: `${origin}/`,
      inLanguage: 'de',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      description: page.description,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    })
  }
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: page.h1,
    url: `${origin}${page.path === '/' ? '/' : page.path}`,
    inLanguage: 'de',
    description: page.description,
  })
}

function renderPage(template, page) {
  const canonical = `${origin}${page.path === '/' ? '/' : page.path}`
  let html = template
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escapeHtml(page.title)}</title>`, 'title')
  html = replaceOnce(
    html,
    /<meta[^>]*name="description"[^>]*>/,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    'description',
  )
  html = replaceOnce(
    html,
    /<meta[^>]*property="og:title"[^>]*>/,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    'og:title',
  )
  html = replaceOnce(
    html,
    /<meta[^>]*property="og:description"[^>]*>/,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    'og:description',
  )
  html = replaceOnce(
    html,
    /<meta[^>]*property="og:url"[^>]*>/,
    `<meta property="og:url" content="${canonical}" />`,
    'og:url',
  )
  html = replaceOnce(
    html,
    /<link[^>]*rel="canonical"[^>]*>/,
    `<link rel="canonical" href="${canonical}" />`,
    'canonical',
  )
  html = replaceOnce(
    html,
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">${jsonLd(page)}</script>`,
    'json-ld',
  )
  const body = [
    '<div id="root">',
    '<main id="main-content">',
    navHtml(),
    `<h1>${escapeHtml(page.h1)}</h1>`,
    page.path === '/impressum' || page.path === '/datenschutz'
      ? `<p>${escapeHtml(page.description)}</p>${legalHtml(page)}`
      : paragraphHtml(page),
    page.path === '/hilfe' ? faqIndexHtml() : '',
    pageFaqHtml(page),
    extraHtml(page),
    footerHtml(),
    '</main>',
    '</div>',
  ].join('')
  html = replaceOnce(html, /<div id="root">\s*<\/div>/, body, 'root')
  if (!html.includes(`<h1>${escapeHtml(page.h1)}</h1>`)) {
    throw new Error(`Prerender missed H1 for ${page.path}`)
  }
  return html
}

function writePage(template, page) {
  const html = renderPage(template, page)
  if (page.path === '/') {
    fs.writeFileSync(path.join(distDir, 'index.html'), html)
    return
  }
  const directory = path.join(distDir, page.path.slice(1))
  fs.mkdirSync(directory, { recursive: true })
  fs.writeFileSync(path.join(directory, 'index.html'), html)
}

function writeNotFoundPage() {
  const html = `<!doctype html>
<html lang="de">
  <head>
    <meta charset="UTF-8" />
    <meta name="robots" content="noindex,nofollow" />
    <title>Seite nicht gefunden | eInvoice</title>
  </head>
  <body>
    <main>
      <h1>Seite nicht gefunden</h1>
      <p>Diese Adresse gibt es nicht. Öffnen Sie die Startseite oder laden Sie eine Rechnung hoch.</p>
      <p><a href="/">Zur Startseite</a></p>
    </main>
  </body>
</html>
`
  fs.writeFileSync(path.join(distDir, '404.html'), html)
}

function writeFaqRedirect() {
  const directory = path.join(distDir, 'faq')
  fs.mkdirSync(directory, { recursive: true })
  const html = `<!doctype html>
<html lang="de">
  <head>
    <meta charset="UTF-8" />
    <meta name="robots" content="noindex,follow" />
    <link rel="canonical" href="${origin}/hilfe" />
    <meta http-equiv="refresh" content="0; url=/hilfe" />
    <title>Hilfe und FAQ | eInvoice</title>
  </head>
  <body>
    <p><a href="/hilfe">Hilfe und FAQ</a></p>
  </body>
</html>
`
  fs.writeFileSync(path.join(directory, 'index.html'), html)
}

const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')
for (const page of pages) {
  writePage(template, page)
}
writeFaqRedirect()
writeNotFoundPage()
console.log(`Prerendered ${pages.length} public pages`)
