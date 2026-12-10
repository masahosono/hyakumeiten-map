import { locale, localeHome, t } from '../i18n'

/**
 * Shown instead of the map at a URL that isn't a page of the site (see pageExists). Hosting services that support it
 * serve such URLs with 404.html (a copy of index.html) and the 404 status; others and the dev server serve index.html
 */
export default function NotFound() {
  return (
    <main className="flex min-h-full items-center justify-center bg-orange-50 p-6 text-center">
      <div className="w-full max-w-[420px]">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="mx-auto h-24 w-24" />
        <h1 className="mt-4 mb-2 text-[22px] font-extrabold text-ink [word-break:auto-phrase] text-balance">
          {t.notFoundTitle}
        </h1>
        <p className="mb-6 text-[15px] leading-relaxed [word-break:auto-phrase] text-balance">{t.notFoundMessage}</p>
        <a
          href={localeHome(locale)}
          className="inline-block rounded-full bg-primary px-5 py-2.5 text-[15px] font-bold text-white no-underline hover:bg-primary-hover"
        >
          {t.notFoundLink}
        </a>
      </div>
    </main>
  )
}
