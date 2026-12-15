import { useMemo } from 'react'
import type { AppModel } from '../appModel'
import { genreLabel, primaryCategory, shopName, shopsInArea } from '../dataset'
import { categoryEmoji } from '../emoji'
import { formatNumber, t } from '../i18n'
import { useStore } from '../store'
import { ShopInfo, ShopLinks, ShopTitle } from './ShopDetails'

/** How many shops the list shows at most */
const LIST_LIMIT = 100

/**
 * The panel on the left on wide screens, like a map app's: the shops in the part of the map that is shown, nearest
 * to its center first (narrowed by the filters and the search, which stay under the filter button). Choosing a shop (here or on the map) shows its details in place of the list; "back" returns to the list.
 * It can be folded away with the tab on its right edge. The map sits beside it (see App.tsx), so the map's own
 * logo and attribution stay in view
 */
export default function Sidebar({ model }: { model: AppModel }) {
  const { data, store, actions } = model
  const filters = useStore(store, (s) => s.filters)
  const sidebarOpen = useStore(store, (s) => s.sidebarOpen)
  const bounds = useStore(store, (s) => s.bounds)
  const selectedId = useStore(store, (s) => s.selectedId)
  const selected = selectedId ? model.shopById.get(selectedId) : undefined

  // The shops on the map (matching the filters and the search) in the part that is shown
  const mappable = model.mappableShops(filters)
  const list = useMemo(
    () => (bounds ? shopsInArea(mappable, bounds, LIST_LIMIT) : { shops: [], total: 0 }),
    [mappable, bounds],
  )

  return (
    <aside
      aria-label={t.title}
      data-open={sidebarOpen}
      className="absolute inset-y-0 left-0 z-10 flex w-[400px] flex-col bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] shadow-float transition-[translate] duration-200 ease-out data-[open=false]:-translate-x-full"
    >
      {/* Tab on the right edge that folds and unfolds the panel. Stays in view when the panel is folded */}
      <button
        type="button"
        onClick={() => actions.setSidebarOpen(!sidebarOpen)}
        aria-expanded={sidebarOpen}
        aria-label={sidebarOpen ? t.sidebarHide : t.sidebarShow}
        title={sidebarOpen ? t.sidebarHide : t.sidebarShow}
        className="absolute top-[calc(env(safe-area-inset-top)+12px)] left-full flex h-12 w-6 items-center justify-center rounded-r-lg border-l border-line bg-white text-meta shadow-float hover:text-ink"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={sidebarOpen ? undefined : 'rotate-180'}
        >
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>

      {/* While folded, nothing inside can be focused */}
      <div inert={!sidebarOpen} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1">
          {/* Kept (hidden) while a shop's details are shown, so going back returns to the same scroll position */}
          <div hidden={selected != null} className="h-full overflow-y-auto">
            <p className="px-4 pt-3 pb-1 text-[11px] font-extrabold text-meta">
              {t.listInView(formatNumber(list.total))}
            </p>
            {list.shops.length === 0 ? (
              <p className="px-4 py-2 text-[12.5px] leading-relaxed text-meta">{t.listEmpty}</p>
            ) : (
              <ul className="pb-2">
                {list.shops.map((s) => {
                  const latest = s.awards[0]
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => actions.select(s.id)}
                        className="flex w-full items-start gap-3 px-4 py-2 text-left hover:bg-chip"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-chip text-[18px]"
                        >
                          {categoryEmoji(primaryCategory(s, data.genres))}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-bold text-ink">{shopName(s)}</span>
                          {latest && (
                            <span className="block truncate text-[12px] text-text">
                              {genreLabel(data, data.genres[latest[0]])} {latest[1]}
                            </span>
                          )}
                          <span lang="ja" className="block truncate text-[11.5px] text-meta">
                            {s.area}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            {list.total > list.shops.length && (
              <p className="px-4 pt-1 pb-4 text-[11.5px] leading-relaxed text-meta">
                {t.listTruncated(formatNumber(list.shops.length))}
              </p>
            )}
          </div>

          {selected && (
            // Keyed by the shop, so another shop starts from the top and fades in
            <div key={selected.id} className="flex h-full animate-fade-in flex-col">
              <button
                type="button"
                onClick={() => actions.select(null)}
                className="flex shrink-0 items-center gap-1 self-start px-3 pt-3 text-[12.5px] font-bold text-primary hover:text-primary-hover"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m15 18-6-6 6-6" />
                </svg>
                {t.backToList}
              </button>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                <div className="pt-3 pb-3">
                  <ShopTitle shop={selected} />
                </div>
                <div className="flex gap-2 pb-4">
                  <ShopLinks shop={selected} />
                </div>
                <div className="border-t border-line pt-3">
                  <ShopInfo data={data} shop={selected} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
