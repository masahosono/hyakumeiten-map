# AGENTS.md

Instructions for coding agents working in this repository. For the project overview, the data, and how to use it, see [README.md](README.md) (English) or [README_ja.md](README_ja.md) (Japanese). There are two READMEs, one per language: when you change what they describe, update both.

## Overview

A web app that shows the Tabelog Hyakumeiten restaurants (about 10,000) on a map. It is a monorepo (npm workspaces) with one app per kind of base map; every app is a plain static site built with Vite. Nothing depends on a particular hosting service.

- `packages/`: the parts shared by both apps, split into packages by role. All are internal packages without a build step, used as TypeScript source
  - `packages/data` (`@hyakumeiten-map/data`): the source data (`data/`), the Vite plugin that builds the delivery JSON (`src/vitePlugin.ts`), the types of the delivery data (`src/types.ts`), and the type declaration of `virtual:dataset` (`src/client.d.ts`)
  - `packages/ui` (`@hyakumeiten-map/ui`): the screen around the map (filters, shop details, language menu), i18n, loading and filtering the data, the URL state, the pin layers, and the favicon, app icons, and link preview images (`public/`)
  - `packages/vite-config` (`@hyakumeiten-map/vite-config`): the Vite config shared by the apps (`appConfig()`)
  - `packages/typescript-config` (`@hyakumeiten-map/typescript-config`): the shared TypeScript configs (`base.json`: browser code, `node.json`: build configs)
- `apps/google-map`: the Google Maps version. Needs `VITE_GOOGLE_MAPS_API_KEY` at build time
- `apps/maplibre`: the MapLibre GL JS + OpenFreeMap version. Needs no API key or other settings
- Frontend: Vite + React + TypeScript + Tailwind CSS v4
- Data: `packages/data/src/vitePlugin.ts` combines the source data in `packages/data/data/` into a single JSON that is served as a file and filtered in the browser. No database or server-side code

## Commands

Run them at the repository root. Node.js 22.18 or later is required (Node.js runs the shared Vite config as TypeScript).

```sh
npm install
npm run dev:google-map     # Dev server of the Google Maps version (http://localhost:5173/; needs an API key in apps/google-map/.env.local)
npm run dev:maplibre       # Dev server of the MapLibre version (http://localhost:5173/)
npm run typecheck          # Type check (packages/data, packages/ui, both apps, and the build configs)
npm run build              # Type check + build both apps (apps/*/dist)
npm run build:google-map   # Type check + build the Google Maps version
npm run build:maplibre     # Type check + build the MapLibre version
npm run lint               # Check formatting and lint with Biome
npm run format             # Format and sort imports with Biome (writes the files)
```

There is no test framework yet. Before committing, always run `npm run format`, then make sure `npm run lint` and `npm run build` pass. `npm run build` also builds the Google Maps version, so it needs an API key (`apps/google-map/.env.local`; CI passes a dummy value). Don't commit or push while they fail (there are no git hooks to stop you, and the GitHub Actions checks run only after the push). Formatting and lint settings are in `biome.jsonc` (`packages/data/data/` is excluded from formatting to keep one record per line). For changes to the screen, check the map, the filters, and the details panel in a real browser.

## Structure and design rules

### Apps and shared packages

