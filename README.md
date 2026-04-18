# TwinMind – Real-Time AI Meeting Copilot

🔗 Live App: https://twinmind-xi.vercel.app/
💻 Repo: https://github.com/deekshitakaki/twinmind

---

## Overview

TwinMind is a real-time AI meeting assistant that transcribes audio, generates context-aware suggestions, and enables follow-up responses during live conversations.

The focus of this project is **prompt design, context handling, and real-time usefulness**, rather than UI complexity.

---

## Setup

### Prerequisites

* Node.js (tested with Node 24+)
* Groq API key

### Install

```bash
npm install
```

### Run locally

```bash
npm run dev
```

* Frontend: http://localhost:5173
* Backend: http://localhost:8787

Open Settings → paste your Groq API key.

---

## Tech Stack & Choices

### Frontend

* React (Vite)
* Tailwind CSS
* MediaRecorder API for audio capture

### Backend

* Node.js + Express
* Acts as a proxy to Groq APIs
* Avoids CORS issues and centralizes request shaping

### Models (Groq)

* Whisper Large V3 → transcription
* openai/gpt-oss-120b → suggestions + chat

### Streaming

* Server-Sent Events (SSE) for chat responses

### Deployment

* Frontend → Vercel
* Backend → Render

---

## Prompt Strategy (Core)

### Goal

Generate **useful, context-aware suggestions** during live conversation.

---

### Approach

1. **Classify context**

   * Question
   * Technical discussion
   * Decision-making
   * Brainstorming

2. **Apply decision logic**

   * Question → Answer / Talking Point
   * Technical → Clarify
   * Claims → Fact Check
   * Exploration → Insight / Question

3. **Strict constraints**

   * Exactly **3 suggestions**
   * Each must be a **different type**
   * Max **15 words per suggestion**
   * Avoid generic advice

Client-side validation ensures correct structure.

---

### Context Handling

* Suggestions use **sliding window (~300–400 words)**
  → better latency + relevance

* Chat uses **full transcript**
  → deeper responses

---

## Tradeoffs

* **API key in browser**
  Required by assignment; not stored server-side

* **Latency vs context size**
  Larger context improves quality but increases response time

* **Strict output formatting**
  Needed to ensure reliable UI rendering

* **Render free tier**
  Backend may sleep → first request delay

---

## Notes

* Suggestions are the primary feature; chat is secondary
* UI is intentionally minimal to focus on real-time behavior
* Backend is a thin proxy; most logic is in prompt design and frontend

---
