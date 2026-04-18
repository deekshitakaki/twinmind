import type { Settings } from '../lib/types'

export function SettingsModal(props: {
  open: boolean
  settings: Settings
  onChange: (next: Settings) => void
  onClose: () => void
}) {
  if (!props.open) return null

  const s = props.settings
  const set = (patch: Partial<Settings>) => props.onChange({ ...s, ...patch })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(20,20,20,0.85)' }}>
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border" style={{ borderColor: 'var(--border)', background: '#1d1d1d', boxShadow: '0 8px 32px 0 rgba(20,20,20,0.25)' }}>
        <div className="flex items-center justify-between border-b px-4 py-3 relative" style={{ borderColor: 'var(--border)' }}>
          <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Settings</div>
          <button
            aria-label="Close"
            className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-full border border-zinc-700 hover:bg-zinc-800 text-2xl font-bold text-zinc-300 transition-colors"
            style={{ lineHeight: 1, background: 'transparent', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            onClick={props.onClose}
          >
            ×
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Groq API Key</label>
            <input
              className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2"
              style={{ background: '#222222', borderColor: 'var(--border)', color: 'var(--text-primary)', boxShadow: 'none', outline: 'none' }}
              placeholder="gsk_..."
              value={s.groqApiKey}
              onChange={(e) => set({ groqApiKey: e.target.value })}
            />
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Stored only in <span className="font-mono">localStorage</span>. Never sent anywhere except Groq via this app.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Live suggestions context (words)
              </label>
              <input
                type="number"
                min={50}
                max={4000}
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2"
                style={{ background: '#222222', borderColor: 'var(--border)', color: 'var(--text-primary)', boxShadow: 'none', outline: 'none' }}
                value={s.liveSuggestionContextWords}
                onChange={(e) => set({ liveSuggestionContextWords: Number(e.target.value || 0) })}
              />
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Refresh interval (sec)</label>
              <input
                type="number"
                min={10}
                max={180}
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2"
                style={{ background: '#222222', borderColor: 'var(--border)', color: 'var(--text-primary)', boxShadow: 'none', outline: 'none' }}
                value={s.refreshIntervalSec}
                onChange={(e) => set({ refreshIntervalSec: Number(e.target.value || 0) })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:col-span-2">
            <div className="space-y-2">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                On-click answer context (words)
              </label>
              <input
                type="number"
                min={50}
                max={8000}
                className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2"
                style={{ background: '#222222', borderColor: 'var(--border)', color: 'var(--text-primary)', boxShadow: 'none', outline: 'none' }}
                value={s.onClickAnswerContextWords}
                onChange={(e) => set({ onClickAnswerContextWords: Number(e.target.value || 0) })}
              />
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Chat context (words)</label>
              <input
                type="number"
                min={50}
                max={8000}
                className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2"
                style={{ background: '#222222', borderColor: 'var(--border)', color: 'var(--text-primary)', boxShadow: 'none', outline: 'none' }}
                value={s.chatContextWords}
                onChange={(e) => set({ chatContextWords: Number(e.target.value || 0) })}
              />
            </div>
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Suggestion prompt</label>
            <textarea
              className="h-44 w-full resize-y rounded-md border px-3 py-2 text-xs outline-none focus:ring-2"
              style={{ background: '#222222', borderColor: 'var(--border)', color: 'var(--text-primary)', boxShadow: 'none', outline: 'none' }}
              value={s.suggestionPrompt}
              onChange={(e) => set({ suggestionPrompt: e.target.value })}
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              On-click answer prompt (when you click a suggestion)
            </label>
            <textarea
              className="h-36 w-full resize-y rounded-md border px-3 py-2 text-xs outline-none focus:ring-2"
              style={{ background: '#222222', borderColor: 'var(--border)', color: 'var(--text-primary)', boxShadow: 'none', outline: 'none' }}
              value={s.onClickAnswerPrompt}
              onChange={(e) => set({ onClickAnswerPrompt: e.target.value })}
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Chat prompt</label>
            <textarea
              className="h-32 w-full resize-y rounded-md border px-3 py-2 text-xs outline-none focus:ring-2"
              style={{ background: '#222222', borderColor: 'var(--border)', color: 'var(--text-primary)', boxShadow: 'none', outline: 'none' }}
              value={s.chatPrompt}
              onChange={(e) => set({ chatPrompt: e.target.value })}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

