/**
 * Light/dark theme switching.
 *
 * Three choices: 'system' (follow the OS setting), 'light', 'dark'. The choice
 * is stored in this browser only (localStorage) — it is a per-person, per-screen
 * preference, so it deliberately does NOT go through the server's app_settings
 * the way the sound toggle does.
 *
 * The actual colours live in index.css. This module only decides which palette
 * is active by stamping `data-theme="light"` / `"dark"` on <html>, or removing
 * the attribute so the CSS `prefers-color-scheme` rule takes over.
 *
 * NOTE: the same logic runs as a tiny inline script in index.html BEFORE React
 * mounts, so the page never flashes the wrong colours on load. If you change
 * the storage key or the attribute name here, change it there too.
 */

export type ThemeChoice = 'system' | 'light' | 'dark'

/** What the user picked. Also read by the inline script in index.html. */
export const THEME_STORAGE_KEY = 'pixel-agents.theme'

/** The palette actually on screen right now. */
export type ResolvedTheme = 'light' | 'dark'

const MEDIA_QUERY = '(prefers-color-scheme: light)'

function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === 'system' || value === 'light' || value === 'dark'
}

/** Reads the stored choice. Falls back to 'system' when nothing is stored. */
export function getThemeChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (isThemeChoice(stored)) return stored
  } catch {
    // Private mode / storage disabled — just follow the system.
  }
  return 'system'
}

/** What the OS is asking for right now. */
export function getSystemTheme(): ResolvedTheme {
  return window.matchMedia(MEDIA_QUERY).matches ? 'light' : 'dark'
}

/** Turns a choice into the palette that will actually be shown. */
export function resolveTheme(choice: ThemeChoice): ResolvedTheme {
  return choice === 'system' ? getSystemTheme() : choice
}

/**
 * Puts the choice on <html> so the CSS picks it up. 'system' removes the
 * attribute entirely, which hands control back to the media query.
 */
export function applyThemeChoice(choice: ThemeChoice): void {
  const root = document.documentElement
  if (choice === 'system') {
    root.removeAttribute('data-theme')
  } else {
    root.setAttribute('data-theme', choice)
  }
}

/** Stores the choice and applies it immediately. */
export function setThemeChoice(choice: ThemeChoice): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, choice)
  } catch {
    // Storage unavailable — the theme still applies for this page load.
  }
  applyThemeChoice(choice)
}

/**
 * Calls back whenever the OS light/dark setting changes. Returns an unsubscribe
 * function. Only matters while the choice is 'system', but it is cheap to keep
 * listening either way.
 */
export function onSystemThemeChange(cb: (theme: ResolvedTheme) => void): () => void {
  const mq = window.matchMedia(MEDIA_QUERY)
  const handler = (e: MediaQueryListEvent) => cb(e.matches ? 'light' : 'dark')
  mq.addEventListener('change', handler)
  return () => mq.removeEventListener('change', handler)
}
