import { locale } from '@hyakumeiten-map/ui'
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'

/**
 * Base map style: OpenFreeMap's bright, for its vivid greens. OpenFreeMap serves OpenStreetMap vector tiles for free,
 * without an API key or usage limits (https://openfreemap.org/). Its look is adjusted by customizeStyle() below
 */
export const STYLE_URL = 'https://tiles.openfreemap.org/styles/bright'

/** Map label: the name in the page's language if OpenStreetMap has one, else the local name */
const LABEL: ExpressionSpecification = [
  'coalesce',
  ...locale.mapLabels.map((tag): ExpressionSpecification => ['get', tag]),
  ['get', 'name'],
]

/**
 * Colors that replace bright's: neutral grays for the land, built-up areas, and buildings (bright's are beige and pink),
 * and roads that stay quiet except for the major ones. Greens and water keep bright's colors
 */
const COLORS = {
  land: '#f3f3f1',
  residential: '#efefec',
  hospital: '#fbe4e4',
  school: '#eeede4',
  building: '#e6e4e1',
  buildingOutline: '#d9d6d2',
  road: '#ffffff',
  roadCasing: '#d9d9d9',
  primary: '#fdeaa8',
  primaryCasing: '#f0cf75',
  motorway: '#f9cf6b',
  motorwayCasing: '#e7ad45',
} as const

type Override = {
  paint?: Record<string, unknown>
  layout?: Record<string, unknown>
}

/**
 * Changes to the layers of the bright style, matched by layer ID.
 * Roads come in highway- / tunnel- / bridge- variants, hence the patterns.
 * Rules for IDs that the style no longer has simply don't apply (the map still works, just with the original look)
 */
const OVERRIDES: [RegExp, Override][] = [
  [/^background$/, { paint: { 'background-color': COLORS.land } }],
  [/^landuse-(residential|suburb|commercial|industrial|railway)$/, { paint: { 'fill-color': COLORS.residential } }],
  [/^landuse-hospital$/, { paint: { 'fill-color': COLORS.hospital } }],
  [/^landuse-school$/, { paint: { 'fill-color': COLORS.school } }],

  // Buildings: bright draws the walls (building) with the roof slightly offset on top (building-top), which fades in
  // from zoom 13 to 16; the walls turn darker as the roof appears
  [
    /^building$/,
    {
      paint: {
        'fill-color': ['interpolate', ['linear'], ['zoom'], 15.5, COLORS.building, 16, COLORS.buildingOutline],
      },
    },
  ],
  [/^building-top$/, { paint: { 'fill-color': COLORS.building, 'fill-outline-color': COLORS.buildingOutline } }],

  // Roads: motorways orange-yellow, trunk/primary pale yellow, everything else white with a gray casing
  // (bright draws secondary and tertiary roads yellow too, which makes ordinary streets stand out)
  [/-motorway(-link)?-casing$/, { paint: { 'line-color': COLORS.motorwayCasing } }],
  [/-motorway(-link)?$/, { paint: { 'line-color': COLORS.motorway } }],
  [/-(trunk|primary|trunk-primary)-casing$/, { paint: { 'line-color': COLORS.primaryCasing } }],
  [/-(trunk|primary|trunk-primary)$/, { paint: { 'line-color': COLORS.primary } }],
  [
    /^(highway|tunnel|bridge)-(link|secondary-tertiary|minor|service-track)-casing$/,
    { paint: { 'line-color': COLORS.roadCasing } },
  ],
  [/^(highway|tunnel|bridge)-(link|secondary-tertiary|minor|service-track)$/, { paint: { 'line-color': COLORS.road } }],

  // Hide the map's own shop/facility icons so they don't compete with the Hyakumeiten pins.
  // Station and transit icons stay, as they help to find a place
  [/^poi_r\d+$/, { layout: { visibility: 'none' } }],
]

/** Paint property prefixes per layer type, so that a rule never sets a property the layer can't have */
const PAINT_PREFIXES: Partial<Record<LayerSpecification['type'], string[]>> = {
  background: ['background-'],
  fill: ['fill-'],
  line: ['line-'],
  symbol: ['text-', 'icon-'],
}

function paintFor(layer: LayerSpecification, paint: Record<string, unknown>) {
  const prefixes = PAINT_PREFIXES[layer.type] ?? []
  const entries = Object.entries(paint).filter(([k]) => prefixes.some((p) => k.startsWith(p)))
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

function applyOverrides(layer: LayerSpecification): LayerSpecification {
  let result = layer
  for (const [pattern, override] of OVERRIDES) {
    if (!pattern.test(layer.id)) continue
    const paint = override.paint && paintFor(layer, override.paint)
    const layout = override.layout
    // The keys are valid for the matched layer types; the cast avoids a per-type union in the rules
    result = {
      ...result,
      ...(paint && { paint: { ...('paint' in result ? result.paint : {}), ...paint } }),
      ...(layout && { layout: { ...result.layout, ...layout } }),
    } as LayerSpecification
  }
  return result
}

/** Rewrites place-name labels to the page's language (route numbers etc. are left as is) */
function localizeLabels(layer: LayerSpecification): LayerSpecification {
  if (layer.type !== 'symbol') return layer
  const field = layer.layout?.['text-field']
  if (!field || !JSON.stringify(field).includes('"name')) return layer
  return { ...layer, layout: { ...layer.layout, 'text-field': LABEL } }
}

/** Adjusts the downloaded style: colors, hidden layers, and labels in the page's language */
export function customizeStyle(style: StyleSpecification): StyleSpecification {
  return { ...style, layers: style.layers.map((l) => localizeLabels(applyOverrides(l))) }
}
