import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../lib/types'
import { formatTime } from '../lib/text'
import { Panel } from './Panel'

export function ChatPanel(props: {
  messages: ChatMessage[]
  busy: boolean
  error?: string
  onSend: (text: string) => void
  onStop: () => void
  onClear: () => void
}) {
  const [draft, setDraft] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [props.messages.length])

  // Auto-focus input after sending
  useEffect(() => {
    if (!props.busy) {
      inputRef.current?.focus()
    }
  }, [props.busy])

  const send = () => {
    const text = draft.trim()
    if (!text || props.busy) return
    props.onSend(text)
    setDraft('')
  }

  return (
    <Panel
      title="Chat"
      right={
        <div className="flex items-center gap-2">
          <button
            className="rounded-lg border px-4 py-2 text-xs font-medium transition-colors"
            style={{ background: 'transparent', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            onClick={props.onClear}
            disabled={props.busy || props.messages.length === 0}
          >
            Clear
          </button>
          <button
            className="rounded-lg border px-4 py-2 text-xs font-medium transition-colors"
            style={{ background: 'transparent', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            onClick={props.onStop}
            disabled={!props.busy}
          >
            Stop
          </button>
        </div>
      }
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="min-h-0 flex-1 overflow-auto p-3">
          {props.error ? (
            <div className="mb-3 rounded-lg border border-[#7a2a2a] bg-[#2a1a1a] px-3 py-2 text-sm" style={{ color: '#f4f1ea' }}>
              {props.error} {props.busy ? null : (
                <button className="ml-2 underline" onClick={() => props.onSend(draft)} disabled={props.busy}>
                  Retry?
                </button>
              )}
            </div>
          ) : null}

          {props.messages.length === 0 ? (
            <div className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Click a suggestion to ask the assistant, or type a question.
            </div>
          ) : (
            <div className="space-y-3">
              {props.messages.map((m) => (
                <div key={m.id} className="rounded-xl border px-4 py-3 shadow-sm" style={{ background: m.role === 'user' ? '#222222' : 'var(--panel)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    <div className="uppercase tracking-wide">{m.role}</div>
                    <div>{formatTime(m.createdAt)}</div>
                  </div>
                  <div className="mt-1 whitespace-pre-wrap text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                    {m.content}
                  </div>
                </div>
              ))}
              {/* Typing indicator */}
              {props.busy && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)', paddingLeft: 8 }}>
                  <span>Typing</span>
                  <span className="animate-pulse">...</span>
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="border-t p-3" style={{ borderColor: 'var(--border)', background: 'var(--panel)' }}>
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send()
                }
              }}
              placeholder="Ask something… (Enter to send, Shift+Enter for newline)"
              className="h-20 flex-1 resize-none rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2"
              style={{
                background: '#222222',
                borderColor: 'var(--border)',
                color: 'var(--text-primary)',
                boxShadow: 'none',
                outline: 'none',
              }}
              disabled={props.busy}
            />
            <button
              className="h-20 rounded-lg border px-4 text-sm font-medium transition-colors"
              style={{
                background: 'var(--accent)',
                borderColor: 'var(--accent)',
                color: 'black',
              }}
              onClick={send}
              disabled={props.busy || !draft.trim()}
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </Panel>
  )
}

