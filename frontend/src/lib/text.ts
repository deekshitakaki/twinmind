export function lastNWords(text: string, maxWords: number): string {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  if (!Number.isFinite(maxWords) || maxWords <= 0) return ''
  const words = cleaned.split(' ')
  if (words.length <= maxWords) return cleaned
  return words.slice(words.length - maxWords).join(' ')
}

export function formatTime(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

