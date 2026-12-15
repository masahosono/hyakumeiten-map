import type { Dataset, Filters, Shop } from '@hyakumeiten-map/data/types'
import { Fragment, type ReactNode, useMemo, useState } from 'react'
import { groupCategories } from '../categoryGroups'
import { allRegions, shopName } from '../dataset'
import { categoryLabel, regionLabel, t } from '../i18n'

type Props = {
  data: Dataset
  filters: Filters
  onChange: (next: Filters) => void
  onReset: () => void
  /** Suggestions listed when there is a search term */
  results: Shop[]
  onPick: (shop: Shop) => void
}

const MAX_RESULTS = 30

function toggle<T>(set: Set<T>, v: T): Set<T> {
  const next = new Set(set)
  if (next.has(v)) next.delete(v)
  else next.add(v)
  return next
}

function Chip({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={[
        'rounded-full px-2.5 py-1 text-[12px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        active ? 'bg-primary text-white' : 'bg-chip text-text hover:bg-line',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

function Section({
  title,
  onAll,
  onNone,
  children,
}: {
  title: string
  onAll?: () => void
  onNone?: () => void
  children: ReactNode
}) {
  return (
    <section className="mt-4">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-extrabold text-meta">
        <span>{title}</span>
        {onAll && onNone && (
          <span className="flex gap-3">
            <button type="button" onClick={onAll} className="text-primary hover:text-primary-hover">
              {t.all}
            </button>
            <button type="button" onClick={onNone} className="text-primary hover:text-primary-hover">
              {t.none}
            </button>
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </section>
  )
}

function Switch({
  checked,
  onChange,
  label,
  hint,
  disabled,
  compact,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint: string
  disabled?: boolean
  /** Smaller, for the optional filters */
  compact?: boolean
}) {
  return (
    <label
      className={[
        'flex items-center justify-between gap-3 rounded-xl bg-chip',
        compact ? 'px-3 py-1.5' : 'px-3 py-2',
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
      ].join(' ')}
    >
      <span className="min-w-0">
        <span className={`block font-bold text-ink ${compact ? 'text-[12px]' : 'text-[12.5px]'}`}>{label}</span>
        <span className="block text-[11px] text-meta">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-checked={checked}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-5 w-9 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-primary after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4"
      />
    </label>
  )
}

export default function FilterPanel({ data, filters, onChange, onReset, results, onPick }: Props) {
  const regions = allRegions(data)
  const categoryGroups = useMemo(() => groupCategories(data.categories), [data.categories])
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  // The optional filters start folded, unless one is on when the page opens (e.g. from a shared URL), so that it is
  // clear why fewer shops are shown. The panel stays mounted, so this is decided once per page
  const [optionalOpen] = useState(() => (filters.latestOnly && filters.newOnly) || filters.everyList)

  return (
    <div className="max-h-[calc(100dvh-88px-env(safe-area-inset-top))] overflow-y-auto p-3">
      <input
        type="search"
        value={filters.query}
        onChange={(e) => set({ query: e.target.value })}
        placeholder={t.searchPlaceholder}
        className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] outline-none focus:border-primary"
      />
      {filters.query && (
        <ul className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-line bg-white">
          {results.length === 0 && <li className="px-3 py-2 text-[12px] text-meta">{t.noResults}</li>}
          {results.slice(0, MAX_RESULTS).map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onPick(s)}
                className="block w-full px-3 py-1.5 text-left hover:bg-chip"
              >
                <span className="block text-[12.5px] font-bold text-ink">{shopName(s)}</span>
                <span lang="ja" className="block text-[11px] text-meta">
                  {s.area}
                </span>
              </button>
            </li>
          ))}
          {results.length > MAX_RESULTS && (
            <li className="px-3 py-1.5 text-[11px] text-meta">{t.moreResults(results.length - MAX_RESULTS)}</li>
          )}
        </ul>
      )}

      <div className="mt-3 space-y-2">
        <Switch
          checked={filters.latestOnly}
          onChange={(v) => set({ latestOnly: v, newOnly: v && filters.newOnly })}
          label={t.latestOnly}
          hint={t.latestOnlyHint}
        />
      </div>

      <Section
        title={t.year}
        onAll={filters.latestOnly ? undefined : () => set({ years: new Set(data.years) })}
        onNone={filters.latestOnly ? undefined : () => set({ years: new Set() })}
      >
        {filters.latestOnly ? (
          <p className="text-[12px] text-meta">{t.latestYearsShown}</p>
        ) : (
          data.years.map((y) => (
            <Chip key={y} active={filters.years.has(y)} onClick={() => set({ years: toggle(filters.years, y) })}>
              {y}
            </Chip>
          ))
        )}
      </Section>

      <Section
        title={t.genre}
        onAll={() => set({ categories: new Set(data.categories.map((c) => c.key)) })}
        onNone={() => set({ categories: new Set() })}
      >
        <div className="w-full space-y-2">
          {categoryGroups.map((g) => {
            const keys = g.categories.map((c) => c.key)
            const allSelected = keys.every((k) => filters.categories.has(k))
            return (
              <div key={g.id} className="grid grid-cols-[4.5rem_1fr] items-start gap-x-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = new Set(filters.categories)
                    for (const k of keys) {
                      if (allSelected) next.delete(k)
                      else next.add(k)
                    }
                    set({ categories: next })
                  }}
                  aria-pressed={allSelected}
                  title={allSelected ? t.clearGroup(g.label) : t.selectGroup(g.label)}
                  className="pt-1 text-left text-[12px] leading-tight font-extrabold text-ink hover:text-primary"
                >
                  {/* Only wrap after a middle dot so that e.g. "カフェ・スイーツ" is not split mid-word */}
                  <span className="block break-keep">
                    {g.label.split(/(?<=[・·])/).map((part, i) => (
                      <Fragment key={part}>
                        {i > 0 && <wbr />}
                        {part}
                      </Fragment>
                    ))}
                  </span>
                </button>
                <div className="flex flex-wrap gap-1.5">
                  {g.categories.map((c) => (
                    <Chip
                      key={c.key}
                      active={filters.categories.has(c.key)}
                      onClick={() => set({ categories: toggle(filters.categories, c.key) })}
                    >
                      {categoryLabel(c)}
                    </Chip>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </Section>

      <Section
        title={t.region}
        onAll={() => set({ regions: new Set(regions) })}
        onNone={() => set({ regions: new Set() })}
      >
        {regions.map((r) => (
          <Chip
            key={r || 'all'}
            active={filters.regions.has(r)}
            onClick={() => set({ regions: toggle(filters.regions, r) })}
          >
            {regionLabel(r)}
          </Chip>
        ))}
      </Section>

      {/* Filters most people don't need, folded at the bottom. Add new optional filters here.
        Shown as a text link with a caret on the left that turns down when open (a disclosure), not as a bordered box
        with a caret on the right, which would look like a select menu */}
      <details open={optionalOpen} className="group mt-4">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] font-extrabold text-meta hover:text-ink [&::-webkit-details-marker]:hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5 fill-none stroke-current stroke-[2.5] transition-transform group-open:rotate-90"
          >
            <polyline points="9 6 15 12 9 18" />
          </svg>
          {t.moreFilters}
        </summary>
        <div className="mt-2 space-y-2">
          {/* Narrows the latest lists further, so it can be turned on only with "latest only" on */}
          <Switch
            compact
            checked={filters.latestOnly && filters.newOnly}
            disabled={!filters.latestOnly}
            onChange={(v) => set({ newOnly: v })}
            label={t.newOnly}
            hint={filters.latestOnly ? t.newOnlyHint : t.newOnlyRequiresLatest}
          />
          <Switch
            compact
            checked={filters.everyList}
            onChange={(v) => set({ everyList: v })}
            label={t.everyList}
            hint={t.everyListHint}
          />
        </div>
      </details>

      <div className="mt-4 text-right">
        <button type="button" onClick={onReset} className="text-[12px] font-bold text-primary hover:text-primary-hover">
          {t.reset}
        </button>
      </div>
    </div>
  )
}
