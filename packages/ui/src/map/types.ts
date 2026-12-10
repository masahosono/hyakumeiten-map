import type { MapView } from '../urlState'

/**
 * Initial view (all of Japan).
 * Zoom levels in this app (URL, MapView, the constants below) follow Google Maps (256px tiles).
 * MapLibre uses 512px tiles, so its zoom for the same scale is one less; the MapLibre app converts
 */
export const DEFAULT_VIEW: MapView = { lat: 36.5, lng: 138, zoom: 5 }
export const FOCUS_ZOOM = 16
export const MY_LOCATION_ZOOM = 15

/** My location (from the browser's Geolocation API) */
export type MyLocation = { lat: number; lng: number; accuracy: number }
