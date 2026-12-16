import type { Dataset } from '@hyakumeiten-map/data/types'
import { Suspense, use, useCallback, useState } from 'react'
import { type AppModel, createAppModel } from './appModel'
import FilterPanel from './components/FilterPanel'
import LanguageMenu from './components/LanguageMenu'
import ShopPanel from './components/ShopPanel'
import Sidebar from './components/Sidebar'
import { initialFilters, loadDataset } from './dataset'
import { formatNumber, rich, t } from './i18n'
import type { CreateBaseMap } from './map/baseMap'
import ShopMap from './map/ShopMap'
import { useIsNarrowScreen } from './media'
import { useStore } from './store'

type Props = {
  /** Creates the base map (one per app: Google Maps or MapLibre) */
  createBaseMap: CreateBaseMap
  /**
   * Distance from the bottom of the screen to the my-location button, in px.
   * Placed just above the map's zoom buttons, whose height differs per map
   */
  myLocationButtonBottom: number
}

/**
 * Fades an element that stays in the DOM in and out with its data-open attribute: fades in from its
 * @starting-style when shown, and fades out before display: none applies (allow-discrete). Browsers that
 * can't transition display just show and hide it at once
 */
const FADE =
  'transition-[opacity,translate,display] transition-discrete duration-200 ease-out starting:opacity-0 data-[open=false]:hidden data-[open=false]:opacity-0'

type LoadResult = { data: Dataset } | { error: string }

let datasetPromise: Promise<LoadResult> | undefined
/**
 * Loads the dataset once per page. use() reads it while rendering and suspends until it is ready,
 * so loading needs no effect. A failure is returned as a value (not thrown) so the screen can show it
 */
function loadDatasetOnce(): Promise<LoadResult> {
  datasetPromise ??= loadDataset().then(
    (data) => ({ data }),
    (e: unknown) => ({ error: e instanceof Error ? e.message : String(e) }),
  )
  return datasetPromise
}

/**
 * The whole screen: the map (given by the app), filters, shop details, and the URL state.
 * Nothing is shown while the data loads: it usually takes only a moment
 */
export default function App(props: Props) {
  return (
    <>
      <PageHeading />
      <Suspense fallback={null}>
        <LoadedApp {...props} />
      </Suspense>
    </>
  )
}

/**
 * The page's heading and description, visually hidden: for screen readers, and for search engines, as the map has
 * almost no text. The built HTML has the same before the app starts (pageHeading in packages/vite-config/sitePages.ts)
 */
function PageHeading() {
  return (
    <div className="sr-only">
      <h1>{t.title}</h1>
      <p>{t.description}</p>
    </div>
  )
}

function LoadedApp(props: Props) {
  const result = use(loadDatasetOnce())
  if ('error' in result) return <CenterMessage tone="error">{result.error}</CenterMessage>
  return <MapScreen {...props} data={result.data} />
}

