import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import {
  getThemeChoice,
  setThemeChoice,
  resolveTheme,
  onSystemThemeChange,
  type ThemeChoice,
} from '../theme.js'

/** Clicking the button walks through these in order. */
const CYCLE: ThemeChoice[] = ['system', 'light', 'dark']

const LABEL: Record<ThemeChoice, string> = {
  system: 'Follows your system',
  light: 'Light',
  dark: 'Dark',
}

/** Half-filled circle — "whatever the system is doing". */
function SystemIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <circle cx="9" cy="9" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 2.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <circle cx="9" cy="9" r="3.6" fill="currentColor" />
      <path
        d="M9 1.5v1.5M9 15v1.5M1.5 9h1.5M15 9h1.5M4.05 4.05l1.05 1.05M12.9 12.9l1.05 1.05M4.05 13.95l1.05-1.05M12.9 5.1l1.05-1.05"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path
        d="M15 10.9A6.4 6.4 0 0 1 7.1 3a6.6 6.6 0 1 0 7.9 7.9z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const ICON: Record<ThemeChoice, () => ReactElement> = {
  system: SystemIcon,
  light: SunIcon,
  dark: MoonIcon,
}

/**
 * Light/dark switch for the top bar. One button that steps through
 * system → light → dark and back. "system" is the default and tracks the
 * operating system setting live.
 *
 * The colours themselves live in index.css; this only records the choice.
 */
export function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice>(() => getThemeChoice())

  // While on "system", the OS flipping needs to re-render so the tooltip keeps
  // telling the truth about which side is showing.
  const [, setSystemTick] = useState(0)
  useEffect(() => onSystemThemeChange(() => setSystemTick((n) => n + 1)), [])

  const handleClick = () => {
    const next = CYCLE[(CYCLE.indexOf(choice) + 1) % CYCLE.length]
    setThemeChoice(next)
    setChoice(next)
  }

  const Icon = ICON[choice]
  const showing = resolveTheme(choice)
  const title =
    choice === 'system'
      ? `Theme: follows your system — ${showing} right now. Click to pin it to light.`
      : choice === 'light'
        ? 'Theme: light. Click to switch to dark.'
        : 'Theme: dark. Click to go back to following your system.'

  return (
    <button
      onClick={handleClick}
      title={title}
      aria-label={`Theme: ${LABEL[choice]}`}
      style={{
        width: 36,
        height: 36,
        padding: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--pixel-btn-bg)',
        color: 'var(--pixel-text)',
        border: '2px solid var(--pixel-border)',
        borderRadius: 0,
        cursor: 'pointer',
        flexShrink: 0,
      }}
    >
      <Icon />
    </button>
  )
}
