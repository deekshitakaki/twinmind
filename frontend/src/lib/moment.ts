import type { SuggestionType } from './types'

export type MomentSignals = {
  hasQuestion: boolean
  hasTechnical: boolean
  hasClaims: boolean
  isExploratory: boolean
  detected: string[]
  requiredTypes: SuggestionType[]
}

const TECH_HINTS = [
  /\b(api|sdk|http|https|websocket|grpc|oauth|jwt|token|endpoint|latency|throughput)\b/i,
  /\b(sql|schema|index|join|query|postgres|mysql|mongodb|redis)\b/i,
  /\b(kubernetes|docker|container|pod|deployment|ingress|helm)\b/i,
  /\b(react|vite|node|express|typescript|javascript|tailwind)\b/i,
  /\b(ml|ai|llm|prompt|embedding|vector|token|inference)\b/i,
  /`[^`]+`/, // inline code
  /\b[A-Z]{2,}\b/, // acronyms
  /\b[a-z]+[A-Z][a-zA-Z0-9]*\b/, // camelCase
  /\b\d+(\.\d+)?(ms|s|sec|%|gb|mb|kb)\b/i,
]

const CLAIM_HINTS = [
  /\b(we (should|need to|must)|let's|we will|we can|we cannot|we can't)\b/i,
  /\b(is|are|was|were|will be|proved|guarantee|always|never)\b/i,
  /\b(increased|decreased|improved|worse|better|faster|slower)\b/i,
  /\b\d+(\.\d+)?%|\b\d+(\.\d+)?x\b/i,
]

const EXPLORATORY_HINTS = [
  /\b(what if|maybe|could we|should we|alternatives|options|brainstorm|ideas)\b/i,
  /\b(explore|exploratory|open question|hypothesis|tradeoff|trade-off)\b/i,
]

export function deriveMomentSignals(excerpt: string): MomentSignals {
  const text = excerpt || ''
  const hasQuestion = /[?？]/.test(text) || /\b(what|why|how|when|where|who|which)\b/i.test(text)
  const hasTechnical = TECH_HINTS.some((r) => r.test(text))
  const hasClaims = CLAIM_HINTS.some((r) => r.test(text))
  const isExploratory = EXPLORATORY_HINTS.some((r) => r.test(text))

  const detected: string[] = []
  if (hasQuestion) detected.push('question')
  if (hasTechnical) detected.push('technical')
  if (hasClaims) detected.push('claims')
  if (isExploratory) detected.push('exploratory')

  // Force 3 distinct types based on your decision logic.
  const required: SuggestionType[] = []

  if (hasTechnical) required.push('Clarify')
  if (hasClaims) required.push('Fact Check')
  if (hasQuestion) required.push('Talking Point')
  if (isExploratory) required.push('Insight')

  // Fill remaining slots with the most useful variety, avoiding duplicates.
  const fallbackOrder: SuggestionType[] = ['Question', 'Insight', 'Talking Point', 'Clarify', 'Fact Check']
  for (const t of fallbackOrder) {
    if (required.length >= 3) break
    if (!required.includes(t)) required.push(t)
  }

  return {
    hasQuestion,
    hasTechnical,
    hasClaims,
    isExploratory,
    detected,
    requiredTypes: required.slice(0, 3),
  }
}