function MapScreen({ createBaseMap, myLocationButtonBottom, data }: Props & { data: Dataset }) {
  // The state lives in a store outside React (appModel.ts); created once for this screen
  const [model] = useState(() => createAppModel(data))
  const { store, actions } = model
  const filters = useStore(store, (s) => s.filters)
  const selectedId = useStore(store, (s) => s.selectedId)
  const filterOpen = useStore(store, (s) => s.filterOpen)
  const locationStatus = useStore(store, (s) => s.locationStatus)
  const locationError = useStore(store, (s) => s.locationError)
  const sidebarOpen = useStore(store, (s) => s.sidebarOpen)
  // Narrow screens: the filter button at the top and the shop details in a bottom sheet.
  // Wide screens: the same filter button, and the list and the details in the Sidebar on the left
  const isNarrow = useIsNarrowScreen()

  const matched = model.matchedShops(filters)
  const mappableCount = model.mappableShops(filters).length
  const selected = selectedId ? (model.shopById.get(selectedId) ?? null) : null
  // The shop shown in the shop panel: the selected one, kept after it is deselected until the panel has
  // animated out. Updated while rendering (React's pattern for state that follows a value), not in an effect
  const [panelShop, setPanelShop] = useState(selected)
  if (selected && selected !== panelShop) setPanelShop(selected)
  // Wide screens have no bottom sheet to animate out: forget the shop as soon as it is deselected
  if (!isNarrow && !selected && panelShop) setPanelShop(null)
  // On narrow screens, hide the floating map buttons while the filter or shop panel is open, so they don't overlap it.
  // Wide screens keep them: the panels are on the left and the buttons on the right
  const panelOpen = filterOpen || selected != null

  return (
    // connect() hooks up the URL, the keyboard, and the geolocation while this element exists
    <div ref={model.connect} className="relative h-full w-full overflow-hidden">
      {/*
       * On wide screens, the map sits beside the open sidebar rather than under it, so that its logo and attribution
       * (bottom left) stay in view and the area it reports is the part that is seen. The map follows its new size
       */}
      <div
        data-beside-sidebar={!isNarrow && sidebarOpen}
        className="absolute inset-0 data-[beside-sidebar=true]:left-[400px]"
      >
        <ShopMap model={model} createBaseMap={createBaseMap} />
      </div>

      {/*
       * The map extends under the status bar of the installed app (iOS shows it translucent, with white text).
       * A light shade behind it keeps the text readable on the light map. No height where there is no status bar
       */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[env(safe-area-inset-top)] bg-linear-to-b from-black/35 to-black/0"
      />

      {/*
       * A click or tap outside the filter panel closes it, as for a popup (the click only closes it).
       * Dims the map on narrow screens, where the panel covers most of it; clear on wide screens.
       * Covers the sidebar too (which is below it). Sits below the filter panel (same z-index, earlier in the DOM).
       * Keyboard users close it with Esc.
       * Like the panel, it stays in the DOM and fades in and out (display is hidden after the fade, see FADE)
       */}
      <button
        type="button"
        tabIndex={-1}
        aria-label={t.close}
        data-open={filterOpen}
        onClick={() => actions.setFilterOpen(false)}
        className={`absolute inset-0 z-20 cursor-default bg-black/20 md:bg-transparent ${FADE}`}
      />

      {/*
       * Filter button at the top center of the map, and the filter panel under it. On wide screens with the sidebar
       * open, the map starts beside the sidebar, and so does this
       */}
      <div
        data-beside-sidebar={!isNarrow && sidebarOpen}
        className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-20 flex flex-col items-center gap-2 px-3 data-[beside-sidebar=true]:left-[400px]"
      >
        <button
          type="button"
          onClick={() => actions.setFilterOpen(!filterOpen)}
          aria-expanded={filterOpen}
          className="pointer-events-auto flex items-center gap-2 rounded-full bg-white/85 px-4 py-2 text-[13px] font-bold text-ink shadow-float backdrop-blur-md hover:bg-white"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="7" y1="12" x2="17" y2="12" />
            <line x1="10" y1="18" x2="14" y2="18" />
          </svg>
          <span>{t.filter}</span>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-primary">
            {t.shopCount(formatNumber(mappableCount))}
          </span>
        </button>
        {/* Stays in the DOM while closed (hidden), so it can slide in and out with CSS alone */}
        <div
          data-open={filterOpen}
          className={`pointer-events-auto w-[min(380px,calc(100vw-24px))] rounded-2xl bg-white/95 shadow-float backdrop-blur-md ${FADE} motion-safe:starting:-translate-y-2 motion-safe:data-[open=false]:-translate-y-2`}
        >
          <FilterPanel
            data={data}
            filters={filters}
            onChange={actions.setFilters}
            onReset={() => actions.setFilters(initialFilters(data))}
            results={matched}
            onPick={actions.pick}
          />
        </div>
      </div>

      {/* My location button (bottom right of the map, above the map's zoom buttons) */}
      <button
        type="button"
        onClick={actions.goToMyLocation}
        data-hidden={panelOpen}
        disabled={locationStatus === 'locating'}
        aria-label={t.showMyLocation}
        title={t.showMyLocation}
        style={{ bottom: myLocationButtonBottom }}
        className="absolute right-[10px] z-20 flex h-10 w-10 max-md:data-[hidden=true]:hidden items-center justify-center rounded-full bg-white text-ink shadow-float hover:bg-chip disabled:cursor-wait"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill={locationStatus === 'active' ? '#4285f4' : 'none'}
          stroke={locationStatus === 'active' ? '#4285f4' : 'currentColor'}
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
          className={locationStatus === 'locating' ? 'animate-pulse' : undefined}
        >
          <circle cx="12" cy="12" r="3.5" />
          <circle cx="12" cy="12" r="7.5" fill="none" />
          <line x1="12" y1="1.5" x2="12" y2="4.5" />
          <line x1="12" y1="19.5" x2="12" y2="22.5" />
          <line x1="1.5" y1="12" x2="4.5" y2="12" />
          <line x1="19.5" y1="12" x2="22.5" y2="12" />
        </svg>
      </button>

      {locationError && (
        <div
          role="alert"
          className="absolute inset-x-3 bottom-[120px] z-30 mx-auto max-w-sm rounded-xl bg-ink/90 px-4 py-2.5 text-center text-[12.5px] text-white shadow-float motion-safe:animate-toast-in motion-reduce:animate-fade-in"
        >
          {locationError}
        </div>
      )}

      {/* About this map and the language menu (top right; below the filter button on mobile) */}
      <div
        data-hidden={panelOpen}
        className="absolute top-[calc(env(safe-area-inset-top)+12px)] right-[calc(env(safe-area-inset-right)+12px)] z-20 flex flex-col items-end gap-2 max-md:top-[calc(env(safe-area-inset-top)+64px)] max-md:data-[hidden=true]:hidden"
      >
        <button
          type="button"
          onClick={() => actions.setInfoOpen(true)}
          aria-label={t.about}
          title={t.about}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/85 text-ink shadow-float backdrop-blur-md hover:bg-white"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        </button>
        <LanguageMenu />
      </div>

      {!isNarrow && <Sidebar model={model} />}

      {isNarrow && panelShop && (
        <ShopPanel
          data={data}
          shop={panelShop}
          open={selected != null}
          onClose={() => actions.select(null)}
          onClosed={() => setPanelShop(null)}
        />
      )}

      <InfoModal model={model} source={data.source} />
    </div>
  )
}

function CenterMessage({ children, tone }: { children: React.ReactNode; tone?: 'error' }) {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <p
        className={
          tone === 'error'
            ? 'max-w-md rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700'
            : 'text-sm text-meta'
        }
      >
        {children}
      </p>
    </div>
  )
}

