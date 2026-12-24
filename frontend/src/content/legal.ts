import raw from './legal.json'

export type LegalSection = {
  heading: string
  paragraphs: string[]
  listItems?: string[]
}

export type LegalDocument = {
  id: string
  title: string
  updatedLabel: string
  intro: string
  sections: LegalSection[]
}

function requiredLegalDocument(id: string): LegalDocument {
  const document: LegalDocument | undefined = raw.documents.find(
    (item: LegalDocument): boolean => item.id === id,
  )
  if (document === undefined) {
    throw new Error(`Missing legal document: ${id}`)
  }
  return document
}

export const IMPRESSUM: LegalDocument = requiredLegalDocument('impressum')
export const DATENSCHUTZ: LegalDocument = requiredLegalDocument('datenschutz')
export const LEGAL_PAGES: LegalDocument[] = [IMPRESSUM, DATENSCHUTZ]

export function legalDocumentByPath(pathname: string): LegalDocument | null {
  const normalized: string = pathname.replace(/\/+$/, '') || '/'
  if (normalized === '/impressum') {
    return IMPRESSUM
  }
  if (normalized === '/datenschutz') {
    return DATENSCHUTZ
  }
  return null
}
