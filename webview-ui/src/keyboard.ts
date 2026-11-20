import type { KeyboardEvent } from 'react'

/**
 * Returns an onKeyDown handler that calls `onSubmit` on Cmd+Enter (macOS) or
 * Ctrl+Enter (other platforms). Plain Enter still inserts a newline, so it's
 * safe to put on multi-line textareas.
 */
export function submitOnCmdEnter(onSubmit: () => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return
    // Don't hijack Enter while an IME is composing a character.
    if (e.nativeEvent.isComposing) return
    e.preventDefault()
    onSubmit()
  }
}
