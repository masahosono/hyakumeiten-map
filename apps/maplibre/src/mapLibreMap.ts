import { MapboxOverlay } from '@deck.gl/mapbox'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { type CreateBaseMap, type Shop, shopTooltip, t } from '@hyakumeiten-map/ui'
import { customizeStyle, STYLE_URL } from './maplibreStyle'

/**
 * Zoom levels in the app follow Google Maps (256px tiles). MapLibre uses 512px tiles,
 * so the same scale is one zoom level less. Converting keeps shared URLs (z) showing the same area in either app
 */
const toMapLibreZoom = (zoom: number) => zoom - 1
const fromMapLibreZoom = (zoom: number) => zoom + 1

/**
 * MapLibre GL JS base map with OpenFreeMap (OpenStreetMap) tiles, no API key needed.
 * The shop pins are drawn by deck.gl on top of it; DOM markers (maplibregl.Marker) are too slow for 10,000 shops
 */
export const createMapLibreMap: CreateBaseMap = async ({ container, initialView, onClick, onViewChange, onError }) => {
  let styleLoaded = false

  const map = new maplibregl.Map({
    container,
    center: [initialView.lng, initialView.lat],
    zoom: toMapLibreZoom(initialView.zoom),
    // Added below in compact form, away from the zoom buttons
    attributionControl: false,
    // Keep the map north-up and flat
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
  })
  // Set the style here rather than in the constructor: only setStyle can adjust it (colors, labels) before use
  map.setStyle(STYLE_URL, { transformStyle: (_previous, next) => customizeStyle(next) })
  map.touchZoomRotate.disableRotation()
  map.keyboard.disableRotation()
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
  // On narrow screens the expanded attribution overlaps the zoom buttons: start collapsed behind its "i" button
  if (window.matchMedia('(max-width: 639px)').matches) {
    map.once('load', () => {
      container
        .querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')
        ?.classList.remove('maplibregl-compact-show')
    })
  }
  const nav = new maplibregl.NavigationControl({ showCompass: false })
  map.addControl(nav, 'bottom-right')

  const overlay = new MapboxOverlay({
    // Draw the pins on a separate canvas on top of the map so that map layers never hide them
    interleaved: false,
    // Clear the selection when clicking outside a pin
    onClick: (info) => onClick((info.object as Shop | undefined)?.id ?? null),
    // Show a pointer cursor when hovering over a pin
    onHover: (info) => {
      map.getCanvas().style.cursor = info.object ? 'pointer' : ''
    },
    getTooltip: shopTooltip,
  })
  map.addControl(overlay)

  // Report the position once the map settles (moveend, so the URL isn't rewritten throughout a drag)
  map.on('moveend', () => {
    const c = map.getCenter()
    onViewChange({ lat: c.lat, lng: c.lng, zoom: fromMapLibreZoom(map.getZoom()) })
  })
  map.once('style.load', () => {
    styleLoaded = true
  })
  map.on('error', (e) => {
    console.error('Map error:', e.error)
    // Only a failure to load the style itself leaves the map unusable. Sprites, fonts, and tiles load after it,
    // and a failure there (a missing tile, or a crawler that skips them because OpenFreeMap's robots.txt
    // disallows them) still leaves a working map, so it shows no message
    if (!styleLoaded) onError(t.mapLoadFailed)
  })

  return {
    setLayers: (layers) => overlay.setProps({ layers }),
    panTo(position, minZoom) {
      map.easeTo({
        center: [position.lng, position.lat],
        zoom: Math.max(map.getZoom(), toMapLibreZoom(minZoom)),
      })
    },
    getBounds() {
      const b = map.getBounds()
      return { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() }
    },
    setControlsVisible(visible) {
      if (visible && !map.hasControl(nav)) map.addControl(nav, 'bottom-right')
      else if (!visible && map.hasControl(nav)) map.removeControl(nav)
    },
    destroy: () => map.remove(),
  }
}
