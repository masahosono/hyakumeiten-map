import { GoogleMapsOverlay } from '@deck.gl/google-maps'
import { importLibrary, setOptions } from '@googlemaps/js-api-loader'
import { type CreateBaseMap, locale, type Shop, shopTooltip, t } from '@hyakumeiten-map/ui'

/** Maps JavaScript API key, embedded at build time (checked in vite.config.ts and main.tsx) */
const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? ''

// Call setOptions only once per page (avoids a warning when StrictMode creates the map twice in dev)
let loaderConfigured = false
function configureLoader() {
  if (loaderConfigured) return
  setOptions({ key: API_KEY, v: 'weekly', language: locale.maps, region: 'JP' })
  loaderConfigured = true
}

/**
 * Google Maps base map, with the shop pins drawn by deck.gl on top of it.
 * Google Maps' AdvancedMarker is not used because 10,000 DOM markers are too slow
 */
export const createGoogleMap: CreateBaseMap = async ({ container, initialView, onClick, onViewChange, onError }) => {
  let GoogleMap: typeof google.maps.Map
  try {
    configureLoader()
    ;({ Map: GoogleMap } = await importLibrary('maps'))
  } catch (err) {
    onError(t.googleMapLoadFailed)
    throw err
  }

  const map = new GoogleMap(container, {
    center: { lat: initialView.lat, lng: initialView.lng },
    zoom: initialView.zoom,
    clickableIcons: false,
    streetViewControl: false,
    fullscreenControl: false,
    mapTypeControl: false,
    gestureHandling: 'greedy',
  })
  const overlay = new GoogleMapsOverlay({
    // In interleaved mode (sharing the map's render surface), pins get hidden behind the map when zoomed in,
    // so draw them as a separate layer on top of the map
    interleaved: false,
    // Clear the selection when clicking outside a pin
    onClick: (info) => onClick((info.object as Shop | undefined)?.id ?? null),
    // Show a pointer cursor when hovering over a pin
    onHover: (info) => map.setOptions({ draggableCursor: info.object ? 'pointer' : null }),
    getTooltip: shopTooltip,
  })
  overlay.setMap(map)
  // Report the position once the map settles (idle, so the URL isn't rewritten throughout a drag)
  const idle = map.addListener('idle', () => {
    const center = map.getCenter()
    const zoom = map.getZoom()
    if (center && zoom != null) onViewChange({ lat: center.lat(), lng: center.lng(), zoom })
  })

  return {
    setLayers: (layers) => overlay.setProps({ layers }),
    panTo(position, minZoom) {
      map.panTo(position)
      if ((map.getZoom() ?? 0) < minZoom) map.setZoom(minZoom)
    },
    getBounds: () => map.getBounds()?.toJSON() ?? null,
    // Changes an option only; the map is not recreated
    setControlsVisible: (visible) => map.setOptions({ cameraControl: visible }),
    destroy() {
      idle.remove()
      overlay.finalize()
    },
  }
}
