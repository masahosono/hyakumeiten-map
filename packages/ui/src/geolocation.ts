import { t } from './i18n'
import type { MyLocation } from './map/types'
import type { Store } from './store'

export type LocationStatus = 'idle' | 'locating' | 'active'

/** The part of the app state that the geolocation writes */
export type LocationState = {
  myLocation: MyLocation | null
  locationStatus: LocationStatus
  /** Error message shown for a while (ERROR_DISPLAY_MS), or null */
  locationError: string | null
}

const OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 }
/** How long an error message stays on screen */
const ERROR_DISPLAY_MS = 5000

function errorMessage(err: GeolocationPositionError): string {
  switch (err.code) {
    case err.PERMISSION_DENIED:
      return t.geoDenied
    case err.TIMEOUT:
      return t.geoTimeout
    default:
      return t.geoFailed
  }
}

function toLocation(pos: GeolocationPosition): MyLocation {
  return { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }
}

/**
 * Gets the current location with the browser's Geolocation API and writes it to the store.
 * Asks for permission the first time locate() is called, then keeps updating the position with watchPosition.
 * The caller decides whether to move the map (the map is never moved automatically when the position updates).
 */
export function createGeolocation(store: Store<LocationState>) {
  let watchId: number | null = null
  let errorTimer: number | undefined

  /** Shows an error message for a while. The timer is set here, where the error happens */
  const showError = (message: string | null) => {
    window.clearTimeout(errorTimer)
    store.setState({ locationError: message })
    if (message) errorTimer = window.setTimeout(() => store.setState({ locationError: null }), ERROR_DISPLAY_MS)
  }

  return {
    /** Gets and returns the current location, or null if unavailable */
    locate(): Promise<MyLocation | null> {
      showError(null)
      if (!('geolocation' in navigator)) {
        showError(t.geoUnsupported)
        return Promise.resolve(null)
      }
      store.setState((s) => ({ locationStatus: s.locationStatus === 'active' ? 'active' : 'locating' }))
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const loc = toLocation(pos)
            store.setState({ myLocation: loc, locationStatus: 'active' })
            watchId ??= navigator.geolocation.watchPosition(
              (p) => store.setState({ myLocation: toLocation(p) }),
              () => {
                // Ignore transient errors while tracking (keep showing the last known position)
              },
              OPTIONS,
            )
            resolve(loc)
          },
          (err) => {
            showError(errorMessage(err))
            store.setState((s) => ({ locationStatus: s.locationStatus === 'active' ? 'active' : 'idle' }))
            resolve(null)
          },
          OPTIONS,
        )
      })
    },
    /** Stops tracking the position (when the screen goes away) */
    stop() {
      if (watchId != null) navigator.geolocation.clearWatch(watchId)
      watchId = null
      window.clearTimeout(errorTimer)
    },
  }
}
