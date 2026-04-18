import { useCallback, useMemo, useRef, useState, useEffect } from 'react'
import { buildSuggestionBatch, fetchSuggestions, streamChat, toOpenAiMessages, transcribeAudio } from './api/backend'
import { ChatPanel } from './components/ChatPanel'
import { SettingsModal } from './components/SettingsModal'
import { SuggestionsPanel } from './components/SuggestionsPanel'
import { TopBar } from './components/TopBar'
import { TranscriptPanel } from './components/TranscriptPanel'
import { DEFAULT_SETTINGS } from './lib/defaults'
import { lastNWords } from './lib/text'
import type { ChatMessage, Settings, Suggestion, SuggestionBatch, TranscriptSegment } from './lib/types'
import { useAudioChunks } from './hooks/useAudioChunks'
import { useInterval } from './hooks/useInterval'
import { useLocalStorageState } from './hooks/useLocalStorageState'
import { deriveMomentSignals } from './lib/moment'
import { safeParseSuggestions } from './lib/safeParseSuggestions'

const LS_SETTINGS = 'twinmind.settings.v1'

function validateSuggestions(suggestions: Suggestion[]): string | null {
  if (!Array.isArray(suggestions)) return 'Model returned non-array suggestions.'
  if (suggestions.length !== 3) return `Expected exactly 3 suggestions, got ${suggestions.length}.`

  const types = new Set<string>()
  for (const s of suggestions) {
    if (!s || typeof s !== 'object') return 'Suggestion item is not an object.'
    if (!s.type || typeof s.type !== 'string') return 'Suggestion missing type.'
    if (types.has(s.type)) return 'Suggestion types repeated. Must be all different.'
    types.add(s.type)
    if (typeof s.preview !== 'string' || !s.preview.trim()) return 'Suggestion missing preview.'
    const wordCount = s.preview.trim().split(/\s+/).length
    if (wordCount > 15) return `Suggestion preview too long (${wordCount} words).`
    if (typeof s.detailPrompt !== 'string' || !s.detailPrompt.trim()) return 'Suggestion missing detailPrompt.'
    if (typeof s.contextTag !== 'string' || !s.contextTag.trim()) return 'Suggestion missing contextTag.'
  }
  return null
}

function ensureUniqueTypes(suggestions: Suggestion[]): Suggestion[] {
  if (!Array.isArray(suggestions) || suggestions.length !== 3) return suggestions
  const fallback: Suggestion['type'][] = ['Insight', 'Clarify']
  const used = new Set<string>()
  let fallbackIdx = 0

  return suggestions.map((s) => {
    if (!s || typeof s !== 'object' || typeof s.type !== 'string') return s
    if (!used.has(s.type)) {
      used.add(s.type)
      return s
    }
    while (fallbackIdx < fallback.length && used.has(fallback[fallbackIdx])) fallbackIdx++
    const nextType = fallbackIdx < fallback.length ? fallback[fallbackIdx] : s.type
    used.add(nextType)
    return { ...s, type: nextType }
  })
}

