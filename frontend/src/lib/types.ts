export type SuggestionType =
  | 'Question'
  | 'Fact Check'
  | 'Talking Point'
  | 'Insight'
  | 'Clarify'

export type Suggestion = {
  type: SuggestionType
  preview: string
  detailPrompt: string
  contextTag: string
}

export type SuggestionBatch = {
  id: string
  createdAt: number
  transcriptExcerpt: string
  suggestions: Suggestion[]
  raw?: string
}

export type TranscriptSegment = {
  id: string
  createdAt: number
  text: string
}

export type ChatRole = 'user' | 'assistant'

export type ChatMessage = {
  id: string
  role: ChatRole
  createdAt: number
  content: string
}

export type Settings = {
  groqApiKey: string
  liveSuggestionContextWords: number
  onClickAnswerContextWords: number
  chatContextWords: number
  refreshIntervalSec: number
  suggestionPrompt: string
  onClickAnswerPrompt: string
  chatPrompt: string
}

