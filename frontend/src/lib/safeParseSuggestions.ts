import type { Suggestion } from './types'

export function safeParseSuggestions(raw: string) {
  const response = String(raw ?? '')
  try {
    const parsed = JSON.parse(response)
    const suggestions = (Array.isArray(parsed) ? parsed : parsed?.suggestions ?? []) as Suggestion[]
    return { suggestions, cleaned: response, ok: true as const }
  } catch {
    const cleaned = response
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .replace(/\r?\n/g, '')
      .trim()

    // Prefer extracting an array (the expected output)
    const arrMatch = cleaned.match(/\[[\s\S]*\]/)
    if (arrMatch?.[0]) {
      try {
        const suggestions = JSON.parse(arrMatch[0]) as Suggestion[]
        return { suggestions: Array.isArray(suggestions) ? suggestions : [], cleaned, ok: true as const }
      } catch {
        // fall through
      }
    }

    // Fallback: object wrapper
    const objMatch = cleaned.match(/\{[\s\S]*\}/)
    if (objMatch?.[0]) {
      try {
        const obj = JSON.parse(objMatch[0])
        const suggestions = (obj?.suggestions ?? []) as Suggestion[]
        return { suggestions: Array.isArray(suggestions) ? suggestions : [], cleaned, ok: true as const }
      } catch {
        // fall through
      }
    }

    return { suggestions: [] as Suggestion[], cleaned, ok: false as const }
  }
}

