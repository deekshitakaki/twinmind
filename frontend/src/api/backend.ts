import type { ChatMessage, Suggestion, SuggestionBatch } from '../lib/types'
import type { MomentSignals } from '../lib/moment'
const BASE_URL = "https://twinmind-ireq.onrender.com";
const API_KEY_HEADER = 'x-groq-api-key'

export async function transcribeAudio(args: {
  apiKey: string
  blob: Blob
  filename?: string
}): Promise<{ text: string }> {
  const form = new FormData()
  form.append('audio', args.blob, args.filename ?? 'chunk.webm')

  const res = await fetch(`${BASE_URL}/api/transcribe`, {
    method: 'POST',
    headers: { [API_KEY_HEADER]: args.apiKey },
    body: form,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json?.error ?? 'Transcription failed')
  return { text: String(json?.text ?? '') }
}

export async function fetchSuggestions(args: {
  apiKey: string
  transcriptExcerpt: string
  suggestionPrompt: string
  moment?: MomentSignals
}): Promise<{ raw: string; suggestions: Suggestion[] | null }> {
  const res = await fetch(`${BASE_URL}/api/suggest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [API_KEY_HEADER]: args.apiKey,
    },
    body: JSON.stringify({
      transcriptExcerpt: args.transcriptExcerpt,
      suggestionPrompt: args.suggestionPrompt,
      moment: args.moment,
    }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json?.error ?? 'Suggestion request failed')
  return {
    raw: String(json?.raw ?? ''),
    suggestions: (json?.suggestions ?? null) as Suggestion[] | null,
  }
}

export async function streamChat(args: {
  apiKey: string
  chatPrompt: string
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
  onDelta: (text: string) => void
  onDone: () => void
  onError: (err: Error) => void
  signal?: AbortSignal
}) {
  try {
    const res = await fetch(`${BASE_URL}/api/chat-stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [API_KEY_HEADER]: args.apiKey,
      },
      body: JSON.stringify({ messages: args.messages, chatPrompt: args.chatPrompt }),
      signal: args.signal,
    })

    if (!res.ok || !res.body) {
      const json = await res.json().catch(() => ({}))
      throw new Error(json?.error ?? `Chat failed (${res.status})`)
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      let idx
      while ((idx = buffer.indexOf('\n\n')) >= 0) {
        const frame = buffer.slice(0, idx)
        buffer = buffer.slice(idx + 2)
        const lines = frame.split('\n').map((l) => l.trimEnd())
        const eventLine = lines.find((l) => l.startsWith('event:'))
        const dataLine = lines.find((l) => l.startsWith('data:'))
        const event = eventLine ? eventLine.slice('event:'.length).trim() : 'message'
        const dataRaw = dataLine ? dataLine.slice('data:'.length).trim() : '{}'

        let data: any = {}
        try {
          data = JSON.parse(dataRaw)
        } catch {
          data = {}
        }

        if (event === 'delta' && typeof data?.text === 'string') args.onDelta(data.text)
        if (event === 'done') args.onDone()
      }
    }
  } catch (e) {
    if ((e as any)?.name === 'AbortError') return
    args.onError(e instanceof Error ? e : new Error('Chat stream error'))
  }
}

export function toOpenAiMessages(chat: ChatMessage[]) {
  return chat.map((m) => ({ role: m.role, content: m.content })) as Array<{
    role: 'user' | 'assistant'
    content: string
  }>
}

export function buildSuggestionBatch(args: {
  transcriptExcerpt: string
  suggestions: Suggestion[]
  raw?: string
}): SuggestionBatch {
  return {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    transcriptExcerpt: args.transcriptExcerpt,
    suggestions: args.suggestions,
    raw: args.raw,
  }
}

