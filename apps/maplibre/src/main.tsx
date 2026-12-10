import { App, renderApp } from '@hyakumeiten-map/ui'
import { createMapLibreMap } from './mapLibreMap'

// The my-location button sits above MapLibre's zoom buttons
renderApp(<App createBaseMap={createMapLibreMap} myLocationButtonBottom={80} />)
