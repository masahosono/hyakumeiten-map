/// <reference types="@hyakumeiten-map/data/client" />
import datasetUrl, { translationUrls } from 'virtual:dataset'
import type { Award, Dataset, Filters, Genre, Shop, ShopTranslations } from '@hyakumeiten-map/data/types'
import { categoryLabel, locale, regionLabel, t } from './i18n'
import type { Bounds } from './map/baseMap'

/** Display order of regions (Genre.region). "" is nationwide */
const REGION_ORDER = ['', 'TOKYO', 'EAST', 'WEST', 'HOKKAIDO', 'SAITAMA', 'KANAGAWA', 'AICHI', 'OSAKA', 'KAGAWA']

export async function loadDataset(): Promise<Dataset> {
  // Load the single JSON that the data package's Vite plugin builds from the source data in @hyakumeiten-map/data,
  // and the shop translations for the current language (if any) in parallel
  const [res, translations] = await Promise.all([fetch(datasetUrl), loadTranslations()])
  if (!res.ok) throw new Error(t.dataLoadFailed(res.status))
  const data = (await res.json()) as Dataset
  if (translations) {
    for (const s of data.shops) {
      const local = translations.shops[s.id]
      if (local) s.local = local
    }
  }
  return data
}

/** Shop translations for the current language. Missing or failed translations fall back to Japanese */
async function loadTranslations(): Promise<ShopTranslations | null> {
  const url = translationUrls[locale.id]
  if (!url) return null
  try {
    const res = await fetch(url)
    return res.ok ? ((await res.json()) as ShopTranslations) : null
  } catch (err) {
    console.warn('Failed to load shop translations:', err)
    return null
  }
}

/** The shop's name in the current language, or null if there is none that differs from the Japanese name */
export function translatedShopName(s: Shop): string | null {
  const local = s.local?.name
  return local && local !== s.name ? local : null
}

/** Shop name for display, e.g. "Chii Sha (鶏舎)". Just the Japanese name if there is no different translation */
export function shopName(s: Shop): string {
  const local = translatedShopName(s)
  return local ? `${local} (${s.name})` : s.name
}

/** Cuisines for display, in the current language when available (e.g. "Chinese, Ramen") */
export function shopCuisine(s: Shop): string {
  return s.local?.cuisine?.length ? s.local.cuisine.join(t.listSeparator) : s.cuisine
}

export function allRegions(data: Dataset): string[] {
  const set = new Set(data.genres.map((g) => g.region))
  return REGION_ORDER.filter((r) => set.has(r))
}

export function initialFilters(data: Dataset): Filters {
  return {
    query: '',
    categories: new Set(data.categories.map((c) => c.key)),
    regions: new Set(allRegions(data)),
    years: new Set(data.years),
    latestOnly: true,
    newOnly: false,
    everyList: false,
  }
}

function awardMatches(award: Award, genres: Genre[], f: Filters): boolean {
  const [gi, year] = award
  const g = genres[gi]
  if (!f.categories.has(g.category) || !f.regions.has(g.region)) return false
  if (f.latestOnly) return g.current && year === g.latestYear
  return f.years.has(year)
}

/**
 * Whether an award is the shop's first selection in its category, across regions and old genres
 * (e.g. bread 2018 and then bread_tokyo 2020 is not a first). Every shop in a category's first list counts as new
 */
function isFirstSelection(shop: Shop, award: Award, genres: Genre[]): boolean {
  const [gi, year] = award
  const category = genres[gi].category
  return shop.awards.every(([gj, y]) => genres[gj].category !== category || y >= year)
}

/**
 * Years with a list per category (Category.key), across all its genres, old genres included
 * (e.g. bread: 2017-2019 from bread, then 2020, 2022, 2026 from the regional genres)
 */
function categoryYears(data: Dataset): Map<string, Set<number>> {
  const map = new Map<string, Set<number>>()
  for (const g of data.genres) {
    const years = map.get(g.category) ?? new Set<number>()
    for (const y of g.years) years.add(y)
    map.set(g.category, years)
  }
  return map
}

