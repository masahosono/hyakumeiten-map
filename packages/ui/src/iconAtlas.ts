import { CATEGORY_EMOJI, FALLBACK_EMOJI } from './emoji'

/**
 * Builds the icon image (atlas) for deck.gl's IconLayer by drawing emoji at runtime.
 */

const CELL = 96 // Rendered size of one icon (px). Displayed at about 30px, so it stays sharp on high-DPI displays
const COLS = 10
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

export type IconMapping = Record<
  string,
  { x: number; y: number; width: number; height: number; anchorY: number; mask: boolean }
>

export function iconKey(category: string): string {
  return category in CATEGORY_EMOJI ? category : '_fallback'
}

/** atlas is a PNG data URL (IconLayer's iconAtlas accepts a URL string or a texture) */
export function buildIconAtlas(): { atlas: string; mapping: IconMapping } {
  const entries: [string, string][] = [...Object.entries(CATEGORY_EMOJI), ['_fallback', FALLBACK_EMOJI]]
  const total = entries.length
  const canvas = document.createElement('canvas')
  canvas.width = COLS * CELL
  canvas.height = Math.ceil(total / COLS) * CELL
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not get a canvas 2D context')

  const mapping: IconMapping = {}
  let i = 0
  for (const [key, emoji] of entries) {
    const x = (i % COLS) * CELL
    const y = Math.floor(i / COLS) * CELL
    drawPin(ctx, x, y, emoji)
    // Put anchorY at the cell center so the circle's center sits on the location
    mapping[key] = { x, y, width: CELL, height: CELL, anchorY: CELL / 2, mask: false }
    i++
  }
  return { atlas: canvas.toDataURL('image/png'), mapping }
}

function drawPin(ctx: CanvasRenderingContext2D, x: number, y: number, emoji: string) {
  const cx = x + CELL / 2
  const cy = y + CELL / 2
  const r = CELL / 2 - 8 // Leave room for the shadow

  ctx.save()

  // White circle with a shadow
  ctx.shadowColor = 'rgba(28, 25, 23, 0.35)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 2
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.shadowColor = 'transparent'

  // Border
  ctx.lineWidth = 6
  ctx.strokeStyle = '#c2410c'
  ctx.stroke()

  // Emoji
  ctx.font = `${Math.round(r * 1.3)}px ${EMOJI_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(emoji, cx, cy + r * 0.08)
  ctx.restore()
}
