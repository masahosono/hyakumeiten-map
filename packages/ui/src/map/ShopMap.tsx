import { useCallback, useState } from 'react'
import type { AppModel, AppState } from '../appModel'
import { t } from '../i18n'
import { isNarrowScreen } from '../media'
import type { BaseMap, CreateBaseMap } from './baseMap'
import { createLayerBuilder } from './layers'
import MapError from './MapError'

/** Events that mean the user is moving the map by hand */
const USER_MOVE_EVENTS = ['pointerdown', 'wheel', 'keydown'] as const

/**
 * The map's zoom buttons are hidden while a panel is open on narrow screens, where the panels cover them.
 * On wide screens the panels are on the left, away from them
 */
const controlsVisible = (s: AppState) => !isNarrowScreen() || !(s.filterOpen || s.selectedId != null)

/**
 * The base map of the app (created by createBaseMap) with the shop pins.
 * The map is created in a ref callback when the container exists, and subscribes to the store directly
 * to redraw the pins and show or hide its controls. Removing the element removes the map. No effects are used.
 */
export default function ShopMap({ model, createBaseMap }: { model: AppModel; createBaseMap: CreateBaseMap }) {
  const [error, setError] = useState<string | null>(null)

  // Stable for the screen's lifetime, so React calls it only when the container is added or removed
  const mount = useCallback(
    (container: HTMLDivElement | null) => {
      if (!container) return
      const { store, mapEvents, mappableShops } = model
      const buildLayers = createLayerBuilder(model.data.genres)
      // Set once the map exists. Creating it may be asynchronous, so the container can be removed before that
      let map: BaseMap | null = null
      let disposed = false
      let unsubscribe = () => {}

      const onUserMove = () => mapEvents.userMoved()
      for (const type of USER_MOVE_EVENTS) container.addEventListener(type, onUserMove, { capture: true })

      createBaseMap({
        container,
        initialView: model.initialView,
        onClick: (shopId) => model.actions.select(shopId),
        onViewChange: (view) => mapEvents.viewChanged(view),
        onError: setError,
      })
        .then((created) => {
          if (disposed) {
            created.destroy()
            return
          }
          map = created
          mapEvents.attach(created)
          const sync = (s: AppState, previous?: AppState) => {
            if (
              !previous ||
              s.filters !== previous.filters ||
              s.selectedId !== previous.selectedId ||
              s.myLocation !== previous.myLocation
            ) {
              created.setLayers(
                buildLayers({ shops: mappableShops(s.filters), selectedId: s.selectedId, myLocation: s.myLocation }),
              )
            }
            if (!previous || controlsVisible(s) !== controlsVisible(previous))
              created.setControlsVisible(controlsVisible(s))
          }
          sync(store.getState())
          unsubscribe = store.subscribe(sync)
        })
        .catch((err: unknown) => {
          console.error('Map load error:', err)
          // createBaseMap normally reports a specific message itself; this is the fallback
          if (!disposed) setError((current) => current ?? t.mapLoadFailed)
        })

      return () => {
        disposed = true
        unsubscribe()
        for (const type of USER_MOVE_EVENTS) container.removeEventListener(type, onUserMove, { capture: true })
        mapEvents.attach(null)
        map?.destroy()
      }
    },
    [model, createBaseMap],
  )

  return (
    // The map libraries set their own positioning on the container, so size it inside an absolute wrapper
    <div className="absolute inset-0">
      <div ref={mount} className="h-full w-full" />
      {error && <MapError message={error} />}
    </div>
  )
}
