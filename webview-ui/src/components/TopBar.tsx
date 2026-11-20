import { useState } from 'react'
import type { WorkerStatusEntry, BuildingSummary } from '../hooks/useExtensionMessages.js'
import { BuildingSwitcher, type ProjectMembershipEntry } from './BuildingSwitcher.js'
import { StatusHeader } from './StatusHeader.js'
import { SettingsModal } from './SettingsModal.js'
import { ThemeToggle } from './ThemeToggle.js'

interface TopBarProps {
  buildings: BuildingSummary[]
  activeBuildingId: string | null
  projectMemberships: ProjectMembershipEntry[]
  clickupNextFetchAt: number | null
  workers: WorkerStatusEntry[]
  autoMode: boolean
  watching: boolean
  pendingDelegationCount: number
  onOpenDelegations: () => void
  isDebugMode: boolean
  onToggleDebugMode: () => void
  clickupConfigured: boolean
  clickupListIds: string[]
}

/**
 * The flat-layout top bar. Left: building switcher (which company workspace).
 * Right: the live "office status" — remote worker hubs, Auto mode, the ClickUp
 * fetch countdown, pending delegations — plus a settings gear. Cream/paper
 * styling to match the polaroid cards below.
 */
export function TopBar({
  buildings,
  activeBuildingId,
  projectMemberships,
  clickupNextFetchAt,
  workers,
  autoMode,
  watching,
  pendingDelegationCount,
  onOpenDelegations,
  isDebugMode,
  onToggleDebugMode,
  clickupConfigured,
  clickupListIds,
}: TopBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <header
      style={{
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '8px 12px',
        background: 'var(--pixel-bg)',
        borderBottom: '2px solid var(--pixel-border)',
        position: 'relative',
        zIndex: 60,
      }}
    >
      <BuildingSwitcher
        inline
        buildings={buildings}
        activeBuildingId={activeBuildingId}
        projects={projectMemberships}
      />

      {/* Push the status cluster to the right edge */}
      <div style={{ flex: 1, minWidth: 12 }} />

      <StatusHeader
        inline
        clickupNextFetchAt={clickupNextFetchAt}
        workers={workers}
        autoMode={autoMode}
        watching={watching}
        pendingDelegationCount={pendingDelegationCount}
        onOpenDelegations={onOpenDelegations}
      />

      <ThemeToggle />

      <div style={{ position: 'relative', flexShrink: 0 }}>
        <button
          onClick={() => setSettingsOpen((v) => !v)}
          title="Settings"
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
          }}
        >
          {/* A solid cog: thick teeth attached to a filled body with the centre
              punched out (evenodd, so the button colour shows through in both
              themes). Drawn this way on purpose — the previous version was a
              thin ring with detached spokes, which looked near-identical to the
              sun on the theme button next to it. */}
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path
              d="M9 2.2v3M9 12.8v3M2.2 9h3M12.8 9h3M4.2 4.2l2.1 2.1M11.7 11.7l2.1 2.1M4.2 13.8l2.1-2.1M11.7 6.3l2.1-2.1"
              stroke="currentColor"
              strokeWidth="3.2"
            />
            <path
              fillRule="evenodd"
              d="M4.4 9a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0 -9.2 0M7.1 9a1.9 1.9 0 1 1 3.8 0a1.9 1.9 0 1 1 -3.8 0"
              fill="currentColor"
            />
          </svg>
        </button>
        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          isDebugMode={isDebugMode}
          onToggleDebugMode={onToggleDebugMode}
          clickupConfigured={clickupConfigured}
          clickupListIds={clickupListIds}
        />
      </div>
    </header>
  )
}
