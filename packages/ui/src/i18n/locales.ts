import { en } from './en'
import { ja } from './ja'
import { ko } from './ko'
import type { Messages } from './messages'
import { th } from './th'
import { zhHans } from './zh-Hans'
import { zhHant } from './zh-Hant'

/**
 * Supported languages. Kept apart from the rest of i18n (no browser APIs), so that the build can read it too:
 * it writes one HTML page per language (see @hyakumeiten-map/vite-config).
 * - html: the lang attribute of the page (also used to format numbers and as the hreflang of its page)
 * - og: the Open Graph locale (og:locale) of the page
 * - maps: the language passed to the Google Maps JavaScript API
 * - mapLabels: OpenStreetMap name tags used for MapLibre map labels, in order of preference (falls back to "name")
 * - path: the directory of the language's page in the URL (e.g. /en/), which decides the page's language.
 *   Japanese, the first, is the top page ("") and the default
 * - tabelog: the path prefix of Tabelog's page in that language ("" for the Japanese site)
 */
export const LOCALES = [
  {
    id: 'ja',
    path: '',
    name: '日本語',
    html: 'ja',
    og: 'ja_JP',
    maps: 'ja',
    mapLabels: ['name:ja'],
    tabelog: '',
    messages: ja,
  },
  {
    id: 'en',
    path: 'en',
    name: 'English',
    html: 'en',
    og: 'en_US',
    maps: 'en',
    mapLabels: ['name:en', 'name_en'],
    tabelog: 'en',
    messages: en,
  },
  {
    id: 'ko',
    path: 'ko',
    name: '한국어',
    html: 'ko',
    og: 'ko_KR',
    maps: 'ko',
    mapLabels: ['name:ko'],
    tabelog: 'kr',
    messages: ko,
  },
  {
    id: 'zh-Hans',
    path: 'zh-hans',
    name: '简体中文',
    html: 'zh-Hans',
    og: 'zh_CN',
    maps: 'zh-CN',
    mapLabels: ['name:zh-Hans', 'name:zh'],
    tabelog: 'cn',
    messages: zhHans,
  },
  {
    id: 'zh-Hant',
    path: 'zh-hant',
    name: '繁體中文',
    html: 'zh-Hant',
    og: 'zh_TW',
    maps: 'zh-TW',
    mapLabels: ['name:zh-Hant', 'name:zh'],
    tabelog: 'tw',
    messages: zhHant,
  },
  {
    id: 'th',
    path: 'th',
    name: 'ไทย',
    html: 'th',
    og: 'th_TH',
    maps: 'th',
    mapLabels: ['name:th'],
    tabelog: 'th',
    messages: th,
  },
] as const satisfies readonly {
  id: string
  path: string
  name: string
  html: string
  og: string
  maps: string
  mapLabels: readonly string[]
  tabelog: string
  messages: Messages
}[]

export type Locale = (typeof LOCALES)[number]
export type LocaleId = Locale['id']
