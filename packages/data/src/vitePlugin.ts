import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import type {
  Award,
  Category,
  Dataset,
  GenreSource,
  RestaurantSource,
  ShopTranslation,
  ShopTranslationSource,
  ShopTranslations,
} from './types.ts'

/**
 * Vite plugin that combines the source data split across packages/data/data/ into a single JSON for delivery.
 *
 * Source data (tracked in git):
 *   categories.json                Categories (key and display name)
 *   genres.json                    Category × region genres (e.g. ramen_tokyo) and whether each is current
 *   restaurants.json               Basic shop information
 *   awards/<genre>/<year>.json     Hyakumeiten lists (arrays of shop IDs)
 *   i18n/<locale>.json             Shop names and cuisines as displayed on Tabelog's page in that language
 *                                  (optional; <locale> is a language ID of @hyakumeiten-map/ui, e.g. en or zh-Hant)
 *
 * The app receives the URL of the delivery JSON via `import datasetUrl from "virtual:dataset"` and fetches it.
 * - Dev: served at /@dataset.json, rebuilt on every request (editing the source data reloads the page)
 * - Build: emitted to dist with a hashed file name (assets/dataset-<hash>.json)
 * The delivery JSON has the shape of Dataset in types.ts. Per-genre years and latest year, and each shop's award history, are computed here.
 *
 * Shop translations are delivered as one JSON per language (shape of ShopTranslations in types.ts),
 * so that only the current language is downloaded. Their URLs are exported as `translationUrls`
 * (dev: /@dataset-<locale>.json, build: assets/dataset-<locale>-<hash>.json).
 */

const VIRTUAL_ID = 'virtual:dataset'
const RESOLVED_ID = `\0${VIRTUAL_ID}`
const DEV_PATH = '/@dataset.json'
const DEV_TRANSLATION_PREFIX = '/@dataset-'
const SOURCE_URL = 'https://award.tabelog.com/hyakumeiten'

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf-8')) as T
}

function translationFile(dataDir: string, locale: string): string {
  return path.join(dataDir, 'i18n', `${locale}.json`)
}

/** Locales that have a translation file in packages/data/data/i18n/ */
function availableTranslations(dataDir: string): string[] {
  const dir = path.join(dataDir, 'i18n')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .map((file) => /^(.+)\.json$/.exec(file)?.[1])
    .filter((locale) => locale != null)
}

/** Shop translations for one language, keyed by shop ID */
function buildTranslations(dataDir: string, locale: string): ShopTranslations {
  const restaurantIds = new Set(readJson<RestaurantSource[]>(path.join(dataDir, 'restaurants.json')).map((r) => r.id))
  const shops: Record<string, ShopTranslation> = {}
  for (const { id, ...rest } of readJson<ShopTranslationSource[]>(translationFile(dataDir, locale))) {
    if (!restaurantIds.has(id)) throw new Error(`i18n/${locale}.json: shop ${id} is not in restaurants.json`)
    shops[id] = rest
  }
  return { shops }
}

function emitJson(
  ctx: { emitFile: (file: { type: 'asset'; fileName: string; source: string }) => string },
  name: string,
  data: unknown,
): string {
  const json = JSON.stringify(data)
  const hash = createHash('sha256').update(json).digest('hex').slice(0, 8)
  const fileName = `assets/${name}-${hash}.json`
  ctx.emitFile({ type: 'asset', fileName, source: json })
  return fileName
}