export default function App() {
  const [settings, setSettings] = useLocalStorageState<Settings>(LS_SETTINGS, DEFAULT_SETTINGS)
  // Backwards-compatible settings migration (older localStorage may miss new fields)
  const effectiveSettings: Settings = { ...DEFAULT_SETTINGS, ...settings }
  const apiKey = effectiveSettings.groqApiKey.trim()
  const apiKeySet = apiKey.length > 0

  const [settingsOpen, setSettingsOpen] = useState(false)

  const [transcript, setTranscript] = useState<TranscriptSegment[]>([])
  const transcriptText = useMemo(() => transcript.map((s) => s.text).join('\n'), [transcript])

  const [suggestionBatches, setSuggestionBatches] = useState<SuggestionBatch[]>([])
  const latestBatch = suggestionBatches.length ? suggestionBatches[suggestionBatches.length - 1] : null
  const [suggestAttemptCount, setSuggestAttemptCount] = useState(0)
  const [suggestLastStage, setSuggestLastStage] = useState<string>('idle')
  const [suggestLastAttemptAt, setSuggestLastAttemptAt] = useState<number | null>(null)

  const [chat, setChat] = useState<ChatMessage[]>([])

  const [transcribeBusy, setTranscribeBusy] = useState(false)
  const [suggestBusy, setSuggestBusy] = useState(false)
  const [chatBusy, setChatBusy] = useState(false)

  const [suggestError, setSuggestError] = useState<string | undefined>(undefined)
  const [chatError, setChatError] = useState<string | undefined>(undefined)

  const chatAbortRef = useRef<AbortController | null>(null)

  const runSuggestions = useCallback(async () => {
    console.log('runSuggestions() called')
    setSuggestAttemptCount((n) => n + 1)
    setSuggestLastAttemptAt(Date.now())
    setSuggestLastStage('start')
    if (!apiKeySet) {
      setSuggestError('Set your Groq API key in Settings first.')
      setSuggestLastStage('blocked:no-key')
      return
    }
    if (!transcriptText.trim()) {
      setSuggestError('No transcript yet. Start mic or wait for transcription.')
      setSuggestLastStage('blocked:no-transcript')
      return
    }
    if (suggestBusy) return

    setSuggestLastStage('build-excerpt')
    const liveCtxWords = Number.isFinite(effectiveSettings.liveSuggestionContextWords)
      ? effectiveSettings.liveSuggestionContextWords
      : 400
    const excerpt = lastNWords(transcriptText, liveCtxWords || 400)
    if (!excerpt) {
      setSuggestError('Suggestion skipped: context window invalid or excerpt empty.')
      console.log('Suggestion skipped due to empty excerpt', { settings })
      setSuggestLastStage('blocked:empty-excerpt')
      return
    }
    const moment = deriveMomentSignals(excerpt)
    const transcriptContext = excerpt

    console.log('Transcript being sent:', transcriptContext)
    console.log('Moment signals:', moment)

    setSuggestBusy(true)
    setSuggestError(undefined)
    try {
      setSuggestLastStage('fetch')
      const out = await fetchSuggestions({
        apiKey,
        transcriptExcerpt: excerpt,
        suggestionPrompt: effectiveSettings.suggestionPrompt,
        moment,
      })

      console.log('Raw API response:', out)

      const parsedFromApi = out.suggestions
      const parsedLocal = safeParseSuggestions(out.raw)
      const fallback = ensureUniqueTypes(parsedFromApi ?? parsedLocal.suggestions)

      console.log('Cleaned response:', parsedLocal.cleaned)
      console.log('Parsed suggestions:', fallback)

      if (!fallback || fallback.length === 0) {
        setSuggestError('Could not generate suggestions')
        setSuggestionBatches((prev) => [
          ...prev,
          buildSuggestionBatch({ transcriptExcerpt: excerpt, suggestions: [], raw: out.raw }),
        ])
        setSuggestLastStage('done:empty')
        return
      }

      const err = validateSuggestions(fallback)
      if (err) {
        setSuggestError('Invalid suggestion format')
        setSuggestionBatches((prev) => [
          ...prev,
          buildSuggestionBatch({ transcriptExcerpt: excerpt, suggestions: fallback, raw: out.raw }),
        ])
        setSuggestLastStage('done:invalid')
        return
      }

      setSuggestionBatches((prev) => [
        ...prev,
        buildSuggestionBatch({ transcriptExcerpt: excerpt, suggestions: fallback, raw: out.raw }),
      ])
      setSuggestLastStage('done:ok')
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Suggestion error'
      setSuggestError(msg)
      setSuggestionBatches((prev) => [
        ...prev,
        buildSuggestionBatch({ transcriptExcerpt: excerpt, suggestions: [], raw: msg }),
      ])
      setSuggestLastStage('done:error')
    } finally {
      setSuggestBusy(false)
    }
  }, [
    apiKey,
    apiKeySet,
    effectiveSettings.liveSuggestionContextWords,
    effectiveSettings.suggestionPrompt,
    suggestBusy,
    transcriptText,
  ])




  // Auto-refresh suggestions every 30 seconds if transcript exists and not suggestBusy
  useInterval(() => {
    if (
      transcript.length > 0 &&
      transcriptText.trim().length > 0 &&
      !suggestBusy &&
      apiKeySet
    ) {
      void runSuggestions()
    }
  }, 30000)

  const onSend = useCallback(
    (text: string, opts?: { mode?: 'chat' | 'click' }) => {
      if (!apiKeySet) {
        setChatError('Set your Groq API key in Settings first.')
        setSettingsOpen(true)
        return
      }
      if (chatBusy) return

      setChatError(undefined)

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        createdAt: Date.now(),
        content: text,
      }
      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        createdAt: Date.now(),
        content: '',
      }

      const nextChat = [...chat, userMsg, assistantMsg]
      setChat(nextChat)
      setChatBusy(true)

      const abort = new AbortController()
      chatAbortRef.current = abort

      const mode = opts?.mode ?? 'chat'
      const ctxWords =
        mode === 'click'
          ? effectiveSettings.onClickAnswerContextWords
          : effectiveSettings.chatContextWords
      const ctx = lastNWords(
        transcriptText.trim() || '[empty]',
        Number.isFinite(ctxWords) && ctxWords > 0 ? ctxWords : 900,
      )
      const promptTemplate =
        mode === 'click' ? effectiveSettings.onClickAnswerPrompt : effectiveSettings.chatPrompt
      const finalPrompt = promptTemplate.includes('{{transcript}}')
        ? promptTemplate.replace('{{transcript}}', ctx || '[empty]')
        : promptTemplate + '\n\nContext:\n' + (ctx || '[empty]')

      void streamChat({
        apiKey,
        chatPrompt: finalPrompt,
        messages: toOpenAiMessages([...chat, userMsg]),
        signal: abort.signal,
        onDelta: (delta) => {
          setChat((prev) => {
            const copy = [...prev]
            const last = copy[copy.length - 1]
            if (!last || last.role !== 'assistant') return prev
            copy[copy.length - 1] = { ...last, content: last.content + delta }
            return copy
          })
        },
        onDone: () => {
          setChatBusy(false)
          chatAbortRef.current = null
        },
        onError: (err) => {
          setChatBusy(false)
          chatAbortRef.current = null
          setChatError(err.message)
        },
      })
    },
    [
      apiKey,
      apiKeySet,
      chat,
      chatBusy,
      effectiveSettings.chatContextWords,
      effectiveSettings.chatPrompt,
      effectiveSettings.onClickAnswerContextWords,
      effectiveSettings.onClickAnswerPrompt,
      transcriptText,
    ],
  )

  const onPickSuggestion = useCallback(
    (s: Suggestion) => {
      onSend(s.detailPrompt, { mode: 'click' })
    },
    [onSend],
  )

  const { isRecording, start, stop } = useAudioChunks({
    chunkMs: 30_000,
    onError: (err) => {
      setSuggestError(err.message)
    },
    onChunk: async (blob) => {
      if (!apiKeySet) return
      setTranscribeBusy(true)
      try {
        const out = await transcribeAudio({ apiKey, blob, filename: 'chunk.webm' })
        const text = out.text.trim()
        if (!text) return
        const seg: TranscriptSegment = { id: crypto.randomUUID(), createdAt: Date.now(), text }
        setTranscript((prev) => [...prev, seg])
        // Do NOT trigger suggestions here; let useEffect handle it after transcript updates
      } catch (e) {
        setSuggestError(e instanceof Error ? e.message : 'Transcription error')
      } finally {
        setTranscribeBusy(false)
      }
    },
  })

  // Trigger suggestions only after transcript updates
  // This ensures suggestions always use the latest transcript
  useEffect(() => {
    // Only run if transcript is non-empty, not busy, and not recording
    if (
      transcript.length > 0 &&
      transcriptText.trim().length > 0 &&
      !suggestBusy &&
      //!transcribeBusy &&
      apiKeySet
    ) {
      void runSuggestions()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript])

  const exportJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      transcript,
      suggestions: suggestionBatches,
      chatHistory: chat,
      settings: {
        ...settings,
        groqApiKey: undefined,
      },
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `twinmind-export-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [chat, settings, suggestionBatches, transcript])

  const statusLine = useMemo(() => {
    const parts: string[] = []
    if (isRecording) parts.push('Mic: ON')
    if (transcribeBusy) parts.push('Transcribing…')
    if (!apiKeySet) parts.push('API key missing')
    return parts.join(' • ')
  }, [apiKeySet, isRecording, transcribeBusy])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopBar
        isRecording={isRecording}
        apiKeySet={apiKeySet}
        onToggleRecording={() => (isRecording ? stop() : void start())}
        onOpenSettings={() => setSettingsOpen(true)}
        onExport={exportJson}
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-3">
        <TranscriptPanel transcript={transcript} statusLine={statusLine} />
        <SuggestionsPanel
          latest={latestBatch}
          busy={suggestBusy}
          error={suggestError}
          debug={{
            attemptCount: suggestAttemptCount,
            lastStage: suggestLastStage,
            lastAttemptAt: suggestLastAttemptAt,
          }}
          onRunNow={() => void runSuggestions()}
          onTest={() => {
            const dummy =
              'We are discussing API latency and caching strategies for Redbloom buildathon. ' +
              'We think caching will reduce response times by 40%. What should we do next?'
            setTranscript((prev) => [
              ...prev,
              { id: crypto.randomUUID(), createdAt: Date.now(), text: dummy },
            ])
          }}
          onPick={onPickSuggestion}
        />
        <ChatPanel
          messages={chat}
          busy={chatBusy}
          error={chatError}
          onSend={onSend}
          onStop={() => chatAbortRef.current?.abort()}
          onClear={() => setChat([])}
        />
      </div>

      <SettingsModal
        open={settingsOpen}
        settings={effectiveSettings}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}
