import { locale } from '@hyakumeiten-map/ui'
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'

/**
 * Base map style. OpenFreeMap serves OpenStreetMap vector tiles for free, without an API key
 * or usage limits (https://openfreemap.org/). Its look is adjusted by customizeStyle() below
 */
export const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'

/** Map label: the name in the page's language if OpenStreetMap has one, else the local name */
const LABEL: ExpressionSpecification = [
  'coalesce',
  ...locale.mapLabels.map((tag): ExpressionSpecification => ['get', tag]),
  ['get', 'name'],
]

/** Colors of the base map: a light, familiar street-map palette that keeps the emoji pins readable */
const COLORS = {
  land: '#f3f3f1',
  residential: '#efefec',
  water: '#aad3f2',
  waterLabel: '#3f7cb5',
  park: '#cdebd2',
  wood: '#d3ecd5',
  grass: '#d9efda',
  hospital: '#fbe4e4',
  school: '#eeede4',
  sand: '#f6f0d8',
  aeroway: '#e9e9e7',
  building: '#e6e4e1',
  buildingOutline: '#d9d6d2',
  road: '#ffffff',
  roadCasing: '#d9d9d9',
  primary: '#fdeaa8',
  primaryCasing: '#f0cf75',
  motorway: '#f9cf6b',
  motorwayCasing: '#e7ad45',
  rail: '#c9c9c9',
  label: '#3c4043',
  roadLabel: '#5f6368',
} as const

type Override = {
  paint?: Record<string, unknown>
  layout?: Record<string, unknown>
  /** Replaces the layer's maxzoom (the layer is shown up to this zoom level) */
  maxzoom?: number
}

/**
 * Changes to the layers of the liberty style, matched by layer ID.
 * Roads come in tunnel_ / road_ / bridge_ variants, hence the patterns.
 * Rules for IDs that the style no longer has simply don't apply (the map still works, just with the original look)
 */
const OVERRIDES: [RegExp, Override][] = [
  [/^background$/, { paint: { 'background-color': COLORS.land } }],
  [/^landuse_residential$/, { paint: { 'fill-color': COLORS.residential } }],
  [/^park$/, { paint: { 'fill-color': COLORS.park, 'fill-outline-color': COLORS.park } }],
  [/^park_outline$/, { layout: { visibility: 'none' } }],
  [/^landcover_wood$/, { paint: { 'fill-color': COLORS.wood } }],
  [/^landcover_grass$/, { paint: { 'fill-color': COLORS.grass } }],
  [/^landuse_(pitch|track|cemetery)$/, { paint: { 'fill-color': COLORS.grass } }],
  [/^landuse_hospital$/, { paint: { 'fill-color': COLORS.hospital } }],
  [/^landuse_school$/, { paint: { 'fill-color': COLORS.school } }],
  [/^landcover_sand$/, { paint: { 'fill-color': COLORS.sand } }],
  [/^aeroway_fill$/, { paint: { 'fill-color': COLORS.aeroway } }],
  [/^water$/, { paint: { 'fill-color': COLORS.water } }],
  [/^waterway_(tunnel|river|other)$/, { paint: { 'line-color': COLORS.water } }],
  [/^(water_name|waterway_line)_.*label$/, { paint: { 'text-color': COLORS.waterLabel } }],

  // Roads: motorways orange-yellow, trunk/primary pale yellow, everything else white with a gray casing
  [/_motorway(_link)?_casing$/, { paint: { 'line-color': COLORS.motorwayCasing } }],
  [/_motorway(_link)?$/, { paint: { 'line-color': COLORS.motorway } }],
  [/_trunk_primary_casing$/, { paint: { 'line-color': COLORS.primaryCasing } }],
  [/_trunk_primary$/, { paint: { 'line-color': COLORS.primary } }],
  [
    /^(road|tunnel|bridge)_(link|secondary_tertiary|street|minor|service_track)_casing$/,
    { paint: { 'line-color': COLORS.roadCasing } },
  ],
  [
    /^(road|tunnel|bridge)_(link|secondary_tertiary|street|minor|service_track)$/,
    { paint: { 'line-color': COLORS.road } },
  ],
  [/_(major|transit)_rail(_hatching)?$/, { paint: { 'line-color': COLORS.rail } }],

  // Flat buildings (the 3D extrusion hides pins and streets when zoomed in).
  // liberty hands over from the flat layer to the 3D one at zoom 14, so keep the flat one at every zoom
  [
    /^building$/,
    {
      paint: { 'fill-color': COLORS.building, 'fill-outline-color': COLORS.buildingOutline },
      maxzoom: 24,
    },
  ],
  [/^building-3d$/, { layout: { visibility: 'none' } }],

  // Hide the map's own shop/facility icons so they don't compete with the Hyakumeiten pins.
  // Station and transit icons stay, as they help to find a place
  [/^poi_r\d+$/, { layout: { visibility: 'none' } }],

  [/^highway-name-/, { paint: { 'text-color': COLORS.roadLabel } }],
  [/^label_/, { paint: { 'text-color': COLORS.label } }],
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
      ...(override.maxzoom != null && { maxzoom: override.maxzoom }),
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