function buildDataset(dataDir: string): Dataset {
  const categories = readJson<Category[]>(path.join(dataDir, 'categories.json'))
  const genreSources = readJson<GenreSource[]>(path.join(dataDir, 'genres.json'))
  const restaurants = readJson<RestaurantSource[]>(path.join(dataDir, 'restaurants.json'))

  const categoryKeys = new Set(categories.map((c) => c.key))
  const genreIndex = new Map(genreSources.map((g, i) => [g.key, i]))
  const restaurantIds = new Set(restaurants.map((r) => r.id))
  const genreYears = genreSources.map(() => new Set<number>())
  const awardsById = new Map<string, Award[]>()

  for (const g of genreSources) {
    if (!categoryKeys.has(g.category)) throw new Error(`genres.json: unknown category ${g.category} (in ${g.key})`)
  }

  const awardsDir = path.join(dataDir, 'awards')
  for (const genreKey of readdirSync(awardsDir)) {
    const gi = genreIndex.get(genreKey)
    if (gi == null) throw new Error(`awards/${genreKey}: genre is not in genres.json`)
    for (const file of readdirSync(path.join(awardsDir, genreKey))) {
      const m = /^(\d{4})\.json$/.exec(file)
      if (!m) continue
      const year = Number(m[1])
      genreYears[gi].add(year)
      for (const id of readJson<string[]>(path.join(awardsDir, genreKey, file))) {
        if (!restaurantIds.has(id)) throw new Error(`awards/${genreKey}/${file}: shop ${id} is not in restaurants.json`)
        const list = awardsById.get(id) ?? []
        list.push([gi, year])
        awardsById.set(id, list)
      }
    }
  }

  const genres = genreSources.map((g, i) => {
    const years = [...genreYears[i]].sort((a, b) => a - b)
    if (years.length === 0) throw new Error(`genres.json: ${g.key} has no Hyakumeiten lists in awards/`)
    return { ...g, years, latestYear: years[years.length - 1] }
  })

  const shops = restaurants.map((r) => ({
    ...r,
    // Newest year first (same year: genre order). The pin emoji is chosen from the first (most recent) award
    awards: (awardsById.get(r.id) ?? []).sort((a, b) => b[1] - a[1] || a[0] - b[0]),
  }))

  return {
    source: SOURCE_URL,
    years: [...new Set(genres.flatMap((g) => g.years))].sort((a, b) => a - b),
    categories,
    genres,
    shops,
  }
}

export function datasetPlugin(): Plugin {
  // The source data lives next to this plugin, whichever app (apps/*) uses it
  const dataDir = fileURLToPath(new URL('../data', import.meta.url))
  let base = '/'
  let isServe = false

  return {
    name: 'dataset',
    configResolved(config) {
      base = config.base
      isServe = config.command === 'serve'
      if (!existsSync(dataDir)) throw new Error(`Data directory not found: ${dataDir}`)
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined
    },
    load(id) {
      if (id !== RESOLVED_ID) return
      if (isServe) {
        const urls = Object.fromEntries(
          availableTranslations(dataDir).map((l) => [l, `${DEV_TRANSLATION_PREFIX}${l}.json`]),
        )
        return `export default ${JSON.stringify(DEV_PATH)};\nexport const translationUrls = ${JSON.stringify(urls)};`
      }
      const fileName = emitJson(this, 'dataset', buildDataset(dataDir))
      const urls = Object.fromEntries(
        availableTranslations(dataDir).map((l) => [
          l,
          `${base}${emitJson(this, `dataset-${l}`, buildTranslations(dataDir, l))}`,
        ]),
      )
      return `export default ${JSON.stringify(`${base}${fileName}`)};\nexport const translationUrls = ${JSON.stringify(urls)};`
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const locale = req.url?.startsWith(DEV_TRANSLATION_PREFIX)
          ? /^([^/?]+)\.json(?:\?|$)/.exec(req.url.slice(DEV_TRANSLATION_PREFIX.length))?.[1]
          : undefined
        if (!locale) return next()
        try {
          if (!availableTranslations(dataDir).includes(locale)) {
            res.statusCode = 404
            res.end()
            return
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(JSON.stringify(buildTranslations(dataDir, locale)))
        } catch (err) {
          res.statusCode = 500
          res.end(String(err))
        }
      })
      server.middlewares.use(DEV_PATH, (_req, res) => {
        try {
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(JSON.stringify(buildDataset(dataDir)))
        } catch (err) {
          res.statusCode = 500
          res.end(String(err))
        }
      })
      // Reload the page when the source data changes
      server.watcher.add(dataDir)
      const reload = (file: string) => {
        if (!file.startsWith(dataDir)) return
        // A translation file added or removed changes the URLs listed by the virtual module
        const mod = server.environments.client.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) server.environments.client.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('change', reload)
      server.watcher.on('add', reload)
      server.watcher.on('unlink', reload)
    },
  }
}
