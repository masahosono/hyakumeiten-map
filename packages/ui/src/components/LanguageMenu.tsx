import { useId, useRef } from 'react'
import { LOCALES, locale, setLocale, t } from '../i18n'

/** Gap between the globe button and the menu, in px */
const MENU_GAP = 8

/**
 * Globe button that opens a menu of the supported languages.
 * Choosing a language opens that language's page, showing the same view (see setLocale).
 * The menu is a popover (popover="auto"): the browser opens and closes it, including on Esc
 * and on a press outside the menu, so no state or document listeners are needed
 */
export default function LanguageMenu() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  return (
    <div>
      <button
        ref={buttonRef}
        type="button"
        popoverTarget={menuId}
        aria-label={t.language}
        title={t.language}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-white/85 text-ink shadow-float backdrop-blur-md hover:bg-white"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      </button>
      <ul
        id={menuId}
        popover="auto"
        aria-label={t.language}
        // A popover is shown in the top layer, not next to the button: place it under the button right before it opens
        onBeforeToggle={(e) => {
          const button = buttonRef.current
          if (e.newState !== 'open' || !button) return
          const rect = button.getBoundingClientRect()
          e.currentTarget.style.top = `${rect.bottom + MENU_GAP}px`
          e.currentTarget.style.right = `${window.innerWidth - rect.right}px`
        }}
        // Fades (and slides slightly) in and out. display and overlay transition as discrete properties,
        // so the menu stays visible until the fade-out has ended
        className="fixed inset-auto m-0 min-w-36 overflow-hidden rounded-xl border-0 bg-white p-0 py-1 opacity-0 shadow-float transition-[opacity,translate,display,overlay] transition-discrete duration-150 ease-out open:opacity-100 starting:open:opacity-0 motion-safe:-translate-y-1 motion-safe:open:translate-y-0 motion-safe:starting:open:-translate-y-1"
      >
        {LOCALES.map((l) => {
          const current = l.id === locale.id
          return (
            <li key={l.id}>
              <button
                type="button"
                lang={l.html}
                aria-current={current}
                // Closes the menu (e.g. when the current language is chosen, which stays on this page)
                popoverTarget={menuId}
                popoverTargetAction="hide"
                onClick={() => setLocale(l.id)}
                className={[
                  'flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-chip',
                  current ? 'font-extrabold text-primary' : 'font-bold text-ink',
                ].join(' ')}
              >
                <span aria-hidden="true" className="w-3 shrink-0">
                  {current ? '✓' : ''}
                </span>
                {l.name}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