/** The project's GitHub repository, linked from the "About this map" dialog */
const REPOSITORY_URL = 'https://github.com/masahosono/hyakumeiten-map'

function InfoModal({ model, source }: { model: AppModel; source: string }) {
  const { store, actions } = model
  /**
   * The dialog stays in the DOM, so it can animate out after it closes. While it exists, it follows the store's
   * infoOpen (opened as a modal / closed). A ref callback that stays the same, so the subscription is made once
   */
  const connect = useCallback(
    (el: HTMLDialogElement | null) => {
      if (!el) return
      const sync = () => {
        const open = store.getState().infoOpen
        if (open && !el.open) el.showModal()
        else if (!open && el.open) el.close()
      }
      sync()
      return store.subscribe(sync)
    },
    [store],
  )

  return (
    // Close on outside (backdrop) click. With a keyboard, Esc closes it (default dialog behavior)
    // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard users can close it with the dialog's built-in Esc
    <dialog
      ref={connect}
      onClose={() => actions.setInfoOpen(false)}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}
      // Fades (and slightly scales) in and out, along with its backdrop. display and overlay transition as discrete
      // properties, so the dialog stays visible until the fade-out has ended
      className="fixed top-1/2 left-1/2 w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 opacity-0 shadow-float transition-[opacity,scale,display,overlay] transition-discrete duration-200 ease-out backdrop:bg-black/40 backdrop:opacity-0 backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-200 open:opacity-100 open:backdrop:opacity-100 starting:open:opacity-0 starting:open:backdrop:opacity-0 motion-safe:scale-95 motion-safe:open:scale-100 motion-safe:starting:open:scale-95"
    >
      <h2 className="text-[18px] font-extrabold text-ink">{t.about}</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed">
        <li>
          {rich(t.aboutSource, {
            link: (
              <a href={source} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                award.tabelog.com
              </a>
            ),
          })}
        </li>
        <li>{t.aboutData}</li>
        {t.aboutNames && <li>{t.aboutNames}</li>}
        <li>{t.aboutLocation}</li>
        <li>
          {rich(t.aboutRepository, {
            link: (
              <a
                href={REPOSITORY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="whitespace-nowrap text-primary hover:underline"
              >
                {/* GitHub mark (Octicons mark-github) */}
                <svg
                  viewBox="0 0 16 16"
                  width="14"
                  height="14"
                  fill="currentColor"
                  aria-hidden="true"
                  className="mr-1 inline-block align-[-2px]"
                >
                  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                </svg>
                GitHub
              </a>
            ),
          })}
        </li>
      </ul>
      <p className="mt-4 rounded-lg bg-chip px-3 py-2 text-[11.5px] leading-relaxed text-meta">{t.aboutUnofficial}</p>
      {/* A submit button in a method="dialog" form closes the dialog without any script */}
      <form method="dialog" className="mt-4 text-right">
        <button
          type="submit"
          className="rounded-full bg-primary px-4 py-1.5 text-[13px] font-bold text-white hover:bg-primary-hover"
        >
          {t.close}
        </button>
      </form>
    </dialog>
  )
}
