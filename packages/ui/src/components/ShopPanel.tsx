import type { Dataset, Shop } from '@hyakumeiten-map/data/types'
import { type PointerEvent as ReactPointerEvent, useRef, useState } from 'react'
import { t } from '../i18n'
import { useReducedMotion } from '../media'
import { ShopInfo, ShopLinks, ShopTitle } from './ShopDetails'

/*
 * Closing the mobile bottom sheet by swiping down. It closes when released after being dragged past this share of
 * its height, or when flicked down. Otherwise (e.g. dragged a third of the way and stopped) it snaps back
 */
const SHEET_CLOSE_RATIO = 0.5
/** Downward speed at release that counts as a flick, in px/ms */
const SHEET_FLICK_VELOCITY = 0.5
/** The speed at release is measured over this last part of the drag, so stopping before releasing is not a flick */
const SHEET_VELOCITY_WINDOW = 100 // ms
// Snapping back after a short drag decelerates; closing accelerates down off the screen, as if pulled in
const SHEET_SNAP_BACK = '200ms ease-out'
const SHEET_CLOSE = '260ms cubic-bezier(0.4, 0, 1, 1)'
/** How far below its place the closed sheet goes, past its own height (so its shadow is out of view too) */
const SHEET_HIDDEN_OFFSET = 40 // px

/**
 * The transition that carries a swiped sheet the rest of the way down: it starts at the finger's speed at release
 * (the curve's initial slope matches it), so the sheet keeps moving as it was instead of pausing or jumping
 */
function swipeCloseTransition(remaining: number, velocity: number): string {
  const duration = Math.min(280, Math.max(160, remaining / 1.2))
  // Initial slope of the curve = finger speed / average speed over the transition
  const slope = (Math.max(0, velocity) * duration) / Math.max(1, remaining)
  const x1 = 0.25
  const y1 = Math.min(1, x1 * slope)
  return `${Math.round(duration)}ms cubic-bezier(${x1}, ${y1.toFixed(3)}, 0.7, 1)`
}

type Props = {
  data: Dataset
  shop: Shop
  /** False while the panel animates out after it was closed (it stays mounted until onClosed) */
  open: boolean
  onClose: () => void
  /** Called once the closing animation has ended, so the panel can be removed */
  onClosed: () => void
}

/**
 * Details of the selected shop on narrow screens: a bottom sheet (wide screens show them in the Sidebar).
 * It slides up when it appears, and stays mounted while it slides out after being closed (by any means:
 * the close button, a swipe, a tap on the map, Esc), so closing is animated as well
 */
