import { useMemo, useState } from 'react'
import { useCombobox } from 'downshift'

export interface AgentOption {
  id: string
  name?: string
  roleShort?: string
  projectName?: string
}

interface AgentSearchSelectProps {
  label: string
  /** Agents grouped by project, already in display order. */
  groups: [project: string, agents: AgentOption[]][]
  value: string | null
  onChange: (id: string | null) => void
  /** Shown but not pickable — e.g. the agent already chosen in the other slot. */
  disabledId?: string | null
}

function agentLabel(a: AgentOption): string {
  return `${a.name || a.id.slice(0, 8)}${a.roleShort ? ` — ${a.roleShort}` : ''}`
}

/**
 * Type-to-filter agent picker. Downshift's `useCombobox` supplies the keyboard
 * handling and ARIA wiring; the markup and pixel styling are ours. Every word
 * typed must appear somewhere in the agent's name, role, or project.
 */
export function AgentSearchSelect({ label, groups, value, onChange, disabledId }: AgentSearchSelectProps) {
  const allAgents = useMemo(() => groups.flatMap(([, agents]) => agents), [groups])
  const selectedItem = allAgents.find((a) => a.id === value) ?? null
  // The typed text, mirrored for filtering only. Downshift owns the input's
  // value itself: it reports changes from an effect (after render), so feeding
  // this back in as a controlled `inputValue` drops keystrokes when typing fast.
  const [typed, setTyped] = useState('')

  // While the input still shows the current pick, list everything — otherwise
  // reopening the menu would only ever show the one selected agent.
  const query = selectedItem && typed === agentLabel(selectedItem) ? '' : typed.trim().toLowerCase()
  const filteredGroups = useMemo(() => {
    const words = query.split(/\s+/).filter(Boolean)
    if (words.length === 0) return groups
    return groups
      .map(([project, agents]): [string, AgentOption[]] => [
        project,
        agents.filter((a) => {
          const haystack = [a.name, a.roleShort, project].filter(Boolean).join(' ').toLowerCase()
          return words.every((w) => haystack.includes(w))
        }),
      ])
      .filter(([, agents]) => agents.length > 0)
  }, [groups, query])
  const items = useMemo(() => filteredGroups.flatMap(([, agents]) => agents), [filteredGroups])

  const {
    isOpen,
    highlightedIndex,
    getLabelProps,
    getInputProps,
    getToggleButtonProps,
    getMenuProps,
    getItemProps,
  } = useCombobox<AgentOption>({
    items,
    selectedItem,
    itemToString: (a) => (a ? agentLabel(a) : ''),
    itemToKey: (a) => a?.id,
    isItemDisabled: (a) => a.id === disabledId,
    onSelectedItemChange: ({ selectedItem: picked }) => onChange(picked?.id ?? null),
    onInputValueChange: ({ inputValue: next, type }) => {
      setTyped(next ?? '')
      // Clearing the text clears the pick, so "Start" can't fire with a stale agent.
      if (type === useCombobox.stateChangeTypes.InputChange && !next) onChange(null)
    },
  })

  let flatIndex = 0

  return (
    <div style={{ position: 'relative' }}>
      <label {...getLabelProps()} style={{ display: 'block', fontSize: '18px', color: 'var(--pixel-text-dim)', marginBottom: 2 }}>
        {label}
      </label>
      <div
        style={{
          display: 'flex',
          background: 'var(--pixel-bg)',
          border: '2px solid var(--pixel-border)',
          borderRadius: 0,
        }}
      >
        <input
          // Select the current label on focus so typing starts a fresh search
          // instead of appending to "Pam — FE developer".
          {...getInputProps({ onFocus: (e) => e.currentTarget.select() })}
          placeholder="Search agents..."
          style={{
            flex: 1,
            minWidth: 0,
            padding: '4px 6px',
            fontSize: '20px',
            color: 'var(--pixel-text)',
            background: 'transparent',
            border: 'none',
            borderRadius: 0,
            outline: 'none',
          }}
        />
        <button
          type="button"
          {...getToggleButtonProps()}
          aria-label={`Show ${label} options`}
          style={{
            padding: '0 8px',
            fontSize: '18px',
            color: 'var(--pixel-text-dim)',
            background: 'transparent',
            border: 'none',
            borderRadius: 0,
            cursor: 'pointer',
          }}
        >
          {isOpen ? '▴' : '▾'}
        </button>
      </div>
      {/* Downshift needs the menu element mounted even while closed. */}
      <ul
        {...getMenuProps()}
        style={{
          display: isOpen ? 'block' : 'none',
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          zIndex: 1,
          margin: 0,
          padding: 0,
          listStyle: 'none',
          maxHeight: 240,
          overflowY: 'auto',
          background: 'var(--pixel-bg)',
          border: '2px solid var(--pixel-border)',
          borderTop: 'none',
          borderRadius: 0,
          boxShadow: 'var(--pixel-shadow)',
        }}
      >
        {isOpen && items.length === 0 && (
          <li style={{ padding: '4px 6px', fontSize: '18px', color: 'var(--pixel-text-dim)' }}>No agents match</li>
        )}
        {isOpen &&
          filteredGroups.map(([project, agents]) => (
            <li key={project} role="presentation">
              <div style={{ padding: '4px 6px 0', fontSize: '16px', color: 'var(--pixel-text-dim)', fontWeight: 'bold' }}>
                {project}
              </div>
              <ul role="presentation" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {agents.map((a) => {
                  const index = flatIndex++
                  const disabled = a.id === disabledId
                  const highlighted = index === highlightedIndex
                  return (
                    <li
                      key={a.id}
                      {...getItemProps({ item: a, index })}
                      style={{
                        padding: '2px 6px 2px 14px',
                        fontSize: '20px',
                        color: a.id === value ? 'var(--pixel-accent)' : 'var(--pixel-text)',
                        background: highlighted ? 'var(--pixel-btn-hover-bg)' : 'transparent',
                        opacity: disabled ? 'var(--pixel-btn-disabled-opacity)' : 1,
                        cursor: disabled ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {agentLabel(a)}
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
      </ul>
    </div>
  )
}
