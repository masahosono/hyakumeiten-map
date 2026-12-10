import { createElement, Fragment, type ReactNode } from 'react'
import { LOCALES, type Locale, type LocaleId } from './locales'
import type { Messages } from './messages'

export { LOCALES, type LocaleId } from './locales'

/**
 * Reads the URL path: the language is the first directory after the site's base (e.g. /en/ → en), else Japanese.
 * The page exists only at the top of a language (/, /en/, also /en and /en/index.html); any other path
 * (e.g. /missing or /en/missing) is a page that doesn't exist, shown in the language of its directory
 */
function readPath(): { locale: Locale; exists: boolean } {
  const rest = window.location.pathname.slice(import.meta.env.BASE_URL.length)
  const [dir, ...below] = rest.split('/')
  const byDir = LOCALES.find((l) => l.path && l.path === dir)
  const page = byDir ? below.join('/') : rest
  return { locale: byDir ?? LOCALES[0], exists: page === '' || page === 'index.html' }
}

const path = readPath()

/**
 * The language of this page, from its path: Japanese at the top (/), other languages under their own directory (/en/ etc.).
 * Fixed for the page's lifetime: switching opens another page
 */
export const locale: Locale = path.locale

/** Whether the URL is a page of the site. If not, the app shows that the page doesn't exist, instead of the map */
export const pageExists: boolean = path.exists

/** The top page of the language (where the map is), e.g. /en/ */
export function localeHome(l: Locale): string {
  return `${import.meta.env.BASE_URL}${l.path ? `${l.path}/` : ''}`
}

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
  window.location.assign(`${localeHome(next)}${search}${hash}`)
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