- One app per kind of base map. Don't add a way to switch maps inside an app (URL parameters, runtime settings, and so on)
- An app holds only the function that creates its map (`CreateBaseMap`, returning the `BaseMap` of `packages/ui/src/map/baseMap.ts`) and what only that map needs (such as the API key instructions of the Google Maps version). A map implementation doesn't depend on React and accepts only commands: draw the pins, move, report the visible area, show or hide the zoom buttons, and clean up. Everything else goes in the packages in `packages/`; don't duplicate code between the apps
- Package dependencies go one way: `ui` → `data`, `vite-config` → `data` and `ui` (only the location of `public/` and the list of languages, `@hyakumeiten-map/ui/locales`). `data` depends on no other package. Loading the data (`ui/src/dataset.ts`) uses the language (`ui/src/i18n/`), so it lives in `ui`
- Apps render the screen with `renderApp` and `App` from `@hyakumeiten-map/ui`. `App` takes the function that creates the map (`createBaseMap`) and the position of the my-location button (`myLocationButtonBottom`, matched to the height of the map's zoom buttons)
- Use a package only through the entry points in the `exports` of its `package.json`. Export what `ui` offers from `src/index.tsx`. Apps and other packages don't import files inside a package by relative path
- Share the Vite config through `appConfig()` of `@hyakumeiten-map/vite-config`. Each app's `vite.config.ts` holds only what that app needs (such as the API key check of the Google Maps version)
- The TypeScript read from the Vite config files (`packages/vite-config`, `packages/data/src/vitePlugin.ts`) is not bundled by Vite: Node.js runs it directly, only stripping the types. So write only code that works once the types are stripped (no `enum` and the like; use `import type` for type-only imports). The type check enforces this with `erasableSyntaxOnly` and `verbatimModuleSyntax` in `packages/typescript-config/node.json`
- Tailwind CSS collects classes from `packages/ui/src` and `apps/*/src`, through `@source` in `packages/ui/src/index.css`. If you write classes in a new place, add it there
- Declare a dependency in the `package.json` of the place that uses it (UI libraries in `packages/ui`, Vite plugins in `packages/vite-config`, map libraries and Vite in each app). Development tools used across the repository (TypeScript, Biome, type definitions) go in the root `devDependencies`
- When you change the commands or the design rules, also update `CONTRIBUTING.md` for outside contributors and the checklist in `.github/pull_request_template.md`
- To add an app for another map, create `apps/<name>/` and update the root `package.json` scripts (`dev:<name>` and so on), CI, and both READMEs. When adding a package, also update the package table and the directory structure in the READMEs
- Each package has its own type check config (`tsconfig`) and `typecheck` script; there are none at the root. The root `npm run typecheck` just runs each package's `typecheck`. Browser code is checked with `tsconfig.json` (extending `base.json`), and what runs on Node.js (such as the apps' `vite.config.ts`) with `tsconfig.node.json` (extending `node.json`). A package that runs entirely on Node.js extends `node.json` in its `tsconfig.json` (`packages/vite-config`, `packages/data`)

### Writing React

- Don't use `useEffect` (it's the last resort). Don't use it to copy state into other state or to run something when props change. Use these instead:
  - Compute values that can be derived from what is shown during rendering (with `useMemo` if needed)
  - Do one-time initialization in a `useState` initializer (e.g. the initial state from the URL)
  - Do what follows from a user action (moving, closing, timers) in the event handler
  - To drive something outside React when a DOM element is created (such as `showModal()` of a `<dialog>`), use a ref callback. If it needs cleanup, return the cleanup function from the ref callback (React 19)
  - Subscribe to browser state (such as `matchMedia`) with `useSyncExternalStore`
  - Load data with `use()` and Suspense (`loadDatasetOnce` in `App.tsx`)
  - Run what comes after an animation in `onTransitionEnd` or `onAnimationEnd`, not after a timer
  - Use what the browser offers where it is enough (the `popover` attribute for menus, `<form method="dialog">` for the close button of a dialog)
- Keep the screen's state (filters, selected shop, map position, my location, open panels) in a store outside React (`packages/ui/src/store.ts`). The state and actions of one screen are put together in `createAppModel` of `packages/ui/src/appModel.ts`
  - Components read it with `useStore` (`useSyncExternalStore`) and call the `actions` functions from event handlers
  - The map and the URL subscribe to the store directly and follow its changes (the map in `map/ShopMap.tsx`, the URL in `writeUrl` of `appModel.ts`), not through React
  - Start subscriptions and window event listeners in a ref callback when the element is created, and stop them in its cleanup (`connect` in `appModel.ts`, `mount` in `map/ShopMap.tsx`). Keep the ref callback the same function while the screen lives (React re-registers it when it changes)
  - Commands to the map (move to a shop, move to my location) call the map's methods directly from `actions` (`pick`, `goToMyLocation`). Don't pass commands through changing props

### API key (Google Maps version)

- `VITE_GOOGLE_MAPS_API_KEY` is passed as a build-time environment variable and embedded in the built files. Locally it goes in `apps/google-map/.env.local` (not tracked by git); the sample is `apps/google-map/.env.example`. On a hosting service, set it as a build-time environment variable
- A Maps JavaScript API key reaches the browser, so it can't be kept secret anyway. It is protected by the settings in Google Cloud (HTTP referrer restrictions, API restrictions, quotas). Don't add a server (API) that returns the key at runtime, so as not to depend on features of a particular hosting service
- Without a key, a production build stops in `apps/google-map/vite.config.ts`, so that a site that can't show the map is never published. The dev server doesn't stop; it shows setup instructions instead (`apps/google-map/src/SetupMessage.tsx`)
- Env files are read from each app's directory (Vite's default), not from the root, because only the Google Maps version uses a key

### Map and pins

