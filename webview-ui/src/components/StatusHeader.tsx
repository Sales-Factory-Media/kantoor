import { useState, useEffect } from 'react'
import type { WorkerStatusEntry } from '../hooks/useExtensionMessages.js'
import { vscode } from '../vscodeApi.js'

interface StatusHeaderProps {
  clickupNextFetchAt: number | null
  workers: WorkerStatusEntry[]
  autoMode: boolean
  /** Automatic ticket fetching (5-minute poll) on/off. */
  watching: boolean
  pendingDelegationCount: number
  onOpenDelegations: () => void
  /** Render in-flow inside the header bar instead of absolutely at top-center. */
  inline?: boolean
}

function WorkerChip({ worker }: { worker: WorkerStatusEntry }) {
  const disconnected = worker.status === 'disconnected'
  return (
    <div
      title={
        worker.status === 'busy' && worker.ticketName
          ? `${worker.name} — ${worker.ticketName}`
          : `${worker.name} (${worker.status})`
      }
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '2px 8px',
        fontSize: '14px',
        color: disconnected ? 'var(--pixel-text-dim)' : 'var(--pixel-text)',
        background: 'var(--pixel-btn-bg)',
        border: '2px solid var(--pixel-border)',
        borderRadius: 0,
        opacity: disconnected ? 0.6 : 1,
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          backgroundColor: disconnected ? 'var(--pixel-text-dim)' : worker.color,
          flexShrink: 0,
        }}
      />
      <span>{worker.name}</span>
      {worker.isHub && (
        <span style={{ fontSize: '12px', color: 'var(--pixel-text-dim)' }}>(hub)</span>
      )}
      {worker.status === 'busy' && worker.ticketId && (
        <span style={{ fontSize: '12px', color: worker.color }}>CU-{worker.ticketId}</span>
      )}
    </div>
  )
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '0:00'
  const totalSec = Math.ceil(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return `${min}:${sec.toString().padStart(2, '0')}`
}

/**
 * Top-center status strip: the remote-worker chips plus the ClickUp watch
 * countdown and a "Fetch now" button. Lives in the header so the bottom edge
 * is free for the polaroid worker dock.
 */
/** Pixel-styled toggle checkbox used for the header switches (Auto, Watch). */
function HeaderCheckbox({ checked, label, title, onToggle }: { checked: boolean; label: string; title: string; onToggle: () => void }) {
  return (
    <label
      onClick={onToggle}
      title={title}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '2px 8px',
        fontSize: '16px',
        color: checked ? 'var(--pixel-text)' : 'var(--pixel-text-dim)',
        background: 'var(--pixel-btn-bg)',
        border: checked ? '2px solid var(--pixel-accent)' : '2px solid var(--pixel-border)',
        borderRadius: 0,
        cursor: 'pointer',
      }}
    >
      <span
        style={{
          width: 14,
          height: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '12px',
          color: 'var(--pixel-bg)',
          background: checked ? 'var(--pixel-accent)' : 'transparent',
          border: '2px solid var(--pixel-border)',
          borderRadius: 0,
        }}
      >
        {checked ? '✓' : ''}
      </span>
      <span>{label}</span>
    </label>
  )
}

