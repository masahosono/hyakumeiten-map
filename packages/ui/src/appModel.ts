import type { Dataset, Filters, Shop } from '@hyakumeiten-map/data/types'
import { filterShops } from './dataset'
import { createGeolocation, type LocationState } from './geolocation'
import type { BaseMap, Bounds } from './map/baseMap'
import { DEFAULT_VIEW, FOCUS_ZOOM, MY_LOCATION_ZOOM } from './map/types'
import { isNarrowScreen } from './media'
import { createStore } from './store'
import { type MapView, readUrlState, writeUrlState } from './urlState'

export type AppState = LocationState & {
  filters: Filters
  selectedId: string | null
  /** Map position for the URL, as last reported by the map. null leaves it out of the URL */
  view: MapView | null
  filterOpen: boolean
  infoOpen: boolean
  /** Wide screens: whether the sidebar (search, list, and details) is shown, or folded away */
  sidebarOpen: boolean
  /** The area the map shows, as of when it last settled (null before the map exists) */
  bounds: Bounds | null
}

/** Remembers the result for the last argument (enough for derived data that changes only with one input) */
function memoizeLast<A, R>(fn: (arg: A) => R): (arg: A) => R {
  let last: { arg: A; result: R } | null = null
  return (arg) => {
    if (!last || last.arg !== arg) last = { arg, result: fn(arg) }
    return last.result
  }
}

/**
 * The state and the actions of one map screen, kept outside React.
 * - React components read the state with useStore() and call the actions from event handlers
 * - The map (map/ShopMap.tsx) and the URL subscribe to the store directly
 * so that keeping them in sync needs no effects.
 */
export function createAppModel(data: Dataset) {
  // The view state starts from the URL query parameters
  const initial = readUrlState(window.location.search, data)
  const store = createStore<AppState>({
    filters: initial.filters,
    selectedId: initial.shopId,
    view: initial.view,
    filterOpen: false,
    infoOpen: false,
    sidebarOpen: true,
    bounds: null,
    myLocation: null,
    locationStatus: 'idle',
    locationError: null,
  })
  const geolocation = createGeolocation(store)

  const shopById = new Map(data.shops.map((s) => [s.id, s]))
  /** Shops matching the filters (including those without coordinates, for the result list) */
  const matchedShops = memoizeLast((filters: Filters) => filterShops(data, filters))
  /** Shops matching the filters that can be placed on the map. The same array while the filters don't change */
  const mappableShops = memoizeLast((filters: Filters) =>
    matchedShops(filters).filter((s) => s.lat != null && s.lng != null),
  )

  // Initial map position: from the URL; or the given shop if only a shop is given; or central Tokyo
  const initialShop = initial.shopId ? shopById.get(initial.shopId) : undefined
  const initialView: MapView =
    initial.view ??
    (initialShop?.lat != null && initialShop.lng != null
      ? { lat: initialShop.lat, lng: initialShop.lng, zoom: FOCUS_ZOOM }
      : DEFAULT_VIEW)

  let map: BaseMap | null = null
  // While true, the map position is not put in the URL: right after moving to my location, until the user moves the map
  let hideView = false

  const actions = {
    setFilters: (filters: Filters) => store.setState({ filters }),
    /** Selects a shop (or clears the selection). Opens the folded sidebar on wide screens, which shows its details */
    select: (selectedId: string | null) =>
      store.setState(selectedId ? { selectedId, sidebarOpen: true } : { selectedId }),
    setFilterOpen: (filterOpen: boolean) => store.setState({ filterOpen }),
    setInfoOpen: (infoOpen: boolean) => store.setState({ infoOpen }),
    setSidebarOpen: (sidebarOpen: boolean) => store.setState({ sidebarOpen }),

    /** Selects a shop from the result list and moves the map to it. Opens the folded sidebar on wide screens, as select() does */
    pick(shop: Shop) {
      // On narrow screens, close the filters so the map and details are visible
      const closeFilters = isNarrowScreen()
      store.setState((s) => ({
        selectedId: shop.id,
        sidebarOpen: true,
        filterOpen: closeFilters ? false : s.filterOpen,
      }))
      if (shop.lat != null && shop.lng != null) map?.panTo({ lat: shop.lat, lng: shop.lng }, FOCUS_ZOOM)
    },

    /** Gets my location and moves the map there (the resulting position is not put in the URL) */
    async goToMyLocation() {
      const loc = await geolocation.locate()
      if (!loc || !map) return
      hideView = true
      store.setState({ view: null })
      map.panTo(loc, MY_LOCATION_ZOOM)
    },
  }

  /** Called by map/ShopMap.tsx with the map's own events */
  const mapEvents = {
    attach(baseMap: BaseMap | null) {
      map = baseMap
      store.setState({ bounds: baseMap?.getBounds() ?? null })
    },
    viewChanged(view: MapView) {
      store.setState({ view: hideView ? null : view, bounds: map?.getBounds() ?? null })
    },
    /** The user moved the map by hand: put its position in the URL again */
    userMoved() {
      hideView = false
    },
  }

  /** Writes the view state to the URL. Replaces history instead of pushing (so "Back" doesn't undo filters one by one) */
  const writeUrl = (s: AppState, previous?: AppState) => {
    if (
      previous &&
      s.filters === previous.filters &&
      s.selectedId === previous.selectedId &&
      s.view === previous.view
    ) {
      return
    }
    const qs = writeUrlState({ filters: s.filters, shopId: s.selectedId, view: s.view }, data, DEFAULT_VIEW)
    if (qs !== window.location.search) {
      window.history.replaceState(null, '', `${window.location.pathname}${qs}${window.location.hash}`)
    }
  }

  /**
   * Esc closes the panels one at a time: the shop panel first, then the filter panel.
   * The info dialog handles Esc by itself. Reads the latest state from the store, so it is registered only once
   */
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    const s = store.getState()
    if (s.infoOpen) return
    // Let the first Esc in a non-empty search box just clear it (default browser behavior)
    const target = e.target
    if (target instanceof HTMLInputElement && target.type === 'search' && target.value) return
    if (s.selectedId) store.setState({ selectedId: null })
    else if (s.filterOpen) store.setState({ filterOpen: false })
  }

  /**
   * Ref callback for the screen's root element: connects the URL, the keyboard, and the geolocation
   * while the screen is shown, and disconnects them when it goes away
   */
  const connect = (el: HTMLElement | null) => {
    if (!el) return
    // Write once right away, so values in the URL that couldn't be parsed are dropped
    writeUrl(store.getState())
    const unsubscribe = store.subscribe(writeUrl)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      unsubscribe()
      window.removeEventListener('keydown', onKeyDown)
      geolocation.stop()
    }
  }

  return { data, store, actions, mapEvents, shopById, matchedShops, mappableShops, initialView, connect }
}

export type AppModel = ReturnType<typeof createAppModel>