/** Whether the shop was selected in every list of the award's category (in any of its regions) */
function isEveryListSelection(shop: Shop, award: Award, genres: Genre[], years: Map<string, Set<number>>): boolean {
  const category = genres[award[0]].category
  const selected = new Set(shop.awards.filter(([gi]) => genres[gi].category === category).map(([, y]) => y))
  return selected.size === years.get(category)?.size
}

/**
 * Normalizes text for search: full-width/half-width (NFKC), case, and whitespace are ignored,
 * and katakana is folded into hiragana so that "らーめん" matches "ラーメン".
 */
function normalize(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
}

/** Text the search query is matched against: Japanese name, address, and area, plus the translated name */
function searchText(s: Shop): string {
  return `${s.name}${s.address}${s.area}${s.local?.name ?? ''}`
}

/** Returns the shops matching the filters, including those without coordinates (the caller decides whether they can go on the map). */
export function filterShops(data: Dataset, f: Filters): Shop[] {
  const q = normalize(f.query)
  const years = categoryYears(data)
  return data.shops.filter((s) => {
    if (q && !normalize(searchText(s)).includes(q)) return false
    return s.awards.some(
      (a) =>
        awardMatches(a, data.genres, f) &&
        (!(f.latestOnly && f.newOnly) || isFirstSelection(s, a, data.genres)) &&
        (!f.everyList || isEveryListSelection(s, a, data.genres, years)),
    )
  })
}

/**
 * Latest year per category (Category.key): the maximum latestYear among its current genres.
 * Hyakumeiten lists are announced in different years per category (e.g. ramen 2025, bars 2022)
 */
export function categoryLatestYears(data: Dataset): Map<string, number> {
  const map = new Map<string, number>()
  for (const g of data.genres) {
    if (g.current) map.set(g.category, Math.max(map.get(g.category) ?? 0, g.latestYear))
  }
  return map
}

export function genreLabel(data: Dataset, g: Genre): string {
  const c = data.categories.find((c) => c.key === g.category)
  const cat = c ? categoryLabel(c) : g.category
  return g.region ? `${cat} ${regionLabel(g.region)}` : cat
}

/**
 * Tabelog's Hyakumeiten page of a genre and year (e.g. .../hyakumeiten/ramen_tokyo/2025).
 * The award site has no pages in other languages, so this is the Japanese page in every language
 */
export function awardUrl(data: Dataset, g: Genre, year: number): string {
  return `${data.source}/${g.key}/${year}`
}

/**
 * The category a shop is shown as (its pin's emoji): that of its most recent award.
 * awards is newest first, so shops in several categories use the latest one
 */
export function primaryCategory(s: Shop, genres: Genre[]): string {
  const latest = s.awards[0]
  return latest ? genres[latest[0]].category : ''
}

/**
 * Shops inside the area (with coordinates), nearest to its center first, up to limit.
 * total is how many are inside, including those past the limit
 */
export function shopsInArea(shops: Shop[], area: Bounds, limit: number): { shops: Shop[]; total: number } {
  const lat = (area.north + area.south) / 2
  const lng = (area.east + area.west) / 2
  // Distances only need to be compared: degrees of longitude shrink with the latitude
  const lngScale = Math.cos((lat * Math.PI) / 180)
  const inside: { shop: Shop; d: number }[] = []
  for (const s of shops) {
    if (s.lat == null || s.lng == null) continue
    if (s.lat > area.north || s.lat < area.south || s.lng > area.east || s.lng < area.west) continue
    inside.push({ shop: s, d: (s.lat - lat) ** 2 + ((s.lng - lng) * lngScale) ** 2 })
  }
  inside.sort((a, b) => a.d - b.d)
  return { shops: inside.slice(0, limit).map((x) => x.shop), total: inside.length }
}

export function googleMapsUrl(s: Shop): string {
  const query = s.lat != null && s.lng != null ? `${s.name} ${s.address}` : s.address || s.name
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