export default function ShopPanel({ data, shop, open, onClose, onClosed }: Props) {
  const reducedMotion = useReducedMotion()
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  /** Set when the sheet is closed by a swipe: carries it down from where it was let go (see swipeCloseTransition) */
  const [swipeClose, setSwipeClose] = useState<string | null>(null)
  // If the panel opens again (another shop is picked) while it was closing, start from its place again.
  // Adjusted while rendering (React's pattern for state that follows a prop), not in an effect
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setDragY(0)
      setSwipeClose(null)
    }
  }
  const dragRef = useRef<{
    pointerId: number
    startY: number
    /** Height of the sheet when the drag started */
    height: number
    /** Recent positions, for the speed at release */
    samples: { y: number; t: number }[]
  } | null>(null)

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!open) return
    if ((e.target as HTMLElement).closest('button, a')) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const sheet = e.currentTarget.closest('aside')
    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      height: sheet?.offsetHeight ?? window.innerHeight,
      samples: [{ y: e.clientY, t: e.timeStamp }],
    }
    setDragging(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = dragRef.current
    if (!st || st.pointerId !== e.pointerId) return
    st.samples.push({ y: e.clientY, t: e.timeStamp })
    while (st.samples.length > 2 && e.timeStamp - st.samples[0].t > SHEET_VELOCITY_WINDOW) st.samples.shift()
    setDragY(Math.max(0, e.clientY - st.startY))
  }
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, canClose: boolean) => {
    const st = dragRef.current
    if (!st || st.pointerId !== e.pointerId) return
    dragRef.current = null
    setDragging(false)
    const distance = Math.max(0, e.clientY - st.startY)
    // Speed over the last moments of the drag (0 if the finger rested there before releasing)
    const first = st.samples[0]
    const velocity =
      e.timeStamp - first.t > SHEET_VELOCITY_WINDOW ? 0 : (e.clientY - first.y) / Math.max(1, e.timeStamp - first.t)
    if (canClose && (distance >= st.height * SHEET_CLOSE_RATIO || velocity >= SHEET_FLICK_VELOCITY)) {
      // Keep the sheet where it was let go (dragY is not reset), and slide it down from there
      setSwipeClose(swipeCloseTransition(st.height + SHEET_HIDDEN_OFFSET - distance, velocity))
      onClose()
    } else {
      setDragY(0)
    }
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => endDrag(e, true)
  // A drag the browser took over (e.g. a system gesture) snaps back instead of closing
  const onPointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => endDrag(e, false)
  const dragHandlers = { onPointerDown, onPointerMove, onPointerUp, onPointerCancel }

  // The bottom sheet follows the finger, so its position is an inline transform. When closed, it slides all the way
  // down out of the screen without fading (so it doesn't vanish halfway); the extra offset hides its shadow too.
  // In reduced motion, it fades out instead
  const sheetSlides = !reducedMotion
  const style = {
    transform: !open && sheetSlides ? `translateY(calc(100% + ${SHEET_HIDDEN_OFFSET}px))` : `translateY(${dragY}px)`,
    opacity: !open && sheetSlides ? 1 : undefined,
    transition: dragging
      ? 'none'
      : open
        ? `transform ${SHEET_SNAP_BACK}`
        : `transform ${swipeClose ?? SHEET_CLOSE}, opacity ${SHEET_SNAP_BACK}`,
  }

  return (
    <aside
      aria-label={t.shopDetails}
      data-open={open}
      // While closing, the panel can't be used and doesn't block the map
      inert={!open}
      style={style}
      // Remove the panel once it has slid out (bottom sheet) or faded out (otherwise)
      onTransitionEnd={(e) => {
        const last = sheetSlides ? 'transform' : 'opacity'
        if (!open && e.target === e.currentTarget && e.propertyName === last) onClosed()
      }}
      className="pointer-events-auto absolute inset-x-[max(12px,env(safe-area-inset-left),env(safe-area-inset-right))] bottom-[max(12px,env(safe-area-inset-bottom))] z-10 flex max-h-[60dvh] flex-col overflow-hidden rounded-2xl bg-white shadow-float transition-opacity duration-200 ease-out data-[open=false]:pointer-events-none data-[open=false]:opacity-0 motion-safe:animate-sheet-in motion-reduce:animate-fade-in"
    >
      <div className="flex touch-none justify-center py-2" {...dragHandlers} aria-hidden="true">
        <div className="h-1 w-10 rounded-full bg-line" />
      </div>

      {/*
       * Keyed by the shop, so picking another shop while the panel is open starts its details from the top
       * (scrolled up) and fades them in, while the panel itself stays in place
       */}
      <div key={shop.id} className="flex min-h-0 flex-1 animate-fade-in flex-col">
        <div className="flex touch-none items-start gap-2 px-4 pb-2" {...dragHandlers}>
          <ShopTitle shop={shop} />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="-mt-1 -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-meta hover:bg-chip hover:text-ink"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="mx-4 border-t border-line" />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
          <ShopInfo data={data} shop={shop} />
        </div>

        <div className="flex gap-2 border-t border-line bg-white px-4 py-2.5">
          <ShopLinks shop={shop} />
        </div>
      </div>
    </aside>
  )
}
