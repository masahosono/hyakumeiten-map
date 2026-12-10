import { App, renderApp } from '@hyakumeiten-map/ui'
import { createGoogleMap } from './googleMap'
import SetupMessage from './SetupMessage'

renderApp(
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ? (
    // The my-location button sits above Google Maps' camera control
    <App createBaseMap={createGoogleMap} myLocationButtonBottom={64} />
  ) : (
    <SetupMessage />
  ),
)
