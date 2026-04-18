import type { ReactNode } from 'react'

export function Panel(props: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-col rounded-xl border" style={{ borderColor: 'var(--border)', background: 'var(--panel)' }}>
      <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--border)', background: '#1d1d1d' }}>
        <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>{props.title}</div>
        {props.right}
      </div>
      <div className="min-h-0 flex-1">{props.children}</div>
    </div>
  )
}

