import type { Layer, PickingInfo } from '@deck.gl/core'
import { IconLayer, ScatterplotLayer } from '@deck.gl/layers'
import type { Genre, Shop } from '@hyakumeiten-map/data/types'
import { primaryCategory, shopName } from '../dataset'
import { buildIconAtlas, iconKey } from '../iconAtlas'
import { spreadPinOffsets } from '../pinOffsets'
import type { MyLocation } from './types'

/**
 * deck.gl layers drawn on top of the base map. They are the same for every base map:
 * only the overlay that hosts them differs (GoogleMapsOverlay / MapboxOverlay).
 * Pins for all shops are a single IconLayer (WebGL), because 10,000 DOM markers are too slow
 */

const PIN_SIZE = 30 // px
const SELECTED_PIN_SIZE = 44 // px
const NO_OFFSET: [number, number] = [0, 0]

/** Tooltip with the shop name when hovering over a pin */
export function shopTooltip(info: PickingInfo) {
  const s = info.object as Shop | undefined
  return s ? { text: shopName(s) } : null
}

export type LayerInput = {
  /** Shops to place on the map (only shops with coordinates). Pass the same array while the shops don't change */
  shops: Shop[]
  selectedId: string | null
  myLocation: MyLocation | null
}

/**
 * Returns a function that builds the layers to pass to the overlay.
 * The icon atlas is built once, and the pin offsets are recomputed only when the shops change (not on selection)
 */
export function createLayerBuilder(genres: Genre[]): (input: LayerInput) => Layer[] {
  const icons = buildIconAtlas()
  let offsetsFor: Shop[] | null = null
  let offsets = new Map<string, [number, number]>()
  return ({ shops, selectedId, myLocation }) => {
    if (shops !== offsetsFor) {
      offsets = spreadPinOffsets(shops, PIN_SIZE)
      offsetsFor = shops
    }
    return buildLayers(icons, genres, shops, offsets, selectedId, myLocation)
  }
}

function buildLayers(
  icons: ReturnType<typeof buildIconAtlas>,
  genres: Genre[],
  shops: Shop[],
  offsets: Map<string, [number, number]>,
  selectedId: string | null,
  myLocation: MyLocation | null,
): Layer[] {
  const getIcon = (s: Shop) => iconKey(primaryCategory(s, genres))
  const common = {
    iconAtlas: icons.atlas,
    iconMapping: icons.mapping,
    getIcon,
    getPosition: (s: Shop) => [s.lng ?? 0, s.lat ?? 0] as [number, number],
    // Spread out pins of shops at (almost) the same spot so that each one can be clicked
    getPixelOffset: (s: Shop) => offsets.get(s.id) ?? NO_OFFSET,
    sizeUnits: 'pixels' as const,
    pickable: true,
  }
  const selected = selectedId ? shops.find((s) => s.id === selectedId) : undefined
  const here = myLocation ? [myLocation] : []

  return [
    new IconLayer<Shop>({ ...common, id: 'shops', data: shops, getSize: PIN_SIZE }),
    // My location: accuracy range (circle in meters) and a blue dot
    new ScatterplotLayer<MyLocation>({
      id: 'my-location-accuracy',
      data: here,
      getPosition: (d) => [d.lng, d.lat],
      getRadius: (d) => d.accuracy,
      radiusUnits: 'meters',
      getFillColor: [66, 133, 244, 40],
      getLineColor: [66, 133, 244, 120],
      stroked: true,
      lineWidthUnits: 'pixels',
      getLineWidth: 1,
    }),
    new ScatterplotLayer<MyLocation>({
      id: 'my-location',
      data: here,
      getPosition: (d) => [d.lng, d.lat],
      getRadius: 7,
      radiusUnits: 'pixels',
      getFillColor: [66, 133, 244, 255],
      getLineColor: [255, 255, 255, 255],
      stroked: true,
      lineWidthUnits: 'pixels',
      getLineWidth: 2.5,
    }),
    // Enlarge the selected shop and draw it on top
    new IconLayer<Shop>({
      ...common,
      id: 'selected',
      data: selected ? [selected] : [],
      getSize: SELECTED_PIN_SIZE,
    }),
  ]
}
