/**
 * The parts shared by every app (apps/*): the screen around the map, its state, and the map-independent pin layers.
 * Each app implements one base map (a CreateBaseMap function) and mounts the screen with renderApp().
 */
import { type ReactNode, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { locale, t } from './i18n'
import './index.css'

export type { Shop } from '@hyakumeiten-map/data/types'
export { default as App } from './App'
export { locale, rich, t } from './i18n'
export type { BaseMap, BaseMapOptions, Bounds, CreateBaseMap } from './map/baseMap'
export { shopTooltip } from './map/layers'

/** Sets the page language and title, and renders the given element into #root */
export function renderApp(node: ReactNode) {
  document.documentElement.lang = locale.html
  document.title = t.title
  const root = document.getElementById('root')
  if (!root) throw new Error('#root not found')
  createRoot(root).render(<StrictMode>{node}</StrictMode>)
}
