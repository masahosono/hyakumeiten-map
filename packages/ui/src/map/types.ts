import type { MapView } from '../urlState'

/**
 * Initial view (central Tokyo, centered on the Imperial Palace).
 * Zoom levels in this app (URL, MapView, the constants below) follow Google Maps (256px tiles).
 * MapLibre uses 512px tiles, so its zoom for the same scale is one less; the MapLibre app converts
 */
export const DEFAULT_VIEW: MapView = { lat: 35.6852, lng: 139.7528, zoom: 13 }
export const FOCUS_ZOOM = 16
export const MY_LOCATION_ZOOM = 15

/** My location (from the browser's Geolocation API) */
export type MyLocation = { lat: number; lng: number; accuracy: number }
