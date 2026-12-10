import type { Layer } from '@deck.gl/core'
import type { MapView } from '../urlState'

/**
 * A base map (Google Maps, MapLibre, ...), seen from the shared code.
 * Each app implements only this: creating the map and a few imperative operations.
 * Everything React-related (state, subscriptions, the URL) lives in packages/ui, so the apps need no effects.
 */
export type BaseMap = {
  /** Replaces the deck.gl layers drawn on top of the map (the shop pins and my location) */
  setLayers(layers: Layer[]): void
  /** Moves the map to the position, zooming in to at least minZoom (Google Maps zoom levels) */
  panTo(position: { lat: number; lng: number }, minZoom: number): void
  /** The area the map shows now (null if the map can't tell yet) */
  getBounds(): Bounds | null
  /** Shows or hides the map's zoom buttons, e.g. while a panel covers the map */
  setControlsVisible(visible: boolean): void
  /** Removes the map and releases its resources */
  destroy(): void
}

/** An area of the map, by its edges in degrees */
export type Bounds = { north: number; south: number; east: number; west: number }

export type BaseMapOptions = {
  /** Element to draw the map in */
  container: HTMLElement
  /** Initial position and zoom (Google Maps zoom levels) */
  initialView: MapView
  /** A click on the map: the ID of the shop whose pin was clicked, or null for elsewhere */
  onClick(shopId: string | null): void
  /** The map stopped panning or zooming (Google Maps zoom levels) */
  onViewChange(view: MapView): void
  /** The map can't be used (e.g. it failed to load). The message is shown over the map */
  onError(message: string): void
}

/**
 * Creates the base map. May be asynchronous (e.g. loading the Google Maps API).
 * On failure, call options.onError and reject
 */
export type CreateBaseMap = (options: BaseMapOptions) => Promise<BaseMap>
