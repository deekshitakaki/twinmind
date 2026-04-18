import { useEffect, useRef } from 'react'
import type { TranscriptSegment } from '../lib/types'
import { formatTime } from '../lib/text'
import { Panel } from './Panel'

export function TranscriptPanel(props: { transcript: TranscriptSegment[]; statusLine?: string; isRecording?: boolean }) {
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [props.transcript.length])

  return (
    <Panel
      title="Transcript"
      right={
        props.statusLine ? (
          <div className="text-[11px] text-zinc-400">{props.statusLine}</div>
        ) : undefined
      }
    >
      <div className="h-full overflow-auto p-3">
        {props.isRecording && (
          <div className="text-xs" style={{ color: 'var(--accent)' }}>Listening...</div>
        )}
        {props.transcript.length === 0 ? (
          <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Start recording. Transcript will appear here in ~30s chunks.
          </div>
        ) : (
          <div className="space-y-3">
            {props.transcript.map((seg) => (
              <div key={seg.id} className="rounded-xl border px-4 py-3 shadow-sm" style={{ background: '#222222', borderColor: 'var(--border)' }}>
                <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{formatTime(seg.createdAt)}</div>
                <div className="mt-1 whitespace-pre-wrap text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                  {seg.text}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        )}
      </div>
    </Panel>
  )
}

