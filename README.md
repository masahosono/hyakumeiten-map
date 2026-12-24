# Tabelog Hyakumeiten Map

English | [日本語](README_ja.md)

A web app that shows restaurants selected for Tabelog's annual "[Hyakumeiten](https://award.tabelog.com/hyakumeiten)" (Top 100 Restaurants) awards on a map. You can filter by genre, region, and year, and view the details of each restaurant.

![On a wide screen, emoji pins of Hyakumeiten across central Tokyo with the list of the restaurants in view in the left panel; on a phone, the details of a ramen restaurant at the bottom of the screen](docs/screenshot-en.webp)

> [!NOTE]
> This is an unofficial project. It is not affiliated with Tabelog (Kakaku.com, Inc.).

## Features

- Two apps with the same features, one per base map (see [Apps](#apps)): Google Maps, or MapLibre GL JS with [OpenFreeMap](https://openfreemap.org/) (OpenStreetMap) tiles, which is free and needs no API key
- Shows about 10,000 restaurants selected as Hyakumeiten from 2017 to 2026 on the map. Every location gets an emoji pin for its genre (🍜 for ramen)
- Filter by:
  - Genre (35 categories) and region (TOKYO, EAST, WEST, etc.)
  - Year, or "latest Hyakumeiten of each genre only". The latest year differs by genre (e.g. 2026 for ramen, 2022 for bars)
  - "More filters" (folded at the bottom of the filters)
    - First-time selections only (with "latest Hyakumeiten only" on): restaurants in each genre's latest list selected for the first time in the genre (a selection in another region of the same genre is not a first). In genres with a single list, such as bars, every restaurant is a first-time selection
    - Selected every time only: restaurants selected in every list of the genre, counting the old genres from before the regional split (e.g. all ten ramen TOKYO lists). In genres with a single list, every restaurant matches
  - Search by restaurant name, address, or station
- On wide screens, a panel on the left lists the Hyakumeiten in the part of the map that is shown, nearest to its center first (matching the filters and the search). Choosing one in the list or on the map shows its details in the panel. The panel can be folded away. On narrow screens, choosing a pin shows the details at the bottom of the screen
- Select a pin to see the restaurant's details
  - Shown: Hyakumeiten selection history (selections in the genre's latest year are highlighted; if the restaurant was not selected in the latest year, that is noted too; each year links to that year's Hyakumeiten page on Tabelog), address, area, and cuisine
  - Information that changes over time — business status, opening hours, ratings, budget, phone number — is not shown. Check Tabelog via the link for up-to-date information
  - Links to Tabelog and Google Maps
- Shows your current location as a blue dot, with a button to jump to it (uses the browser's Geolocation API, so it adds no map API charges)
- Filters, the selected restaurant, and the map position are reflected in the URL. Share the URL to open the same view. Right after jumping with the current-location button, the map position is left out of the URL so your location doesn't leak (it is included again once you move the map by hand)
- Available in Japanese, English, Korean, Simplified Chinese, Traditional Chinese, and Thai. Japanese is at the top page `/`, and each other language has its own URL (`/en/` etc.), so a shared URL opens in the same language. The globe button in the top right switches to another language's URL. Map labels and Tabelog links follow the language too. Restaurant names and cuisines are shown as displayed on Tabelog's page in that language, alongside the Japanese name (e.g. `Chii Sha (鶏舎)`). Addresses and areas stay in Japanese, as on Tabelog

## Apps

This repository is a monorepo with two apps. Each app shows one kind of base map; everything else (data, filters, restaurant details, URL, languages) is shared from the packages in `packages/`.

| App               | Base map                                                                                                        | API key                               | Cost          |
| ----------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------- |
| `apps/google-map` | Google Maps (Maps JavaScript API)                                                                               | Required (`VITE_GOOGLE_MAPS_API_KEY`) | Pay-as-you-go |
| `apps/maplibre`   | [MapLibre GL JS](https://maplibre.org/) with [OpenFreeMap](https://openfreemap.org/) tiles (OpenStreetMap data) | Not needed                            | Free          |

Both apps are plain static sites built with [Vite](https://vite.dev/): no server-side code or database. Zoom levels in the URL (`z`) follow Google Maps in both apps, so a shared URL shows the same area in either app.

## Local development

Requires Node.js 22.18 or later. Run the commands at the repository root.

```sh
npm install
npm run dev:maplibre     # MapLibre version: http://localhost:5173/
npm run dev:google-map   # Google Maps version: http://localhost:5173/ (needs an API key, see below)
```

For the Google Maps version, copy `apps/google-map/.env.example` to `apps/google-map/.env.local` and write your API key in `VITE_GOOGLE_MAPS_API_KEY` (see [Google Cloud setup](#google-cloud-setup)). `.env.local` is not tracked by git. Without the key, the dev server shows how to set it.

| Command                      | Description                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `npm run dev:google-map`     | Start the development server of the Google Maps version                         |
| `npm run dev:maplibre`       | Start the development server of the MapLibre version                            |
| `npm run build`              | Type-check and build both apps (output to `apps/*/dist`)                        |
| `npm run build:google-map`   | Type-check and build the Google Maps version (output to `apps/google-map/dist`) |
| `npm run build:maplibre`     | Type-check and build the MapLibre version (output to `apps/maplibre/dist`)      |
| `npm run preview:google-map` | Build the Google Maps version and serve it locally, as in production            |
| `npm run preview:maplibre`   | Build the MapLibre version and serve it locally, as in production               |
| `npm run typecheck`          | Type-check the shared packages, both apps, and the build configuration          |
| `npm run lint`               | Check formatting and code with Biome (no changes)                               |
| `npm run format`             | Format and sort imports with Biome (rewrites files)                             |

## Publishing

The built app is a set of static files, so it can be published on any static hosting service. Configure the service with:

| Setting                                | Google Maps version        | MapLibre version         |
| -------------------------------------- | -------------------------- | ------------------------ |
| Build command (at the repository root) | `npm run build:google-map` | `npm run build:maplibre` |
| Output directory                       | `apps/google-map/dist`     | `apps/maplibre/dist`     |
| Build-time environment variables       | `VITE_GOOGLE_MAPS_API_KEY` | None                     |
| Optional build-time variables          | `VITE_SITE_URL`            | `VITE_SITE_URL`          |

Run the build at the repository root, not in the app's directory: the apps depend on the shared packages in `packages/`. The build writes a page per language other than Japanese (`en/index.html` and so on) next to `index.html`, and the app keeps its state in the query string, so no rewrite rules are needed.

The Google Maps version stops the build if `VITE_GOOGLE_MAPS_API_KEY` is not set, so a site that can't show the map is never published.

Set `VITE_SITE_URL` to the origin of the published site (e.g. `https://example.com`, without a path; for a subdirectory, use Vite's `base`). The build then adds what needs absolute URLs: the canonical URL and the links between languages (`hreflang`) in each page, the link preview image and URL (`og:image`, `og:url`), the site name for search results (WebSite structured data on the top page), and `sitemap.xml`. Without it, the site works the same, but link previews show no image. Every page also gets a description (also as a heading and text in the page, hidden from view, so that search engines can tell what the page is about; the map itself has almost no text), Open Graph and Twitter tags, and a web app manifest in its language (so the site can be installed to the home screen), and the build writes `robots.txt` and `404.html` (one per language) so that URLs that don't exist get the 404 status. At such a URL the app shows that the page doesn't exist instead of the map, on any hosting service.

### About the API key (Google Maps version)

The API key is embedded in the built files. A Maps JavaScript API key can't be kept secret anyway: the browser needs it to show the map, so anyone who opens the site can see it. Protect it with these settings in Google Cloud instead (see [Google Cloud setup](#google-cloud-setup)):

- **HTTP referrer restrictions**: the key works only on the URLs you list. Add the published URL (e.g. `https://example.com/*`); otherwise the map will not load. Other URLs, such as preview deployments of your hosting service, can't use the key unless you list them
- **API restrictions**: the key works only for the Maps JavaScript API
- **Quota and budget alert**: referrer restrictions can be bypassed outside the browser, so also cap the "Map loads per day" quota

Don't commit the key, and don't share or upload the built `apps/google-map/dist` anywhere other than your site. To change the key, update the environment variable and rebuild. If the site should be open only to some people, use your hosting service's access control.

> [!WARNING]
> The Maps JavaScript API is billed on a pay-as-you-go basis. Charges are paid by whoever publishes the app.

## Google Cloud setup

1. Create a project in the Google Cloud console and link a billing account
2. Enable the "Maps JavaScript API"
3. Create an API key and apply these restrictions:
   - Application restrictions: HTTP referrers (`http://localhost:5173/*` and `http://localhost:4173/*` for development and preview, and your published URL)
   - API restrictions: Maps JavaScript API only
4. Guard against overuse:
   - Lower the Maps JavaScript API quota "Map loads per day" (once the limit is reached the map stops loading, and no further charges are incurred)
   - Set a budget alert under "Budgets & alerts" (it only notifies you by email; it does not stop billing)

You are billed per map load (once each time the page is opened). The number of pins and how often the map is panned or zoomed do not affect charges.

## How it works

- Everything except the base map is shared from `packages/`, split by role:

  | Package                      | Contents                                                                                                                                                |
  | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `packages/data`              | Source data, the Vite plugin that combines it into the delivery JSON, and the types of that JSON                                                        |
  | `packages/ui`                | The screen around the map (filters, restaurant details, language menu), languages, the URL state, and the pins, drawn with deck.gl on top of either map |
  | `packages/vite-config`       | Vite configuration shared by the apps                                                                                                                   |
  | `packages/typescript-config` | TypeScript configuration shared by the packages and apps                                                                                                |

  The apps use these packages as TypeScript source, with no build step of their own. Node.js runs the shared Vite configuration's TypeScript directly, which is why Node.js 22.18 or later is required
- Each app (`apps/google-map`, `apps/maplibre`) adds only a function that creates its base map, and mounts the shared screen with it. The state lives in a small store outside React; the map and the URL subscribe to it directly, so the code uses no `useEffect`
- Restaurant data from `packages/data/data/` is combined into a single JSON file at build time, served as a static file, and filtered in the browser. No server-side resources such as a database are used

## URL parameters

Only values that differ from the initial state are added to the URL. If nothing has changed, the URL has no query string.

| Parameter | Description                                                                                      | Example                        |
| --------- | ------------------------------------------------------------------------------------------------ | ------------------------------ |
| `q`       | Search term                                                                                      | `q=銀座`                       |
| `cat`     | Genres. When more than half are selected, the excluded genres are written with a `-` prefix      | `cat=ramen,sushi` / `cat=-bar` |
| `area`    | Regions (`ALL` for nationwide)                                                                   | `area=TOKYO,EAST`              |
| `year`    | Years                                                                                            | `year=2024,2025`               |
| `latest`  | `0` turns off "latest Hyakumeiten only"                                                          | `latest=0`                     |
| `new`     | `1` turns on "first-time selections only" (only with "latest Hyakumeiten only" on)               | `new=1`                        |
| `every`   | `1` turns on "selected every time only"                                                          | `every=1`                      |
| `shop`    | Selected restaurant (Tabelog restaurant ID)                                                      | `shop=13111737`                |
| `ll`, `z` | Map center (latitude,longitude) and zoom (Google Maps zoom levels, also in the MapLibre version) | `ll=35.6812,139.7671&z=14`     |

Values that cannot be parsed are ignored, and the initial values are used.

The display language is set by the path: Japanese at `/`, and `/en/`, `/ko/`, `/zh-hans/`, `/zh-hant/`, or `/th/` for the other languages (e.g. `/en/?shop=13111737`). The parameters are the same in every language.

## Data

The data was collected from Tabelog's public pages (the Hyakumeiten page for each genre and year, and each restaurant's page).

- **Collected on**
  - Hyakumeiten lists: 2026-11-26 (ramen 2026: 2026-12-11)
  - Restaurant details: 2026-11-27 (restaurants first selected in ramen 2026: 2026-12-11)
- **Years**: 2017–2026
- **Genres**
  - 72 current genres (e.g. Ramen TOKYO, Sushi WEST)
  - 7 legacy genres from before the split by region (bread, curry, soba, sweets, udon, yakiniku, yakitori)
- **Restaurants (unique)**: 10,648
  - Selected in the latest year of a current genre: 7,197
  - Selected only in past years: 3,451

Entries per year (restaurant × genre × year):

| Year    | 2017  | 2018  | 2019  | 2020  | 2021  | 2022  | 2023  | 2024  | 2025  | 2026  |
| ------- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| Entries | 1,098 | 1,697 | 1,996 | 1,705 | 2,798 | 2,999 | 3,700 | 3,697 | 3,999 | 4,099 |

The latest year differs by genre.

| Latest year | Genres | Examples    |
| ----------- | ------ | ----------- |
| 2026        | 41     | —           |
| 2025        | 26     | —           |
| 2024        | 4      | Gyoza, udon |
| 2022        | 1      | Bar         |

### Files

The source data lives in `packages/data/data/`, split into units that are easy for people to read and edit. At build time (and on every request during development), `packages/data/src/vitePlugin.ts` combines them into a single JSON file for delivery.

| File                                               | Description                                                                                                                                                                                  |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/data/data/categories.json`               | Genres (35). Key and display name (e.g. `ramen` → ラーメン)                                                                                                                                  |
| `packages/data/data/genres.json`                   | Hyakumeiten award categories (79). Genre × region (e.g. `ramen_tokyo` → ラーメン・TOKYO) and whether the category is current (`false` for legacy categories from before the split by region) |
| `packages/data/data/restaurants.json`              | Restaurants (10,648). Restaurant ID, name, latitude/longitude, address, area, cuisine, and Tabelog URL. One restaurant per line                                                              |
| `packages/data/data/awards/<category>/<year>.json` | Hyakumeiten lists (278). An array of the IDs of restaurants selected that year (e.g. `awards/ramen_tokyo/2025.json`)                                                                         |
| `packages/data/data/i18n/<locale>.json`            | Restaurant names and cuisines as displayed on Tabelog's page in each language (`en`, `ko`, `zh-Hans`, `zh-Hant`, `th`). One restaurant per line                                              |
| `packages/data/data/NOTICE.md`                     | Rights notice for the data: not covered by the MIT License, no commercial use                                                                                                                |

The years and latest year of each award category, and each restaurant's selection history, are computed from the files in `awards/`. To add a new year of Hyakumeiten, add one `awards/<category>/<year>.json` file and add any restaurants not yet listed to `restaurants.json`.

Information that changes over time (business status, opening hours, closing days, ratings, review counts, budget, phone number) is not included, because the values at collection time may have changed since.

### Known limitations

- **Addresses and other details are as of the collection date**: Address, coordinates, area, and cuisine are Tabelog's values as of the collection date. Restaurants selected in past years also show values as of the collection date, not as of when they were selected
- **Inconsistent area notation**: The notation on the Hyakumeiten pages is used as is, so some restaurants use "prefecture + nearest station" (e.g. `東京都 新小岩駅`) and others use "prefecture + city or area name" (e.g. `群馬県 高崎市`, `東京都 上野・浅草・日暮里`)
- **Restaurants without coordinates**: Some restaurants, such as members-only ones that do not publish a street address, have no coordinates (27 restaurants). They are not shown on the map, but their details can be viewed from search results
- **Restaurants without details**: For 5 restaurants, the restaurant page had been deleted and details such as the address could not be collected
- **Closed or relocated restaurants are included**: Restaurants marked as closed, relocated, etc. on Tabelog as of the collection date are included. Since they may have reopened since, they are shown on the map the same way as other restaurants
- **Duplicate bread Hyakumeiten**: The 2017 and 2018 "Bread Hyakumeiten" lists were published with identical content at two URLs, so they are merged into one

## Directory structure

```
├── .github/                    CI, issue and pull request templates, release notes
├── AGENTS.md                   Design rules and instructions for coding agents
├── CONTRIBUTING.md             How to contribute
├── docs/                       Screenshots shown in the READMEs
├── LICENSE                     MIT License (source code only; not the data)
├── package.json                npm workspaces and the commands above
├── packages/
│   ├── data/
│   │   ├── data/               Source data (genres, award categories, restaurants, Hyakumeiten lists, translations)
│   │   └── src/                Vite plugin that builds the delivery JSON (vitePlugin.ts), its types (types.ts)
│   ├── ui/
│   │   ├── public/             Static resources: the favicon, app icons, link preview images (og/)
│   │   └── src/
│   │       ├── App.tsx         Assembles the whole screen around the map given by the app
│   │       ├── components/     Filters (FilterPanel), the panel on wide screens (Sidebar), restaurant details (ShopDetails; ShopPanel on narrow screens), language menu
│   │       ├── map/            Map-independent parts: the shared map component, pin layers, the interface each base map implements
│   │       ├── i18n/           UI strings per language and the supported languages (with their URL paths)
│   │       ├── dataset.ts      Data loading and filtering
│   │       ├── urlState.ts     Conversion between view state and URL
│   │       └── ...             Pin images, genre emoji and groups
│   ├── vite-config/            Vite configuration shared by the apps
│   └── typescript-config/      TypeScript configuration (base.json: browser code, node.json: build configs)
└── apps/
    ├── google-map/             Google Maps version (googleMap.ts, API key setup page, .env.example)
    └── maplibre/               MapLibre version (mapLibreMap.ts, map style)
```

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

- **Source code**: licensed under the [MIT License](LICENSE)
- **App icon** (the 🍜 in the favicon, the app icons, and the link preview images in `packages/ui/public/`): from [Noto Emoji](https://github.com/googlefonts/noto-emoji) by Google, licensed under the [Apache License 2.0](packages/ui/LICENSE-noto-emoji.txt)
- **Data** (`packages/data/data/`): **not covered by the MIT License**. It was collected from Tabelog's public pages, and all rights belong to Kakaku.com, Inc. and the other respective rights holders. This project grants no rights to use it, and it must not be used for commercial purposes. Any use must comply with [Tabelog's terms of use](https://tabelog.com/help/rules/). See [`packages/data/data/NOTICE.md`](packages/data/data/NOTICE.md)
