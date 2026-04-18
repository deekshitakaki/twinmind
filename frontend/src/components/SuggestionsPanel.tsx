import type { SuggestionBatch, Suggestion } from '../lib/types'
import { formatTime } from '../lib/text'
import { Panel } from './Panel'

function badgeColor(type: Suggestion['type']) {
  switch (type) {
    case 'Question':
      return 'badge-question'
    case 'Fact Check':
      return 'badge-fact'
    case 'Insight':
      return 'badge-insight'
    case 'Clarify':
      return 'badge-clarify'
    case 'Talking Point':
      return 'badge-talking'
    default:
      return ''
  }
}

export function SuggestionsPanel(props: {
  latest: SuggestionBatch | null
  busy: boolean
  error?: string
  debug?: { attemptCount: number; lastStage: string; lastAttemptAt: number | null }
  onRunNow: () => void
  onTest: () => void
  onPick: (s: Suggestion) => void
  transcriptEmpty?: boolean
}) {
  // Helper to derive context label
  function getContextLabel(suggestions: Suggestion[] | null): string {
    if (!suggestions || suggestions.length === 0) return ''
    const types = suggestions.map((s) => s.type)
    if (types.includes('Clarify')) return 'Technical discussion → showing clarifications and insights'
    if (types.includes('Question')) return 'Q&A moment → showing questions and answers'
    return 'General discussion → showing insights and talking points'
  }

  // Ensure 3 unique suggestions by type
  function uniqueSuggestions(suggestions: Suggestion[] | null): Suggestion[] {
    if (!suggestions) return []
    const seen = new Set()
    return suggestions.filter((s) => {
      if (seen.has(s.type)) return false
      seen.add(s.type)
      return true
    }).slice(0, 3)
  }

  return (
    <Panel
      title="Live Suggestions"
      right={
        <div className="flex items-center gap-2">
          <button
            className="rounded-lg border px-4 py-2 text-xs font-medium transition-colors"
            style={{ background: 'transparent', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            onClick={props.onTest}
            disabled={props.busy}
            title="Add a dummy transcript line for testing"
          >
            Test
          </button>
          <button
            className="rounded-lg border px-4 py-2 text-xs font-medium transition-colors"
            style={{ background: 'var(--accent)', borderColor: 'var(--accent)', color: 'black' }}
            onClick={props.onRunNow}
            disabled={props.busy}
            title="Generate suggestions from recent transcript"
          >
            {props.busy ? 'Running…' : 'Run now'}
          </button>
        </div>
      }
    >
      <div className="h-full overflow-auto p-3">
        {props.debug ? (
          <div className="mb-3 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-[11px] text-zinc-400">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                Attempts: <span className="font-mono text-zinc-200">{props.debug.attemptCount}</span>
              </span>
              <span>
                Stage: <span className="font-mono text-zinc-200">{props.debug.lastStage}</span>
              </span>
              <span>
                Last:{' '}
                <span className="font-mono text-zinc-200">
                  {props.debug.lastAttemptAt ? formatTime(props.debug.lastAttemptAt) : '—'}
                </span>
              </span>
            </div>
          </div>
        ) : null}
        {props.busy ? (
          <div className="text-sm text-zinc-300">Analyzing conversation…</div>
        ) : props.transcriptEmpty ? (
          <div className="space-y-2">
            <div className="text-sm text-zinc-400">Start speaking to get live suggestions</div>
          </div>
        ) : !props.latest ? (
          <div className="space-y-2">
            <div className="text-sm text-zinc-400">No suggestions yet.</div>
            {props.error ? (
              <div className="rounded-lg border border-rose-900 bg-rose-950/30 px-3 py-2 text-sm text-rose-200">
                {props.error}
                <button className="ml-2 underline" onClick={props.onRunNow} disabled={props.busy}>
                  Retry
                </button>
              </div>
            ) : null}
          </div>
        ) : props.latest.suggestions.length === 0 ? (
          <div className="space-y-2">
            <div className="text-sm text-zinc-300">No suggestions yet.</div>
            {props.error ? (
              <div className="rounded-lg border border-rose-900 bg-rose-950/30 px-3 py-2 text-sm text-rose-200">
                {props.error}
                <button className="ml-2 underline" onClick={props.onRunNow} disabled={props.busy}>
                  Retry
                </button>
              </div>
            ) : null}
            <div className="text-xs text-zinc-500">
              Tip: open DevTools Console to see suggestion debug logs.
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Context label */}
            <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{getContextLabel(props.latest.suggestions)}</div>
            <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <div>Updated {formatTime(props.latest.createdAt)}</div>
              <div className="truncate">{uniqueSuggestions(props.latest.suggestions).map((s) => s.type).join(' • ')}</div>
            </div>

            {props.error ? (
              <div className="rounded-lg border border-rose-900 bg-rose-950/30 px-3 py-2 text-sm text-rose-200">
                {props.error}
                <button className="ml-2 underline" onClick={props.onRunNow} disabled={props.busy}>
                  Retry
                </button>
              </div>
            ) : null}

            <div className="grid gap-2">
              {uniqueSuggestions(props.latest.suggestions).map((s, idx) => (
                <button
                  key={`${props.latest!.id}-${idx}`}
                  className={
                    'group w-full rounded-xl border-l-4 shadow-sm px-4 py-4 text-left transition-colors suggestion-card ' +
                    badgeColor(s.type)
                  }
                  onClick={() => props.onPick(s)}
                  title="Send to chat"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={
                        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ' +
                        badgeColor(s.type)
                      }
                    >
                      {s.type}
                    </span>
                    <span className="text-[11px] text-slate-400">{s.contextTag}</span>
                  </div>
                  <div className="mt-2 text-sm font-medium leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {s.preview}
                  </div>
                  <div className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span className="font-mono">{s.detailPrompt}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Panel>
  )
}

