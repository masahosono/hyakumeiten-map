import type { Shop } from '@hyakumeiten-map/data/types'

/**
 * Shops closer than this are treated as the same spot.
 * Coordinates are rounded to 6 decimals (~0.1 m), so shops in the same building often differ by a few tens of centimeters.
 * At the closest zoom (~21), 2 m is about the size of a pin, so pins farther apart than this separate when zoomed in.
 */
const SAME_SPOT_METERS = 2
const METERS_PER_DEGREE = 111_320
/** Grid cell for finding nearby shops (in degrees; ~11 m, larger than SAME_SPOT_METERS) */
const CELL_DEGREES = 1e-4

/**
 * Pixel offsets that spread out pins of shops at (almost) the same spot, so that each one can be seen and clicked.
 * The shops of a spot are placed on a circle around it, just far enough apart not to overlap.
 * Shops without an entry are drawn at their own position.
 */
export function spreadPinOffsets(shops: Shop[], pinSize: number): Map<string, [number, number]> {
  const located = shops.filter((s) => s.lat != null && s.lng != null) as (Shop & {
    lat: number
    lng: number
  })[]

  // Group nearby shops (union-find, so chains of close shops end up in one group)
  const parent = located.map((_, i) => i)
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const cellKey = (x: number, y: number) => `${x},${y}`
  const cells = new Map<string, number[]>()
  located.forEach((s, i) => {
    const key = cellKey(Math.floor(s.lat / CELL_DEGREES), Math.floor(s.lng / CELL_DEGREES))
    const cell = cells.get(key)
    if (cell) cell.push(i)
    else cells.set(key, [i])
  })
  located.forEach((a, i) => {
    const cy = Math.floor(a.lat / CELL_DEGREES)
    const cx = Math.floor(a.lng / CELL_DEGREES)
    const cos = Math.cos((a.lat * Math.PI) / 180)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const j of cells.get(cellKey(cy + dy, cx + dx)) ?? []) {
          if (j <= i) continue
          const b = located[j]
          const north = (a.lat - b.lat) * METERS_PER_DEGREE
          const east = (a.lng - b.lng) * METERS_PER_DEGREE * cos
          if (Math.hypot(north, east) <= SAME_SPOT_METERS) parent[find(i)] = find(j)
        }
      }
    }
  })

  const groups = new Map<number, Shop[]>()
  located.forEach((s, i) => {
    const root = find(i)
    const group = groups.get(root)
    if (group) group.push(s)
    else groups.set(root, [s])
  })

  const offsets = new Map<string, [number, number]>()
  for (const group of groups.values()) {
    const n = group.length
    if (n < 2) continue
    // Sort so the layout doesn't change with the order of the data
    group.sort((a, b) => a.id.localeCompare(b.id))
    // Radius where neighboring pins on the circle are a pin apart (plus a small gap)
    const radius = (pinSize + 2) / (2 * Math.sin(Math.PI / n))
    group.forEach((s, k) => {
      // Start from the left so two shops sit side by side
      const angle = Math.PI + (2 * Math.PI * k) / n
      offsets.set(s.id, [radius * Math.cos(angle), radius * Math.sin(angle)])
    })
  }
  return offsets
}
