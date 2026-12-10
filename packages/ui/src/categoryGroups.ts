import type { Category } from '@hyakumeiten-map/data/types'
import { t } from './i18n'

/**
 * Rough groups of categories (Category.key) for the genre filter, in display order.
 * Categories inside a group are shown in the listed order. The grouping and order are
 * tuned (with the Japanese labels) so that the chips fill each row of the filter panel
 * without a lone chip wrapping onto its own line; check the panel in a browser when
 * changing them. Categories not listed here are shown under the "other" group.
 * Group names are in the i18n messages (groups).
 */
export type GroupId = 'washoku' | 'noodles' | 'meat' | 'european' | 'yoshoku' | 'asian' | 'drinks' | 'cafe' | 'other'

const CATEGORY_GROUPS: { id: Exclude<GroupId, 'other'>; keys: string[] }[] = [
  {
    id: 'washoku',
    keys: ['japanese', 'sushi', 'tempura', 'unagi', 'tonkatsu', 'okonomiyaki', 'shokudo'],
  },
  { id: 'noodles', keys: ['ramen', 'soba', 'udon'] },
  { id: 'meat', keys: ['yakiniku', 'steak', 'yakitori', 'toriryori', 'sukiyaki_shabushabu'] },
  { id: 'european', keys: ['french', 'creative_innovative', 'italian', 'spanish'] },
  { id: 'yoshoku', keys: ['yoshoku', 'hamburger', 'pizza', 'curry'] },
  { id: 'asian', keys: ['chinese', 'gyoza', 'asia_ethnic'] },
  { id: 'drinks', keys: ['izakaya', 'tachinomi', 'bar'] },
  {
    id: 'cafe',
    keys: ['cafe', 'kissaten', 'sweets', 'bread', 'wagashi', 'ice_gelato'],
  },
]

/** Splits categories into CATEGORY_GROUPS order. Empty groups are dropped. */
export function groupCategories(categories: Category[]): { id: GroupId; label: string; categories: Category[] }[] {
  const byKey = new Map(categories.map((c) => [c.key, c]))
  const grouped = new Set<string>()
  const groups: { id: GroupId; label: string; categories: Category[] }[] = CATEGORY_GROUPS.map((g) => ({
    id: g.id,
    label: t.groups[g.id],
    categories: g.keys.flatMap((k) => {
      const c = byKey.get(k)
      if (!c) return []
      grouped.add(k)
      return [c]
    }),
  }))
  groups.push({
    id: 'other',
    label: t.groups.other,
    categories: categories.filter((c) => !grouped.has(c.key)),
  })
  return groups.filter((g) => g.categories.length > 0)
}
