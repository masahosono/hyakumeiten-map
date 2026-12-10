import { rich, t } from '@hyakumeiten-map/ui'

/**
 * Shown instead of the map when VITE_GOOGLE_MAPS_API_KEY is not set.
 * Only reachable in the dev server: a production build without the key fails (vite.config.ts)
 */
export default function SetupMessage() {
  const code = 'rounded bg-chip px-1'
  return (
    <div className="mx-auto max-w-xl p-6 text-[14px] leading-relaxed">
      <h1 className="text-xl font-extrabold text-ink">{t.setupTitle}</h1>
      <p className="mt-3">{rich(t.setupEnv, { name: <code className={code}>VITE_GOOGLE_MAPS_API_KEY</code> })}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        <li>
          {rich(t.setupLocal, {
            example: <code className={code}>apps/google-map/.env.example</code>,
            file: <code className={code}>apps/google-map/.env.local</code>,
          })}
        </li>
        <li>{t.setupHosting}</li>
      </ul>
      <p className="mt-3 text-[13px] text-meta">{t.setupBilling}</p>
    </div>
  )
}
