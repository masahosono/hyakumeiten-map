import type { GroupId } from '../categoryGroups'

/**
 * UI strings for one language. Every language must provide every key (checked by the type checker).
 * Strings with {name} placeholders are rendered with rich() so that a link or <code> can be embedded.
 */
export type Messages = {
  /** Page title (also the site and app name in link previews and the web app manifest) */
  title: string
  /** Short app name for the home screen (web app manifest short_name; about 12 characters or fewer) */
  shortTitle: string
  /** Description of the site for search results and link previews (meta description, og:description) */
  description: string
  /** The page shown for a URL that doesn't exist (404.html, written at build time) */
  notFoundTitle: string
  notFoundMessage: string
  /** Link from the 404 page to the map (the top page of the language) */
  notFoundLink: string
  dataLoadFailed: (status: number) => string
  mapLoadFailed: string
  googleMapLoadFailed: string

  filter: string
  /** Number of shops on the filter button. n is already formatted for the language */
  shopCount: (n: string) => string
  showMyLocation: string
  language: string

  about: string
  close: string
  /** {link}: link to the Hyakumeiten site */
  aboutSource: string
  aboutData: string
  /** How shop names and addresses are shown in this language. Empty for Japanese */
  aboutNames: string
  /** How the current location from the my-location button is used */
  aboutLocation: string
  /** {link}: link to the GitHub repository */
  aboutRepository: string
  aboutUnofficial: string

  searchPlaceholder: string
  noResults: string
  moreResults: (n: number) => string
  latestOnly: string
  latestOnlyHint: string
  newOnly: string
  newOnlyHint: string
  newOnlyRequiresLatest: string
  moreFilters: string
  everyList: string
  everyListHint: string
  year: string
  latestYearsShown: string
  genre: string
  region: string
  all: string
  none: string
  reset: string
  selectGroup: (group: string) => string
  clearGroup: (group: string) => string

  /** Separator between cuisines of a shop (e.g. "、" or ", ") */
  listSeparator: string
  shopDetails: string
  awards: string
  legacyGenre: string
  latestYearOfGenre: string
  notInLatest: (items: { label: string; year: number }[]) => string
  address: string
  area: string
  notOnMap: string
  viewOnTabelog: string
  openInGoogleMaps: string
  /** The sidebar on wide screens: fold and unfold it, and go back from a shop's details to the list */
  sidebarHide: string
  sidebarShow: string
  backToList: string
  /** Heading of the list: shops in the part of the map that is shown (n is formatted) */
  listInView: (n: string) => string
  /** Under the list when there are more shops in the area than are listed (n: how many are listed, formatted) */
  listTruncated: (n: string) => string
  listEmpty: string

  geoDenied: string
  geoTimeout: string
  geoFailed: string
  geoUnsupported: string

  setupTitle: string
  /** {name}: the variable name */
  setupEnv: string
  /** {example}, {file}: file names */
  setupLocal: string
  setupHosting: string
  setupBilling: string

  /**
   * Genre names by Category.key. Japanese leaves this empty and uses the labels in data/categories.json.
   * A missing key falls back to the Japanese label
   */
  categories: Record<string, string>
  /** Genre group names in the filter panel (src/categoryGroups.ts) */
  groups: Record<GroupId, string>
  /** Region names by Genre.region ("" is nationwide). A missing key shows the code as is */
  regions: Record<string, string>
}
