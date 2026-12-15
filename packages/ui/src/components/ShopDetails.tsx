import type { Dataset, Shop } from '@hyakumeiten-map/data/types'
import type { ReactNode } from 'react'
import { awardUrl, categoryLatestYears, genreLabel, googleMapsUrl, shopCuisine, translatedShopName } from '../dataset'
import { categoryLabel, t, tabelogUrl } from '../i18n'

/*
 * The parts of a shop's details, shared by the bottom sheet (ShopPanel, narrow screens) and the sidebar
 * (Sidebar, wide screens), which arrange them differently
 */

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[4.5em_1fr] gap-2 py-1 text-[12.5px] leading-snug">
      <dt className="font-bold text-meta">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{children}</dd>
    </div>
  )
}

/** The shop's name (translated, with the Japanese name) and its cuisines */
export function ShopTitle({ shop }: { shop: Shop }) {
  const localName = translatedShopName(shop)
  return (
    <div className="min-w-0 flex-1">
      <h2 className="text-[19px] leading-tight font-extrabold tracking-tight text-ink">
        {/* Translated name with the Japanese name, e.g. "Chii Sha (鶏舎)". Japanese text gets lang="ja" so that
          Korean/Chinese pages render it with Japanese glyphs */}
        {localName ? (
          <>
            {localName}{' '}
            <span lang="ja" className="text-[14px] font-bold text-meta">
              ({shop.name})
            </span>
          </>
        ) : (
          <span lang="ja">{shop.name}</span>
        )}
      </h2>
      {shop.cuisine && (
        <p lang={shop.local?.cuisine?.length ? undefined : 'ja'} className="mt-1 text-[12px] text-meta">
          {shopCuisine(shop)}
        </p>
      )}
    </div>
  )
}

/** The award history, the address and area, and a note for shops not on the map */
export function ShopInfo({ data, shop }: { data: Dataset; shop: Shop }) {
  // Group the award history by category (e.g. Ramen TOKYO 2025, 2024, 2023)
  const awardGroups = new Map<number, number[]>()
  for (const [gi, year] of shop.awards) {
    awardGroups.set(gi, [...(awardGroups.get(gi) ?? []), year])
  }
  // Collect categories the shop isn't selected for in their latest year (e.g. not in the latest 2026 hamburger list)
  const latestYears = categoryLatestYears(data)
  const inLatest = new Set(
    shop.awards
      .filter(([gi, year]) => data.genres[gi].current && year === data.genres[gi].latestYear)
      .map(([gi]) => data.genres[gi].category),
  )
  const notInLatest = [...new Set(shop.awards.map(([gi]) => data.genres[gi].category))]
    .filter((cat) => !inLatest.has(cat) && latestYears.has(cat))
    .map((cat) => {
      const c = data.categories.find((c) => c.key === cat)
      return { label: c ? categoryLabel(c) : cat, year: latestYears.get(cat) as number }
    })

  return (
    <>
      <section>
        <h3 className="mb-1 text-[11px] font-extrabold text-meta">{t.awards}</h3>
        <ul className="space-y-1.5">
          {[...awardGroups].map(([gi, years]) => {
            const genre = data.genres[gi]
            return (
              <li key={gi} className="text-[12.5px]">
                <div className="font-bold text-ink">
                  {genreLabel(data, genre)}
                  {!genre.current && <span className="ml-1 text-[11px] font-semibold text-meta">{t.legacyGenre}</span>}
                </div>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {years.map((y) => {
                    // Make selections in the category's latest year distinguishable by color (filled).
                    // No text is shown; a description for screen readers and on hover covers it instead.
                    // Each year links to that year's Hyakumeiten list on Tabelog
                    const latest = genre.current && y === genre.latestYear
                    return (
                      <a
                        key={y}
                        href={awardUrl(data, genre, y)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={latest ? t.latestYearOfGenre : undefined}
                        className={
                          latest
                            ? 'rounded bg-primary px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-white hover:bg-primary-hover'
                            : 'rounded bg-chip px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-text hover:bg-line'
                        }
                      >
                        {y}
                        {latest && <span className="sr-only"> ({t.latestYearOfGenre})</span>}
                      </a>
                    )
                  })}
                </div>
              </li>
            )
          })}
        </ul>
        {notInLatest.length > 0 && (
          <p className="mt-2 text-[11.5px] leading-relaxed text-meta">{t.notInLatest(notInLatest)}</p>
        )}
      </section>

      <dl className="mt-3">
        {shop.address && (
          <Row label={t.address}>
            <span lang="ja">{shop.address}</span>
          </Row>
        )}
        {shop.area && (
          <Row label={t.area}>
            <span lang="ja">{shop.area}</span>
          </Row>
        )}
      </dl>

      {shop.lat == null && <p className="mt-3 rounded-lg bg-chip px-3 py-2 text-[11.5px] text-meta">{t.notOnMap}</p>}
    </>
  )
}

/** Links to the shop on Tabelog and on Google Maps, side by side */
export function ShopLinks({ shop }: { shop: Shop }) {
  return (
    <>
      <a
        href={tabelogUrl(shop.url)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex flex-1 items-center justify-center rounded-full bg-primary px-3 py-2 text-center text-[12.5px] font-extrabold text-white hover:bg-primary-hover"
      >
        {t.viewOnTabelog}
      </a>
      <a
        href={googleMapsUrl(shop)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex flex-1 items-center justify-center rounded-full border border-line px-3 py-2 text-center text-[12.5px] font-extrabold text-ink hover:bg-chip"
      >
        {t.openInGoogleMaps}
      </a>
    </>
  )
}
