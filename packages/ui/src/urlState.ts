import type { Dataset, Filters } from '@hyakumeiten-map/data/types'
import { allRegions, initialFilters } from './dataset'

/**
 * Conversion between the view state and URL query parameters.
 *
 * Only items that differ from the initial state go into the URL (no query at all if nothing has changed).
 * Missing parameters mean the initial value; values that can't be parsed are skipped.
 *
 *   q       Search term
 *   cat     Categories (comma-separated Category.key). Default: all
 *           When more than half are selected, only the excluded ones are written, prefixed with "-" (e.g. cat=-sushi,-bar)
 *   area    Regions (comma-separated Genre.region; "ALL" for nationwide). Default: all
 *   year    Years (comma-separated). Default: all
 *   latest  0 = turn off "最新の百名店のみ" (latest lists only). Default: on
 *   new     1 = turn on "初選出のみ" (first-time selections only). Only with "latest only" on. Default: off
 *   every   1 = turn on "全年度選出のみ" (selected in every list of the genre). Default: off
 *   shop    ID of the selected shop
 *   ll, z   Map center (lat,lng) and zoom (Google Maps zoom levels, also in the MapLibre app). Default: central Tokyo (Imperial Palace)
 */

export type MapView = { lat: number; lng: number; zoom: number }

export type UrlState = {
  filters: Filters
  shopId: string | null
  view: MapView | null
}

// "No region (nationwide)" has an empty region, so it is written as ALL in the URL
const NO_REGION = 'ALL'

function list(params: URLSearchParams, name: string): string[] | null {
  const v = params.get(name)
  return v == null
    ? null
    : v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
}

/**
 * Keeps only the valid values. Returns null (= keep the initial value) if values were given but none are valid.
 * An empty value (e.g. "cat=") means "deselect all" and returns an empty set.
 */
function pick<T>(raw: string[] | null, parse: (s: string) => T, valid: Set<T>): Set<T> | null {
  if (raw == null) return null
  const ok = raw.map(parse).filter((v) => valid.has(v))
  if (raw.length > 0 && ok.length === 0) return null
  return new Set(ok)
}

function sameSet<T>(a: Set<T>, all: T[]): boolean {
  return a.size === all.length && all.every((x) => a.has(x))
}

export function readUrlState(search: string, data: Dataset): UrlState {
  const params = new URLSearchParams(search)
  const filters = initialFilters(data)

  filters.query = params.get('q') ?? ''

  const catKeys = new Set(data.categories.map((c) => c.key))
  const cats = list(params, 'cat')
  if (cats && cats.length > 0 && cats.every((c) => c.startsWith('-'))) {
    // Exclusion form: remove from all categories
    for (const c of cats) filters.categories.delete(c.slice(1))
  } else {
    filters.categories = pick(cats?.filter((c) => !c.startsWith('-')) ?? null, (s) => s, catKeys) ?? filters.categories
  }
  filters.regions =
    pick(list(params, 'area'), (s) => (s === NO_REGION ? '' : s), new Set(allRegions(data))) ?? filters.regions
  filters.years = pick(list(params, 'year'), Number, new Set(data.years)) ?? filters.years

  if (params.get('latest') === '0') filters.latestOnly = false
  if (params.get('new') === '1' && filters.latestOnly) filters.newOnly = true
  if (params.get('every') === '1') filters.everyList = true

  const shop = params.get('shop')
  const shopId = shop && data.shops.some((s) => s.id === shop) ? shop : null

  let view: MapView | null = null
  const ll = list(params, 'll')
  const z = Number(params.get('z'))
  if (ll?.length === 2) {
    const [lat, lng] = ll.map(Number)
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && Number.isFinite(z) && z > 0) {
      view = { lat, lng, zoom: z }
    }
  }

  return { filters, shopId, view }
}

export function writeUrlState(state: UrlState, data: Dataset, defaultView: MapView): string {
  const { filters: f, shopId, view } = state
  const params = new URLSearchParams()

  if (f.query) params.set('q', f.query)

  const catKeys = data.categories.map((c) => c.key)
  if (!sameSet(f.categories, catKeys)) {
    const selected = catKeys.filter((k) => f.categories.has(k))
    const excluded = catKeys.filter((k) => !f.categories.has(k))
    // Use whichever form gives the shorter URL
    params.set('cat', selected.length > excluded.length ? excluded.map((k) => `-${k}`).join(',') : selected.join(','))
  }

  const regions = allRegions(data)
  if (!sameSet(f.regions, regions)) {
    params.set(
      'area',
      regions
        .filter((r) => f.regions.has(r))
        .map((r) => r || NO_REGION)
        .join(','),
    )
  }

  if (!sameSet(f.years, data.years)) params.set('year', data.years.filter((y) => f.years.has(y)).join(','))
  if (!f.latestOnly) params.set('latest', '0')
  if (f.latestOnly && f.newOnly) params.set('new', '1')
  if (f.everyList) params.set('every', '1')
  if (shopId) params.set('shop', shopId)

  if (view) {
    // Round to 4 decimal places (~10m). Omit if still at the initial view
    const lat = view.lat.toFixed(4)
    const lng = view.lng.toFixed(4)
    // Round zoom to an integer (the map rounds it too, so a fractional value would rewrite the URL right after loading)
    const zoom = String(Math.round(view.zoom))
    const isDefault =
      lat === defaultView.lat.toFixed(4) && lng === defaultView.lng.toFixed(4) && zoom === String(defaultView.zoom)
    if (!isDefault) {
      params.set('ll', `${lat},${lng}`)
      params.set('z', zoom)
    }
  }

  // Leave commas unencoded for readability
  const qs = params.toString().replace(/%2C/g, ',')
  return qs ? `?${qs}` : ''
}
