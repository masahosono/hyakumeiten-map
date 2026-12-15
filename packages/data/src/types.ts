/**
 * Types of the source data (packages/data/data/) and of the delivery data that vitePlugin.ts builds from it.
 * The delivery types extend the source types, so each field is defined in one place.
 */

// ---- Source data (packages/data/data/) ----

/** An entry of categories.json (also delivered as is) */
export type Category = {
  key: string // e.g. "ramen"
  label: string // e.g. "ラーメン"
}

/** An entry of genres.json */
export type GenreSource = {
  key: string // e.g. "ramen_tokyo"
  category: string // Category.key
  region: string // "TOKYO" / "EAST" / "WEST" / "HOKKAIDO", etc. "" if not split by region
  current: boolean // true for current genres (false for old genres from before the regional split)
}

/** An entry of restaurants.json */
export type RestaurantSource = {
  id: string
  name: string
  lat: number | null
  lng: number | null
  address: string
  area: string
  cuisine: string
  url: string
}

/**
 * A shop's name and cuisines in another language.
 * Addresses are not translated: Tabelog shows the Japanese address on every language's page
 */
export type ShopTranslation = {
  name?: string
  cuisine?: string[]
}

/** An entry of i18n/<locale>.json */
export type ShopTranslationSource = ShopTranslation & { id: string }

// ---- Delivery data (built by vitePlugin.ts) ----

/** A genre with the years of its Hyakumeiten lists, computed from awards/<genre>/<year>.json */
export type Genre = GenreSource & {
  years: number[]
  latestYear: number
}

/** [index into the genres array, year] */
export type Award = [number, number]

/** A shop with its award history (newest first) */
export type Shop = RestaurantSource & {
  awards: Award[]
  /** Name and cuisines from Tabelog's page in the current language. Added on load; absent in Japanese */
  local?: ShopTranslation
}

/** Delivery JSON of shop translations for one language */
export type ShopTranslations = { shops: Record<string, ShopTranslation> }

export type Dataset = {
  source: string
  years: number[]
  categories: Category[]
  genres: Genre[]
  shops: Shop[]
}

export type Filters = {
  query: string
  categories: Set<string>
  regions: Set<string>
  years: Set<number>
  /** true: only the latest year of each category (current genres only). years is ignored */
  latestOnly: boolean
  /**
   * true: only awards that are the shop's first in the category (e.g. its first ramen award in any region).
   * Every shop in a category's first list counts (e.g. all of a category with a single list).
   * Only used with latestOnly (narrows the latest lists); ignored otherwise
   */
  newOnly: boolean
  /**
   * true: only awards in a category in whose every list the shop was selected, across regions and old genres
   * (e.g. ramen TOKYO in all ten years). Every shop of a category with a single list counts
   */
  everyList: boolean
}