export function StatusHeader({ clickupNextFetchAt, workers, autoMode, watching, pendingDelegationCount, onOpenDelegations, inline }: StatusHeaderProps) {
  const [hovered, setHovered] = useState(false)
  const [countdown, setCountdown] = useState<string | null>(null)
  const [fetchStartedFrom, setFetchStartedFrom] = useState<number | null>(null)
  const isFetching = fetchStartedFrom !== null

  // Clear spinner when the server broadcasts a new clickupNextFetchAt (fetch completed).
  useEffect(() => {
    if (fetchStartedFrom == null) return
    if (clickupNextFetchAt != null && clickupNextFetchAt !== fetchStartedFrom) {
      setFetchStartedFrom(null)
    }
  }, [clickupNextFetchAt, fetchStartedFrom])

  // Safety cap so a stuck fetch doesn't pin the spinner forever.
  useEffect(() => {
    if (fetchStartedFrom == null) return
    const id = setTimeout(() => setFetchStartedFrom(null), 30000)
    return () => clearTimeout(id)
  }, [fetchStartedFrom])

  useEffect(() => {
    if (clickupNextFetchAt == null) {
      setCountdown(null)
      return
    }
    const tick = () => {
      const remaining = clickupNextFetchAt - Date.now()
      setCountdown(remaining > 0 ? formatCountdown(remaining) : null)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [clickupNextFetchAt])

  const handleFetchNow = () => {
    setFetchStartedFrom(clickupNextFetchAt ?? 0)
    vscode.postMessage({ type: 'clickupRefresh' })
  }

  const handleToggleAutoMode = () => {
    vscode.postMessage({ type: 'setAutoMode', enabled: !autoMode })
  }

  const handleToggleWatching = () => {
    vscode.postMessage({ type: 'setWatching', enabled: !watching })
  }

  // The server keeps stamping nextFetchAt on every fetch (manual ones too), so
  // only show it as a countdown while watching is on.
  const showCountdown = watching && countdown != null

  return (
    <div
      style={{
        position: inline ? 'relative' : 'absolute',
        top: inline ? undefined : 10,
        left: inline ? undefined : '50%',
        transform: inline ? undefined : 'translateX(-50%)',
        zIndex: 'var(--pixel-controls-z)' as unknown as number,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: inline ? 'flex-end' : 'center',
        alignItems: 'center',
        gap: 6,
        maxWidth: inline ? undefined : 'calc(100% - 360px)',
        fontSize: '20px',
        color: 'var(--pixel-text-dim)',
        userSelect: 'none',
        pointerEvents: 'auto',
      }}
    >
      {workers.map((w) => (
        <WorkerChip key={`${w.hostname}:${w.name}`} worker={w} />
      ))}

      <HeaderCheckbox
        checked={autoMode}
        label="Auto"
        title="Auto Mode: when on, To Do tickets assigned to you are handed to Darryl to pick a worker — you confirm before work starts."
        onToggle={handleToggleAutoMode}
      />

      <HeaderCheckbox
        checked={watching}
        label="Watch"
        title="Watch: when on, tickets are fetched automatically every 5 minutes (and new work is picked up). When off, nothing is fetched until you click Fetch now."
        onToggle={handleToggleWatching}
      />

      {pendingDelegationCount > 0 && (
        <button
          onClick={onOpenDelegations}
          title="Tickets Darryl has classified, awaiting your confirmation"
          style={{
            fontSize: '16px',
            padding: '2px 8px',
            color: 'var(--pixel-agent-text)',
            background: 'var(--pixel-agent-bg)',
            border: '2px solid var(--pixel-agent-border)',
            borderRadius: 0,
            cursor: 'pointer',
          }}
        >
          Awaiting delegation ({pendingDelegationCount})
        </button>
      )}

      <span style={{ pointerEvents: 'none' }}>
        {!watching ? 'Not watching' : showCountdown ? `Watching... (next fetch in ${countdown})` : 'Watching...'}
      </span>

      {(showCountdown || !watching) && (
        isFetching ? (
          <span
            className="pixel-spinner"
            style={{ fontSize: '16px', padding: '2px 8px', color: 'var(--pixel-text-dim)' }}
            title="Fetching..."
          >
            {'↻'}
          </span>
        ) : (
          <button
            onClick={handleFetchNow}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            title="Fetch now"
            style={{
              fontSize: '16px',
              padding: '2px 8px',
              color: 'var(--pixel-text)',
              background: 'var(--pixel-btn-bg)',
              border: hovered ? '2px solid var(--pixel-accent)' : '2px solid transparent',
              borderRadius: 0,
              cursor: 'pointer',
            }}
          >
            Fetch now
          </button>
        )
      )}
    </div>
  )
}