- The pins and my location are deck.gl layers built in `packages/ui/src/map/layers.ts` (`createLayerBuilder`), shared by both maps. Only the overlay that carries the layers differs per map (`GoogleMapsOverlay` / `MapboxOverlay`)
- Zoom levels in the app (`z` in the URL, `MapView`, constants such as `DEFAULT_VIEW`) follow Google Maps. MapLibre is based on 512px tiles, so the same scale is one zoom level lower; `apps/maplibre/src/mapLibreMap.ts` converts between them. This way a shared URL shows the same area in either app
- Pins are drawn at every location with deck.gl's `IconLayer` (WebGL). DOM markers (`AdvancedMarkerElement`, `maplibregl.Marker`, and so on) are not used: they got slow beyond 7,000. No clustering (grouping nearby pins into a count) either
- Pins of shops within 2 m of each other (such as shops in the same building) are spread a few pixels apart in a circle on screen by `packages/ui/src/pinOffsets.ts`, so that each can be selected. Coordinates are rounded to 6 decimal places (about 0.1 m), and shops at the same place often don't match exactly, so they are grouped by distance. This is computed only for the shops shown after filtering
- The layout depends on the width. On both, the filters are a button at the top center of the map with a panel that opens below it (`FilterPanel`). Shop details are a bottom sheet on phones (`ShopPanel`) and a panel on the left on wide screens (`Sidebar`: a list of the shops in view, and the shop details). Both use the parts in `components/ShopDetails.tsx` for the details
- On wide screens, the map sits beside the left panel, not under it (`App.tsx`), so that the logo and attributions at the bottom left of the map (required by the Google Maps terms) are not hidden. The panel's list is built from the visible area the map reports (`getBounds`)
- Overlays use `interleaved: false`. With `true`, the pins get hidden under the map when zoomed in
- Google Maps: call `setOptions` (`@googlemaps/js-api-loader`) only once per page, because `StrictMode` runs the initialization twice in development
- MapLibre: the map style loads OpenFreeMap's `bright` (for its greens), and `apps/maplibre/src/maplibreStyle.ts` adjusts the colors, the hidden layers, and the label language. Labels use the name in the page's language when there is one, from `mapLabels` in `packages/ui/src/i18n/locales.ts` (OpenStreetMap `name:<language>` tags). When adding a language, add its `mapLabels` too
- Don't add or fix a feature in only one map. Changes related to the map must work the same in both apps; check both in a real browser (`npm run dev:google-map` and `npm run dev:maplibre`)

### Search engines, link previews, and installing

