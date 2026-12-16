import { createRequire } from 'node:module'
import { type Plugin, runnerImport } from 'vite'

const require = createRequire(import.meta.url)

/** The part of a language in @hyakumeiten-map/ui/locales that the pages use */
type SiteLocale = {
  id: string
  path: string
  html: string
  og: string
  messages: {
    title: string
    shortTitle: string
    description: string
    notFoundTitle: string
  }
}

/** Color of the browser UI and of the installed app's title bar and splash screen (the app's white panels) */
const THEME_COLOR = '#ffffff'
/** Size of the link preview images in packages/ui/public/og/<language ID>.png */
const OG_IMAGE_SIZE = { width: 1200, height: 630 }

let localesPromise: Promise<readonly SiteLocale[]> | undefined

/** The locale table is TypeScript that imports without file extensions, so let Vite load it rather than Node.js */
function loadLocales(): Promise<readonly SiteLocale[]> {
  localesPromise ??= runnerImport<{ LOCALES: readonly SiteLocale[] }>(
    require.resolve('@hyakumeiten-map/ui/locales'),
  ).then(({ module }) => module.LOCALES)
  return localesPromise
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function replaceOnce(html: string, pattern: RegExp, replacement: string): string {
  if (!pattern.test(html)) throw new Error(`index.html: ${pattern} not found`)
  return html.replace(pattern, replacement)
}

/** Directory of the language's page under the base: "" for Japanese (the top page), "en/" etc. otherwise */
function dir(l: SiteLocale): string {
  return l.path ? `${l.path}/` : ''
}

/** Hides an element from view but not from screen readers and search engines (the same as Tailwind's sr-only) */
const VISUALLY_HIDDEN =
  'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0'

/**
 * The pages of the site, one per language, with what search engines, link previews and browsers read from them:
 * - <path>/index.html: a copy of index.html with the language's lang attribute, title, description, Open Graph
 *   and Twitter tags, the web app manifest, and (with a site URL) the canonical URL and the other languages (hreflang).
 *   The top page also gets WebSite structured data (with a site URL), the site name in search results.
 *   Japanese is index.html itself (the top page). The app takes its language from the path
 * - <path>/manifest.webmanifest: the web app manifest in the language. Every language is the same app (same id and
 *   scope); start_url opens the page of the language it was installed from
 * - <path>/404.html: a copy of index.html for URLs that don't exist (noindex), where the app shows that the page
 *   doesn't exist. Static hosting services serve it with the 404 status (Cloudflare Pages takes the nearest one up the
 *   path, e.g. /en/404.html for /en/missing); without it, some of them serve the top page for every unknown path
 * - robots.txt, and sitemap.xml with every language's page (with a site URL)
 *
 * Absolute URLs (canonical, hreflang, og:url, og:image, structured data, sitemap) need the site's origin: set VITE_SITE_URL
 * (e.g. https://example.com) at build time. Without it they are left out, so the build works anywhere.
 * Every page is a real file, so any static hosting serves it without rewrite rules. The dev server serves index.html
 * for every path (SPA fallback), with the Japanese tags; the manifests are served by a middleware
 */
export function sitePagesPlugin(): Plugin {
  let base = '/'
  let origin: string | null = null

  const pagePath = (l: SiteLocale) => `${base}${dir(l)}`
  const absolute = (p: string) => (origin ? new URL(p, origin).href : p)

  function headTags(l: SiteLocale, locales: readonly SiteLocale[]): string {
    const { title, description } = l.messages
    const tags = [
      `<meta name="description" content="${escapeHtml(description)}" />`,
      `<meta name="theme-color" content="${THEME_COLOR}" />`,
      // In the app installed on iOS, the map extends under a translucent status bar (with viewport-fit=cover in
      // index.html); the screen keeps its controls out of it with the safe area insets
      `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`,
      `<link rel="manifest" href="${pagePath(l)}manifest.webmanifest" />`,
      `<link rel="apple-touch-icon" href="${base}apple-touch-icon.png" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="${escapeHtml(title)}" />`,
      `<meta property="og:title" content="${escapeHtml(title)}" />`,
      `<meta property="og:description" content="${escapeHtml(description)}" />`,
      `<meta property="og:locale" content="${l.og}" />`,
      ...locales.filter((o) => o !== l).map((o) => `<meta property="og:locale:alternate" content="${o.og}" />`),
      `<meta name="twitter:card" content="summary_large_image" />`,
    ]
    if (origin) {
      const japanese = locales.find((o) => !o.path) ?? locales[0]
      tags.push(
        `<link rel="canonical" href="${absolute(pagePath(l))}" />`,
        ...locales.map((o) => `<link rel="alternate" hreflang="${o.html}" href="${absolute(pagePath(o))}" />`),
        `<link rel="alternate" hreflang="x-default" href="${absolute(pagePath(japanese))}" />`,
        `<meta property="og:url" content="${absolute(pagePath(l))}" />`,
        `<meta property="og:image" content="${absolute(`${base}og/${l.id}.png`)}" />`,
        `<meta property="og:image:width" content="${OG_IMAGE_SIZE.width}" />`,
        `<meta property="og:image:height" content="${OG_IMAGE_SIZE.height}" />`,
        `<meta property="og:image:alt" content="${escapeHtml(title)}" />`,
      )
      // The site name in Google's search results comes from WebSite structured data on the home page
      // (without it, Google may show the name of the domain's owner, e.g. the hosting service).
      // Site names are per domain, not per language, so only the top page (Japanese) has it
      if (l === japanese) tags.push(websiteJsonLd(l, locales))
    }
    return tags.map((tag) => `    ${tag}\n`).join('')
  }

  /** WebSite structured data: the site name (the language's title), with the other languages' titles as alternates */
  function websiteJsonLd(l: SiteLocale, locales: readonly SiteLocale[]): string {
    const name = l.messages.title
    const alternateName = [...new Set(locales.map((o) => o.messages.title))].filter((t) => t !== name)
    const data = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name,
      alternateName,
      url: absolute(pagePath(l)),
    }
    // "<" is escaped so that no string can close the script element
    return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
  }

  function page(html: string, l: SiteLocale, locales: readonly SiteLocale[]): string {
    let out = replaceOnce(html, /<html lang="[^"]*">/, `<html lang="${l.html}">`)
    out = replaceOnce(out, /<title>[^<]*<\/title>/, `<title>${escapeHtml(l.messages.title)}</title>`)
    out = replaceOnce(out, /<div id="root"><\/div>/, `<div id="root">${pageHeading(l)}</div>`)
    return replaceOnce(out, /\s*<\/head>/, `\n${headTags(l, locales)}  </head>`)
  }

  /**
   * The page's heading and description in the HTML itself, so that search engines can read what the page is before
   * (or without) running the app: the map has almost no text. Visually hidden, as is the same heading the app renders
   * (PageHeading in packages/ui/src/App.tsx), which replaces this one when it starts.
   * Hidden with an inline style (what Tailwind's sr-only does), not the class: the dev server adds the CSS only once
   * the app's script runs, and until then the text would flash on screen
   */
  function pageHeading(l: SiteLocale): string {
    const { title, description } = l.messages
    return `<div style="${VISUALLY_HIDDEN}"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p></div>`
  }

  /** index.html for URLs that don't exist: the app shows that the page doesn't exist (see pageExists in i18n) */
  function notFoundPage(html: string, l: SiteLocale): string {
    const { title, notFoundTitle } = l.messages
    let out = replaceOnce(html, /<html lang="[^"]*">/, `<html lang="${l.html}">`)
    out = replaceOnce(out, /<title>[^<]*<\/title>/, `<title>${escapeHtml(`${notFoundTitle} | ${title}`)}</title>`)
    const tags = [`<meta name="robots" content="noindex" />`, `<meta name="theme-color" content="${THEME_COLOR}" />`]
    return replaceOnce(out, /\s*<\/head>/, `\n${tags.map((tag) => `    ${tag}\n`).join('')}  </head>`)
  }

  function manifest(l: SiteLocale): string {
    const { title, shortTitle, description } = l.messages
    return JSON.stringify(
      {
        id: base,
        name: title,
        short_name: shortTitle,
        description,
        lang: l.html,
        dir: 'ltr',
        start_url: pagePath(l),
        scope: base,
        display: 'standalone',
        background_color: THEME_COLOR,
        theme_color: THEME_COLOR,
        icons: [
          { src: `${base}icon-192.png`, sizes: '192x192', type: 'image/png' },
          { src: `${base}icon-512.png`, sizes: '512x512', type: 'image/png' },
          { src: `${base}icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: `${base}favicon.svg`, sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      null,
      2,
    )
  }

  function sitemap(locales: readonly SiteLocale[]): string {
    const alternates = locales
      .map((o) => `    <xhtml:link rel="alternate" hreflang="${o.html}" href="${absolute(pagePath(o))}"/>\n`)
      .join('')
    const urls = locales.map((l) => `  <url>\n    <loc>${absolute(pagePath(l))}</loc>\n${alternates}  </url>\n`)
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('')}</urlset>
`
  }

  return {
    name: 'site-pages',
    configResolved(config) {
      base = config.base
      const siteUrl = config.env.VITE_SITE_URL as string | undefined
      if (siteUrl) {
        const url = URL.canParse(siteUrl) ? new URL(siteUrl) : null
        if (!url || !/^https?:$/.test(url.protocol)) {
          throw new Error(`VITE_SITE_URL must be the site's origin, such as https://example.com (got ${siteUrl})`)
        }
        // Only the origin: a subdirectory is set with Vite's base
        origin = url.origin
      } else if (config.command === 'build') {
        config.logger.warn(
          'VITE_SITE_URL is not set: canonical URLs, hreflang links, og:url, og:image, structured data, and sitemap.xml are left out',
        )
      }
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0]
        if (!path?.endsWith('/manifest.webmanifest')) return next()
        const l = (await loadLocales()).find((o) => path === `${pagePath(o)}manifest.webmanifest`)
        if (!l) return next()
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8')
        res.end(manifest(l))
      })
    },
    transformIndexHtml: {
      order: 'post',
      // Build: written per language in generateBundle. Dev: Japanese, as the dev server serves index.html for every path
      async handler(html, ctx) {
        if (!ctx.server) return html
        const locales = await loadLocales()
        return page(html, locales.find((l) => !l.path) ?? locales[0], locales)
      },
    },
    generateBundle: {
      // After Vite has written index.html into the bundle
      order: 'post',
      async handler(_options, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') throw new Error('index.html is not in the build output')
        const source = typeof index.source === 'string' ? index.source : new TextDecoder().decode(index.source)
        const locales = await loadLocales()
        for (const l of locales) {
          if (l.path) {
            this.emitFile({ type: 'asset', fileName: `${dir(l)}index.html`, source: page(source, l, locales) })
          } else {
            index.source = page(source, l, locales)
          }
          this.emitFile({ type: 'asset', fileName: `${dir(l)}manifest.webmanifest`, source: manifest(l) })
          this.emitFile({ type: 'asset', fileName: `${dir(l)}404.html`, source: notFoundPage(source, l) })
        }
        const robots = origin
          ? `User-agent: *\nAllow: /\n\nSitemap: ${absolute(`${base}sitemap.xml`)}\n`
          : 'User-agent: *\nAllow: /\n'
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
        if (origin) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(locales) })
      },
    },
  }
}
