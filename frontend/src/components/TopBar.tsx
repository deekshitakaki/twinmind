export function TopBar(props: {
  isRecording: boolean
  onToggleRecording: () => void
  onOpenSettings: () => void
  onExport: () => void
  apiKeySet: boolean
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3" style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}>
      <div className="flex items-center gap-3">
        <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>TwinMind</div>
        <div
          className="rounded-full border px-2 py-0.5 text-[11px]"
          style={{
            borderColor: props.apiKeySet ? 'var(--accent)' : '#f59e0b',
            background: props.apiKeySet ? 'rgba(122,158,126,0.08)' : 'rgba(245,158,11,0.08)',
            color: props.apiKeySet ? 'var(--accent)' : '#f59e0b',
          }}
        >
          {props.apiKeySet ? 'Groq key set' : 'Set Groq key in Settings'}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          className="rounded-lg px-4 py-2 text-sm font-medium transition-colors border"
          style={{
            background: props.isRecording ? '#991b1b' : 'var(--accent)',
            borderColor: props.isRecording ? '#991b1b' : 'var(--accent)',
            color: 'black',
          }}
          onClick={props.onToggleRecording}
          disabled={!props.apiKeySet}
          title={!props.apiKeySet ? 'Set Groq key first' : undefined}
        >
          {props.isRecording ? 'Stop mic' : 'Start mic'}
        </button>
        <button
          className="rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
          style={{ background: 'transparent', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          onClick={props.onOpenSettings}
        >
          Settings
        </button>
        <button
          className="rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
          style={{ background: 'transparent', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          onClick={props.onExport}
        >
          Export JSON
        </button>
      </div>
    </div>
  )
}

