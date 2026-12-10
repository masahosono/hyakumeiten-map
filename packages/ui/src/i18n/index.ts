import { createElement, Fragment, type ReactNode } from 'react'
import { LOCALES, type Locale, type LocaleId } from './locales'
import type { Messages } from './messages'

export { LOCALES, type LocaleId } from './locales'

/** The language of the page at the URL: the first directory after the site's base (e.g. /en/ → en), else Japanese */
function localeFromPath(): Locale {
  const dir = window.location.pathname.slice(import.meta.env.BASE_URL.length).split('/')[0]
  return LOCALES.find((l) => l.path === dir) ?? LOCALES[0]
}

/**
 * The language of this page, from its path: Japanese at the top (/), other languages under their own directory (/en/ etc.).
 * Fixed for the page's lifetime: switching opens another page
 */
export const locale: Locale = localeFromPath()

/** UI strings in the current language */
export const t: Messages = locale.messages

/**
 * Opens the page of the language, showing the same view (the view state is kept in the query).
 * A new page is needed because the Google Maps language can only be set when the API is loaded
 * (the MapLibre labels are also set up once, from the page's language)
 */
export function setLocale(id: LocaleId) {
  const next = LOCALES.find((l) => l.id === id)
  if (!next || next.id === locale.id) return
  const { search, hash } = window.location
  window.location.assign(`${import.meta.env.BASE_URL}${next.path ? `${next.path}/` : ''}${search}${hash}`)
}

export function formatNumber(n: number): string {
  return n.toLocaleString(locale.html)
}

/** Genre name in the current language. Falls back to the Japanese label from the data */
export function categoryLabel(c: { key: string; label: string }): string {
  return t.categories[c.key] ?? c.label
}

/** Region name in the current language. Codes such as TOKYO are shown as is */
export function regionLabel(region: string): string {
  return t.regions[region] ?? region
}

/** Tabelog page in the current language (the shop URLs in the data point to the Japanese site) */
export function tabelogUrl(url: string): string {
  if (!locale.tabelog) return url
  return url.replace(/^https:\/\/tabelog\.com\//, `https://tabelog.com/${locale.tabelog}/`)
}

/** Renders a message with {name} placeholders, replacing each with the given node (e.g. a link) */
export function rich(message: string, values: Record<string, ReactNode>): ReactNode {
  return message
    .split(/\{(\w+)\}/)
    .map((part, i) => (i % 2 === 1 ? createElement(Fragment, { key: `${i}-${part}` }, values[part]) : part))
}