- `sitePagesPlugin` (`packages/vite-config/sitePages.ts`) writes what search engines, link previews, and browsers read, for every language: in each page, the `lang` attribute, title, description (`title` and `description` in `src/i18n/`), a visually hidden heading and description inside `#root` (search engines can read what the page is before the app runs, as the map has almost no text; the app renders the same, `PageHeading` in `App.tsx`), Open Graph and Twitter tags, the web app manifest link, and with a site URL the canonical URL, `hreflang` links to every language (`x-default` is Japanese), `og:url` and `og:image`, and on the top page WebSite structured data (JSON-LD), from which Google takes the site name shown in search results; plus a web app manifest per language (`<path>/manifest.webmanifest`), a copy of `index.html` for unknown URLs per language (`<path>/404.html`), `robots.txt`, and `sitemap.xml`. Both apps get the same
- Absolute URLs come from `VITE_SITE_URL` (the site's origin), a build-time environment variable set on the hosting service. Don't write the site's domain in the repository. Without it, the parts that need absolute URLs are left out and the build still works
- A URL that isn't a page of the site (anything other than the top of a language, such as `/missing` or `/en/missing`) shows that the page doesn't exist, with a link back to the map, instead of the map (`pageExists` in `src/i18n/index.ts`, `components/NotFound.tsx`). The app decides this itself, so it is the same on every hosting service and on the dev server, and no map is loaded. The language is that of the path's first directory, else Japanese
- `404.html` (a copy of `index.html` with `noindex` and the not-found title) is there so that hosting services return the 404 status for unknown URLs. Without it, some of them (such as Cloudflare Pages) serve the top page with 200 for every unknown path. Cloudflare Pages uses the nearest `404.html` up the path, so `/en/missing` gets the English one
- The canonical URL of a page is its language's top (`/`, `/en/`, ...), without the query: views of the map (`?shop=...`) are not separate pages for search engines
- The web app manifests of all languages are one app: the same `id` and `scope` (the base), with `start_url` at the language's page. No service worker: the map tiles come from the network anyway, and a cache could keep an old version of the app or the data
- Images in `packages/ui/public/` (`favicon.svg`, `icon-*.png`, `apple-touch-icon.png`, `og/<language ID>.png`) are static files made by hand from the 🍜 of Noto Emoji (Apache License 2.0, `packages/ui/LICENSE-noto-emoji.txt`; taken from googlefonts/noto-emoji at commit `41e31b1`, the last one whose license file was Apache 2.0). The link preview images show the language's `title` and `description`: when you change those strings or add a language, remake its image (1200×630). Don't use emoji images from other sets (such as Apple's), which can't be redistributed

### Files in packages/ui and packages/data

Paths starting with `src/` are in `packages/ui/src/`.

- `src/media.ts`: media queries (narrow screens, reduced motion), read directly or subscribed to with `useSyncExternalStore`. The narrow-screen query matches Tailwind's `md` breakpoint used by the layout classes; change them together
- `src/geolocation.ts`: my location (the browser's Geolocation API). Results are written to the store. The map doesn't move by itself when the position updates. Right after moving with the my-location button, the map position is left out of the URL (`hideView` in `appModel.ts` sets the map position to `null`), and put back once the user moves the map by hand. This keeps a shared URL from revealing where the user is
- `src/iconAtlas.ts`, `src/emoji.ts`: the pin images are drawn from emoji on a canvas at runtime and packed into an atlas. The mapping from genres to emoji is in `emoji.ts`. When a new genre (`Category.key`) appears, add it to the mapping (and its translation to `categories` in every language in `src/i18n/`)
- `src/categoryGroups.ts`: the groups that genres are shown in on the filter panel (Japanese, noodles, and so on) and their order within each group. It is a classification for the screen only, so it is not kept in `packages/data/data/`. When a new genre appears, add it to a group (otherwise it is shown under "Other"). Group names go in `groups` in every language in `src/i18n/`
- `src/i18n/`: the UI languages (Japanese, English, Korean, Simplified Chinese, Traditional Chinese, Thai)
  - Don't write UI strings directly; take them from `t` (`src/i18n/index.ts`). To add a string, add it to the type in `messages.ts` and to every language file (`ja.ts`, `en.ts`, `ko.ts`, `zh-Hans.ts`, `zh-Hant.ts`, `th.ts`); the type check stops on a missing one. Strings used by only one app (such as the API key instructions of the Google Maps version) go here too
  - The language comes from the URL path only: Japanese at the top (`/`), the other languages under their own path (`/en/`, `/ko/`, `/zh-hans/`, `/zh-hant/`, `/th/`; `path` in `src/i18n/locales.ts`). A shared URL opens in the sender's language. With a URL per language, links and link previews can be made for each language
  - Don't send visitors to another language's path based on the browser's language settings or a previous choice, so that `/` is always Japanese and the URL tells the language. Don't save the language choice in the browser either
  - The pages of the languages other than Japanese are written at build time as copies of `index.html` at `<path>/index.html` (`sitePagesPlugin` in `packages/vite-config/sitePages.ts`; see "Search engines, link previews, and installing"). They are real files, so no hosting service needs rewrite rules. The dev server serves `index.html` for them through the SPA fallback (and for unknown paths, where the app shows that the page doesn't exist). The build also reads `locales.ts`, so don't put code that uses browser APIs in it
  - Changing or removing a language's path breaks already-shared URLs: make it a major release
  - The language is fixed when the page loads; switching opens that language's page, because the Google Maps language can be set only when the API loads (`setOptions` is called once). The MapLibre label language is also set once, when the style loads. The view state is carried over in the query, so the new page shows the same view
  - Genre names: Japanese uses the labels in `packages/data/data/categories.json`; the other languages use the translations in `categories`
  - Shop names and cuisines are shown as written on Tabelog's page in each language (`packages/data/data/i18n/<language>.json`). No machine translation or automatic romanization (it would differ from Tabelog and mix in uncertain information). Shops without a translation are shown in Japanese
  - A translated shop name is shown with the Japanese name (e.g. `Chii Sha (鶏舎)`)
  - Addresses and areas are not translated and are shown in Japanese (Tabelog shows the Japanese address on its pages in every language)
  - Elements that show Japanese data get `lang="ja"` (so that Japanese glyphs are used on Korean and Chinese pages too)
  - Shop translations are delivered as a separate JSON per language (`packages/data/src/vitePlugin.ts`), loaded only for that language. The languages with translations are the files in `packages/data/data/i18n/`, named after the language ID in `locales.ts` (e.g. `zh-Hant.json`)
  - Links to Tabelog point to the page in the language (`/en/`, `/kr/`, `/cn/`, `/tw/`, `/th/`)
- `src/dataset.ts`: loading and filtering the data
  - The delivery data is fetched from the URL that `virtual:dataset` (`packages/data/src/vitePlugin.ts`) provides (it is not embedded in the JS)
  - A shop's `awards` is an array of `[index into genres, year]`, newest year first. The pin emoji comes from the genre of the first (most recent) award
- `src/urlState.ts`: conversion between the view state and the URL query parameters
  - Only items that differ from the initial state go into the URL
  - The URL is overwritten with `history.replaceState`, without adding history entries
  - Values that can't be parsed are ignored
  - The parameters are the same in both apps. When adding or changing a parameter, also update "URL parameters" in both READMEs. Changing an initial value also changes how already-shared URLs look
- `packages/data/src/types.ts`: the types of the delivery data. To change the shape of the data, change the types, `packages/data/src/vitePlugin.ts`, and `src/dataset.ts` (`packages/ui`) together
- `packages/data/src/vitePlugin.ts`: combines the source data in `packages/data/data/` (`categories.json`, `genres.json`, `restaurants.json`, `awards/<genre>/<year>.json`) into one delivery JSON. The years and latest year of each genre and each shop's award history are computed here (not written in the source data). The build writes it as `assets/dataset-<hash>.json`; the dev server serves it at `/@dataset.json`. The delivery JSON is not kept as a file in the repository

## Data

- `packages/data/data/` is committed as already-collected source data. Don't change its contents unless asked to
  - Source data files have one array element per line (for readable git diffs)
  - The Hyakumeiten lists are `awards/<genre>/<year>.json` (arrays of shop IDs). Shop information is written only in `restaurants.json`
- Information that changes over time (business status, closures, opening hours, closing days, ratings, review counts, budget, phone number) is neither shown nor included in `packages/data/data/`. It is a snapshot from collection time that may have changed since, and the project doesn't show uncertain information. Shops that were marked as closed are shown like any other
- The collection scripts are not in this repository (they are not published as open source). If asked to collect the data again or to add a new year, first ask how to proceed

## Releases and versions

- Changes are recorded only in GitHub Releases. Don't create a `CHANGELOG.md` (to avoid keeping the same content in two places)
- Release notes are generated by GitHub from the titles of merged pull requests, grouped by the labels in `.github/release.yml`. So pull request titles are English sentences that describe the change
- Versions are git tags (`v1.2.3`). Every `version` in `package.json` stays `0.0.1` and doesn't follow releases (all packages are `private` and never published)
- Versions follow SemVer, meaning this for the app:
  - Major: changes that need action from people who host it, or that change how already-shared URLs look (changing or removing URL parameters or language paths; changing environment variables, build commands, or the output directory; raising the required Node.js version, and so on)
  - Minor: new features (filters, languages, data for a new year, and so on)
  - Patch: bug fixes and small visual adjustments
- Release when it makes sense (a set of features is complete, or a change needs action from hosts), not on a fixed schedule
- Create a release only when asked. Run `gh release create v<version> --target main --generate-notes`. For a major release, add what hosts need to do at the top of the generated notes

## Rules

- Never put API keys in code or commits. Keep local values in `apps/google-map/.env.local` (not tracked by git); the sample is `apps/google-map/.env.example`. Don't commit build output with an embedded key (`apps/google-map/dist`) either
- Don't add config files or mechanisms that depend on a particular hosting service (`wrangler.jsonc`, serverless functions, and so on). The apps must be publishable on any hosting service with only a build command, an output directory, and build-time environment variables
- Don't put information about the author or particular users (account IDs, domains, user names, email addresses, and so on) in the repository. The only exceptions are the copyright notice in `LICENSE` and the link to the GitHub repository in the "About this map" dialog (`REPOSITORY_URL` in `packages/ui/src/App.tsx`), both of which contain the GitHub user name
- Licenses: the source code is MIT (`LICENSE`). The source data (`packages/data/data/`) belongs to Tabelog (Kakaku.com, Inc.), is not covered by the MIT License, and this project grants no rights to use it (`packages/data/data/NOTICE.md`), so that the data is not used commercially. Keep code and data apart (for example, don't put a license on the data or call it MIT)
- The Maps JavaScript API charges per map load. Avoid changes that recreate the map (`google.maps.Map`) more than needed. OpenFreeMap is free, but don't recreate the map needlessly there either
- Write code comments and commit messages in English. UI strings go in the language files in `packages/ui/src/i18n/`
- `packages/ui/public/` holds only static resources such as the favicon. Data goes in `packages/data/data/`
