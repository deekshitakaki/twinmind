# TwinMind

Real-time AI meeting copilot that:

* Transcribes mic audio in ~30s chunks (Groq **Whisper Large V3**)
* Generates **exactly 3** context-aware live suggestions every interval (Groq **openai/gpt-oss-120b**)
* Lets you click a suggestion to stream a chat response (Groq **openai/gpt-oss-120b**)

UI is intentionally simple (3 columns). The main focus is **prompt quality, context handling, and real-time usefulness**.

---

## Setup

### Prereqs

* Node.js (tested with Node 24+)
* A Groq API key

### Install

```bash
npm install
```

### Run (local)

```bash
npm run dev
```

* Frontend: `http://localhost:5173`
* Backend: `http://localhost:8787`

Open the app → **Settings** → paste your Groq API key.

---

## Architecture

### Frontend (Vite + React + Tailwind)

* `src/api/backend.ts`: API layer for all backend calls (transcribe, suggest, chat)
* `src/hooks/useAudioChunks.ts`: mic recording via `MediaRecorder` (~30s chunks)
* `src/lib/text.ts`: context window logic (`lastNWords`)
* `src/components/*Panel.tsx`: modular UI components
* Settings stored in `localStorage` (`twinmind.settings.v1`)

### Backend (Express)

Thin proxy to Groq (avoids CORS + centralizes request shaping):

* `POST /api/transcribe` → Whisper Large V3
* `POST /api/suggest` → openai/gpt-oss-120b (non-stream)
* `POST /api/chat-stream` → openai/gpt-oss-120b (stream via SSE)

**API key is never stored server-side.**
Frontend sends it per-request in `x-groq-api-key`.

---

## Prompt Strategy (Core of the Assignment)

### Live Suggestions

Designed to generate **useful, context-aware suggestions in real time**.

Key ideas:

* Classify meeting context (question / technical / decision / brainstorming)
* Apply decision logic:

  * Question → Answer / Talking Point
  * Technical → Clarify
  * Claims → Fact Check
  * Exploration → Insight / Question

Strict constraints enforced:

* **Exactly 3 suggestions**
* **All different types**
* **< 15 words per preview**
* **No generic advice**

Client-side validation ensures format correctness.

---

### Chat

* Uses a structured assistant prompt (editable in Settings)
* Uses **full transcript context** for deeper responses
* Supports both:

  * Suggestion-driven queries
  * Free-form user questions

---

## Design Decisions

* Focused on **suggestion quality over UI**, as per assignment priority
* Used **short context windows (~300–400 words)** for suggestions → improves relevance + latency
* Used **full transcript for chat** → better contextual answers
* Enforced **exactly 3 suggestions** → simpler UX + matches product requirement
* Ensured **diversity of suggestion types** → improves usefulness in real conversations

---

## Challenges & Solutions

* **LLM JSON inconsistency**
  Model sometimes returned malformed/truncated JSON
  → Solved using strict prompting + client-side validation + fallback handling

* **Generic suggestions**
  Early outputs lacked specificity
  → Improved with stricter prompt constraints + context-aware rules

* **Latency vs context tradeoff**
  Large transcripts slowed responses
  → Used sliding window for suggestions, full context for chat

* **Real-time stability**
  Multiple API calls triggered unintentionally
  → Fixed with interval-based updates + request guards

---

## Improvements Over Baseline

* Better **context-aware suggestion logic**
* Enforced **diversity in suggestion types**
* Added **robust validation for model outputs**
* Focused on **low-latency real-time experience**

---

## Export

**Export JSON** includes:

* Transcript segments (with timestamps)
* Suggestion batches (with timestamps + context used)
* Chat history

API key is never included.

---

## Demo Flow

1. Start mic → transcript appears in chunks
2. Every ~30s → 3 suggestions generated
3. Click suggestion → detailed chat response
4. Ask follow-up questions
5. Export full session

---

## Deployment

Frontend: Vercel
Backend: Node (Express)

App works end-to-end once a Groq API key is provided.

---

## Tradeoffs

* API key stored in browser (per assignment requirement)
* Whisper chunking depends on network latency
* Strict JSON enforcement required for stability
* UI kept minimal intentionally

---

## Notes

This project focuses on **making AI useful during live conversations**, not just generating responses.

Key priority:
👉 **Showing the right suggestion at the right time**
>>>>>>> 742fc35 (TwinMind Assignment)
